// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import "syscall"

const (
	fileAddFile            = 0x0002
	ntFileNonDirectoryFile = 0x00000040
	markerPrefix           = ".aimaster-move-"
)

// 실제 합성 파일을 남긴 채 짧은 쓰기·동기화·닫기 실패를 시험할 수 있다.
var (
	writeMarker = syscall.WriteFile
	flushMarker = syscall.FlushFileBuffers
	closeMarker = syscall.CloseHandle
)

// openOwned — 검증한 대상 핸들 기준으로 새 표식 하나를 배타 생성하고,
// 그 표식 핸들로 전체 쓰기·동기화·닫기를 완료한다. 응답에 핸들을 넘기지 않는다.
func openOwned(target, targetID, jobID string) string {
	return writeOwnedFile(target, targetID, markerPrefix+jobID, jobID, syscall.GENERIC_WRITE, nil)
}

// writeOwnedFile은 검증한 폴더 핸들을 파일을 닫기 전까지 유지한다.
// inspect가 필요하면 쓰기·동기화 뒤 생성 때 받은 같은 핸들을 확인한다.
func writeOwnedFile(target, targetID, name, body string, access uint32, inspect func(syscall.Handle) bool) string {
	dir, code := openVerifiedDirectory(target, targetID, fileAddFile)
	if code != "" {
		return code
	}
	defer syscall.CloseHandle(dir)

	file, disposition, code := createOwnedChild(dir, name, access, 0, ntFileNonDirectoryFile)
	if code != "" {
		return code
	}
	if disposition != ntFileCreated {
		_ = closeMarker(file)
		return CodeIO
	}
	afterCreateHook()

	verified := writeAndFlushMarker(file, []byte(body)) && (inspect == nil || inspect(file))
	if err := closeMarker(file); err != nil || !verified {
		// 실패하면 이미 만들어진 파일은 확인용으로 보존한다.
		return CodeIO
	}
	return ""
}

func writeAndFlushMarker(marker syscall.Handle, body []byte) bool {
	var n uint32
	if err := writeMarker(marker, body, &n, nil); err != nil || int(n) != len(body) {
		return false
	}
	return flushMarker(marker) == nil
}
