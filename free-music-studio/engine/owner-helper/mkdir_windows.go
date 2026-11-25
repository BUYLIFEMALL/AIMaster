// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"errors"
	"strings"
	"syscall"
	"unsafe"
)

// W1 mkdirOwned(계획 16-22, Master msg_ed287f2582cc) — 검증된 부모 핸들 기준으로 「없을 때만」 폴더 하나를 만들고,
// 만들기가 돌려준 같은 핸들에서 정체성을 읽어 돌려준다. 이미 있는 항목·링크·다른 부모는 건드리지 않는다.

var (
	ntdll                            = syscall.NewLazyDLL("ntdll.dll")
	procNtCreateFile                 = ntdll.NewProc("NtCreateFile")
	procGetFileInformationByHandleEx = kernel32.NewProc("GetFileInformationByHandleEx")
)

const (
	fileListDirectory      = 0x0001
	fileAddSubdirectory    = 0x0004
	fileReadAttributes     = 0x0080
	synchronize            = 0x00100000
	fileAttributeDirectory = 0x10
	fileAttributeReparse   = 0x400
	volumeNameDOS          = 0x0
	classFileIDInfo        = 18
	classFileCaseSensitive = 23
	fileCSFlagCaseSensDir  = 0x1
	objCaseInsensitive     = 0x40
	objDontReparse         = 0x1000
	ntFileCreate           = 2
	ntFileDirectoryFile    = 0x00000001
	ntFileSyncIONonAlert   = 0x00000020
	ntFileOpenReparsePoint = 0x00200000
	ntFileCreated          = 2
	statusNameCollision    = 0xC0000035
)

type unicodeString struct {
	Length        uint16
	MaximumLength uint16
	Buffer        *uint16
}

type objectAttributes struct {
	Length                   uint32
	RootDirectory            syscall.Handle
	ObjectName               *unicodeString
	Attributes               uint32
	SecurityDescriptor       uintptr
	SecurityQualityOfService uintptr
}

type ioStatusBlock struct {
	Status      uintptr
	Information uintptr
}

type fileIDInfo struct {
	VolumeSerialNumber uint64
	FileID             [16]byte
}

// afterCreateHook — 시험 전용 빌드 태그(fmsownertest)에서만 바뀐다. 제품 빌드에서는 아무것도 하지 않음.
var afterCreateHook = func() {}

// handleID — 같은 핸들의 정체성 "<볼륨 일련번호 32비트>:<파일 번호 64비트>"(Node lstat bigint dev:ino와 같은 형식, 16-22 실측 일치).
// 128비트 번호의 위 64비트가 0이 아니면 그 형식으로 나타낼 수 없으므로 ok=false.
func handleID(h syscall.Handle) (id string, attrs uint32, ok bool) {
	var bh syscall.ByHandleFileInformation
	if syscall.GetFileInformationByHandle(h, &bh) != nil {
		return "", 0, false
	}
	var fi fileIDInfo
	r, _, _ := procGetFileInformationByHandleEx.Call(uintptr(h), classFileIDInfo, uintptr(unsafe.Pointer(&fi)), unsafe.Sizeof(fi))
	if r == 0 {
		return "", 0, false
	}
	var lo, hi uint64
	for i := 7; i >= 0; i-- {
		lo = lo<<8 | uint64(fi.FileID[i])
		hi = hi<<8 | uint64(fi.FileID[i+8])
	}
	idx := uint64(bh.FileIndexHigh)<<32 | uint64(bh.FileIndexLow)
	if hi != 0 || lo != idx || uint32(fi.VolumeSerialNumber) != bh.VolumeSerialNumber {
		return "", 0, false
	}
	return u64(uint64(bh.VolumeSerialNumber)) + ":" + u64(idx), bh.FileAttributes, true
}

func u64(v uint64) string {
	if v == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for v > 0 {
		i--
		b[i] = byte('0' + v%10)
		v /= 10
	}
	return string(b[i:])
}

// finalPathEquals — 핸들의 최종 경로(DOS 형식, \\?\ 접두 제거)가 준 경로와 대소문자 무시로 같은가. UNC 등은 거짓.
func finalPathEquals(h syscall.Handle, want string) bool {
	buf := make([]uint16, 1024)
	n, _, _ := procGetFinalPathNameByHandle.Call(uintptr(h), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), volumeNameDOS)
	if n == 0 || int(n) >= len(buf) {
		return false
	}
	got := syscall.UTF16ToString(buf[:n])
	if !strings.HasPrefix(got, `\\?\`) || strings.HasPrefix(got, `\\?\UNC\`) {
		return false
	}
	return strings.EqualFold(got[4:], want)
}

// mkdirOwned — 결과 (정체성, "") 또는 ("", 정해진 코드).
func mkdirOwned(parent, parentID, name string) (string, string) {
	pp, err := syscall.UTF16PtrFromString(parent)
	if err != nil {
		return "", CodeBadArgs
	}
	// 1. 부모 열기 — 삭제 공유 없음(핸들 동안 부모 이름 바꾸기·삭제 불가), 링크 안 따라가기
	ph, err := syscall.CreateFile(pp, fileListDirectory|fileAddSubdirectory|fileReadAttributes|synchronize,
		syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE, nil, syscall.OPEN_EXISTING,
		fileFlagBackupSemantics|fileFlagOpenReparsePoint, 0)
	if err != nil {
		if errors.Is(err, syscall.ERROR_FILE_NOT_FOUND) || errors.Is(err, syscall.ERROR_PATH_NOT_FOUND) {
			return "", CodeENOENT
		}
		return "", CodeIO
	}
	defer syscall.CloseHandle(ph)

	// 2. 부모 확인 — 모두 같은 핸들에서
	pid, attrs, ok := handleID(ph)
	if !ok {
		return "", CodeUnprovable
	}
	if attrs&fileAttributeReparse != 0 {
		return "", CodeUnprovable
	}
	if attrs&fileAttributeDirectory == 0 {
		return "", CodeIO
	}
	if code := volumeOfHandle(ph); code != "" {
		return "", code
	}
	if !finalPathEquals(ph, parent) || pid != parentID {
		return "", CodeOwnerMismatch
	}
	// 대소문자 구분 폴더면 대소문자만 다른 이름과의 충돌을 보장할 수 없으므로 보류(조회 실패도 보류)
	var cs uint32
	r, _, _ := procGetFileInformationByHandleEx.Call(uintptr(ph), classFileCaseSensitive, uintptr(unsafe.Pointer(&cs)), unsafe.Sizeof(cs))
	if r == 0 || cs&fileCSFlagCaseSensDir != 0 {
		return "", CodeUnprovable
	}

	// 3. 부모 핸들 기준 상대 생성 — 없을 때만(있으면 무엇이든 충돌)
	nameU, err := syscall.UTF16FromString(name)
	if err != nil {
		return "", CodeBadArgs
	}
	us := unicodeString{Length: uint16((len(nameU) - 1) * 2), MaximumLength: uint16(len(nameU) * 2), Buffer: &nameU[0]}
	oa := objectAttributes{RootDirectory: ph, ObjectName: &us, Attributes: objCaseInsensitive | objDontReparse}
	oa.Length = uint32(unsafe.Sizeof(oa))
	var ch syscall.Handle
	var iosb ioStatusBlock
	st, _, _ := procNtCreateFile.Call(
		uintptr(unsafe.Pointer(&ch)),
		fileListDirectory|fileReadAttributes|synchronize,
		uintptr(unsafe.Pointer(&oa)),
		uintptr(unsafe.Pointer(&iosb)),
		0,
		syscall.FILE_ATTRIBUTE_NORMAL,
		syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE,
		ntFileCreate,
		ntFileDirectoryFile|ntFileSyncIONonAlert|ntFileOpenReparsePoint,
		0, 0)
	if uint32(st) == statusNameCollision {
		return "", CodeEEXIST
	}
	if uint32(st) != 0 { // NTSTATUS는 32비트
		return "", CodeIO
	}
	defer syscall.CloseHandle(ch)
	afterCreateHook()

	// 4. 만든 그 폴더의 정체성 — 같은 핸들. 여기서부터 실패하면 폴더는 남았을 수 있음(IO → 호출부가 생성 여부 불명)
	if iosb.Information != ntFileCreated {
		return "", CodeIO
	}
	cid, cattrs, ok := handleID(ch)
	if !ok || cattrs&fileAttributeDirectory == 0 || cattrs&fileAttributeReparse != 0 {
		return "", CodeIO
	}
	return cid, ""
}
