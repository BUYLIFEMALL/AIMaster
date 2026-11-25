// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"testing"
	"time"
)

// 실제 볼륨 시험 — FMS_OWNER_TESTROOT(메인 PC D: NTFS의 고유 임시 폴더)가 있을 때만.
// 합성 자료만 만들고, 조회 전후 파일 상태(목록·크기·수정 시각)가 같아야 한다.
func testRoot(t *testing.T) string {
	root := os.Getenv("FMS_OWNER_TESTROOT")
	if root == "" {
		t.Skip("FMS_OWNER_TESTROOT 없음 — 실제 볼륨 시험 건너뜀")
	}
	if !filepath.IsAbs(root) || !strings.HasPrefix(strings.ToUpper(root), `D:\`) {
		t.Fatalf("시험 폴더는 D: 절대 경로만")
	}
	return root
}

type snap map[string]string

func snapshot(t *testing.T, dir string) snap {
	s := snap{}
	_ = filepath.WalkDir(dir, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			t.Fatalf("목록 읽기 실패")
		}
		fi, _ := os.Lstat(p)
		s[p] = fi.Mode().String() + "|" + itoa(fi.Size()) + "|" + fi.ModTime().UTC().Format(time.RFC3339Nano)
		return nil
	})
	return s
}

func itoa(n int64) string { return strconv.FormatInt(n, 10) }

func same(a, b snap) bool {
	if len(a) != len(b) {
		return false
	}
	ka := make([]string, 0, len(a))
	for k := range a {
		ka = append(ka, k)
	}
	sort.Strings(ka)
	for _, k := range ka {
		if a[k] != b[k] {
			return false
		}
	}
	return true
}

func TestRealVolumeOnD(t *testing.T) {
	root := testRoot(t)
	work, err := os.MkdirTemp(root, "case-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(work)
	models := filepath.Join(work, "Models")
	if err := os.Mkdir(models, 0o700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(models, "synthetic.bin")
	if err := os.WriteFile(file, []byte("synthetic"), 0o600); err != nil {
		t.Fatal(err)
	}
	old := time.Date(2020, 1, 2, 3, 4, 5, 0, time.UTC)
	_ = os.Chtimes(file, old, old)
	_ = os.Chtimes(models, old, old)

	before := snapshot(t, work)
	for _, p := range []string{work, models, file} {
		if got := queryVolume(p); got != "" {
			t.Fatalf("D: NTFS 고정 디스크는 지원이어야: %q", got)
		}
	}
	if got := queryVolume(filepath.Join(models, "missing")); got != CodeENOENT {
		t.Fatalf("없는 이름 → ENOENT: %q", got)
	}
	if got := queryVolume(filepath.Join(models, "missing", "deeper")); got != CodeENOENT {
		t.Fatalf("없는 상위 → ENOENT: %q", got)
	}
	if got := queryVolume(filepath.Join(file, "under-file")); got == "" {
		t.Fatalf("파일 아래 경로는 지원 판정 금지")
	}
	after := snapshot(t, work)
	if !same(before, after) {
		t.Fatalf("조회 뒤 파일 상태가 바뀜")
	}
	// 요청 줄로도 같은 결과, 응답에 경로 노출 0
	out := HandleLine([]byte(`{"id":11,"op":"volumeInfo","args":{"path":`+q(models)+`}}`), queryVolume)
	if string(out) != `{"id":11,"ok":true,"result":{"supported":true}}` {
		t.Fatalf("요청 응답: %s", out)
	}
	if !same(before, snapshot(t, work)) {
		t.Fatalf("요청 처리 뒤 파일 상태가 바뀜")
	}
}
