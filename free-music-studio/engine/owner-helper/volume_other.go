// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build !windows

package main

// R0는 Windows만. POSIX(macOS APFS) 판정은 구현 범위가 정해진 뒤 — 그 전까지는 입증 불가로 쓰기 0.
func queryVolume(path string) string { return CodeUnprovable }
