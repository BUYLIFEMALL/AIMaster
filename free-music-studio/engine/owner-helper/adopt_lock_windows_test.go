// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
)

func TestCreateAdoptLockReal(t *testing.T) {
	work := w1Work(t)
	target := markerTarget(t, work, "Target")
	targetID := idOfPath(t, target)
	lockPath := filepath.Join(target, adoptLockName)
	const job = "Adopt_1-a"
	lockID, code := createAdoptLock(target, targetID, job)
	if code != "" || lockID != idOfPath(t, lockPath) {
		t.Fatalf("유효한 잠금 ID를 받지 못함: %q %q", lockID, code)
	}
	requireMarkerBytes(t, lockPath, job)
	if id, code := createAdoptLock(target, targetID, "Other"); id != "" || code != CodeEEXIST {
		t.Fatalf("기존 잠금에 대한 응답: %q %q", id, code)
	}
	requireMarkerBytes(t, lockPath, job)
	if names(t, target) != adoptLockName {
		t.Fatal("고정 이름 이외의 항목 생성")
	}

	other := markerTarget(t, work, "Occupied")
	caseVariant := strings.ToUpper(adoptLockName)
	if err := os.Mkdir(filepath.Join(other, caseVariant), 0o700); err != nil {
		t.Fatal(err)
	}
	if id, code := createAdoptLock(other, idOfPath(t, other), job); id != "" || code != CodeEEXIST || names(t, other) != caseVariant {
		t.Fatalf("대소문자 변형·디렉터리 보존: %q %q", id, code)
	}
}

func TestCreateAdoptLockRejectsUnverifiedTargets(t *testing.T) {
	work := w1Work(t)
	target := markerTarget(t, work, "Target")
	targetID := idOfPath(t, target)
	moved := filepath.Join(work, "Moved")
	if err := os.Rename(target, moved); err != nil {
		t.Fatal(err)
	}
	const job = "Adopt_1"
	if id, code := createAdoptLock(target, targetID, job); id != "" || code != CodeENOENT {
		t.Fatalf("없는 대상: %q %q", id, code)
	}
	markerTarget(t, work, "Target")
	if id, code := createAdoptLock(target, targetID, job); id != "" || code != CodeOwnerMismatch {
		t.Fatalf("교체된 대상: %q %q", id, code)
	}
	junction := filepath.Join(work, "Junction")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", junction, moved).CombinedOutput(); err != nil {
		t.Fatalf("합성 정션 준비 실패: %v %s", err, out)
	}
	if id, code := createAdoptLock(junction, idOfPath(t, junction), job); id != "" || code != CodeUnprovable {
		t.Fatalf("정션 대상: %q %q", id, code)
	}
	if names(t, target) != "" || names(t, moved) != "" {
		t.Fatal("미검증 대상에 잠금 생성")
	}

	denied := markerTarget(t, work, "Denied")
	deniedID := idOfPath(t, denied)
	const everyone = "*S-1-1-0"
	if out, err := exec.Command("icacls.exe", denied, "/deny", everyone+":(WD)").CombinedOutput(); err != nil {
		t.Fatalf("합성 대상 권한 설정 실패: %v %s", err, out)
	}
	t.Cleanup(func() {
		if out, err := exec.Command("icacls.exe", denied, "/remove:d", everyone).CombinedOutput(); err != nil {
			t.Errorf("합성 대상의 권한 원복 실패: %v %s", err, out)
		}
	})
	if id, code := createAdoptLock(denied, deniedID, job); id != "" || code != CodeIO || names(t, denied) != "" {
		t.Fatalf("파일 추가 권한 없는 대상: %q %q", id, code)
	}
}

func TestCreateAdoptLockKeepsUnconfirmedLock(t *testing.T) {
	const job = "Keep_2"
	for _, tc := range []struct {
		name, want string
		inject     func()
	}{
		{"short-write", job[:2], func() {
			writeMarker = func(h syscall.Handle, b []byte, n *uint32, _ *syscall.Overlapped) error {
				return syscall.WriteFile(h, b[:2], n, nil)
			}
		}},
		{"flush", job, func() {
			flushMarker = func(syscall.Handle) error { return syscall.ERROR_ACCESS_DENIED }
		}},
		{"unknown-id", job, func() {
			adoptLockHandleID = func(syscall.Handle) (string, uint32, bool) { return "", 0, false }
		}},
		{"zero-id", job, func() {
			adoptLockHandleID = func(syscall.Handle) (string, uint32, bool) { return "1:0", 0, true }
		}},
		{"reparse", job, func() {
			adoptLockHandleID = func(syscall.Handle) (string, uint32, bool) { return "1:2", fileAttributeReparse, true }
		}},
		{"directory", job, func() {
			adoptLockHandleID = func(syscall.Handle) (string, uint32, bool) { return "1:2", fileAttributeDirectory, true }
		}},
		{"close", job, func() {
			closeMarker = func(h syscall.Handle) error {
				_ = syscall.CloseHandle(h)
				return syscall.ERROR_ACCESS_DENIED
			}
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			target := w1Work(t)
			prevWrite, prevFlush, prevClose, prevID := writeMarker, flushMarker, closeMarker, adoptLockHandleID
			t.Cleanup(func() {
				writeMarker, flushMarker, closeMarker, adoptLockHandleID = prevWrite, prevFlush, prevClose, prevID
			})
			tc.inject()
			targetID := idOfPath(t, target)
			if id, code := createAdoptLock(target, targetID, job); id != "" || code != CodeIO {
				t.Fatalf("생성 뒤 불명 상태: %q %q", id, code)
			}
			lock := filepath.Join(target, adoptLockName)
			requireMarkerBytes(t, lock, tc.want)
			if id, code := createAdoptLock(target, targetID, "Other"); id != "" || code != CodeEEXIST {
				t.Fatalf("잔류 잠금의 소유 판정 금지: %q %q", id, code)
			}
			requireMarkerBytes(t, lock, tc.want)
		})
	}
}

func TestCreateAdoptLockRace(t *testing.T) {
	target := w1Work(t)
	id := idOfPath(t, target)
	const job = "Race_3"
	var wg sync.WaitGroup
	results := make(chan [2]string, 8)
	for i := 0; i < cap(results); i++ {
		wg.Go(func() {
			lockID, code := createAdoptLock(target, id, job)
			results <- [2]string{lockID, code}
		})
	}
	wg.Wait()
	close(results)
	lock := filepath.Join(target, adoptLockName)
	winner := idOfPath(t, lock)
	successes := 0
	for result := range results {
		switch result {
		case [2]string{winner, ""}:
			successes++
		case [2]string{"", CodeEEXIST}:
		default:
			t.Fatalf("경합 응답: %v", result)
		}
	}
	if successes != 1 || names(t, target) != adoptLockName {
		t.Fatalf("경합에서 성공 %d회", successes)
	}
	requireMarkerBytes(t, lock, job)
}
