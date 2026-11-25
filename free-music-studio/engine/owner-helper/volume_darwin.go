// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build darwin

package main

import (
	"errors"
	"path/filepath"
	"syscall"
)

// queryVolume — 읽기 전용(R0-MAC). 이벤트 전용(O_EVTONLY)·링크 안 따라가기(O_NOFOLLOW)로 열어
// 그 핸들의 fstatfs로 볼륨을 판정한다(경로 문자열이 아니라 같은 열린 객체 기준).
// 엔진은 realpath로 정리한 경로를 넘긴다 — 중간에 링크가 끼어 있거나, 이름이 가리키는 대상이 연 핸들과 다르면
// 성공으로 보지 않는다(UNPROVABLE). /tmp → /private/tmp 같은 링크 경로도 그대로 넘기면 UNPROVABLE.
func queryVolume(path string) string {
	if filepath.Clean(path) != path {
		return CodeUnprovable
	}
	if darwinSyncedPath(path) {
		return CodeUnsupported
	}
	// O_NONBLOCK: 쓰는 쪽이 없는 FIFO 등에서 open이 멈추지 않게(Mac msg_7e0affb072e3 실측 4초 넘게 대기, Apple open(2)).
	// O_NOCTTY: 단말 장치를 열어도 제어 단말이 되지 않게. 열린 뒤 종류 검사에서 폴더·일반 파일 밖은 거절.
	fd, err := syscall.Open(path, syscall.O_EVTONLY|syscall.O_NOFOLLOW|syscall.O_CLOEXEC|syscall.O_NONBLOCK|syscall.O_NOCTTY, 0)
	if err != nil {
		switch {
		case errors.Is(err, syscall.ENOENT):
			return CodeENOENT
		case errors.Is(err, syscall.ELOOP):
			return CodeUnprovable // 마지막 이름이 링크
		default: // ENOTDIR(파일 아래 경로)·EACCES 등
			return CodeIO
		}
	}
	defer syscall.Close(fd)

	var st syscall.Stat_t
	if err := syscall.Fstat(fd, &st); err != nil {
		return CodeIO
	}
	if t := st.Mode & syscall.S_IFMT; t != syscall.S_IFDIR && t != syscall.S_IFREG {
		return CodeUnprovable
	}
	// 중간 링크 없음 + 이름으로 다시 본 대상 = 연 핸들
	if !noLinkInParents(path) {
		return CodeUnprovable
	}
	var lst syscall.Stat_t
	if err := syscall.Lstat(path, &lst); err != nil {
		return CodeIO
	}
	if lst.Dev != st.Dev || lst.Ino != st.Ino {
		return CodeUnprovable
	}

	var fs syscall.Statfs_t
	if err := syscall.Fstatfs(fd, &fs); err != nil {
		return CodeIO
	}
	b := make([]byte, 0, len(fs.Fstypename))
	for _, c := range fs.Fstypename {
		if c == 0 {
			break
		}
		b = append(b, byte(c))
	}
	return classifyDarwin(string(b), fs.Flags)
}

// noLinkInParents — 뿌리부터 바로 위 상위까지 각 칸이 링크가 아닌 실제 폴더인가.
func noLinkInParents(path string) bool {
	parent := filepath.Dir(path)
	for p := parent; ; p = filepath.Dir(p) {
		var st syscall.Stat_t
		if err := syscall.Lstat(p, &st); err != nil {
			return false
		}
		if st.Mode&syscall.S_IFMT != syscall.S_IFDIR {
			return false
		}
		if p == "/" {
			return true
		}
	}
}
