// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import "syscall"

// engine/src/adoptLock.mjs의 ADOPT_LOCK_NAME. 호출자가 이름이나 내용을 고르지 않는다.
const adoptLockName = ".aimaster-adopt.lock"

// 합성 파일을 그대로 두고 정체성 읽기 실패를 시험할 수 있다.
var adoptLockHandleID = handleID

// createAdoptLock은 파일 생성 후 확인된 잠금 ID만 반환한다.
// 폴더 채택이나 기존 잠금의 소유 판정은 수행하지 않는다.
func createAdoptLock(target, targetID, jobID string) (string, string) {
	var lockID string
	code := writeOwnedFile(target, targetID, adoptLockName, jobID, syscall.GENERIC_WRITE|fileReadAttributes, func(h syscall.Handle) bool {
		kind, err := syscall.GetFileType(h)
		if err != nil || kind != syscall.FILE_TYPE_DISK {
			return false
		}
		id, attrs, ok := adoptLockHandleID(h)
		if !ok || attrs&(fileAttributeDirectory|fileAttributeReparse) != 0 || !validNonzeroID(id) {
			return false
		}
		lockID = id
		return true
	})
	if code != "" {
		return "", code
	}
	return lockID, ""
}
