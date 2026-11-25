// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build !windows

package main

// POSIX 쓰기는 「확인한 원래 항목에 묶는 증거」가 생기기 전까지 입증 불가(16-11) — 쓰기 0.
func mkdirOwned(parent, parentID, name string) (string, string) { return "", CodeUnprovable }
func openOwned(target, targetID, jobID string) string           { return CodeUnprovable }
func createAdoptLock(target, targetID, jobID string) (string, string) {
	return "", CodeUnprovable
}
func readAdoptLock(target, targetID string) (string, string, string) {
	return "", "", CodeUnprovable
}
func listTargetChildren(target, targetID string) ([]targetChild, string) {
	return nil, CodeUnprovable
}
