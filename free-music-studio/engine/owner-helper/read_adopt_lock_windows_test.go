// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
)

func writeAdoptFixture(t *testing.T, path, text string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
}

func requireAdoptReadFailure(t *testing.T, dir, dirID, want string) {
	t.Helper()
	if id, job, got := readAdoptLock(dir, dirID); id != "" || job != "" || got != want {
		t.Fatalf("읽기 실패 응답 = %q %q %q, 기대 %q", id, job, got, want)
	}
}

func TestReadAdoptLockReal(t *testing.T) {
	dir := w1Work(t)
	dirID := idOfPath(t, dir)
	requireAdoptReadFailure(t, dir, dirID, CodeENOENT)
	const job = "Adopt_-4"
	id, code := createAdoptLock(dir, dirID, job)
	if code != "" {
		t.Fatalf("W3 잠금 만들기: %s", code)
	}
	if code := openOwned(dir, dirID, job); code != "" {
		t.Fatalf("W2 표식 만들기: %s", code)
	}
	path := filepath.Join(dir, adoptLockName)
	gotID, gotJob, gotCode := readAdoptLock(dir, dirID)
	if gotCode != "" || gotID != id || gotID != idOfPath(t, path) || gotJob != job {
		t.Fatalf("W3 잠금 읽기: %q %q %q", gotID, gotJob, gotCode)
	}
	requireMarkerBytes(t, path, job)
	requireMarkerBytes(t, filepath.Join(dir, markerPrefix+job), job)
	if names(t, dir) != adoptLockName+"|"+markerPrefix+job {
		t.Fatal("잠금 읽기 뒤 항목 목록 변화")
	}
}

func TestReadAdoptLockByteBoundaries(t *testing.T) {
	for _, tc := range []struct {
		name, body string
		valid      bool
	}{
		{"64", "A" + strings.Repeat("_-0", 21), true},
		{"65", strings.Repeat("x", 65), false},
		{"long", strings.Repeat("x", 8192), false},
		{"empty", "", false},
		{"line-feed", "Job\n", false},
		{"carriage-return", "Job\r", false},
		{"nul", "Job\x00", false},
		{"malformed-utf8", "Job\xff", false},
		{"nonascii-id", "Jobé", false},
		{"invalid-id", "_Job", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := w1Work(t)
			path := filepath.Join(dir, adoptLockName)
			writeAdoptFixture(t, path, tc.body)
			id, job, code := readAdoptLock(dir, idOfPath(t, dir))
			if tc.valid {
				if code != "" || job != tc.body || id != idOfPath(t, path) {
					t.Fatalf("허용 길이 읽기: %q %q %q", id, job, code)
				}
			} else if id != "" || job != "" || code != CodeIO {
				t.Fatalf("잘못된 내용이 성공 또는 부재로 처리됨: %q %q %q", id, job, code)
			}
			requireMarkerBytes(t, path, tc.body)
		})
	}
}

func TestReadAdoptLockRejectsAliasesAndWrongTargets(t *testing.T) {
	work := w1Work(t)
	target := markerTarget(t, work, "Target")
	other := markerTarget(t, work, "Other")
	targetID := idOfPath(t, target)
	requireAdoptReadFailure(t, target, idOfPath(t, other), CodeOwnerMismatch)
	requireAdoptReadFailure(t, filepath.Join(work, "Missing"), targetID, CodeOwnerMismatch)

	caseDir := markerTarget(t, work, "CaseVariant")
	upper := strings.ToUpper(adoptLockName)
	writeAdoptFixture(t, filepath.Join(caseDir, upper), "CaseJob")
	requireAdoptReadFailure(t, caseDir, idOfPath(t, caseDir), CodeIO)
	if names(t, caseDir) != upper {
		t.Fatal("대소문자 변형 이름 변경")
	}
	requireMarkerBytes(t, filepath.Join(caseDir, upper), "CaseJob")

	// 표준 이름이 디렉터리이거나 정션/심볼릭 링크를 가리키면 읽기 오류로 처리한다.
	lockDir := markerTarget(t, target, adoptLockName)
	keep := filepath.Join(lockDir, "keep.txt")
	writeAdoptFixture(t, keep, "Keep")
	requireAdoptReadFailure(t, target, targetID, CodeIO)
	requireMarkerBytes(t, keep, "Keep")
	junction := filepath.Join(other, adoptLockName)
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", junction, lockDir).CombinedOutput(); err != nil {
		t.Fatalf("합성 정션 준비 실패: %v %s", err, out)
	}
	requireAdoptReadFailure(t, other, idOfPath(t, other), CodeIO)
	requireAdoptReadFailure(t, junction, idOfPath(t, junction), CodeUnprovable)
	linkDir := markerTarget(t, work, "Link")
	link := filepath.Join(linkDir, adoptLockName)
	if err := os.Symlink(keep, link); err != nil {
		t.Fatal(err)
	}
	requireAdoptReadFailure(t, linkDir, idOfPath(t, linkDir), CodeIO)
	if got, err := os.Readlink(link); err != nil || !strings.EqualFold(got, keep) {
		t.Fatalf("링크 변경: %v", err)
	}
	requireMarkerBytes(t, keep, "Keep")
}

func TestReadAdoptLockSharingAndReplacement(t *testing.T) {
	dir := w1Work(t)
	dirID := idOfPath(t, dir)
	lock := filepath.Join(dir, adoptLockName)
	replacement := filepath.Join(dir, "replacement")
	writeAdoptFixture(t, lock, "Original")
	writeAdoptFixture(t, replacement, "Replacement")
	writer, err := os.OpenFile(lock, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	requireAdoptReadFailure(t, dir, dirID, CodeIO)
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}

	prev := readAdoptBytes
	t.Cleanup(func() { readAdoptBytes = prev })
	var checked bool
	readAdoptBytes = func(h syscall.Handle, b []byte, done *uint32, overlap *syscall.Overlapped) error {
		if !checked {
			checked = true
			if f, err := os.OpenFile(lock, os.O_WRONLY, 0); err == nil {
				_ = f.Close()
				t.Error("읽는 동안 쓰기 핸들 열림")
			}
			for _, paths := range [][2]string{{lock, lock + "-old"}, {dir, dir + "-old"}, {replacement, lock}} {
				if err := os.Rename(paths[0], paths[1]); err == nil {
					t.Error("읽는 동안 이름 변경/교체 성공")
				}
			}
		}
		return syscall.ReadFile(h, b, done, overlap)
	}
	if id, job, code := readAdoptLock(dir, dirID); !checked || code != "" || id != idOfPath(t, lock) || job != "Original" {
		t.Fatalf("같은 핸들 확인: %v %q %q %q", checked, id, job, code)
	}
	requireMarkerBytes(t, lock, "Original")
	requireMarkerBytes(t, replacement, "Replacement")
}

func TestReadAdoptLockConfirmsEOF(t *testing.T) {
	dir := w1Work(t)
	lock := filepath.Join(dir, adoptLockName)
	writeAdoptFixture(t, lock, "FullJob")
	dirID := idOfPath(t, dir)
	prev := readAdoptBytes
	t.Cleanup(func() { readAdoptBytes = prev })
	readAdoptBytes = func(h syscall.Handle, b []byte, done *uint32, overlap *syscall.Overlapped) error {
		return syscall.ReadFile(h, b[:2], done, overlap)
	}
	if id, job, code := readAdoptLock(dir, dirID); code != "" || id != idOfPath(t, lock) || job != "FullJob" {
		t.Fatalf("짧은 정상 읽기를 끝까지 확인하지 못함: %q %q %q", id, job, code)
	}
	first := true
	readAdoptBytes = func(h syscall.Handle, b []byte, done *uint32, overlap *syscall.Overlapped) error {
		if first {
			first = false
			return syscall.ReadFile(h, b[:2], done, overlap)
		}
		return syscall.ERROR_HANDLE_EOF
	}
	requireAdoptReadFailure(t, dir, dirID, CodeIO)
	requireMarkerBytes(t, lock, "FullJob")
}

func TestReadAdoptLockDeniedIsNotAbsent(t *testing.T) {
	dir := w1Work(t)
	lock := filepath.Join(dir, adoptLockName)
	writeAdoptFixture(t, lock, "Present")
	const everyone = "*S-1-1-0"
	if out, err := exec.Command("icacls.exe", lock, "/deny", everyone+":(RD)").CombinedOutput(); err != nil {
		t.Fatalf("합성 잠금 읽기 권한 제한 실패: %v %s", err, out)
	}
	t.Cleanup(func() {
		if out, err := exec.Command("icacls.exe", lock, "/remove:d", everyone).CombinedOutput(); err != nil {
			t.Errorf("합성 잠금 권한 원복 실패: %v %s", err, out)
		}
		requireMarkerBytes(t, lock, "Present")
	})
	requireAdoptReadFailure(t, dir, idOfPath(t, dir), CodeIO)
	if names(t, dir) != adoptLockName {
		t.Fatal("읽기 거절 뒤 파일 목록 변경")
	}
}
