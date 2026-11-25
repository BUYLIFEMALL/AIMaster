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
