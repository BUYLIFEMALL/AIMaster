// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build darwin

package main

import (
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// 실제 APFS 시험 — FMS_OWNER_TESTROOT(Mac 로컬 APFS의 고유 임시 폴더, realpath)가 있을 때만.
// 시험 입력은 처음부터 이 폴더 안에서 만들고, 시스템·회원 경로는 조회에 넘기지 않는다.
func darwinRoot(t *testing.T) string {
	root := os.Getenv("FMS_OWNER_TESTROOT")
	if root == "" {
		t.Skip("FMS_OWNER_TESTROOT 없음 — 실제 APFS 시험 건너뜀")
	}
	real, err := filepath.EvalSymlinks(root)
	if err != nil || real != root || !filepath.IsAbs(root) || !strings.Contains(filepath.Base(root), "fms-owner") {
		t.Fatalf("시험 폴더는 이름에 fms-owner가 든 realpath 절대 경로만")
	}
	for _, bad := range []string{"/System", "/Library", "/Applications", "/usr", "/bin", "/sbin"} {
		if root == bad || strings.HasPrefix(root, bad+"/") {
			t.Fatalf("시스템 경로 금지")
		}
	}
	return root
}

func darwinSnap(t *testing.T, dir string) string {
	var rows []string
	_ = filepath.WalkDir(dir, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			t.Fatalf("목록 읽기 실패")
		}
		fi, _ := os.Lstat(p)
		rows = append(rows, p+"|"+fi.Mode().String()+"|"+strconv.FormatInt(fi.Size(), 10)+"|"+fi.ModTime().UTC().Format(time.RFC3339Nano))
		return nil
	})
	sort.Strings(rows)
	return strings.Join(rows, "\n")
}

func TestRealVolumeOnAPFS(t *testing.T) {
	root := darwinRoot(t)
	work, err := os.MkdirTemp(root, "case-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(work)
	models := filepath.Join(work, "Models")
	_ = os.Mkdir(models, 0o700)
	file := filepath.Join(models, "synthetic.bin")
	_ = os.WriteFile(file, []byte("synthetic"), 0o600)
	kr := filepath.Join(work, "모델 폴더")
	_ = os.Mkdir(kr, 0o700)
	linkFile := filepath.Join(work, "link-to-file")
	_ = os.Symlink(file, linkFile)
	linkDir := filepath.Join(work, "link-dir")
	_ = os.Symlink(models, linkDir)
	fifo := filepath.Join(work, "fifo")
	_ = syscall.Mkfifo(fifo, 0o600)
	old := time.Date(2020, 1, 2, 3, 4, 5, 0, time.UTC)
	for _, p := range []string{file, models, kr} {
		_ = os.Chtimes(p, old, old)
	}

	before := darwinSnap(t, work)
	for _, p := range []string{work, models, file, kr} {
		if got := queryVolume(p); got != "" {
			t.Fatalf("로컬 APFS 합성 항목은 지원이어야: %q", got)
		}
	}
	notOK := map[string]string{
		filepath.Join(models, "missing"):           CodeENOENT,
		filepath.Join(models, "missing", "deeper"): CodeENOENT,
		linkFile:                                CodeUnprovable, // 마지막 이름이 링크
		linkDir:                                 CodeUnprovable,
		filepath.Join(linkDir, "synthetic.bin"): CodeUnprovable, // 중간 링크
		fifo:                                    CodeUnprovable, // 폴더·일반 파일 아님
		models + "/":                            CodeUnprovable, // 정리 안 된 경로
		filepath.Join(work, ".", "Models") + "/../Models": CodeUnprovable,
	}
	for p, want := range notOK {
		if got := queryVolume(p); got != want {
			t.Fatalf("성공 금지 항목 → %q, 기대 %q", got, want)
		}
	}
	if got := queryVolume(filepath.Join(file, "under-file")); got == "" {
		t.Fatalf("파일 아래 경로는 지원 판정 금지")
	}
	if darwinSnap(t, work) != before {
		t.Fatalf("조회 뒤 파일 상태가 바뀜")
	}
	out := HandleLine([]byte(`{"id":11,"op":"volumeInfo","args":{"path":`+q(models)+`}}`), queryVolume)
	if string(out) != `{"id":11,"ok":true,"result":{"supported":true}}` {
		t.Fatalf("요청 응답: %s", out)
	}
	out = HandleLine([]byte(`{"id":12,"op":"volumeInfo","args":{"path":`+q(linkDir)+`}}`), queryVolume)
	if string(out) != `{"id":12,"ok":false,"code":"UNPROVABLE"}` {
		t.Fatalf("링크 요청 응답: %s", out)
	}
	if darwinSnap(t, work) != before {
		t.Fatalf("요청 처리 뒤 파일 상태가 바뀜")
	}
}

// 쓰는 쪽 없는 FIFO 조회가 멈추지 않고, 같은 입력 흐름의 다음 요청도 제한 시간 안에 처리되는가.
func TestFIFONonBlocking(t *testing.T) {
	root := darwinRoot(t)
	work, err := os.MkdirTemp(root, "fifo-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(work)
	fifo := filepath.Join(work, "fifo")
	if err := syscall.Mkfifo(fifo, 0o600); err != nil {
		t.Fatal(err)
	}
	models := filepath.Join(work, "Models")
	_ = os.Mkdir(models, 0o700)
	before := darwinSnap(t, work)

	in := `{"id":1,"op":"volumeInfo","args":{"path":` + q(fifo) + `}}` + "\n" +
		`{"id":2,"op":"volumeInfo","args":{"path":` + q(models) + `}}` + "\n"
	done := make(chan string, 1)
	start := time.Now()
	go func() {
		var out strings.Builder
		_ = Serve(strings.NewReader(in), &out, queryVolume)
		done <- out.String()
	}()
	select {
	case got := <-done:
		want := `{"id":1,"ok":false,"code":"UNPROVABLE"}` + "\n" + `{"id":2,"ok":true,"result":{"supported":true}}` + "\n"
		if got != want {
			t.Fatalf("응답: %q", got)
		}
		if d := time.Since(start); d > time.Second {
			t.Fatalf("너무 오래 걸림: %v", d)
		}
	case <-time.After(3 * time.Second):
		t.Fatalf("FIFO 조회가 3초 안에 끝나지 않음")
	}
	if darwinSnap(t, work) != before {
		t.Fatalf("조회 뒤 파일 상태가 바뀜")
	}
}
