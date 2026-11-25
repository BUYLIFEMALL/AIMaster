// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build !windows && !darwin

package main

// Windows·macOS 밖(리눅스 등)은 판정 범위가 없다 — 입증 불가로 쓰기 0.
func queryVolume(path string) string { return CodeUnprovable }
