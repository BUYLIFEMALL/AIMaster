// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"bytes"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
)

const ownerLeaseSupported = true

type windowsOwnerLease struct {
	*dataOwnerLock
	parentID string
}

func (o *windowsOwnerLease) proof() ownerLeaseProof {
	return ownerLeaseProof{ParentID: o.parentID, DirID: o.dirID, LockID: o.fileID, Nonce: o.run}
}

func (o *windowsOwnerLease) owns() bool {
	return o.dataOwnerLock.owns() &&
		verifyDirectory(o.dirs[len(o.dirs)-2], filepath.Dir(o.path), o.parentID) == "" && o.withoutWork()
}

func (o *windowsOwnerLease) releaseClean() bool {
	return o.owns() && o.release(true) == ""
}

// openOwnerLease pins the parent, data directory and lock for the entire
// session. Registration never opens an existing directory or lock on collision.
func openOwnerLease(req ownerLeaseRequest) (ownerLease, string) {
	first := req.op == ownerLeaseRegister
	var parentAccess uint32
	if first {
		parentAccess = fileAddSubdirectory
	}
	dirs, ok := openDataOwnerDirsWithAccess(req.parent, req.parentID, parentAccess)
	if !ok {
		return nil, CodeNeedsCheck
	}
	o := &windowsOwnerLease{dataOwnerLock: &dataOwnerLock{
		dirs: dirs, path: filepath.Join(req.parent, startupEvidenceLeaf), dirID: req.dirID,
	}, parentID: req.parentID}
	keep := false
	defer func() {
		if !keep {
			o.close()
		}
	}()
	parent := dirs[len(dirs)-1]
	if verifyDirectory(parent, req.parent, req.parentID) != "" {
		return nil, CodeNeedsCheck
	}
	access, disposition, expected := uint32(startupEvidenceDirAccess), uint32(ntFileOpen), uintptr(ntFileOpened)
	if first {
		access |= fileAddFile
		disposition, expected = ntFileCreate, ntFileCreated
	}
	dir, actual, status, code := openRelativeChild(parent, startupEvidenceLeaf, access,
		startupEvidenceDirShare, ntFileDirectoryFile, disposition)
	if status != 0 || code != "" {
		return nil, CodeNeedsCheck
	}
	o.dirs = append(o.dirs, dir)
	dirID, _, identified := handleID(dir)
	volume, _, _ := strings.Cut(req.parentID, ":")
	if actual != expected || !identified || !validNonzeroID(dirID) || dirID == req.parentID ||
		!strings.HasPrefix(dirID, volume+":") || (!first && dirID != req.dirID) ||
		filepath.Base(finalDOSPath(dir)) != startupEvidenceLeaf || verifyDirectory(dir, o.path, dirID) != "" ||
		syscall.SetHandleInformation(dir, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, CodeNeedsCheck
	}
	o.dirID = dirID
	if first && !o.firstRegistrationEntries() {
		return nil, CodeNeedsCheck
	}
	file, actual, status, code := openRelativeChild(dir, dataOwnerFile, syscall.GENERIC_READ|syscall.GENERIC_WRITE,
		0, ntFileNonDirectoryFile, disposition)
	if !first && status == statusSharing && code == "" {
		return nil, CodeBusy
	}
	if status != 0 || code != "" {
		return nil, CodeNeedsCheck
	}
	o.file = file
	size, identified := o.identifyFile(req.lockID)
	if actual != expected || !identified || o.fileID == o.dirID || o.fileID == o.parentID {
		return nil, CodeNeedsCheck
	}
	if first {
		if size != 0 || !o.onlyNewLock() {
			return nil, CodeNeedsCheck
		}
	} else {
		record, ok := o.read()
		if !ok || !cleanDataOwnerRecord(record, o.dirID) || !bytes.Equal(record, []byte(req.clean)) || !o.withoutWork() {
			return nil, CodeNeedsCheck
		}
	}
	if verifyDirectory(parent, req.parent, req.parentID) != "" || !o.arm() || !o.owns() ||
		(first && !o.onlyNewLock()) {
		return nil, CodeNeedsCheck
	}
	keep = true
	return o, ""
}

func (o *windowsOwnerLease) onlyNewLock() bool {
	return o.firstRegistrationEntries(targetChild{Name: dataOwnerFile, Kind: "file", ID: o.fileID})
}

func (o *windowsOwnerLease) firstRegistrationEntries(want ...targetChild) bool {
	dir := o.dirs[len(o.dirs)-1]
	volume, _, _ := strings.Cut(o.dirID, ":")
	entries, code := scanTargetChildren(dir, volume)
	return code == "" && slices.Equal(entries, want) && verifyDirectory(dir, o.path, o.dirID) == ""
}
