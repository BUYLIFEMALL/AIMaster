// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

const firstAuthorityPeerEnv = "FMS_FIRST_REGISTRATION_AUTHORITY_PEER"

type firstAuthorityBinding struct {
	PID    int
	Handle syscall.Handle
}

type firstAuthorityNotice struct {
	PID         int
	State       string
	Attempts    int
	Disposition uintptr
	Code        string
	FolderState string
	GrantID     string
}

func TestDataOwnerFirstRegistrationAuthorityPeer(t *testing.T) {
	role := os.Getenv(firstAuthorityPeerEnv)
	if role != "owner" && role != "writer" {
		t.Skip("first-registration authority peer entry only")
	}
	root := lockLabRoot(t)
	parent := os.Getenv(firstRestartParentEnv)
	parentID := os.Getenv(firstRestartIDEnv)
	actual, err := filepath.EvalSymlinks(parent)
	if err != nil || actual != parent || filepath.Dir(parent) != root ||
		!strings.HasPrefix(filepath.Base(parent), "case-lock-") || !validNonzeroID(parentID) ||
		idOfPath(t, parent) != parentID {
		t.Fatal("peer requires the verified direct synthetic parent")
	}
	input := bufio.NewScanner(os.Stdin)
	output := json.NewEncoder(os.Stdout)
	send := func(notice firstAuthorityNotice) {
		notice.PID = os.Getpid()
		if err := output.Encode(notice); err != nil {
			t.Fatal(err)
		}
	}
	read := func(want string) {
		if !input.Scan() || input.Text() != want {
			t.Fatalf("missing authority test command %q: %v", want, input.Err())
		}
	}
	state := func(name string) { send(firstAuthorityNotice{State: name}) }
	state("ready")
	if role == "owner" {
		read("exit")
		return
	}

	var binding firstAuthorityBinding
	if !input.Scan() || json.Unmarshal(input.Bytes(), &binding) != nil || binding.Handle == 0 ||
		binding.PID <= 0 || binding.PID == os.Getpid() || lifetimeID(binding.Handle) != binding.PID ||
		!lifetimeNonInherited(binding.Handle) {
		t.Fatal("writer did not receive the exact observation handle for its own owner")
	}
	defer func() {
		if err := syscall.CloseHandle(binding.Handle); err != nil {
			t.Error(err)
		}
	}()
	state("request-received")
	checks := 0
	current := func() bool {
		checks++
		status := lifetimeWait(t, binding.Handle, 0)
		if status != syscall.WAIT_TIMEOUT && status != syscall.WAIT_OBJECT_0 {
			t.Fatalf("unexpected owner handle wait status: %d", status)
		}
		live := status == syscall.WAIT_TIMEOUT
		switch checks {
		case 2:
			if !live {
				state("checked-ended")
				return false
			}
			state("checked-live")
			read("issue")
			state("issue-received")
			// Keep this sampled decision across the barrier to measure the gap
			// before the helper issues its first call. This is a test control.
		case 3:
			if live {
				t.Fatal("owner was expected to be ended on return from the call")
			}
			state("post-call-ended")
		}
		return live
	}
	observed := registerFirstFolderInLab(parent, parentID, current, func() {
		state("parent-pinned-target-absent")
		read("check")
	})
	if !observed.absent || checks < 2 {
		t.Fatal("first-registration barrier was not reached")
	}
	send(firstAuthorityNotice{
		State: "result", Attempts: observed.attempts, Disposition: observed.disposition,
		Code: observed.code, FolderState: observed.reply.state, GrantID: observed.reply.id,
	})
	read("exit")
}

func receiveFirstAuthorityNotice(t *testing.T, peer *lockLabPeer, state string) firstAuthorityNotice {
	t.Helper()
	select {
	case line, ok := <-peer.lines:
		var notice firstAuthorityNotice
		if !ok || json.Unmarshal([]byte(line), &notice) != nil || notice.PID != peer.pid || notice.State != state {
			t.Fatalf("expected %q from the exact test peer, got %q", state, line)
		}
		return notice
	case <-time.After(lockLabTimeout):
		t.Fatalf("timed out at first-registration authority state %q", state)
		return firstAuthorityNotice{}
	}
}

func startFirstAuthorityPeer(t *testing.T, fixture *lockLabFixture, parentID, role string) *lockLabPeer {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestDataOwnerFirstRegistrationAuthorityPeer$", "-test.timeout=45s")
	cmd.Env = []string{
		"SystemRoot=" + os.Getenv("SystemRoot"),
		lockLabRootEnv + "=" + lockLabRoot(t),
		firstAuthorityPeerEnv + "=" + role,
		firstRestartParentEnv + "=" + fixture.path,
		firstRestartIDEnv + "=" + parentID,
	}
	input, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = input.Close() })
	output, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = output.Close() })
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	peer := &lockLabPeer{
		cmd: cmd, input: input, lines: make(chan string, 32), wait: make(chan error, 1), pid: cmd.Process.Pid,
	}
	fixture.children = append(fixture.children, peer)
	t.Cleanup(func() {
		if peer.settled {
			return
		}
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			fixture.keep = true
			t.Errorf("could not stop the exact first-registration test peer: %v", err)
			return
		}
		peer.await(t, false)
	})
	go func() {
		lines := bufio.NewScanner(output)
		for lines.Scan() {
			peer.lines <- lines.Text()
		}
		close(peer.lines)
		peer.wait <- cmd.Wait()
	}()
	if peer.pid == os.Getpid() {
		t.Fatal("first-registration peer is the test controller")
	}
	receiveFirstAuthorityNotice(t, peer, "ready")
	return peer
}

func bindFirstAuthorityWriter(t *testing.T, owner, writer *lockLabPeer) {
	t.Helper()
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		t.Fatal(err)
	}
	var transferred syscall.Handle
	var duplicateErr error
	if err := owner.cmd.Process.WithHandle(func(source uintptr) {
		if err := writer.cmd.Process.WithHandle(func(target uintptr) {
			duplicateErr = syscall.DuplicateHandle(self, syscall.Handle(source), syscall.Handle(target),
				&transferred, synchronize|lifetimeQueryRight, false, 0)
		}); err != nil {
			t.Fatal(err)
		}
	}); err != nil {
		t.Fatal(err)
	}
	if duplicateErr != nil || transferred == 0 {
		t.Fatalf("could not transfer the read-only owner observation handle: %v", duplicateErr)
	}
	request, err := json.Marshal(firstAuthorityBinding{PID: owner.pid, Handle: transferred})
	if err != nil {
		t.Fatal(err)
	}
	writer.send(t, string(request))
	receiveFirstAuthorityNotice(t, writer, "request-received")
}

func TestDataOwnerFirstRegistrationAuthorityNTFS(t *testing.T) {
	for _, scenario := range []struct {
		name   string
		forced bool
	}{
		{name: "orderly-before-check"},
		{name: "forced-after-check-before-issue", forced: true},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			fixture := newLockLabFixture(t)
			parentID := idOfPath(t, fixture.path)
			folder := filepath.Join(fixture.path, firstFolderLabLeaf)
			owner := startFirstAuthorityPeer(t, fixture, parentID, "owner")
			writer := startFirstAuthorityPeer(t, fixture, parentID, "writer")
			if owner.pid == writer.pid {
				t.Fatal("owner and writer must be separate test processes")
			}
			bindFirstAuthorityWriter(t, owner, writer)
			receiveFirstAuthorityNotice(t, writer, "parent-pinned-target-absent")
			requireFirstFolderAbsent(t, folder)

			want := firstAuthorityNotice{PID: writer.pid, State: "result", FolderState: firstFolderNeedsCheck}
			if scenario.forced {
				writer.send(t, "check")
				receiveFirstAuthorityNotice(t, writer, "checked-live")
				stopFirstRestartHolder(t, owner)
				requireFirstFolderAbsent(t, folder)
				writer.send(t, "issue")
				receiveFirstAuthorityNotice(t, writer, "issue-received")
				receiveFirstAuthorityNotice(t, writer, "post-call-ended")
				want.Attempts = 1
				want.Disposition = ntFileCreated
			} else {
				owner.finish(t)
				if !owner.settled || owner.cmd.ProcessState == nil || !owner.cmd.ProcessState.Success() {
					t.Fatal("orderly authority exit was not confirmed at the barrier")
				}
				writer.send(t, "check")
				receiveFirstAuthorityNotice(t, writer, "checked-ended")
			}
			got := receiveFirstAuthorityNotice(t, writer, "result")
			if got != want {
				t.Fatalf("first-registration call or grant: got %+v, want %+v", got, want)
			}
			writer.finish(t)
			if !writer.settled || writer.cmd.ProcessState == nil || !writer.cmd.ProcessState.Success() ||
				idOfPath(t, fixture.path) != parentID {
				t.Fatal("writer exit or direct parent identity was not confirmed")
			}
			if !scenario.forced {
				requireFirstFolderAbsent(t, folder)
				requireFirstFolderEntries(t, fixture.path)
				t.Log("request -> pinned absent -> orderly exit -> ended check; calls=0, target absent, grant=none")
				return
			}

			evidence := firstRestartReadback(t, fixture.path)
			volume, _, _ := strings.Cut(parentID, ":")
			if !validNonzeroID(evidence.FolderID) || evidence.FolderID == parentID ||
				!strings.HasPrefix(evidence.FolderID, volume+":") || evidence.LockID != "" || evidence.Record != "" {
				t.Fatalf("unexpected reobserved evidence after the first call: %+v", evidence)
			}
			// Reopen the target using the verified parent and confirm the existing
			// folder and its bytes are preserved with no create or grant.
			observed := registerFirstFolderInLab(fixture.path, parentID, func() bool { return true }, func() {
				t.Fatal("existing target must stop before another call")
			})
			if observed.reply != (firstFolderReply{state: firstFolderExisting}) || observed.attempts != 0 ||
				firstRestartReadback(t, fixture.path) != evidence {
				t.Fatalf("fresh observation changed evidence or granted a retry: %+v", observed)
			}
			t.Logf("request -> pinned absent -> live check -> forced exit -> issue -> created; folder=%s lock=absent grant=none repeat calls=0",
				evidence.FolderID)
		})
	}
}
