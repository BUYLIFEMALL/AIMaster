// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"encoding/binary"
	"errors"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

const (
	classIDExtdDirectory        = 19
	classIDExtdDirectoryRestart = 20
	extdDirNameOffset           = 88                                             // Windows SDK FILE_ID_EXTD_DIR_INFO.FileName
	unsupportedChildAttributes  = fileAttributeReparse | 0x40 | 0x1000 | 0x10000 // device, offline, virtual
)

// 위임된 시험에서 첫 열거와 확인 사이에 합성 자료를 바꿀 수 있다.
var observeTargetChildren = scanTargetChildren

// listTargetChildren은 검증한 디렉터리의 직계 관측이다. 이름 공간의 원자적 스냅숏은 아니다.
func listTargetChildren(target, targetID string) (items []targetChild, code string) {
	dir, code := openVerifiedDirectory(target, targetID, 0)
	if code == CodeENOENT {
		return nil, CodeOwnerMismatch
	}
	if code != "" {
		return nil, code
	}
	var held [maxTargetChildren]syscall.Handle
	heldCount := 0
	defer func() {
		for _, h := range held[:heldCount] {
			if syscall.CloseHandle(h) != nil && code == "" {
				items, code = nil, CodeIO
			}
		}
		if syscall.CloseHandle(dir) != nil && code == "" {
			items, code = nil, CodeIO
		}
	}()

	volume := targetID[:strings.IndexByte(targetID, ':')]
	before, code := observeTargetChildren(dir, volume)
	if code != "" {
		return nil, code
	}
	if !validTargetChildren(before, volume) {
		return nil, CodeUnprovable
	}
	for _, item := range before {
		h, ok := openObservedChild(dir, target, item)
		if !ok {
			return nil, CodeUnprovable
		}
		held[heldCount] = h
		heldCount++
	}
	after, code := observeTargetChildren(dir, volume)
	if code != "" {
		return nil, code
	}
	if !slices.Equal(before, after) {
		return nil, CodeUnprovable
	}
	if code := verifyDirectory(dir, target, targetID); code != "" {
		return nil, code
	}
	return before, ""
}

func openObservedChild(dir syscall.Handle, target string, item targetChild) (syscall.Handle, bool) {
	kind := uint32(ntFileNonDirectoryFile)
	if item.Kind == "directory" {
		kind = ntFileDirectoryFile
	}
	// 읽기 접근으로 공유 제한을 적용한다. 이 항목의 내용과 하위 목록에는 접근하지 않는다.
	h, info, status, code := openRelativeChild(dir, item.Name, fileReadData|fileReadAttributes, syscall.FILE_SHARE_READ, kind, ntFileOpen)
	if status != 0 || code != "" {
		return 0, false
	}
	fileType, err := syscall.GetFileType(h)
	id, attrs, ok := handleID(h)
	path := finalDOSPath(h)
	if info != ntFileOpened || err != nil || fileType != syscall.FILE_TYPE_DISK ||
		!ok || id != item.ID || observedChildKind(attrs) != item.Kind ||
		filepath.Base(path) != item.Name || !strings.EqualFold(filepath.Dir(path), target) {
		_ = syscall.CloseHandle(h)
		return 0, false
	}
	return h, true
}

func scanTargetChildren(dir syscall.Handle, volume string) ([]targetChild, string) {
	entries := make([]targetChild, 0, maxTargetChildren)
	buf := make([]byte, 4096)
	class := uintptr(classIDExtdDirectoryRestart)
	for query := 0; ; query++ {
		// 최악에는 항목마다 한 번의 조회가 필요하다. "."·".." 및 끝 확인도 허용한다.
		if query > maxTargetChildren+2 {
			return nil, CodeUnprovable
		}
		clear(buf)
		ok, _, err := procGetFileInformationByHandleEx.Call(uintptr(dir), class, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
		if ok == 0 {
			if errors.Is(err, syscall.ERROR_NO_MORE_FILES) ||
				(class == classIDExtdDirectoryRestart && errors.Is(err, syscall.ERROR_FILE_NOT_FOUND)) {
				break
			}
			return nil, CodeIO
		}
		class = classIDExtdDirectory
		var valid bool
		entries, valid = appendChildBatch(entries, buf, volume)
		if !valid {
			return nil, CodeUnprovable
		}
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].Name < entries[j].Name })
	return entries, ""
}

func appendChildBatch(entries []targetChild, buf []byte, volume string) ([]targetChild, bool) {
	for len(buf) >= extdDirNameOffset {
		next := int(binary.LittleEndian.Uint32(buf[0:4]))
		size := len(buf)
		if next != 0 {
			if next < extdDirNameOffset || next > size || next%8 != 0 {
				return nil, false
			}
			size = next
		}
		length := int(binary.LittleEndian.Uint32(buf[60:64]))
		if length <= 0 || length%2 != 0 || length > size-extdDirNameOffset || length > 2*maxTargetChildNameBytes {
			return nil, false
		}
		units := make([]uint16, length/2)
		for i := range units {
			p := extdDirNameOffset + 2*i
			units[i] = binary.LittleEndian.Uint16(buf[p : p+2])
		}
		name := string(utf16.Decode(units))
		if name != "." && name != ".." {
			attrs := binary.LittleEndian.Uint32(buf[56:60])
			low := binary.LittleEndian.Uint64(buf[72:80])
			high := binary.LittleEndian.Uint64(buf[80:88])
			kind := observedChildKind(attrs)
			if len(entries) >= maxTargetChildren || kind == "" || high != 0 || low == 0 ||
				!validTargetChildName(name) || !slices.Equal(units, utf16.Encode([]rune(name))) {
				return nil, false
			}
			entries = append(entries, targetChild{Name: name, Kind: kind, ID: volume + ":" + u64(low)})
		}
		if next == 0 {
			return entries, true
		}
		buf = buf[next:]
	}
	return nil, false
}

func observedChildKind(attrs uint32) string {
	if attrs == 0 || attrs&unsupportedChildAttributes != 0 {
		return ""
	}
	if attrs&fileAttributeDirectory != 0 {
		return "directory"
	}
	return "file"
}
