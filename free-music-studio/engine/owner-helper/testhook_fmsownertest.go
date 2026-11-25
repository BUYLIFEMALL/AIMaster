// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"os"
	"strconv"
	"strings"
	"time"
)

// 시험 전용(빌드 태그 fmsownertest) — 제품 빌드에는 들어가지 않는다.
// 실행 파일 옆 「<실행 파일>.delay-ms」 파일에 적힌 밀리초만큼 생성 직후 기다린다(동시 교체·중단 재현용).
func init() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	b, err := os.ReadFile(exe + ".delay-ms")
	if err != nil {
		return
	}
	ms, err := strconv.Atoi(strings.TrimSpace(string(b)))
	if err != nil || ms <= 0 || ms > 60000 {
		return
	}
	afterCreateHook = func() { time.Sleep(time.Duration(ms) * time.Millisecond) }
}
