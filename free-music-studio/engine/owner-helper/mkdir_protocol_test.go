// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"strings"
	"testing"
)

func withMkdir(t *testing.T, f MkdirFunc) *int {
	n := 0
	old := mkdirImpl
	mkdirImpl = func(p, id, name string) (string, string) { n++; return f(p, id, name) }
	t.Cleanup(func() { mkdirImpl = old })
	return &n
}

func mkLine(parent, pid, name string) string {
	return `{"id":4,"op":"mkdirOwned","args":{"parent":` + q(parent) + `,"parentId":` + q(pid) + `,"name":` + q(name) + `}}`
}

func TestMkdirProtocolShapes(t *testing.T) {
	n := withMkdir(t, func(p, id, name string) (string, string) { return "3663679476:10414574138328951", "" })
	out := string(HandleLine([]byte(mkLine(absSample(), "1:2", "Image_Model")), (&call{}).vol("")))
	if out != `{"id":4,"ok":true,"result":{"id":"3663679476:10414574138328951"}}` || *n != 1 {
		t.Fatalf("성공 응답: %s", out)
	}
	if strings.Contains(out, "fms-sample") {
		t.Fatal("경로 노출")
	}
	for in, want := range map[string]string{CodeENOENT: CodeENOENT, CodeOwnerMismatch: CodeOwnerMismatch, CodeUnsupported: CodeUnsupported, CodeUnprovable: CodeUnprovable, CodeEEXIST: CodeEEXIST, CodeBadArgs: CodeBadArgs, CodeIO: CodeIO, "WEIRD": CodeIO} {
		c := in
		withMkdir(t, func(p, id, name string) (string, string) { return "", c })
		out := string(HandleLine([]byte(mkLine(absSample(), "1:2", "Music_Model")), (&call{}).vol("")))
		if out != `{"id":4,"ok":false,"code":"`+want+`"}` {
			t.Fatalf("%s → %s", in, out)
		}
	}
	// 구현이 형식이 틀린 정체성을 돌려주면 IO
	for _, bad := range []string{"", "1", "a:b", "01:2", "1:2:3", "4294967296:1"} {
		b := bad
		withMkdir(t, func(p, id, name string) (string, string) { return b, "" })
		if out := string(HandleLine([]byte(mkLine(absSample(), "1:2", "Image_Model")), (&call{}).vol(""))); out != `{"id":4,"ok":false,"code":"IO"}` {
			t.Fatalf("틀린 정체성 %q → %s", b, out)
		}
	}
}

func TestMkdirProtocolBadArgs(t *testing.T) {
	n := withMkdir(t, func(p, id, name string) (string, string) { return "1:2", "" })
	p := q(absSample())
	bad := []string{
		`{"id":4,"op":"mkdirOwned"}`,
		`{"id":4,"op":"mkdirOwned","args":{}}`,
		`{"id":4,"op":"mkdirOwned","args":{"parent":` + p + `,"parentId":"1:2"}}`,
		`{"id":4,"op":"mkdirOwned","args":{"parent":` + p + `,"parentId":"1:2","name":"Image_Model","x":1}}`,
		`{"id":4,"op":"mkdirOwned","args":{"parent":` + p + `,"parentId":"1:2","name":"Image_Model","name":"Image_Model"}}`,
		`{"id":4,"op":"mkdirOwned","args":{"parent":` + p + `,"parentId":12,"name":"Image_Model"}}`,
		mkLine("relative", "1:2", "Image_Model"),
		mkLine(absSample(), "", "Image_Model"),
		mkLine(absSample(), "1", "Image_Model"),
		mkLine(absSample(), "01:2", "Image_Model"),
		mkLine(absSample(), "1:02", "Image_Model"),
		mkLine(absSample(), "-1:2", "Image_Model"),
		mkLine(absSample(), "4294967296:2", "Image_Model"),
		mkLine(absSample(), "1:18446744073709551616", "Image_Model"),
		mkLine(absSample(), "1:2", "image_model"),
		mkLine(absSample(), "1:2", "Image_Model "),
		mkLine(absSample(), "1:2", "Image_Models"),
		mkLine(absSample(), "1:2", "ImageModels"),
		mkLine(absSample(), "1:2", "..\\Image_Model"),
		mkLine(absSample(), "1:2", "Image_Model:x"),
		mkLine(absSample(), "1:2", "CON"),
		mkLine(absSample(), "1:2", ""),
	}
	for _, l := range bad {
		if out := string(HandleLine([]byte(l), (&call{}).vol(""))); out != `{"id":4,"ok":false,"code":"BAD_ARGS"}` {
			t.Fatalf("%s → %s", l, out)
		}
	}
	if *n != 0 {
		t.Fatalf("잘못된 요청에서 생성 호출 %d", *n)
	}
	// 최대 경계 정체성은 허용
	if out := string(HandleLine([]byte(mkLine(absSample(), "4294967295:18446744073709551615", "Music_Model")), (&call{}).vol(""))); !strings.Contains(out, `"ok":true`) {
		t.Fatalf("최대 정체성: %s", out)
	}
}
