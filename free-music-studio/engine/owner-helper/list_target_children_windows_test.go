// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"testing"
)

func requireListFailure(t *testing.T, target, id, want string) {
	t.Helper()
	if items, code := listTargetChildren(target, id); items != nil || code != want {
		t.Fatalf("대상 관측 실패 = %v %q, 기대 %q", items, code, want)
	}
}

func TestListTargetChildrenReal(t *testing.T) {
	work := w1Work(t)
	target := markerTarget(t, work, "Target")
	id := idOfPath(t, target)
	if items, code := listTargetChildren(target, id); items == nil || len(items) != 0 || code != "" {
		t.Fatalf("빈 검증 폴더: %v %q", items, code)
	}
	other := markerTarget(t, work, "Other")
	requireListFailure(t, target, idOfPath(t, other), CodeOwnerMismatch)
	requireListFailure(t, filepath.Join(work, "Missing"), id, CodeOwnerMismatch)

	nested := markerTarget(t, target, "Child")
	unsupportedName := strings.Repeat("가", 43)
	writeAdoptFixture(t, filepath.Join(nested, unsupportedName), "nested")
	const job = "Inspect5"
	lockID, code := createAdoptLock(target, id, job)
	if code != "" || openOwned(target, id, job) != "" {
		t.Fatalf("W2/W3 표본 준비 실패: %s", code)
	}
	const fileName = "한글.txt"
	writeAdoptFixture(t, filepath.Join(target, fileName), "direct")
	marker := markerPrefix + job
	expected := []targetChild{
		{adoptLockName, "file", lockID},
		{marker, "file", idOfPath(t, filepath.Join(target, marker))},
		{"Child", "directory", idOfPath(t, nested)},
		{fileName, "file", idOfPath(t, filepath.Join(target, fileName))},
	}
	items, code := listTargetChildren(target, id)
	if code != "" || !slices.Equal(items, expected) {
		t.Fatalf("직계 종류·ID: %v %q", items, code)
	}
	if readID, readJob, code := readAdoptLock(target, id); readID != lockID || readJob != job || code != "" {
		t.Fatalf("W4 읽기 표본: %q %q %q", readID, readJob, code)
	}
	requireMarkerBytes(t, filepath.Join(target, marker), job)
	requireMarkerBytes(t, filepath.Join(nested, unsupportedName), "nested")
}

func TestListTargetChildrenRejectsUnprovableEntries(t *testing.T) {
	for _, variant := range []string{"junction", "symlink", "hardlink", "name-limit", "count-limit"} {
		t.Run(variant, func(t *testing.T) {
			work := w1Work(t)
			target := markerTarget(t, work, "Target")
			outside := markerTarget(t, work, "Outside")
			keep := filepath.Join(outside, "keep.txt")
			writeAdoptFixture(t, keep, "untouched")
			switch variant {
			case "junction":
				if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", filepath.Join(target, "link"), outside).CombinedOutput(); err != nil {
					t.Fatalf("합성 정션 만들기: %v %s", err, out)
				}
			case "symlink":
				if err := os.Symlink(keep, filepath.Join(target, "link")); err != nil {
					t.Fatal(err)
				}
			case "hardlink":
				writeAdoptFixture(t, filepath.Join(target, "one"), "data")
				if err := os.Link(filepath.Join(target, "one"), filepath.Join(target, "two")); err != nil {
					t.Fatal(err)
				}
			case "name-limit":
				writeAdoptFixture(t, filepath.Join(target, strings.Repeat("가", 43)), "data")
			case "count-limit":
				for i := range maxTargetChildren + 1 {
					writeAdoptFixture(t, filepath.Join(target, fmt.Sprintf("entry-%02d", i)), "data")
				}
			}
			before := names(t, target)
			requireListFailure(t, target, idOfPath(t, target), CodeUnprovable)
			if names(t, target) != before {
				t.Fatal("거절 뒤 항목 변경")
			}
			requireMarkerBytes(t, keep, "untouched")
		})
	}
}

func TestListTargetChildrenDetectsObservedChanges(t *testing.T) {
	for _, variant := range []string{"missing", "replacement", "new-sibling"} {
		t.Run(variant, func(t *testing.T) {
			work := w1Work(t)
			target := markerTarget(t, work, "Target")
			id := idOfPath(t, target)
			first := filepath.Join(target, "first.txt")
			old := filepath.Join(work, "old")
			writeAdoptFixture(t, first, "original")
			prev := observeTargetChildren
			t.Cleanup(func() { observeTargetChildren = prev })
			scans := 0
			observeTargetChildren = func(h syscall.Handle, volume string) ([]targetChild, string) {
				scans++
				if scans == 2 && variant == "new-sibling" {
					if err := os.Rename(first, old); err == nil {
						t.Error("관측 중 열린 항목 이름 변경 성공")
					}
					writeAdoptFixture(t, filepath.Join(target, "new.txt"), "new")
				}
				entries, code := prev(h, volume)
				if scans == 1 && variant != "new-sibling" {
					if err := os.Rename(first, old); err != nil {
						t.Fatal(err)
					}
					if variant == "replacement" {
						writeAdoptFixture(t, first, "replacement")
					}
				}
				return entries, code
			}
			requireListFailure(t, target, id, CodeUnprovable)
			switch variant {
			case "new-sibling":
				if scans != 2 {
					t.Fatalf("두 번째 관측이 실행되지 않음: %d", scans)
				}
				requireMarkerBytes(t, first, "original")
			case "replacement":
				requireMarkerBytes(t, first, "replacement")
				requireMarkerBytes(t, old, "original")
			default:
				requireMarkerBytes(t, old, "original")
			}
		})
	}
}

func TestListTargetChildrenPermissionIsNotEmpty(t *testing.T) {
	target := w1Work(t)
	id := idOfPath(t, target)
	const everyone = "*S-1-1-0"
	if out, err := exec.Command("icacls.exe", target, "/deny", everyone+":(RD)").CombinedOutput(); err != nil {
		t.Fatalf("합성 폴더 관측 권한 변경: %v %s", err, out)
	}
	t.Cleanup(func() {
		if out, err := exec.Command("icacls.exe", target, "/remove:d", everyone).CombinedOutput(); err != nil {
			t.Errorf("합성 폴더 권한 복원: %v %s", err, out)
		}
	})
	requireListFailure(t, target, id, CodeIO)
}
