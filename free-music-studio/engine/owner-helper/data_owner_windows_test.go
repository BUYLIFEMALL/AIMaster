// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

const (
	lockLabRootEnv = "FMS_DATA_OWNER_TESTROOT"
	lockLabPeerEnv = "FMS_DATA_OWNER_TESTPEER"
	lockLabBase    = `D:\Tools\fms-owner-w1`
	lockLabTimeout = 15 * time.Second
)

var lockLabRootName = regexp.MustCompile(`^lock-fms-owner-[a-f0-9]{32}$`)

func lockLabRoot(t *testing.T) string {
	t.Helper()
	root := os.Getenv(lockLabRootEnv)
	if root == "" {
		t.Skip("고유 D: NTFS 소유 시험 루트가 없음")
	}
	actual, err := filepath.EvalSymlinks(root)
	if err != nil || actual != root || filepath.Dir(root) != lockLabBase ||
		!lockLabRootName.MatchString(filepath.Base(root)) || queryVolume(root) != "" {
		t.Fatal("승인된 로컬 D: 합성 루트 필요")
	}
	return root
}

type lockLabFixture struct {
	path     string
	keep     bool
	children []*lockLabPeer
}

func newLockLabFixture(t *testing.T) *lockLabFixture {
	t.Helper()
	base := lockLabRoot(t)
	dir, err := os.MkdirTemp(base, "case-lock-")
	if err != nil {
		t.Fatal(err)
	}
	f := &lockLabFixture{path: dir}
	t.Cleanup(func() {
		for _, p := range f.children {
			if !p.settled {
				f.keep = true
			}
		}
		if f.keep {
			t.Error("시험 종료/경로 미확인, 이 합성 폴더 보존")
			return
		}
		actual, err := filepath.EvalSymlinks(dir)
		if err != nil || actual != dir || filepath.Dir(dir) != base || !strings.HasPrefix(filepath.Base(dir), "case-lock-") {
			t.Error("시험 폴더 정체성 미확인, 정리 보류")
			return
		}
		if err := os.RemoveAll(dir); err != nil {
			t.Error(err)
		}
		if _, err := os.Lstat(dir); !errors.Is(err, os.ErrNotExist) {
			t.Error("합성 폴더 잔류")
		}
	})
	return f
}

func lockLabDir(t *testing.T, base, name string) string {
	t.Helper()
	path := filepath.Join(base, name)
	if err := os.Mkdir(path, 0o700); err != nil {
		t.Fatal(err)
	}
	return path
}

func lockLabWrite(t *testing.T, file string, content []byte) {
	t.Helper()
	h, err := os.OpenFile(file, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		t.Fatal(err)
	}
	n, writeErr := h.Write(content)
	if err := h.Close(); err != nil || writeErr != nil || n != len(content) {
		t.Fatalf("합성 파일 작성 실패: %v, %v", writeErr, err)
	}
}

func lockLabRead(t *testing.T, file string) []byte {
	t.Helper()
	data, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

type lockLabReply struct {
	State   string
	PID     int    `json:",omitempty"`
	ID      string `json:",omitempty"`
	Record  string `json:",omitempty"`
	Effects [3]int // W1 / W2 / journal stand-ins, in memory only
}

// The test executable is also the peer. It never calls the released helper or a model writer.
func TestDataOwnerFixturePeer(t *testing.T) {
	mode := os.Getenv(lockLabPeerEnv)
	if mode == "" {
		t.Skip("peer entry only")
	}
	root := lockLabRoot(t)
	dir := os.Getenv("FMS_DATA_OWNER_TESTDIR")
	rel, err := filepath.Rel(root, dir)
	if err != nil || !strings.HasPrefix(rel, `case-lock-`) || !strings.Contains(rel, `\`) ||
		filepath.IsAbs(rel) || filepath.Clean(dir) != dir {
		t.Fatal("시험 제공 자식 경로만 허용")
	}
	send := func(r lockLabReply) {
		if err := json.NewEncoder(os.Stdout).Encode(r); err != nil {
			t.Fatal(err)
		}
	}
	requests := bufio.NewScanner(os.Stdin)
	send(lockLabReply{State: "ready", PID: os.Getpid()})
	if mode == "barrier" {
		if requests.Scan() && requests.Text() == "exit" {
			return
		}
		t.Fatal("합성 자식 종료 장벽 불명")
	}
	if mode != "owner" {
		t.Fatal("모르는 시험 모드")
	}
	var lock *dataOwnerLock
	var granted bool
	var counts [3]int
	defer func() {
		if lock != nil {
			lock.release(false)
		}
	}()
	for requests.Scan() {
		command := requests.Text()
		switch command {
		case "claim", "claim-drop":
			if lock != nil {
				t.Fatal("같은 자식에서 중복 획득")
			}
			var code string
			lock, code = acquireDataOwner(dir, os.Getenv("FMS_DATA_OWNER_TESTID"), true)
			if code != "" {
				send(lockLabReply{State: code})
			} else if command == "claim-drop" {
				// Only test synchronization reaches the controller, no authority or token.
				send(lockLabReply{State: "grant-suppressed"})
			} else {
				granted = true
				send(lockLabReply{State: "held", ID: lock.fileID})
			}
		case "attempt":
			if granted && lock.owns() {
				for i := range counts {
					counts[i]++
				}
			}
			send(lockLabReply{State: "count", Effects: counts})
		case "snapshot":
			if lock == nil || !lock.owns() {
				t.Fatal("보유자만 자기 핸들에서 증거 확인")
			}
			raw, ok := lock.read()
			if !ok {
				t.Fatal("잠금 다시 읽기 실패")
			}
			send(lockLabReply{State: "snapshot", ID: lock.fileID, Record: string(raw)})
		case "clean":
			if !granted || lock == nil || lock.release(true) != "" {
				t.Fatal("확정 종료 처리 실패")
			}
			lock, granted = nil, false
			send(lockLabReply{State: "released"})
		case "exit":
			return
		default:
			t.Fatal("모르는 시험 명령")
		}
	}
	if requests.Err() != nil {
		t.Fatal(requests.Err())
	}
}

type lockLabPeer struct {
	cmd     *exec.Cmd
	input   io.WriteCloser
	lines   chan string
	wait    chan error
	settled bool
	pid     int
}

func (f *lockLabFixture) peer(t *testing.T, mode, dir, id string) *lockLabPeer {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestDataOwnerFixturePeer$")
	cmd.Env = append(cmd.Environ(), lockLabPeerEnv+"="+mode, "FMS_DATA_OWNER_TESTDIR="+dir, "FMS_DATA_OWNER_TESTID="+id)
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	// stderr is reserved for diagnostics. The result channel has bounded known JSON replies.
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 32), wait: make(chan error, 1)}
	f.children = append(f.children, p)
	go func() {
		s := bufio.NewScanner(out)
		for s.Scan() {
			p.lines <- s.Text()
		}
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	t.Cleanup(func() {
		if p.settled {
			return
		}
		if err := p.cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			f.keep = true
			t.Error("직접 만든 시험 자식 종료 실패")
			return
		}
		p.await(t, false)
	})
	ready := p.recv(t)
	if ready.State != "ready" || ready.PID != cmd.Process.Pid || ready.PID == os.Getpid() {
		t.Fatalf("새 시험 자식 확인 실패: %+v", ready)
	}
	p.pid = ready.PID
	return p
}

func (p *lockLabPeer) send(t *testing.T, command string) {
	t.Helper()
	if _, err := fmt.Fprintln(p.input, command); err != nil {
		t.Fatal(err)
	}
}

func (p *lockLabPeer) recv(t *testing.T) lockLabReply {
	t.Helper()
	select {
	case line, ok := <-p.lines:
		var reply lockLabReply
		if !ok || json.Unmarshal([]byte(line), &reply) != nil {
			t.Fatalf("자식 응답 불명: %q", line)
		}
		return reply
	case <-time.After(lockLabTimeout):
		t.Fatal("자식 장벽 시간 초과")
		return lockLabReply{}
	}
}

func (p *lockLabPeer) request(t *testing.T, command string) lockLabReply {
	t.Helper()
	p.send(t, command)
	return p.recv(t)
}

func (p *lockLabPeer) await(t *testing.T, normal bool) {
	t.Helper()
	select {
	case err := <-p.wait:
		var exited *exec.ExitError
		if err != nil && !errors.As(err, &exited) {
			t.Fatalf("자식 종료 미확인: %v", err)
		}
		p.settled = true
		if normal && err != nil {
			t.Errorf("정상 자식 종료 실패: %v", err)
		}
	case <-time.After(lockLabTimeout):
		t.Error("자식 종료 미확인")
	}
}

func (p *lockLabPeer) finish(t *testing.T) {
	t.Helper()
	p.send(t, "exit")
	p.await(t, true)
}

func requireLockLabDenial(t *testing.T, p *lockLabPeer, code string) {
	t.Helper()
	if r := p.request(t, "claim"); r.State != code || r.ID != "" {
		t.Fatalf("획득 거절 기대 %s, 결과 %+v", code, r)
	}
	if r := p.request(t, "attempt"); r.State != "count" || r.Effects != ([3]int{}) {
		t.Fatalf("진 프로세스 W1/W2/저널 효과: %+v", r)
	}
	p.finish(t)
}

func TestDataOwnerTwoProcesses(t *testing.T) {
	for _, mode := range []string{"simultaneous", "same", "case-alias", "alias-first"} {
		t.Run(mode, func(t *testing.T) {
			f := newLockLabFixture(t)
			dir := lockLabDir(t, f.path, "ExactData")
			id := idOfPath(t, dir)
			kept := filepath.Join(dir, "source.bin")
			lockLabWrite(t, kept, []byte("synthetic"))
			keptID := idOfPath(t, kept)
			peerPath := dir
			if mode == "case-alias" || mode == "alias-first" {
				peerPath = filepath.Join(f.path, "eXACTdATA")
				if idOfPath(t, peerPath) != id {
					t.Fatal("대소문자 별칭의 실제 ID 불일치")
				}
			}
			firstPath, secondPath := dir, peerPath
			if mode == "alias-first" {
				firstPath, secondPath = peerPath, dir
			}
			a := f.peer(t, "owner", firstPath, id)
			b := f.peer(t, "owner", secondPath, id)
			if a.pid == b.pid {
				t.Fatal("동일 자식")
			}
			a.send(t, "claim")
			var x, y lockLabReply
			if mode == "simultaneous" {
				b.send(t, "claim")
				x, y = a.recv(t), b.recv(t)
				if x.State == dataOwnerBusy && y.State == "held" {
					a, b, x, y = b, a, y, x
				}
			} else {
				x = a.recv(t)
				y = b.request(t, "claim")
			}
			if x.State != "held" || !validNonzeroID(x.ID) || y.State != dataOwnerBusy {
				t.Fatalf("한 보유자 필요: %+v / %+v", x, y)
			}
			armed := a.request(t, "snapshot")
			if got := b.request(t, "attempt").Effects; got != ([3]int{}) {
				t.Fatalf("패자 동작: %v", got)
			}
			b.finish(t)
			guard := filepath.Join(dir, dataOwnerFile)
			if err := os.Rename(guard, filepath.Join(dir, "renamed-lock")); err == nil {
				t.Fatal("보유 중 잠금 이름이 바뀜")
			}
			if err := os.Remove(guard); err == nil {
				t.Fatal("보유 중 잠금이 삭제됨")
			}
			if err := os.Rename(dir, filepath.Join(f.path, "RenamedData")); err == nil {
				t.Fatal("보유 중 부모 이름이 바뀜")
			}
			if got := a.request(t, "snapshot"); got != armed || !strings.HasSuffix(got.Record, "\narmed\n") {
				t.Fatalf("잠금 증거 바뀜: %+v", got)
			}
			if got := a.request(t, "attempt").Effects; got != ([3]int{1, 1, 1}) {
				t.Fatalf("보유자 모의 W1/W2/저널 횟수: %v", got)
			}
			if got := a.request(t, "clean").State; got != "released" {
				t.Fatal(got)
			}
			a.finish(t)
			clean := lockLabRead(t, guard)
			if !cleanDataOwnerRecord(clean, id) || idOfPath(t, guard) != armed.ID ||
				idOfPath(t, kept) != keptID || !bytes.Equal(lockLabRead(t, kept), []byte("synthetic")) ||
				names(t, dir) != dataOwnerFile+"|source.bin" {
				t.Fatal("정상 종료의 잠금 ID 또는 합성 원본이 바뀜")
			}
			c := f.peer(t, "owner", dir, id)
			if r := c.request(t, "claim"); r.State != "held" || r.ID != armed.ID {
				t.Fatalf("같은 핸들 객체 재획득 실패: %+v", r)
			}
			if next := c.request(t, "snapshot"); next.Record == armed.Record || next.ID != armed.ID {
				t.Fatal("새 회차를 확인하지 못함")
			}
			c.request(t, "clean")
			c.finish(t)
		})
	}
}

func TestDataOwnerIndependentAndUnverified(t *testing.T) {
	f := newLockLabFixture(t)
	aDir := lockLabDir(t, f.path, "DataA")
	bDir := lockLabDir(t, f.path, "DataB")
	aID, bID := idOfPath(t, aDir), idOfPath(t, bDir)
	a, b := f.peer(t, "owner", aDir, aID), f.peer(t, "owner", bDir, bID)
	x, y := a.request(t, "claim"), b.request(t, "claim")
	if x.State != "held" || y.State != "held" || x.ID == y.ID {
		t.Fatalf("다른 디렉터리의 독립 잠금 실패: %+v / %+v", x, y)
	}
	for _, p := range []*lockLabPeer{a, b} {
		p.request(t, "clean")
		p.finish(t)
	}
	kept := lockLabDir(t, f.path, "JunctionTarget")
	inner := lockLabDir(t, kept, "Inner")
	link := filepath.Join(f.path, "Junction")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", link, kept).CombinedOutput(); err != nil {
		t.Fatalf("합성 정션 만들기 실패: %v %s", err, out)
	}
	requireLockLabDenial(t, f.peer(t, "owner", link, idOfPath(t, kept)), dataOwnerNeedsCheck)
	requireLockLabDenial(t, f.peer(t, "owner", filepath.Join(link, "Inner"), idOfPath(t, inner)), dataOwnerNeedsCheck)
	requireLockLabDenial(t, f.peer(t, "owner", kept, aID), dataOwnerNeedsCheck)
	if names(t, kept) != "Inner" || names(t, inner) != "" {
		t.Fatal("정션이나 틀린 ID에서 효과 발생")
	}
}

func TestDataOwnerExistingEvidence(t *testing.T) {
	for _, name := range []string{"armed", "damaged", "future", "hardlink", "read-only", "directory-slot", "foreign-id", "journal", "staged", "staged-without-guard", "unregistered"} {
		t.Run(name, func(t *testing.T) {
			f := newLockLabFixture(t)
			dir := lockLabDir(t, f.path, "Existing")
			id := idOfPath(t, dir)
			guard := filepath.Join(dir, dataOwnerFile)
			run := strings.Repeat("a", 32)
			data := dataOwnerRecord(id, run, "clean")
			switch name {
			case "armed":
				data = dataOwnerRecord(id, run, "armed")
			case "damaged":
				data = []byte("short")
			case "future":
				data = bytes.Replace(data, []byte("-v1\n"), []byte("-v2\n"), 1)
			case "foreign-id":
				data = dataOwnerRecord(idOfPath(t, f.path), run, "clean")
			case "directory-slot":
				lockLabDir(t, dir, dataOwnerFile)
				before := snapshot(t, dir)
				requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerNeedsCheck)
				if !same(before, snapshot(t, dir)) {
					t.Fatal("잠금 위치에 있던 디렉터리가 바뀜")
				}
				return
			case "journal":
				lockLabWrite(t, filepath.Join(dir, "model-root-move.json"), []byte("synthetic evidence"))
			case "staged":
				lockLabWrite(t, filepath.Join(dir, ".model-root-move.stage-pending"), []byte("synthetic partial"))
			case "staged-without-guard":
				stage := filepath.Join(dir, ".model-root-move.stage-pending")
				data := []byte("synthetic partial")
				lockLabWrite(t, stage, data)
				before := snapshot(t, dir)
				requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerNeedsCheck)
				if !same(before, snapshot(t, dir)) || !bytes.Equal(lockLabRead(t, stage), data) {
					t.Fatal("확인 전 임시 증거가 바뀜")
				}
				return
			case "unregistered":
				lock, code := acquireDataOwner(dir, id, false)
				if lock != nil || code != dataOwnerNeedsCheck || names(t, dir) != "" {
					t.Fatal("명시 초기화 전 효과 발생")
				}
				return
			}
			lockLabWrite(t, guard, data)
			if name == "hardlink" {
				if err := os.Link(guard, filepath.Join(dir, "other-link")); err != nil {
					t.Fatal(err)
				}
			}
			if name == "read-only" {
				if err := os.Chmod(guard, 0o400); err != nil {
					t.Fatal(err)
				}
				t.Cleanup(func() {
					if err := os.Chmod(guard, 0o600); err != nil {
						t.Error(err)
					}
				})
			}
			guardID := idOfPath(t, guard)
			before := snapshot(t, dir)
			requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerNeedsCheck)
			if idOfPath(t, guard) != guardID || !bytes.Equal(data, lockLabRead(t, guard)) || !same(before, snapshot(t, dir)) {
				t.Fatal("선행 증거가 바뀜")
			}
		})
	}
}

func TestDataOwnerLostGrantAndExit(t *testing.T) {
	f := newLockLabFixture(t)
	dir := lockLabDir(t, f.path, "Data")
	id := idOfPath(t, dir)
	a := f.peer(t, "owner", dir, id)
	if r := a.request(t, "claim-drop"); r.State != "grant-suppressed" || r.ID != "" {
		t.Fatalf("소유 응답 유실 주입 실패: %+v", r)
	}
	before := a.request(t, "snapshot")
	if a.request(t, "attempt").Effects != ([3]int{}) {
		t.Fatal("응답 유실에서 보유를 추정함")
	}
	requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerBusy)
	if err := a.cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	a.await(t, false)
	if !a.settled {
		t.Fatal("시험 보유자 종료 미확인")
	}
	guard := filepath.Join(dir, dataOwnerFile)
	requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerNeedsCheck)
	if string(lockLabRead(t, guard)) != before.Record || idOfPath(t, guard) != before.ID ||
		!strings.HasSuffix(before.Record, "\narmed\n") || names(t, dir) != dataOwnerFile {
		t.Fatal("이전 보유자 종료 후 증거가 바뀜")
	}
}

func TestDataOwnerWaitsOnCreatedChild(t *testing.T) {
	f := newLockLabFixture(t)
	dir := lockLabDir(t, f.path, "Parent")
	id := idOfPath(t, dir)
	owner, code := acquireDataOwner(dir, id, true)
	if code != "" || owner == nil {
		t.Fatalf("소유 시작 실패: %s", code)
	}
	t.Cleanup(func() {
		if owner.file != 0 && owner.release(false) != "" {
			f.keep = true
			t.Error("시험 보유자 해제를 확인할 수 없음")
		}
	})
	getHandleInformation := kernel32.NewProc("GetHandleInformation")
	for _, handle := range append(append([]syscall.Handle{}, owner.dirs...), owner.file) {
		var flags uint32
		ok, _, _ := getHandleInformation.Call(uintptr(handle), uintptr(unsafe.Pointer(&flags)))
		if ok == 0 || flags&syscall.HANDLE_FLAG_INHERIT != 0 {
			t.Fatal("비상속 핸들로 확인되지 않음")
		}
	}
	child := f.peer(t, "barrier", dir, "")
	if !owner.watchChild(child.cmd.Process) {
		f.keep = true
		t.Fatal("직접 만든 자식의 핸들 복제 실패")
	}
	if code := owner.release(true); code != dataOwnerNeedsCheck || !owner.owns() {
		t.Fatalf("자식이 살아 있는 동안 해제됨: %s", code)
	}
	requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerBusy)
	child.finish(t)
	if !child.settled || owner.release(true) != "" {
		t.Fatal("자식 종료 뒤 정리되지 않음")
	}
	d := f.peer(t, "owner", dir, id)
	if r := d.request(t, "claim"); r.State != "held" {
		t.Fatalf("자식 종료 확인 뒤 재획득 실패: %+v", r)
	}
	d.request(t, "clean")
	d.finish(t)
}

func TestDataOwnerDoesNotCleanUnresolvedWork(t *testing.T) {
	f := newLockLabFixture(t)
	dir := lockLabDir(t, f.path, "Data")
	id := idOfPath(t, dir)
	owner, code := acquireDataOwner(dir, id, true)
	if code != "" || owner == nil {
		t.Fatalf("소유 시작 실패: %s", code)
	}
	t.Cleanup(func() {
		if owner.file != 0 && owner.release(false) != "" {
			f.keep = true
			t.Error("시험 보유자 해제 미확인")
		}
	})
	witness := bytes.Clone(dataOwnerRecord(id, owner.run, "armed"))
	stage := filepath.Join(dir, ".model-root-move.json.tmp-synthetic")
	lockLabWrite(t, stage, []byte("synthetic"))
	if code := owner.release(true); code != dataOwnerNeedsCheck {
		t.Fatalf("남은 자료를 정상 종료로 처리함: %s", code)
	}
	before := snapshot(t, dir)
	requireLockLabDenial(t, f.peer(t, "owner", dir, id), dataOwnerNeedsCheck)
	if !same(before, snapshot(t, dir)) || !bytes.Equal(witness, lockLabRead(t, filepath.Join(dir, dataOwnerFile))) {
		t.Fatal("불명 종료 증거가 바뀜")
	}
}
