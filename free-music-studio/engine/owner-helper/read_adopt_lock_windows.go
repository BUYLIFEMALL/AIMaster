// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"errors"
	"path/filepath"
	"strings"
	"syscall"
)

const (
	fileReadData             = 0x0001
	ntFileOpen               = 1
	ntFileOpened             = 1
	statusNoSuchFile         = 0xC000000F
	statusObjectNameNotFound = 0xC0000034
	maxAdoptJobBytes         = 64
)

// 시험에서 같은 핸들의 짧은 읽기와 공유 차단을 관측한다.
var readAdoptBytes = syscall.ReadFile

func readAdoptLock(target, targetID string) (string, string, string) {
	dir, code := openVerifiedDirectory(target, targetID, 0)
	if code == CodeENOENT {
		// 검증에 실패한 대상은 「잠금 없음」으로 처리하지 않는다.
		return "", "", CodeOwnerMismatch
	}
	if code != "" {
		return "", "", code
	}
	defer syscall.CloseHandle(dir)

	lock, information, status, code := openRelativeChild(dir, adoptLockName, fileReadData|fileReadAttributes,
		syscall.FILE_SHARE_READ, ntFileNonDirectoryFile, ntFileOpen)
	if code != "" {
		return "", "", code
	}
	switch status {
	case statusObjectNameNotFound, statusNoSuchFile:
		return "", "", CodeENOENT
	case 0:
	default:
		return "", "", CodeIO
	}
	if information != ntFileOpened {
		_ = syscall.CloseHandle(lock)
		return "", "", CodeIO
	}

	lockID, jobID := inspectAdoptLock(lock, target)
	if syscall.CloseHandle(lock) != nil || lockID == "" {
		return "", "", CodeIO
	}
	return lockID, jobID, ""
}

func inspectAdoptLock(lock syscall.Handle, target string) (string, string) {
	kind, err := syscall.GetFileType(lock)
	if err != nil || kind != syscall.FILE_TYPE_DISK {
		return "", ""
	}
	id, attrs, ok := handleID(lock)
	if !ok || attrs&(fileAttributeDirectory|fileAttributeReparse) != 0 || !validNonzeroID(id) {
		return "", ""
	}
	path := finalDOSPath(lock)
	if filepath.Base(path) != adoptLockName || !strings.EqualFold(filepath.Dir(path), target) {
		return "", ""
	}
	jobID := readAdoptJobID(lock)
	if !jobIDPattern.MatchString(jobID) {
		return "", ""
	}
	return id, jobID
}

func readAdoptJobID(lock syscall.Handle) string {
	var buf [maxAdoptJobBytes + 1]byte
	used := 0
	for used < len(buf) {
		var n uint32
		err := readAdoptBytes(lock, buf[used:], &n, nil)
		eof := errors.Is(err, syscall.ERROR_HANDLE_EOF)
		if n > uint32(len(buf)-used) || (err != nil && !eof) {
			return ""
		}
		used += int(n)
		if used > maxAdoptJobBytes {
			return ""
		}
		if n == 0 || eof {
			// EOF와 같은 핸들의 파일 길이를 함께 확인해 잘린 읽기를 거절한다.
			var info syscall.ByHandleFileInformation
			if syscall.GetFileInformationByHandle(lock, &info) != nil || info.FileSizeHigh != 0 || info.FileSizeLow != uint32(used) {
				return ""
			}
			return string(buf[:used])
		}
	}
	return ""
}
