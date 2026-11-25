// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"syscall"
	"testing"
)

func markerTarget(t *testing.T, work, name string) string {
	t.Helper()
	target := filepath.Join(work, name)
	if err := os.Mkdir(target, 0o700); err != nil {
		t.Fatal(err)
	}
	return target
}

func requireMarkerBytes(t *testing.T, path, want string) {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil || string(b) != want {
		t.Fatalf("표식 바이트 %q, 기대 %q, 오류 %v", b, want, err)
	}
}

func TestOpenOwnedReal(t *testing.T) {
	work := w1Work(t)
	target := markerTarget(t, work, "Model")
	id := idOfPath(t, target)
	const job = "Run_29-A"
	marker := filepath.Join(target, markerPrefix+job)
	if code := openOwned(target, id, job); code != "" {
		t.Fatalf("표식 생성 실패: %s", code)
	}
	requireMarkerBytes(t, marker, job)

	for _, jobID := range []string{job, "RUN_29-A"} {
		if code := openOwned(target, id, jobID); code != CodeEEXIST {
			t.Fatalf("기존 또는 대소문자 변형: %s", code)
		}
		requireMarkerBytes(t, marker, job)
	}
	const occupied = "Directory"
	if err := os.Mkdir(filepath.Join(target, markerPrefix+occupied), 0o700); err != nil {
		t.Fatal(err)
	}
	if code := openOwned(target, id, occupied); code != CodeEEXIST {
		t.Fatalf("기존 폴더 충돌: %s", code)
	}
	if names(t, target) != markerPrefix+occupied+"|"+markerPrefix+job {
		t.Fatal("충돌 뒤 목록 변경")
	}

	moved := filepath.Join(work, "Moved")
	if err := os.Rename(target, moved); err != nil {
		t.Fatal(err)
	}
	if code := openOwned(target, id, "Missing"); code != CodeENOENT {
		t.Fatalf("없는 대상: %s", code)
	}
	markerTarget(t, work, "Model")
	if code := openOwned(target, id, "AfterReplace"); code != CodeOwnerMismatch {
		t.Fatalf("교체한 대상: %s", code)
	}
	if names(t, target) != "" || names(t, moved) != markerPrefix+occupied+"|"+markerPrefix+job {
		t.Fatal("교체 시험에서 파일 변화")
	}
}

func TestOpenOwnedJunctionsAndCaseSensitiveTarget(t *testing.T) {
	work := w1Work(t)
	target := markerTarget(t, work, "Model")
	inner := markerTarget(t, target, "Inner")
	junction := filepath.Join(work, "Link")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", junction, target).CombinedOutput(); err != nil {
		t.Fatalf("합성 정션 준비 실패: %v %s", err, out)
	}
	for _, id := range []string{idOfPath(t, junction), idOfPath(t, target)} {
		if code := openOwned(junction, id, "Junction"); code != CodeUnprovable {
			t.Fatalf("정션 대상: %s", code)
		}
	}
	if code := openOwned(filepath.Join(junction, "Inner"), idOfPath(t, inner), "Ancestor"); code != CodeOwnerMismatch {
		t.Fatalf("중간 정션: %s", code)
	}
	if names(t, target) != "Inner" || names(t, inner) != "" {
		t.Fatal("정션 대상 변경")
	}
	caseSensitive := markerTarget(t, work, "CaseSensitive")
	if out, err := exec.Command("fsutil.exe", "file", "setCaseSensitiveInfo", caseSensitive, "enable").CombinedOutput(); err != nil {
		t.Fatalf("대소문자 구분 합성 폴더 준비 실패: %v %s", err, out)
	}
	if code := openOwned(caseSensitive, idOfPath(t, caseSensitive), "Case"); code != CodeUnprovable || names(t, caseSensitive) != "" {
		t.Fatalf("대소문자 구분 대상: %s", code)
	}
}

func TestOpenOwnedRace(t *testing.T) {
	target := w1Work(t)
	id := idOfPath(t, target)
	const job = "Race_1"
	var wg sync.WaitGroup
	results := make(chan string, 8)
	for i := 0; i < cap(results); i++ {
		wg.Go(func() { results <- openOwned(target, id, job) })
	}
	wg.Wait()
	close(results)
	counts := map[string]int{}
	for code := range results {
		counts[code]++
	}
	if counts[""] != 1 || counts[CodeEEXIST] != 7 {
		t.Fatalf("동일 표식 경합: %v", counts)
	}
	if names(t, target) != markerPrefix+job {
		t.Fatal("동일 표식 경합 뒤 목록 오류")
	}
	requireMarkerBytes(t, filepath.Join(target, markerPrefix+job), job)
}

func TestOpenOwnedFailureKeepsMarker(t *testing.T) {
	const job = "Keep_1"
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
		{"close", job, func() {
			closeMarker = func(h syscall.Handle) error {
				_ = syscall.CloseHandle(h)
				return syscall.ERROR_ACCESS_DENIED
			}
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			target := w1Work(t)
			prodWrite, prodFlush, prodClose := writeMarker, flushMarker, closeMarker
			t.Cleanup(func() { writeMarker, flushMarker, closeMarker = prodWrite, prodFlush, prodClose })
			tc.inject()
			id := idOfPath(t, target)
			if code := openOwned(target, id, job); code != CodeIO {
				t.Fatalf("생성 뒤 오류 상태: %s", code)
			}
			marker := filepath.Join(target, markerPrefix+job)
			requireMarkerBytes(t, marker, tc.want)
			if code := openOwned(target, id, job); code != CodeEEXIST {
				t.Fatalf("잔류 표식 덮어쓰기 거절: %s", code)
			}
			requireMarkerBytes(t, marker, tc.want)
		})
	}
}
