// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestListTargetChildrenProtocol(t *testing.T) {
	target := absSample()
	prev := listTargetChildrenImpl
	t.Cleanup(func() { listTargetChildrenImpl = prev })
	calls := 0
	entries, code := []targetChild{}, ""
	listTargetChildrenImpl = func(gotTarget, gotID string) ([]targetChild, string) {
		calls++
		if gotTarget != target || gotID != "1:2" {
			t.Fatal("예상과 다른 대상 관측 인자")
		}
		return entries, code
	}
	req := `{"id":4,"op":"listTargetChildren","args":{"target":` + q(target) + `,"targetId":"1:2"}}`
	call := func() string { return string(HandleLine([]byte(req), nil)) }
	if got := call(); got != `{"id":4,"ok":true,"result":{"entries":[]}}` {
		t.Fatalf("검증된 빈 목록: %s", got)
	}
	entries = []targetChild{{"one", "file", "1:3"}, {"한글", "directory", "1:4"}}
	if got := call(); got != `{"id":4,"ok":true,"result":{"entries":[{"name":"one","kind":"file","id":"1:3"},{"name":"한글","kind":"directory","id":"1:4"}]}}` {
		t.Fatalf("관측 응답: %s", got)
	}
	for _, c := range []string{CodeOwnerMismatch, CodeUnsupported, CodeUnprovable, CodeBadArgs, CodeIO, CodeENOENT, "RAW"} {
		code = c
		want := c
		if c == "RAW" || c == CodeENOENT {
			want = CodeIO
		}
		if got := call(); got != `{"id":4,"ok":false,"code":`+q(want)+`}` {
			t.Fatalf("관측 실패 응답: %s", got)
		}
	}
	code = ""
	valid := targetChild{"one", "file", "1:3"}
	invalid := [][]targetChild{
		nil, {valid, {"ONE", "file", "1:4"}}, {valid, {"two", "file", "1:3"}},
		{{"one", "link", "1:3"}}, {{"one", "directory", "1:0"}}, {{"one", "file", "2:3"}},
	}
	for _, name := range []string{"", ".", "..", "dir\\file", "file/child", "C:stream", "foo.", "foo ", "X\x00", "A\u202e", "nul.txt", "COM1 .log", strings.Repeat("가", 43)} {
		invalid = append(invalid, []targetChild{{name, "file", "1:3"}})
	}
	for _, entries = range invalid {
		if got := call(); got != `{"id":4,"ok":false,"code":"UNPROVABLE"}` {
			t.Fatalf("불확실한 목록 수락: %s", got)
		}
	}
	atLimit := make([]targetChild, maxTargetChildren)
	for i := range atLimit {
		atLimit[i] = targetChild{fmt.Sprintf("%02d-%s", i, strings.Repeat("x", 125)), "file", fmt.Sprintf("1:%d", i+3)}
	}
	entries = atLimit
	if got := call(); !strings.Contains(got, `"ok":true`) || len(got)+1 > 4096 {
		t.Fatalf("24개 응답 길이: %d", len(got)+1)
	}
	entries = append(atLimit, targetChild{"overflow", "file", "1:800"})
	if got := call(); got != `{"id":4,"ok":false,"code":"UNPROVABLE"}` {
		t.Fatalf("항목 초과 수락: %s", got)
	}
	entries = atLimit
	// 이름별로 128바이트여도 JSON 이스케이프 결과가 응답 한도를 넘을 수 있다.
	for i := range entries {
		entries[i].Name = strings.ReplaceAll(entries[i].Name, "x", "&")
	}
	if got := call(); got != `{"id":4,"ok":false,"code":"UNPROVABLE"}` {
		t.Fatalf("응답 바이트 초과 수락: %d", len(got)+1)
	}
	before := calls
	for _, line := range []string{
		strings.Replace(req, q(target), q("relative"), 1),
		strings.Replace(req, "1:2", "1:0", 1),
		strings.TrimSuffix(req, "}}") + `,"name":"child"}}`,
		strings.TrimSuffix(req, "}}") + `,"recursive":true}}`,
		req + " trailing",
	} {
		if got := decode(t, HandleLine([]byte(line), nil)); got["ok"] != false || got["code"] != CodeBadArgs {
			t.Fatalf("잘못된 입력 수락: %v", got)
		}
	}
	if calls != before {
		t.Fatal("잘못된 입력에서 대상 관측 호출")
	}
}
