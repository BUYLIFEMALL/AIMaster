// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import "strings"

// Windows GetDriveTypeW 값
const (
	driveUnknown   = 0
	driveNoRootDir = 1
	driveRemovable = 2
	driveFixed     = 3
	driveRemote    = 4
	driveCDROM     = 5
	driveRAMDisk   = 6
)

// macOS <sys/mount.h> 값(표준 syscall 패키지에 상수 없음)
const (
	darwinMntRdonly = 0x00000001
	darwinMntLocal  = 0x00001000
)

// classifyDarwin — 같은 열린 핸들의 fstatfs 결과로 지원 여부(16-16).
// 로컬·쓰기 가능 APFS만 지원(""), 그 밖(HFS+·SMB·AFP·NFS·FUSE·읽기 전용 등)은 UNSUPPORTED_VOLUME.
func classifyDarwin(fsType string, flags uint32) string {
	if fsType != "apfs" || flags&darwinMntLocal == 0 || flags&darwinMntRdonly != 0 {
		return CodeUnsupported
	}
	return ""
}

// darwinSyncedPath — 클라우드 동기화(파일 제공자·iCloud) 폴더 안인가. APFS 위라도 제공자가 파일을 바꾸므로 지원 밖.
func darwinSyncedPath(p string) bool {
	l := strings.ToLower(p) + "/"
	return strings.Contains(l, "/library/cloudstorage/") || strings.Contains(l, "/library/mobile documents/")
}

// classifyWindows — 드라이브 종류와 파일 시스템 이름으로 지원 여부(16-16).
// 로컬 고정 디스크의 NTFS·ReFS만 지원(""), 종류를 모르면 IO, 그 밖은 UNSUPPORTED_VOLUME.
func classifyWindows(driveType uint32, fsName string) string {
	switch driveType {
	case driveUnknown, driveNoRootDir:
		return CodeIO
	case driveFixed:
		if strings.EqualFold(fsName, "NTFS") || strings.EqualFold(fsName, "ReFS") {
			return ""
		}
		return CodeUnsupported
	default: // 이동식·네트워크·광학·RAM 디스크·모르는 새 값
		return CodeUnsupported
	}
}
