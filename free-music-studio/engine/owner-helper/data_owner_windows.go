// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

const (
	dataOwnerFile       = ".aimaster-data-owner.lock"
	dataOwnerFormat     = "aimaster-data-owner-v1"
	dataOwnerBusy       = "busy"
	dataOwnerNeedsCheck = "needs-check"
	statusSharing       = 0xC0000043
	classStandardInfo   = 1
)

type dataOwnerFileInfo struct {
	allocation, size int64
	links            uint32
	deletePending    uint8
	directory        uint8
	_                [2]byte
}

// dataOwnerLock belongs to one serialized controller and never exposes its handles.
type dataOwnerLock struct {
	dirs                     []syscall.Handle
	file                     syscall.Handle
	children                 []syscall.Handle
	path, dirID, fileID, run string
	childUnknown             bool
}

func closeDataOwnerHandles(handles []syscall.Handle) bool {
	ok := true
	for i := len(handles) - 1; i >= 0; i-- {
		if syscall.CloseHandle(handles[i]) != nil {
			ok = false
		}
	}
	return ok
}

func dataOwnerNTFS(h syscall.Handle) bool {
	var name [64]uint16
	ok, _, _ := procGetVolumeInformationByHdl.Call(uintptr(h), 0, 0, 0, 0, 0,
		uintptr(unsafe.Pointer(&name[0])), uintptr(len(name)))
	return ok != 0 && syscall.UTF16ToString(name[:]) == "NTFS" && volumeOfHandle(h) == ""
}

// Pin every path component. The next name is opened relative to its verified parent.
func openDataOwnerDirs(dir, wantID string) ([]syscall.Handle, bool) {
	return openDataOwnerDirsWithAccess(dir, wantID, fileAddFile)
}

func openDataOwnerDirsWithAccess(dir, wantID string, writeAccess uint32) ([]syscall.Handle, bool) {
	if !validNonzeroID(wantID) || !validPath(dir) || len(dir) <= 3 ||
		dir[1:3] != `:\` || strings.Contains(dir, "/") || filepath.Clean(dir) != dir ||
		!strings.ContainsRune("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", rune(dir[0])) {
		return nil, false
	}
	parts := strings.Split(dir[3:], `\`)
	for _, name := range parts {
		if name == "" || strings.HasSuffix(name, ".") || strings.HasSuffix(name, " ") ||
			strings.ContainsAny(name, `<>:"|?*`) {
			return nil, false
		}
	}

	root := dir[:3]
	root16, err := syscall.UTF16PtrFromString(root)
	if err != nil {
		return nil, false
	}
	const readDir = fileListDirectory | fileReadAttributes | synchronize
	const shareDir = syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE
	h, err := syscall.CreateFile(root16, readDir, shareDir, nil, syscall.OPEN_EXISTING,
		fileFlagBackupSemantics|fileFlagOpenReparsePoint, 0)
	if err != nil {
		return nil, false
	}
	handles := []syscall.Handle{h}
	save := false
	defer func() {
		if !save {
			closeDataOwnerHandles(handles)
		}
	}()
	rootID, attrs, ok := handleID(h)
	if !ok || !validNonzeroID(rootID) || attrs&fileAttributeDirectory == 0 || attrs&fileAttributeReparse != 0 ||
		syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil ||
		!dataOwnerNTFS(h) || !finalPathEquals(h, root) {
		return nil, false
	}
	prefix := root
	for i, part := range parts {
		access := uint32(readDir)
		if i == len(parts)-1 {
			access |= writeAccess
		}
		child, opened, status, code := openRelativeChild(h, part, access, shareDir, ntFileDirectoryFile, ntFileOpen)
		if status != 0 || code != "" {
			return nil, false
		}
		handles = append(handles, child)
		prefix = filepath.Join(prefix, part)
		id, _, ok := handleID(child)
		if opened != ntFileOpened || !ok || !validNonzeroID(id) ||
			syscall.SetHandleInformation(child, syscall.HANDLE_FLAG_INHERIT, 0) != nil ||
			verifyDirectory(child, prefix, id) != "" || (i == len(parts)-1 && id != wantID) {
			return nil, false
		}
		h = child
	}
	save = true
	return handles, true
}

func inspectDataOwnerFile(h syscall.Handle, dir, dirID string) (string, int, bool) {
	kind, err := syscall.GetFileType(h)
	id, attrs, identified := handleID(h)
	volume, _, _ := strings.Cut(dirID, ":")
	if err != nil || kind != syscall.FILE_TYPE_DISK || !identified || !validNonzeroID(id) ||
		!strings.HasPrefix(id, volume+":") || attrs&(fileAttributeDirectory|unsupportedChildAttributes) != 0 ||
		!finalPathEquals(h, filepath.Join(dir, dataOwnerFile)) {
		return "", 0, false
	}
	var info dataOwnerFileInfo
	ok, _, _ := procGetFileInformationByHandleEx.Call(uintptr(h), classStandardInfo,
		uintptr(unsafe.Pointer(&info)), unsafe.Sizeof(info))
	if ok == 0 || info.directory != 0 || info.deletePending != 0 || info.links != 1 ||
		info.size < 0 || info.size > dataOwnerMaxBytes {
		return "", 0, false
	}
	return id, int(info.size), true
}

func (o *dataOwnerLock) read() ([]byte, bool) {
	id, size, ok := inspectDataOwnerFile(o.file, o.path, o.dirID)
	if !ok || id != o.fileID {
		return nil, false
	}
	if _, err := syscall.Seek(o.file, 0, 0); err != nil {
		return nil, false
	}
	var buf [dataOwnerMaxBytes + 1]byte
	used := 0
	for used < len(buf) {
		var got uint32
		err := syscall.ReadFile(o.file, buf[used:], &got, nil)
		if (err != nil && !errors.Is(err, syscall.ERROR_HANDLE_EOF)) || int(got) > len(buf)-used {
			return nil, false
		}
		used += int(got)
		if got == 0 || errors.Is(err, syscall.ERROR_HANDLE_EOF) {
			again, after, ok := inspectDataOwnerFile(o.file, o.path, o.dirID)
			return buf[:used], ok && again == id && after == size && used == size
		}
	}
	return nil, false
}

func dataOwnerRecord(dirID, run, state string) []byte {
	return []byte(dataOwnerFormat + "\n" + dirID + "\n" + run + "\n" + state + "\n")
}

func cleanDataOwnerRecord(raw []byte, dirID string) bool {
	values := strings.Split(string(raw), "\n")
	if len(values) != 5 || len(values[2]) != 32 || values[2] != strings.ToLower(values[2]) {
		return false
	}
	_, err := hex.DecodeString(values[2])
	return err == nil && bytes.Equal(raw, dataOwnerRecord(dirID, values[2], "clean"))
}

func (o *dataOwnerLock) writeState(state string) bool {
	want := dataOwnerRecord(o.dirID, o.run, state)
	if _, err := syscall.Seek(o.file, 0, 0); err != nil {
		return false
	}
	var wrote uint32
	if err := syscall.WriteFile(o.file, want, &wrote, nil); err != nil ||
		int(wrote) != len(want) || syscall.FlushFileBuffers(o.file) != nil {
		return false
	}
	actual, ok := o.read()
	return ok && bytes.Equal(actual, want)
}

// Fail closed on incomplete listings and known or unrecognized work records.
func (o *dataOwnerLock) withoutWork() bool {
	dir := o.dirs[len(o.dirs)-1]
	volume, _, _ := strings.Cut(o.dirID, ":")
	items, code := scanTargetChildren(dir, volume)
	if code != "" || !validTargetChildren(items, volume) || verifyDirectory(dir, o.path, o.dirID) != "" {
		return false
	}
	foundLock := false
	for _, entry := range items {
		name := strings.ToLower(entry.Name)
		if o.file != 0 && name == dataOwnerFile {
			if entry != (targetChild{Name: dataOwnerFile, Kind: "file", ID: o.fileID}) {
				return false
			}
			foundLock = true
		}
		if name == "model-root-move.json" || strings.HasPrefix(name, ".model-root-move.") ||
			strings.HasPrefix(name, ".aimaster-move-") || name == adoptLockName {
			return false
		}
	}
	return o.file == 0 || foundLock
}

func (o *dataOwnerLock) identifyFile(expectedID string) (int, bool) {
	id, size, ok := inspectDataOwnerFile(o.file, o.path, o.dirID)
	if !ok || (expectedID != "" && id != expectedID) ||
		syscall.SetHandleInformation(o.file, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return 0, false
	}
	o.fileID = id
	return size, true
}

func (o *dataOwnerLock) arm() bool {
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return false
	}
	o.run = hex.EncodeToString(nonce[:])
	return o.writeState("armed") && o.owns()
}

// acquireDataOwner attempts one claim. First creation requires explicit approval and no known work evidence.
func acquireDataOwner(dir, expectedID string, initialize bool) (*dataOwnerLock, string) {
	dirs, ok := openDataOwnerDirs(dir, expectedID)
	if !ok {
		return nil, dataOwnerNeedsCheck
	}
	o := &dataOwnerLock{dirs: dirs, path: dir, dirID: expectedID}
	keep := false
	defer func() {
		if !keep {
			o.close()
		}
	}()
	h := dirs[len(dirs)-1]
	const access = syscall.GENERIC_READ | syscall.GENERIC_WRITE
	file, disposition, status, code := openRelativeChild(h, dataOwnerFile, access, 0, ntFileNonDirectoryFile, ntFileOpen)
	if code == "" && (status == statusObjectNameNotFound || status == statusNoSuchFile) && initialize && o.withoutWork() {
		file, disposition, status, code = openRelativeChild(h, dataOwnerFile, access, 0, ntFileNonDirectoryFile, ntFileCreate)
		if status == statusNameCollision && code == "" {
			return nil, dataOwnerBusy
		}
	}
	if status == statusSharing && code == "" {
		return nil, dataOwnerBusy
	}
	if status != 0 || code != "" {
		return nil, dataOwnerNeedsCheck
	}
	o.file = file
	size, ok := o.identifyFile("")
	if !ok {
		return nil, dataOwnerNeedsCheck
	}
	switch disposition {
	case ntFileOpened:
		record, verified := o.read()
		if !verified || !cleanDataOwnerRecord(record, expectedID) {
			return nil, dataOwnerNeedsCheck
		}
	case ntFileCreated:
		if !initialize || size != 0 {
			return nil, dataOwnerNeedsCheck
		}
	default:
		return nil, dataOwnerNeedsCheck
	}
	if !o.withoutWork() || !o.arm() {
		return nil, dataOwnerNeedsCheck
	}
	keep = true
	return o, ""
}

func (o *dataOwnerLock) owns() bool {
	if o == nil || o.file == 0 || o.childUnknown || len(o.dirs) == 0 ||
		verifyDirectory(o.dirs[len(o.dirs)-1], o.path, o.dirID) != "" {
		return false
	}
	raw, ok := o.read()
	return ok && bytes.Equal(raw, dataOwnerRecord(o.dirID, o.run, "armed"))
}

// Track a handle from the caller's actual process creation, without reopening it by PID.
func (o *dataOwnerLock) watchChild(child *os.Process) bool {
	if !o.owns() {
		return false
	}
	o.childUnknown = true
	if child == nil {
		return false
	}
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		return false
	}
	var cloned syscall.Handle
	var dupErr error
	err = child.WithHandle(func(h uintptr) {
		dupErr = syscall.DuplicateHandle(self, syscall.Handle(h), self, &cloned, synchronize, false, 0)
	})
	if err != nil || dupErr != nil {
		return false
	}
	o.children = append(o.children, cloned)
	o.childUnknown = false
	return true
}

// Release after the tracked children exit. A failed wait leaves the lock and evidence intact.
// clean is only supplied by a caller that has settled all its effects. Ambiguous states stay armed.
func (o *dataOwnerLock) release(clean bool) string {
	if o == nil || o.file == 0 || o.childUnknown {
		return dataOwnerNeedsCheck
	}
	for _, child := range o.children {
		result, err := syscall.WaitForSingleObject(child, 0)
		if err != nil || result != syscall.WAIT_OBJECT_0 {
			return dataOwnerNeedsCheck
		}
	}
	result := ""
	if clean && (!o.owns() || !o.withoutWork() || !o.writeState("clean")) {
		result = dataOwnerNeedsCheck
	}
	if !o.close() {
		return dataOwnerNeedsCheck
	}
	return result
}

func (o *dataOwnerLock) close() bool {
	ok := closeDataOwnerHandles(o.children)
	o.children = nil
	if o.file != 0 {
		if syscall.CloseHandle(o.file) != nil {
			ok = false
		}
		o.file = 0
	}
	closed := closeDataOwnerHandles(o.dirs)
	o.dirs = nil
	return ok && closed
}
