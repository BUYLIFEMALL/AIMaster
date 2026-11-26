// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"errors"
	"io"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"unsafe"
)

const (
	startupEvidenceSupported     = true
	startupEvidenceDirAccess     = fileListDirectory | fileReadAttributes | synchronize
	startupEvidenceDirShare      = syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE
	startupEvidenceMetadataShare = startupEvidenceDirShare | fileShareDelete
	startupEvidenceSettings      = "engine-settings.json"
	startupEvidenceJournal       = "model-root-move.json"
	startupEvidenceRevision      = ".model-root-move.rev-0001"
	startupEvidenceBodyCap       = 65536
)

func startupEvidencePathParts(path string) ([]string, bool) {
	if len(path) < 3 || path[1:3] != `:\` || !strings.ContainsRune("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", rune(path[0])) ||
		strings.Contains(path, "/") || filepath.Clean(path) != path || !validPath(path) {
		return nil, false
	}
	if len(path) == 3 {
		return nil, true
	}
	parts := strings.Split(path[3:], `\`)
	for _, part := range parts {
		if !validTargetChildName(part) {
			return nil, false
		}
	}
	return parts, true
}

func startupEvidenceOpenRelative(parent syscall.Handle, name string, access, share, kind uint32) (syscall.Handle, uint32, string) {
	h, disposition, status, code := openRelativeChild(parent, name, access, share, kind, ntFileOpen)
	if status != 0 || code != "" {
		return 0, status, code
	}
	if disposition != ntFileOpened || syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		_ = syscall.CloseHandle(h)
		return 0, 0, CodeIO
	}
	return h, 0, ""
}

func startupEvidenceOpenParent(path, id string) ([]syscall.Handle, string) {
	parts, ok := startupEvidencePathParts(path)
	if !ok {
		return nil, CodeBadArgs
	}
	volume, _, _ := strings.Cut(id, ":")
	root := path[:3]
	name, err := syscall.UTF16PtrFromString(root)
	if err != nil {
		return nil, CodeBadArgs
	}
	dir, err := syscall.CreateFile(name, startupEvidenceDirAccess, startupEvidenceDirShare, nil, syscall.OPEN_EXISTING,
		fileFlagBackupSemantics|fileFlagOpenReparsePoint, 0)
	if err != nil {
		return nil, CodeIO
	}
	held := []syscall.Handle{dir}
	keep := false
	defer func() {
		if !keep {
			closeDataOwnerHandles(held)
		}
	}()
	rootID, attrs, ok := handleID(dir)
	if !ok || !validNonzeroID(rootID) || !strings.HasPrefix(rootID, volume+":") ||
		observedChildKind(attrs) != "directory" || !finalPathEquals(dir, root) ||
		syscall.SetHandleInformation(dir, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, CodeUnprovable
	}
	if code := volumeOfHandle(dir); code != "" {
		return nil, code
	}
	if !dataOwnerNTFS(dir) {
		return nil, CodeUnprovable
	}
	prefix := root
	for _, part := range parts {
		next, status, code := startupEvidenceOpenRelative(dir, part, startupEvidenceDirAccess, startupEvidenceDirShare, ntFileDirectoryFile)
		if status != 0 || code != "" {
			return nil, CodeUnprovable
		}
		held = append(held, next)
		prefix = filepath.Join(prefix, part)
		nextID, attrs, ok := handleID(next)
		if !ok || !validNonzeroID(nextID) || !strings.HasPrefix(nextID, volume+":") ||
			observedChildKind(attrs) != "directory" || verifyDirectory(next, prefix, nextID) != "" {
			return nil, CodeUnprovable
		}
		dir = next
	}
	if code := verifyDirectory(dir, path, id); code != "" {
		return nil, code
	}
	keep = true
	return held, ""
}

func startupEvidenceMissingName(status uint32, code string) bool {
	return code == "" && (status == statusObjectNameNotFound || status == statusNoSuchFile)
}

func newStartupLookup(parentID string, childID string) startupEvidenceLookupResult {
	proof := startupEvidenceLookupProof{
		ParentID: parentID, Name: startupEvidenceLeaf, ParentKind: "directory",
		ParentPlain: true, Supported: true, Direct: true, Complete: true, Kind: "absent",
	}
	if childID != "" {
		plain := true
		proof.Kind, proof.ChildID, proof.ChildPlain = "directory", &childID, &plain
	}
	return startupEvidenceLookupResult{Phase: "lookup", Lookup: proof}
}

func readStartupEvidence(req startupEvidenceRequest) (result any, code string) {
	held, code := startupEvidenceOpenParent(req.parent, req.parentID)
	if code != "" {
		return nil, code
	}
	defer func() {
		if !closeDataOwnerHandles(held) {
			result, code = nil, CodeIO
		}
	}()
	parent := held[len(held)-1]
	dir, status, code := startupEvidenceOpenRelative(parent, startupEvidenceLeaf, startupEvidenceDirAccess, startupEvidenceDirShare, ntFileDirectoryFile)
	if status != 0 || code != "" {
		if req.phase != "lookup" || !startupEvidenceMissingName(status, code) {
			return nil, CodeUnprovable
		}
		if _, code := startupEvidenceCapture(parent, req.parent, req.parentID, "", true); code != "" {
			return nil, code
		}
		return newStartupLookup(req.parentID, ""), ""
	}
	held = append(held, dir)
	path := filepath.Join(req.parent, startupEvidenceLeaf)
	id, _, ok := handleID(dir)
	volume, _, _ := strings.Cut(req.parentID, ":")
	if !ok || !validNonzeroID(id) || !strings.HasPrefix(id, volume+":") || id == req.parentID ||
		!startupEvidenceMetadata(dir, req.parent, targetChild{Name: startupEvidenceLeaf, Kind: "directory", ID: id}) ||
		verifyDirectory(dir, path, id) != "" {
		return nil, CodeUnprovable
	}
	if req.phase == "observe" {
		if id != req.dirID {
			return nil, CodeOwnerMismatch
		}
		result, code = startupEvidenceCapture(dir, path, id, req.parentID, false)
		if code != "" {
			return nil, code
		}
	} else {
		result = newStartupLookup(req.parentID, id)
	}
	if verifyDirectory(parent, req.parent, req.parentID) != "" ||
		verifyDirectory(dir, path, id) != "" || filepath.Base(finalDOSPath(dir)) != startupEvidenceLeaf {
		return nil, CodeUnprovable
	}
	return result, ""
}

func startupEvidenceLimit(name string) int {
	switch name {
	case dataOwnerFile:
		return dataOwnerMaxBytes
	case startupEvidenceSettings, startupEvidenceJournal, startupEvidenceRevision:
		return startupEvidenceBodyCap
	default:
		return 0
	}
}

func startupEvidenceEntriesValid(entries []targetChild, dirID, parentID string, lookupAbsence bool) bool {
	volume, _, _ := strings.Cut(dirID, ":")
	if !validTargetChildren(entries, volume) {
		return false
	}
	for _, entry := range entries {
		if entry.ID == parentID || entry.ID == dirID ||
			(lookupAbsence && strings.EqualFold(entry.Name, startupEvidenceLeaf)) {
			return false
		}
		for _, name := range [...]string{startupEvidenceSettings, startupEvidenceJournal, startupEvidenceRevision, dataOwnerFile} {
			if !lookupAbsence && strings.EqualFold(entry.Name, name) && (entry.Name != name || entry.Kind != "file") {
				return false
			}
		}
	}
	return true
}

func startupEvidenceMetadata(h syscall.Handle, dir string, entry targetChild) bool {
	kind, err := syscall.GetFileType(h)
	id, attrs, ok := handleID(h)
	final := finalDOSPath(h)
	return err == nil && kind == syscall.FILE_TYPE_DISK && ok && id == entry.ID &&
		observedChildKind(attrs) == entry.Kind && filepath.Base(final) == entry.Name && strings.EqualFold(filepath.Dir(final), dir)
}

// Capture holds the directory and its verified entries through the second enumeration.
// Only the fixed files obtain body-read handles.
func startupEvidenceCapture(dir syscall.Handle, path, dirID, parentID string, lookupAbsence bool) (result startupEvidenceObserveResult, code string) {
	volume, _, _ := strings.Cut(dirID, ":")
	items, code := scanTargetChildren(dir, volume)
	if code != "" {
		return startupEvidenceObserveResult{}, code
	}
	if !startupEvidenceEntriesValid(items, dirID, parentID, lookupAbsence) {
		return startupEvidenceObserveResult{}, CodeUnprovable
	}
	held := make([]syscall.Handle, 0, len(items)+4)
	defer func() {
		if !closeDataOwnerHandles(held) {
			result, code = startupEvidenceObserveResult{}, CodeIO
		}
	}()
	entries := make([]startupEvidenceEntry, 0, len(items))
	files := make([]startupEvidenceFile, 0, 4)
	for _, item := range items {
		kind := uint32(ntFileNonDirectoryFile)
		if item.Kind == "directory" {
			kind = ntFileDirectoryFile
		}
		h, status, code := startupEvidenceOpenRelative(dir, item.Name, fileReadAttributes, startupEvidenceMetadataShare, kind)
		if status != 0 || code != "" {
			return startupEvidenceObserveResult{}, CodeUnprovable
		}
		held = append(held, h)
		if !startupEvidenceMetadata(h, path, item) {
			return startupEvidenceObserveResult{}, CodeUnprovable
		}
		entries = append(entries, startupEvidenceEntry{targetChild: item, Plain: true})
	}
	if !lookupAbsence {
		for _, item := range items {
			limit := startupEvidenceLimit(item.Name)
			if limit == 0 {
				continue
			}
			h, status, code := startupEvidenceOpenRelative(dir, item.Name, fileReadData|fileReadAttributes,
				syscall.FILE_SHARE_READ, ntFileNonDirectoryFile)
			if status != 0 || code != "" {
				return startupEvidenceObserveResult{}, CodeUnprovable
			}
			held = append(held, h)
			proof, ok := startupEvidenceReadFile(h, path, dirID, item, limit)
			if !ok {
				return startupEvidenceObserveResult{}, CodeUnprovable
			}
			files = append(files, startupEvidenceFile{Name: item.Name, Proof: proof})
		}
	}
	again, code := scanTargetChildren(dir, volume)
	if code != "" {
		return startupEvidenceObserveResult{}, code
	}
	if !slices.Equal(items, again) || verifyDirectory(dir, path, dirID) != "" {
		return startupEvidenceObserveResult{}, CodeUnprovable
	}
	return startupEvidenceObserveResult{Phase: "observe",
		List: startupEvidenceList{DirID: dirID, Kind: "directory", Plain: true, Complete: true, Entries: entries}, Files: files}, ""
}

func startupEvidenceFileShape(h syscall.Handle, limit int) (dataOwnerFileInfo, bool) {
	var shape dataOwnerFileInfo
	ok, _, _ := procGetFileInformationByHandleEx.Call(uintptr(h), classStandardInfo,
		uintptr(unsafe.Pointer(&shape)), unsafe.Sizeof(shape))
	return shape, ok != 0 && shape.size >= 0 && shape.size <= int64(limit) &&
		shape.links == 1 && shape.deletePending == 0 && shape.directory == 0
}

func startupEvidenceReadFile(h syscall.Handle, path, dirID string, item targetChild, limit int) (startupEvidenceFileProof, bool) {
	if !startupEvidenceMetadata(h, path, item) {
		return startupEvidenceFileProof{}, false
	}
	before, ok := startupEvidenceFileShape(h, limit)
	if !ok {
		return startupEvidenceFileProof{}, false
	}
	body, ok := startupEvidenceReadExact(int(before.size), func(buffer []byte) (int, error) {
		var count uint32
		err := syscall.ReadFile(h, buffer, &count, nil)
		if errors.Is(err, syscall.ERROR_HANDLE_EOF) {
			err = io.EOF
		}
		if count > uint32(len(buffer)) {
			return 0, io.ErrUnexpectedEOF
		}
		return int(count), err
	})
	after, stable := startupEvidenceFileShape(h, limit)
	if !ok || !stable || after.size != before.size || !startupEvidenceMetadata(h, path, item) {
		return startupEvidenceFileProof{}, false
	}
	return startupEvidenceFileProof{DirID: dirID, EntryID: item.ID, OpenedID: item.ID, FinalID: item.ID,
		Kind: "file", Plain: true, LinkCount: after.links, EOF: true, Length: len(body), Base64: body}, true
}

func startupEvidenceReadExact(size int, read func([]byte) (int, error)) ([]byte, bool) {
	buffer := make([]byte, size+1)
	used := 0
	for used < len(buffer) {
		n, err := read(buffer[used:])
		if n < 0 || n > len(buffer)-used || (err != nil && err != io.EOF) {
			return nil, false
		}
		used += n
		if n == 0 || err == io.EOF {
			if used == size {
				return buffer[:used], true
			}
			return nil, false
		}
	}
	return nil, false
}
