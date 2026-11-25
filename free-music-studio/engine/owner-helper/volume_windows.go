// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"errors"
	"strings"
	"syscall"
	"unsafe"
)

var (
	kernel32                      = syscall.NewLazyDLL("kernel32.dll")
	procGetVolumeInformationByHdl = kernel32.NewProc("GetVolumeInformationByHandleW")
	procGetFinalPathNameByHandle  = kernel32.NewProc("GetFinalPathNameByHandleW")
	procGetDriveTypeW             = kernel32.NewProc("GetDriveTypeW")
)

const (
	fileShareDelete          = 0x00000004
	fileFlagBackupSemantics  = 0x02000000
	fileFlagOpenReparsePoint = 0x00200000
	volumeNameGUID           = 0x1
)

// queryVolume — 읽기 전용. 접근 권한 0으로 열어(내용·시각 변경 없음) 그 핸들의 볼륨을 판정한다.
// 링크는 따라가지 않고(이름이 실제로 놓인 볼륨), 드라이브 종류도 경로 문자열이 아니라 같은 핸들의 볼륨 GUID 뿌리로 확인한다.
func queryVolume(path string) string {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return CodeIO
	}
	h, err := syscall.CreateFile(p, 0,
		syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE|fileShareDelete,
		nil, syscall.OPEN_EXISTING, fileFlagBackupSemantics|fileFlagOpenReparsePoint, 0)
	if err != nil {
		if errors.Is(err, syscall.ERROR_FILE_NOT_FOUND) || errors.Is(err, syscall.ERROR_PATH_NOT_FOUND) {
			return CodeENOENT
		}
		return CodeIO
	}
	defer syscall.CloseHandle(h)
	return volumeOfHandle(h)
}

// volumeOfHandle — 열린 핸들의 볼륨 판정(R0 queryVolume·W1 mkdirOwned 공용). "" = 지원.
func volumeOfHandle(h syscall.Handle) string {
	// 파일 시스템 이름
	fsBuf := make([]uint16, 64)
	r, _, _ := procGetVolumeInformationByHdl.Call(uintptr(h), 0, 0, 0, 0, 0,
		uintptr(unsafe.Pointer(&fsBuf[0])), uintptr(len(fsBuf)))
	if r == 0 {
		return CodeIO
	}
	fsName := syscall.UTF16ToString(fsBuf)

	// 같은 핸들의 볼륨 GUID 경로 → 뿌리(\\?\Volume{...}\)로 드라이브 종류. 네트워크 등은 여기서 실패 → 불명(IO)
	buf := make([]uint16, 1024)
	n, _, _ := procGetFinalPathNameByHandle.Call(uintptr(h), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), volumeNameGUID)
	if n == 0 || int(n) >= len(buf) {
		return CodeIO
	}
	full := syscall.UTF16ToString(buf[:n])
	const pre = `\\?\Volume{`
	if !strings.HasPrefix(full, pre) {
		return CodeIO
	}
	end := strings.Index(full, `}\`)
	if end < 0 {
		return CodeIO
	}
	root, err := syscall.UTF16PtrFromString(full[:end+2])
	if err != nil {
		return CodeIO
	}
	dt, _, _ := procGetDriveTypeW.Call(uintptr(unsafe.Pointer(root)))
	return classifyWindows(uint32(dt), fsName)
}
