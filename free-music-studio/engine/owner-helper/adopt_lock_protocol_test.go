// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"strings"
	"testing"
)

func TestCreateAdoptLockProtocol(t *testing.T) {
	target := absSample()
	job := "A" + strings.Repeat("_-0", 21)
	prev := createAdoptLockImpl
	t.Cleanup(func() { createAdoptLockImpl = prev })
	calls := 0
	lockID, code := "1:3", ""
	createAdoptLockImpl = func(dir, id, gotJob string) (string, string) {
		calls++
		if dir != target || id != "1:2" || gotJob != job {
			t.Fatal("예상과 다른 잠금 인자")
		}
		return lockID, code
	}
	request := `{"id":4,"op":"createAdoptLock","args":{"target":` + q(target) + `,"targetId":"1:2","jobId":` + q(job) + `}}`
	read := func(line string) string { return string(HandleLine([]byte(line), nil)) }
	if got := read(request); got != `{"id":4,"ok":true,"result":{"lockId":"1:3"}}` {
		t.Fatalf("잠금 성공 응답: %s", got)
	}
	for _, failCode := range []string{CodeBadArgs, CodeENOENT, CodeOwnerMismatch, CodeUnsupported, CodeUnprovable, CodeEEXIST, CodeIO, "RAW"} {
		code = failCode
		want := failCode
		if code == "RAW" {
			want = CodeIO
		}
		if got := read(request); got != `{"id":4,"ok":false,"code":`+q(want)+`}` {
			t.Fatalf("잠금 실패 응답: %s", got)
		}
	}
	code = ""
	for _, lockID = range []string{"", "1:0", "01:2", "4294967296:2", "1:18446744073709551616"} {
		if got := read(request); got != `{"id":4,"ok":false,"code":"IO"}` {
			t.Fatalf("불명 잠금 ID 수락: %s", got)
		}
	}
	before := calls
	if before != 14 {
		t.Fatalf("유효한 요청당 호출 한 번: %d", before)
	}
	bad := []string{
		strings.Replace(request, q(target), q("relative"), 1),
		strings.Replace(request, "1:2", "1:0", 1),
		strings.Replace(request, "1:2", "1:18446744073709551616", 1),
		strings.Replace(request, q(job), "null", 1),
		strings.TrimSuffix(request, "}}") + `,"name":"other"}}`,
		strings.TrimSuffix(request, "}}") + `,"body":"other"}}`,
		strings.TrimSuffix(request, "}}") + `,"job\u0049d":"other"}}`,
		request + " trailing",
	}
	for _, invalid := range []string{"", "_leading", "-leading", "a/b", "a\\b", "a:b", "a.b", "a b", "a\x00b", "job\n", "é", strings.Repeat("a", 65)} {
		bad = append(bad, strings.Replace(request, q(job), q(invalid), 1))
	}
	for _, line := range bad {
		if got := decode(t, HandleLine([]byte(line), nil)); got["ok"] != false || got["code"] != CodeBadArgs {
			t.Fatalf("잘못된 잠금 요청 수락: %q → %v", line, got)
		}
	}
	if calls != before {
		t.Fatal("잘못된 잠금 요청에서 쓰기 함수 호출")
	}
}
