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

// W1 실기 시험 — FMS_OWNER_TESTROOT(D: NTFS 고유 임시 폴더) 안에서만 합성 자료로. 끝나면 그 안의 case 폴더만 지운다.

func w1Work(t *testing.T) string {
	root := testRoot(t)
	work, err := os.MkdirTemp(root, "w1-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(work) })
	return work
}

// idOfPath — 읽기 전용(접근 권한 0, 링크 안 따라가기)으로 연 핸들의 정체성(R0와 같은 열기)
func idOfPath(t *testing.T, p string) string {
	u, _ := syscall.UTF16PtrFromString(p)
	h, err := syscall.CreateFile(u, 0, syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE|fileShareDelete, nil, syscall.OPEN_EXISTING, fileFlagBackupSemantics|fileFlagOpenReparsePoint, 0)
	if err != nil {
		t.Fatalf("정체성 읽기 열기 실패")
	}
	defer syscall.CloseHandle(h)
	id, _, ok := handleID(h)
	if !ok {
		t.Fatalf("정체성 읽기 실패")
	}
	return id
}

func names(t *testing.T, dir string) string {
	es, err := os.ReadDir(dir)
	if err != nil {
		t.Fatalf("목록 실패")
	}
	var s []string
	for _, e := range es {
		s = append(s, e.Name())
	}
	return strings.Join(s, "|")
}

func TestMkdirOwnedReal(t *testing.T) {
	work := w1Work(t)
	parent := filepath.Join(work, "Root")
	_ = os.Mkdir(parent, 0o700)
	_ = os.WriteFile(filepath.Join(parent, "keep.txt"), []byte("keep"), 0o600)
	pid := idOfPath(t, parent)

	// 1. 정상 — 돌려준 정체성 = 경로로 다시 연 정체성, 빈 폴더, 다른 항목 그대로
	id, code := mkdirOwned(parent, pid, "Image_Model")
	if code != "" || id != idOfPath(t, filepath.Join(parent, "Image_Model")) {
		t.Fatalf("정상 생성: %q %q", id, code)
	}
	if n := names(t, filepath.Join(parent, "Image_Model")); n != "" {
		t.Fatalf("새 폴더가 비어 있지 않음")
	}
	if b, _ := os.ReadFile(filepath.Join(parent, "keep.txt")); string(b) != "keep" {
		t.Fatal("다른 항목 변경")
	}
	before := names(t, parent)

	// 2·3·4. 이미 있음 — 폴더·파일·대소문자 변형 모두 EEXIST, 변화 0
	if _, code := mkdirOwned(parent, pid, "Image_Model"); code != CodeEEXIST {
		t.Fatalf("같은 이름 폴더: %q", code)
	}
	_ = os.WriteFile(filepath.Join(parent, "music_model"), []byte("file"), 0o600)
	before = names(t, parent)
	if _, code := mkdirOwned(parent, pid, "Music_Model"); code != CodeEEXIST {
		t.Fatalf("대소문자만 다른 파일: %q", code)
	}
	if names(t, parent) != before {
		t.Fatal("EEXIST 뒤 목록 변화")
	}
	if b, _ := os.ReadFile(filepath.Join(parent, "music_model")); string(b) != "file" {
		t.Fatal("기존 파일 변경")
	}

	// 5. 부모 없음
	if _, code := mkdirOwned(filepath.Join(work, "NoSuch"), pid, "Image_Model"); code != CodeENOENT {
		t.Fatalf("부모 없음: %q", code)
	}
	// 6. 다른 폴더의 정체성
	other := filepath.Join(work, "Other")
	_ = os.Mkdir(other, 0o700)
	if _, code := mkdirOwned(parent, idOfPath(t, other), "Music_Model"); code != CodeOwnerMismatch {
		t.Fatalf("정체성 불일치: %q", code)
	}
	// 부모가 파일
	f := filepath.Join(work, "file.bin")
	_ = os.WriteFile(f, []byte("x"), 0o600)
	if _, code := mkdirOwned(f, idOfPath(t, f), "Music_Model"); code != CodeIO {
		t.Fatalf("부모가 파일: %q", code)
	}
	if _, err := os.Stat(filepath.Join(other, "Music_Model")); err == nil {
		t.Fatal("불일치인데 생성됨")
	}
}

func TestMkdirOwnedJunctions(t *testing.T) {
	work := w1Work(t)
	target := filepath.Join(work, "Target")
	_ = os.Mkdir(target, 0o700)
	junc := filepath.Join(work, "Junc")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", junc, target).CombinedOutput(); err != nil {
		t.Skipf("정션 만들기 불가: %v %s", err, out)
	}
	// 7. 부모가 정션 — 정션 자체 정체성을 줘도 UNPROVABLE, 대상 쪽 정체성을 줘도 거절
	if _, code := mkdirOwned(junc, idOfPath(t, junc), "Image_Model"); code != CodeUnprovable {
		t.Fatalf("정션 부모: %q", code)
	}
	if _, code := mkdirOwned(junc, idOfPath(t, target), "Image_Model"); code == "" {
		t.Fatal("정션 부모 성공 금지")
	}
	// 8. 경로 중간에 정션 — 최종 경로가 달라 OWNER_MISMATCH
	inner := filepath.Join(target, "Inner")
	_ = os.Mkdir(inner, 0o700)
	if _, code := mkdirOwned(filepath.Join(junc, "Inner"), idOfPath(t, inner), "Image_Model"); code != CodeOwnerMismatch {
		t.Fatalf("중간 정션: %q", code)
	}
	if names(t, target) != "Inner" || names(t, inner) != "" {
		t.Fatal("정션 시험에서 생성됨")
	}
}

func TestMkdirOwnedRaceAndHold(t *testing.T) {
	work := w1Work(t)
	parent := filepath.Join(work, "Root")
	_ = os.Mkdir(parent, 0o700)
	pid := idOfPath(t, parent)

	// 같은 이름 경합 — 정확히 하나만 성공, 나머지 EEXIST
	var wg sync.WaitGroup
	res := make(chan string, 8)
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, code := mkdirOwned(parent, pid, "Music_Model")
			res <- code
		}()
	}
	wg.Wait()
	close(res)
	okN, existN := 0, 0
	for c := range res {
		switch c {
		case "":
			okN++
		case CodeEEXIST:
			existN++
		default:
			t.Fatalf("경합 중 다른 코드 %q", c)
		}
	}
	if okN != 1 || existN != 7 {
		t.Fatalf("경합 결과 성공 %d·EEXIST %d", okN, existN)
	}

	// 작업 중 교체 — 생성 직후(핸들 보유 중) 부모·새 폴더 이름 바꾸기는 실패, 요청은 정상 완료
	var renParent, renChild error
	old := afterCreateHook
	afterCreateHook = func() {
		renParent = os.Rename(parent, parent+"-moved")
		renChild = os.Rename(filepath.Join(parent, "Image_Model"), filepath.Join(parent, "Swapped"))
	}
	id, code := mkdirOwned(parent, pid, "Image_Model")
	afterCreateHook = old
	if renParent == nil || renChild == nil {
		t.Fatalf("핸들 보유 중 이름 바꾸기가 성공함: %v %v", renParent, renChild)
	}
	if code != "" || id != idOfPath(t, filepath.Join(parent, "Image_Model")) {
		t.Fatalf("보유 중 교체 시도 뒤 결과: %q %q", id, code)
	}
	if _, err := os.Stat(parent + "-moved"); err == nil {
		t.Fatal("부모가 옮겨짐")
	}
}

func TestMkdirOwnedDeniedAndCaseSensitive(t *testing.T) {
	work := w1Work(t)
	user := os.Getenv("USERNAME")
	denied := filepath.Join(work, "Denied")
	_ = os.Mkdir(denied, 0o700)
	if out, err := exec.Command("icacls.exe", denied, "/deny", user+":(AD)").CombinedOutput(); err != nil {
		t.Skipf("권한 거부 설정 불가: %v %s", err, out)
	}
	pid := idOfPath(t, denied)
	_, code := mkdirOwned(denied, pid, "Image_Model")
	_, _ = exec.Command("icacls.exe", denied, "/remove:d", user).CombinedOutput()
	if code != CodeIO {
		t.Fatalf("권한 거부 부모: %q", code)
	}
	if names(t, denied) != "" {
		t.Fatal("권한 거부인데 생성됨")
	}

	cs := filepath.Join(work, "CaseSens")
	_ = os.Mkdir(cs, 0o700)
	if out, err := exec.Command("fsutil.exe", "file", "setCaseSensitiveInfo", cs, "enable").CombinedOutput(); err != nil {
		t.Logf("대소문자 구분 폴더 설정 불가 — 이 항목 건너뜀: %v %s", err, strings.TrimSpace(string(out)))
		return
	}
	if _, code := mkdirOwned(cs, idOfPath(t, cs), "Image_Model"); code != CodeUnprovable {
		t.Fatalf("대소문자 구분 부모: %q", code)
	}
	if names(t, cs) != "" {
		t.Fatal("대소문자 구분 부모에 생성됨")
	}
	_, _ = exec.Command("fsutil.exe", "file", "setCaseSensitiveInfo", cs, "disable").CombinedOutput()
}
