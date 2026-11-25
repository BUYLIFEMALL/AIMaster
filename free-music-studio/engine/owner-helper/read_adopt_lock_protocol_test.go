// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"strings"
	"testing"
)

func TestReadAdoptLockProtocol(t *testing.T) {
	target := absSample()
	prev := readAdoptLockImpl
	t.Cleanup(func() { readAdoptLockImpl = prev })
	calls := 0
	lockID, jobID, code := "1:3", "Job_4", ""
	readAdoptLockImpl = func(dir, id string) (string, string, string) {
		calls++
		if dir != target || id != "1:2" {
			t.Fatal("예상과 다른 잠금 읽기 인자")
		}
		return lockID, jobID, code
	}
	request := `{"id":4,"op":"readAdoptLock","args":{"target":` + q(target) + `,"targetId":"1:2"}}`
	read := func(line string) string { return string(HandleLine([]byte(line), nil)) }
	if got := read(request); got != `{"id":4,"ok":true,"result":{"lockId":"1:3","jobId":"Job_4"}}` {
		t.Fatalf("잠금 읽기 성공 응답: %s", got)
	}
	for _, c := range []string{CodeENOENT, CodeOwnerMismatch, CodeUnprovable, CodeUnsupported, CodeBadArgs, CodeIO, CodeEEXIST, "RAW"} {
		code = c
		want := c
		if c == CodeEEXIST || c == "RAW" {
			want = CodeIO
		}
		if got := read(request); got != `{"id":4,"ok":false,"code":`+q(want)+`}` {
			t.Fatalf("잠금 읽기 실패 응답: %s", got)
		}
	}
	code = ""
	for _, pair := range [][2]string{{"1:0", "Job"}, {"01:2", "Job"}, {"1:2", ""}, {"1:2", "Job\n"}, {"1:2", strings.Repeat("a", 65)}} {
		lockID, jobID = pair[0], pair[1]
		if got := read(request); got != `{"id":4,"ok":false,"code":"IO"}` {
			t.Fatalf("잘못된 읽기 성공 응답: %s", got)
		}
	}
	before := calls
	if before != 14 {
		t.Fatalf("유효 요청당 읽기 한 번: %d", before)
	}
	for _, line := range []string{
		strings.Replace(request, q(target), q("relative"), 1),
		strings.Replace(request, "1:2", "1:0", 1),
		strings.Replace(request, "1:2", "1:18446744073709551616", 1),
		strings.TrimSuffix(request, "}}") + `,"name":".aimaster-adopt.lock"}}`,
		strings.TrimSuffix(request, "}}") + `,"jobId":"Job_4"}}`,
		strings.TrimSuffix(request, "}}") + `,"target\u0049d":"2:3"}}`,
		request + " trailing",
	} {
		if got := decode(t, HandleLine([]byte(line), nil)); got["ok"] != false || got["code"] != CodeBadArgs {
			t.Fatalf("잘못된 읽기 요청 수락: %q → %v", line, got)
		}
	}
	if calls != before {
		t.Fatal("잘못된 잠금 요청에서 읽기 함수 호출")
	}
}
