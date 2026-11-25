// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"strings"
	"testing"
)

func TestOpenOwnedProtocol(t *testing.T) {
	path := absSample()
	old := openOwnedImpl
	t.Cleanup(func() { openOwnedImpl = old })
	calls := 0
	result := ""
	job := "A" + strings.Repeat("_-0", 21)
	openOwnedImpl = func(target, targetID, jobID string) string {
		calls++
		if target != path || targetID != "1:2" || jobID != job {
			t.Fatalf("예상과 다른 표식 인자: %q %q %q", target, targetID, jobID)
		}
		return result
	}
	request := `{"id":4,"op":"openOwned","args":{"target":` + q(path) + `,"targetId":"1:2","jobId":` + q(job) + `}}`
	if got := string(HandleLine([]byte(request), nil)); got != `{"id":4,"ok":true,"result":{"written":true}}` {
		t.Fatalf("성공 응답: %s", got)
	}
	for _, code := range []string{CodeBadArgs, CodeENOENT, CodeOwnerMismatch, CodeUnsupported, CodeUnprovable, CodeEEXIST, CodeIO, "원문 오류"} {
		result = code
		want := code
		if code == "원문 오류" {
			want = CodeIO
		}
		if got := string(HandleLine([]byte(request), nil)); got != `{"id":4,"ok":false,"code":`+q(want)+`}` {
			t.Fatalf("실패 응답: %s", got)
		}
	}
	if calls != 9 {
		t.Fatalf("요청당 한 번: %d", calls)
	}
	bad := []string{
		strings.Replace(request, q(path), q("relative"), 1),
		strings.Replace(request, "1:2", "1:0", 1),
		strings.Replace(request, "1:2", "1:18446744073709551616", 1),
		strings.Replace(request, q(job), "null", 1),
		strings.Replace(request, q(job), "12", 1),
		strings.TrimSuffix(request, "}}") + `,"name":".aimaster-move-other"}}`,
		strings.TrimSuffix(request, "}}") + `,"body":"different"}}`,
		strings.TrimSuffix(request, "}}") + `,"job\u0049d":"other"}}`,
		`{"id":4,"op":"openOwned"}`,
		request + " trailing",
		strings.Replace(request, q(job), "\""+string([]byte{0xff})+"\"", 1),
	}
	for _, invalid := range []string{"", "_leading", "-leading", "a/b", "a\\b", "a:b", "a.b", "a b", "a\x00b", "job\n", "é", strings.Repeat("a", 65)} {
		bad = append(bad, strings.Replace(request, q(job), q(invalid), 1))
	}
	for _, line := range bad {
		if got := decode(t, HandleLine([]byte(line), nil)); got["ok"] != false || got["code"] != CodeBadArgs {
			t.Fatalf("잘못된 표식 요청 수락: %q → %v", line, got)
		}
	}
	if calls != 9 {
		t.Fatalf("잘못된 요청이 쓰기 함수 호출: %d", calls)
	}
}
