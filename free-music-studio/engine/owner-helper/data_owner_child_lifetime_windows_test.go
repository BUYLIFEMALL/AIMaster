// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 (../../NOTICE 참고).

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

const (
	lifetimeModeEnv          = "FMS_DATA_OWNER_CHILD_LIFETIME_MODE"
	lifetimeControllerEnv    = "FMS_DATA_OWNER_CHILD_LIFETIME_CONTROLLER"
	lifetimeControllerPIDEnv = "FMS_DATA_OWNER_CHILD_LIFETIME_CONTROLLER_PID"
	lifetimeDirEnv           = "FMS_DATA_OWNER_CHILD_LIFETIME_DIR"
	lifetimeDataIDEnv        = "FMS_DATA_OWNER_CHILD_LIFETIME_ID"
	lifetimeJobLimitsClass   = 9
	lifetimeKillOnClose      = 0x2000
	lifetimeDuplicateRight   = 0x0040
	lifetimeQueryRight       = 0x1000
	lifetimeTerminateRight   = 0x0001
	lifetimeEffectExit       = 77
	lifetimeCleanupExit      = 93
)

var (
	lifetimeCreateJob    = kernel32.NewProc("CreateJobObjectW")
	lifetimeSetJobInfo   = kernel32.NewProc("SetInformationJobObject")
	lifetimeQueryJobInfo = kernel32.NewProc("QueryInformationJobObject")
	lifetimeAssignJob    = kernel32.NewProc("AssignProcessToJobObject")
	lifetimeInJob        = kernel32.NewProc("IsProcessInJob")
	lifetimeHandleInfo   = kernel32.NewProc("GetHandleInformation")
	lifetimeProcessID    = kernel32.NewProc("GetProcessId")
)

type lifetimeBasicLimits struct {
	processTime, jobTime         int64
	flags                        uint32
	minWorkingSet, maxWorkingSet uintptr
	activeLimit                  uint32
	affinity                     uintptr
	priority, scheduling         uint32
}

type lifetimeExtendedLimits struct {
	basic                    lifetimeBasicLimits
	ioCounters               [6]uint64
	processMemory, jobMemory uintptr
	peakProcess, peakJob     uintptr
}

type lifetimeNotice struct {
	State        string
	PID          int
	WriterPID    int
	WriterHandle uint64
	Effects      int
	LockID       string
	Armed        string
	OwnJob       bool
	NonInherited bool
}

func lifetimeNonInherited(h syscall.Handle) bool {
	var flags uint32
	ok, _, _ := lifetimeHandleInfo.Call(uintptr(h), uintptr(unsafe.Pointer(&flags)))
	return ok != 0 && flags&syscall.HANDLE_FLAG_INHERIT == 0
}

func lifetimeID(h syscall.Handle) int {
	pid, _, _ := lifetimeProcessID.Call(uintptr(h))
	return int(pid)
}

func lifetimeNewJob(t *testing.T) syscall.Handle {
	t.Helper()
	handle, _, err := lifetimeCreateJob.Call(0, 0)
	if handle == 0 {
		t.Fatalf("could not create the unnamed test Job Object: %v", err)
	}
	job := syscall.Handle(handle)
	t.Cleanup(func() {
		if err := syscall.CloseHandle(job); err != nil {
			t.Errorf("test Job Object close failed: %v", err)
		}
	})
	if syscall.SetHandleInformation(job, syscall.HANDLE_FLAG_INHERIT, 0) != nil || !lifetimeNonInherited(job) {
		t.Fatal("test Job Object was not proven non-inheritable")
	}
	limits := lifetimeExtendedLimits{basic: lifetimeBasicLimits{flags: lifetimeKillOnClose}}
	size := unsafe.Sizeof(limits)
	if size != 144 {
		t.Fatal("unexpected 64-bit Job Object structure size")
	}
	ok, _, err := lifetimeSetJobInfo.Call(handle, lifetimeJobLimitsClass, uintptr(unsafe.Pointer(&limits)), size)
	if ok == 0 {
		t.Fatalf("test Job Object setup failed: %v", err)
	}
	limits = lifetimeExtendedLimits{}
	ok, _, err = lifetimeQueryJobInfo.Call(handle, lifetimeJobLimitsClass, uintptr(unsafe.Pointer(&limits)), size, 0)
	if ok == 0 || limits.basic.flags != lifetimeKillOnClose {
		t.Fatalf("test Job Object close policy unproven: %v", err)
	}
	return job
}

func lifetimeLinkWriter(job syscall.Handle, raw uintptr, pid int) error {
	if lifetimeID(syscall.Handle(raw)) != pid {
		return errors.New("creator handle identity changed")
	}
	ok, _, err := lifetimeAssignJob.Call(uintptr(job), raw)
	if ok == 0 {
		return err
	}
	var member int32
	ok, _, err = lifetimeInJob.Call(raw, uintptr(job), uintptr(unsafe.Pointer(&member)))
	if ok == 0 || member == 0 || !lifetimeNonInherited(job) {
		return fmt.Errorf("test Job Object membership or flags unproven: %v", err)
	}
	return nil
}

func lifetimeSend(t *testing.T, notice lifetimeNotice) {
	t.Helper()
	if err := json.NewEncoder(os.Stdout).Encode(notice); err != nil {
		t.Fatal(err)
	}
}

func lifetimeWriter(t *testing.T) {
	_ = lockLabRoot(t)
	input := bufio.NewScanner(os.Stdin)
	input.Buffer(make([]byte, 128), 128)
	if !input.Scan() || input.Text() != "barrier" {
		t.Fatal("test writer did not receive its barrier instruction")
	}
	effects := 0
	lifetimeSend(t, lifetimeNotice{State: "writer-at-barrier", PID: os.Getpid(), Effects: effects})
	if input.Scan() && input.Text() == "continue" {
		effects++
		lifetimeSend(t, lifetimeNotice{State: "effect", PID: os.Getpid(), Effects: effects})
		os.Exit(lifetimeEffectExit)
	}
	// EOF is deliberately insufficient to stop the control writer. It cannot
	// advance, and the outer test observes and terminates its exact handle.
	time.Sleep(2 * lockLabTimeout)
}

func lifetimeTestCommand(t *testing.T, mode string) *exec.Cmd {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestDataOwnerChildLifetimePeer$")
	cmd.Env = []string{
		"SystemRoot=" + os.Getenv("SystemRoot"),
		lockLabRootEnv + "=" + lockLabRoot(t),
		lifetimeModeEnv + "=" + mode,
	}
	return cmd
}

func lifetimeHolder(t *testing.T, linked bool) {
	root := lockLabRoot(t)
	dir := os.Getenv(lifetimeDirEnv)
	caseDir := filepath.Dir(dir)
	if dir != filepath.Join(caseDir, "Data") || filepath.Dir(caseDir) != root ||
		!strings.HasPrefix(filepath.Base(caseDir), "case-lock-") {
		t.Fatal("holder requires its own direct synthetic Data fixture")
	}
	dataID := os.Getenv(lifetimeDataIDEnv)
	rawHandle, err := strconv.ParseUint(os.Getenv(lifetimeControllerEnv), 10, strconv.IntSize)
	if err != nil || rawHandle == 0 {
		t.Fatal("missing inherited controller handle")
	}
	controller := syscall.Handle(rawHandle)
	t.Cleanup(func() {
		if err := syscall.CloseHandle(controller); err != nil {
			t.Errorf("controller handle close failed: %v", err)
		}
	})
	controllerPID, err := strconv.Atoi(os.Getenv(lifetimeControllerPIDEnv))
	if err != nil || controllerPID <= 0 || lifetimeID(controller) != controllerPID ||
		syscall.SetHandleInformation(controller, syscall.HANDLE_FLAG_INHERIT, 0) != nil ||
		!lifetimeNonInherited(controller) {
		t.Fatal("controller handle identity or non-inheritance unproven")
	}

	owner, code := acquireDataOwner(dir, dataID, false)
	if code != "" || owner == nil {
		t.Fatalf("synthetic registered lock unavailable: %s", code)
	}
	t.Cleanup(func() {
		if owner.file != 0 && owner.release(false) != "" {
			t.Error("synthetic holding handles failed to close")
		}
	})
	var job syscall.Handle
	if linked {
		job = lifetimeNewJob(t)
	}

	cmd := lifetimeTestCommand(t, "writer")
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = in.Close() })
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = out.Close() })
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	settled := false
	stopWriter := func() {
		if settled {
			return
		}
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			t.Errorf("could not stop the directly created writer: %v", err)
		}
		_ = cmd.Wait()
		settled = cmd.ProcessState != nil && cmd.ProcessState.Exited()
		if !settled {
			t.Error("synthetic writer exit unconfirmed")
		}
	}
	t.Cleanup(stopWriter)

	if linked {
		var assignErr error
		err := cmd.Process.WithHandle(func(raw uintptr) {
			assignErr = lifetimeLinkWriter(job, raw, cmd.Process.Pid)
		})
		if err != nil || assignErr != nil {
			if err == nil && errors.Is(assignErr, syscall.ERROR_ACCESS_DENIED) {
				stopWriter()
				if settled {
					lifetimeSend(t, lifetimeNotice{State: "job-assignment-unavailable", PID: os.Getpid()})
					return
				}
			}
			t.Fatalf("test writer Job Object assignment failed: %v", errors.Join(err, assignErr))
		}
	}
	if !owner.watchChild(cmd.Process) {
		t.Fatal("could not track the exact created writer")
	}
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		t.Fatal(err)
	}
	var transferred syscall.Handle
	var transferErr error
	err = cmd.Process.WithHandle(func(raw uintptr) {
		transferErr = syscall.DuplicateHandle(self, syscall.Handle(raw), controller, &transferred,
			synchronize|lifetimeQueryRight|lifetimeTerminateRight, false, 0)
	})
	if err != nil || transferErr != nil {
		t.Fatalf("could not transfer the exact created process handle: %v", errors.Join(err, transferErr))
	}
	lifetimeSend(t, lifetimeNotice{
		State: "writer-handle", PID: os.Getpid(), WriterPID: cmd.Process.Pid, WriterHandle: uint64(transferred),
	})
	if _, err := fmt.Fprintln(in, "barrier"); err != nil {
		t.Fatal(err)
	}
	line, err := bufio.NewReaderSize(out, 1024).ReadSlice('\n')
	var observed lifetimeNotice
	if err != nil || json.Unmarshal(line, &observed) != nil || observed.State != "writer-at-barrier" ||
		observed.PID != cmd.Process.Pid || observed.Effects != 0 {
		t.Fatal("actual writer barrier was not observed at effect zero")
	}
	armed, ok := owner.read()
	if !ok || !owner.owns() || !lifetimeNonInherited(owner.file) {
		t.Fatal("pinned armed owner proof unconfirmed")
	}
	lifetimeSend(t, lifetimeNotice{
		State: "holder-ready", PID: os.Getpid(), WriterPID: observed.PID,
		Effects: observed.Effects, LockID: owner.fileID, Armed: string(armed), OwnJob: linked,
		NonInherited: lifetimeNonInherited(owner.file) && (!linked || lifetimeNonInherited(job)),
	})
	// The controller never forwards a continue command. This owner holds its
	// job, data, lock and child handles until the controller kills this process.
	if bufio.NewScanner(os.Stdin).Scan() {
		t.Fatal("unexpected command to the synthetic owner")
	}
}

func TestDataOwnerChildLifetimePeer(t *testing.T) {
	switch os.Getenv(lifetimeModeEnv) {
	case "":
		t.Skip("child lifetime peer only")
	case "writer":
		lifetimeWriter(t)
	case "linked":
		lifetimeHolder(t, true)
	case "control":
		lifetimeHolder(t, false)
	default:
		t.Fatal("unknown synthetic lifetime mode")
	}
}

func lifetimeStartHolder(t *testing.T, f *lockLabFixture, dir, dataID, mode string) *lockLabPeer {
	t.Helper()
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		t.Fatal(err)
	}
	var inherited syscall.Handle
	if err := syscall.DuplicateHandle(self, self, self, &inherited, lifetimeDuplicateRight|lifetimeQueryRight, true, 0); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if err := syscall.CloseHandle(inherited); err != nil {
			t.Errorf("controller inheritable copy close failed: %v", err)
		}
	}()
	cmd := lifetimeTestCommand(t, mode)
	cmd.SysProcAttr = &syscall.SysProcAttr{AdditionalInheritedHandles: []syscall.Handle{inherited}}
	cmd.Env = append(cmd.Env,
		lifetimeDirEnv+"="+dir,
		lifetimeDataIDEnv+"="+dataID,
		lifetimeControllerEnv+"="+strconv.FormatUint(uint64(inherited), 10),
		lifetimeControllerPIDEnv+"="+strconv.Itoa(os.Getpid()),
	)
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = in.Close() })
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 16), wait: make(chan error, 1)}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	f.children = append(f.children, p)
	go func() {
		scan := bufio.NewScanner(out)
		scan.Buffer(make([]byte, 1024), 1024)
		for scan.Scan() {
			p.lines <- scan.Text()
		}
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	t.Cleanup(func() {
		if p.settled {
			return
		}
		// Let a holder that did not complete its handoff reap its own child.
		_ = in.Close()
		select {
		case <-p.wait:
			p.settled = cmd.ProcessState != nil && cmd.ProcessState.Exited()
			if !p.settled {
				f.keep = true
				t.Error("synthetic holder exit unconfirmed")
			}
		case <-time.After(lockLabTimeout):
			f.keep = true
			t.Error("synthetic holder did not finish its cleanup")
			if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
				t.Errorf("synthetic holder kill: %v", err)
			}
			p.await(t, false)
		}
	})
	return p
}

func lifetimeReceive(t *testing.T, p *lockLabPeer) lifetimeNotice {
	t.Helper()
	select {
	case line, ok := <-p.lines:
		var notice lifetimeNotice
		if !ok || json.Unmarshal([]byte(line), &notice) != nil || notice.PID != p.cmd.Process.Pid {
			t.Fatalf("unexpected private holder response: %q", line)
		}
		return notice
	case <-time.After(lockLabTimeout):
		t.Fatal("test holder barrier timed out")
		return lifetimeNotice{}
	}
}

func lifetimeWait(t *testing.T, h syscall.Handle, ms uint32) uint32 {
	t.Helper()
	status, err := syscall.WaitForSingleObject(h, ms)
	if err != nil {
		t.Fatalf("waiting on the exact test writer handle: %v", err)
	}
	return status
}

func lifetimeGuardWriter(t *testing.T, f *lockLabFixture, handoff lifetimeNotice) syscall.Handle {
	t.Helper()
	writer := syscall.Handle(handoff.WriterHandle)
	if handoff.State != "writer-handle" || handoff.WriterPID <= 0 || writer == 0 ||
		lifetimeID(writer) != handoff.WriterPID || !lifetimeNonInherited(writer) ||
		handoff.WriterPID == handoff.PID || handoff.WriterPID == os.Getpid() {
		t.Fatal("handoff did not identify the exact created writer")
	}
	t.Cleanup(func() {
		status, err := syscall.WaitForSingleObject(writer, 0)
		if err == nil && status == syscall.WAIT_TIMEOUT {
			err = syscall.TerminateProcess(writer, lifetimeCleanupExit)
			if err == nil {
				status, err = syscall.WaitForSingleObject(writer, uint32(lockLabTimeout.Milliseconds()))
			}
		}
		if err != nil || status != syscall.WAIT_OBJECT_0 {
			f.keep = true
			t.Errorf("test writer final state unconfirmed: status=%d err=%v", status, err)
		}
		if err := syscall.CloseHandle(writer); err != nil {
			f.keep = true
			t.Errorf("test writer observation handle close failed: %v", err)
		}
	})
	return writer
}

func TestDataOwnerChildLifetimeOnForcedHolderExit(t *testing.T) {
	if unsafe.Sizeof(uintptr(0)) != 8 {
		t.Skip("64-bit Windows test Job Object layout required")
	}
	jobUnavailable := false
	for _, mode := range []string{"linked", "control"} {
		if jobUnavailable {
			return
		}
		t.Run(mode, func(t *testing.T) {
			f := newLockLabFixture(t)
			t.Cleanup(func() { f.keep = f.keep || t.Failed() })
			dir := lockLabDir(t, f.path, "Data")
			dataID := idOfPath(t, dir)
			lockFile := filepath.Join(dir, dataOwnerFile)
			lockLabWrite(t, lockFile, dataOwnerRecord(dataID, strings.Repeat("a", 32), "clean"))
			lockID := idOfPath(t, lockFile)
			marker := filepath.Join(dir, "baseline.txt")
			const markerBytes = "unchanged synthetic baseline"
			lockLabWrite(t, marker, []byte(markerBytes))
			markerID := idOfPath(t, marker)
			beforeNames := names(t, dir)

			holder := lifetimeStartHolder(t, f, dir, dataID, mode)
			handoff := lifetimeReceive(t, holder)
			if mode == "linked" && handoff.State == "job-assignment-unavailable" {
				holder.await(t, true)
				if !holder.settled {
					t.Fatal("host limitation cleanup was not confirmed")
				}
				jobUnavailable = true
				t.Skip("the host refused nested test Job Object assignment before the barrier")
			}
			writer := lifetimeGuardWriter(t, f, handoff)
			ready := lifetimeReceive(t, holder)
			parts := strings.Split(ready.Armed, "\n")
			if ready.State != "holder-ready" || ready.WriterPID != handoff.WriterPID || ready.Effects != 0 ||
				ready.LockID != lockID || ready.OwnJob != (mode == "linked") || !ready.NonInherited ||
				len(parts) != 5 || !startupSessionValidToken(parts[2]) ||
				ready.Armed != string(dataOwnerRecord(dataID, parts[2], "armed")) {
				t.Fatal("pinned lock and actual writer barrier proof did not match")
			}
			if lifetimeWait(t, writer, 0) != syscall.WAIT_TIMEOUT {
				t.Fatal("writer did not stay at its effect barrier")
			}
			requireLockLabDenial(t, f.peer(t, "owner", dir, dataID), dataOwnerBusy)
			if err := holder.cmd.Process.Kill(); err != nil {
				t.Fatal(err)
			}
			holder.await(t, false)
			if !holder.settled || holder.cmd.ProcessState == nil || !holder.cmd.ProcessState.Exited() ||
				holder.cmd.ProcessState.Success() {
				t.Fatal("forced holder exit not confirmed")
			}

			if mode == "linked" {
				if lifetimeWait(t, writer, uint32(lockLabTimeout.Milliseconds())) != syscall.WAIT_OBJECT_0 {
					t.Fatal("same Job Object writer did not terminate after holder death")
				}
			} else if lifetimeWait(t, writer, 0) != syscall.WAIT_TIMEOUT {
				t.Fatal("control writer closed before its independent lifetime could be observed")
			}
			requireLockLabDenial(t, f.peer(t, "owner", dir, dataID), dataOwnerNeedsCheck)
			if mode == "control" {
				if lifetimeWait(t, writer, 0) != syscall.WAIT_TIMEOUT {
					t.Fatal("control writer did not remain blocked after holder exit and restart denial")
				}
				if err := syscall.TerminateProcess(writer, lifetimeCleanupExit); err != nil {
					t.Fatal(err)
				}
				if lifetimeWait(t, writer, uint32(lockLabTimeout.Milliseconds())) != syscall.WAIT_OBJECT_0 {
					t.Fatal("exact control writer termination unconfirmed")
				}
			}
			var code uint32
			if err := syscall.GetExitCodeProcess(writer, &code); err != nil || code == lifetimeEffectExit ||
				(mode == "control" && code != lifetimeCleanupExit) {
				t.Fatalf("writer exit did not preserve the private zero-effect barrier: code=%d err=%v", code, err)
			}
			if names(t, dir) != beforeNames || idOfPath(t, marker) != markerID ||
				string(lockLabRead(t, marker)) != markerBytes || idOfPath(t, lockFile) != lockID ||
				string(lockLabRead(t, lockFile)) != ready.Armed {
				t.Fatal("synthetic file list, identities or bytes changed after forced owner exit")
			}
			t.Logf("%s holder and exact writer exited, writer exit=%d, no continued effect, original armed preserved", mode, code)
		})
	}
}
