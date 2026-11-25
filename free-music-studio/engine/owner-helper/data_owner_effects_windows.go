// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

const (
	effectsModelParent = "models"
	effectsModel       = "Image_Model"
	effectsSource      = "source-image"
	effectsJob         = "fixture-job"
	effectsJournal     = "model-root-move.json"
	effectsStagePrefix = ".model-root-move.stage-"

	effectsDelete     = 0x00010000
	effectsRenameInfo = 10 // FileRenameInformation
)

var procEffectsSetInformation = ntdll.NewProc("NtSetInformationFile")

type effectsCase uint8

const (
	effectsModelCase effectsCase = iota + 1
	effectsJournalCase
)

type effectsPhase uint8

const (
	effectsReady effectsPhase = iota
	effectsMkdirDone
	effectsStopped
)

type effectsLab struct {
	lock     *dataOwnerLock
	mode     effectsCase
	phase    effectsPhase
	parent   syscall.Handle
	parentID string
	target   syscall.Handle
	modelID  string
	run      string

	// Only the tagged test can inject a short write or stop at the publication boundary.
	write         func(syscall.Handle, []byte) bool
	beforePublish func(stageID string)
	renameStatus  uint32
}

func startEffectsLab(path, id string, mode effectsCase) (*effectsLab, string) {
	if mode != effectsModelCase && mode != effectsJournalCase {
		return nil, dataOwnerNeedsCheck
	}
	lock, code := acquireDataOwner(path, id, true)
	if code != "" {
		return nil, code
	}
	lab := &effectsLab{lock: lock, run: lock.run, mode: mode, write: writeAndFlushMarker}
	if mode == effectsModelCase {
		parent, parentID, ok := lab.openDirectory(effectsModelParent, fileAddSubdirectory)
		if !ok {
			lab.close()
			return nil, dataOwnerNeedsCheck
		}
		lab.parent, lab.parentID = parent, parentID
	}
	return lab, ""
}

func (l *effectsLab) close() {
	if l.target != 0 {
		_ = syscall.CloseHandle(l.target)
		l.target = 0
	}
	if l.parent != 0 {
		_ = syscall.CloseHandle(l.parent)
		l.parent = 0
	}
	l.lock.release(false)
	l.phase = effectsStopped
}

func (l *effectsLab) allows(run string, mode effectsCase, phase effectsPhase) bool {
	if l.mode != mode || l.phase != phase || run != l.run || l.lock.run != l.run || !l.lock.owns() {
		l.phase = effectsStopped
		return false
	}
	return true
}

func (l *effectsLab) dir() syscall.Handle {
	return l.lock.dirs[len(l.lock.dirs)-1]
}

func (l *effectsLab) openDirectory(name string, writeAccess uint32) (syscall.Handle, string, bool) {
	h, disposition, status, code := openRelativeChild(l.dir(), name, fileListDirectory|fileReadAttributes|writeAccess,
		syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE, ntFileDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return 0, "", false
	}
	id, _, ok := handleID(h)
	if disposition != ntFileOpened || !ok || !validNonzeroID(id) ||
		verifyDirectory(h, filepath.Join(l.lock.path, name), id) != "" ||
		syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		_ = syscall.CloseHandle(h)
		return 0, "", false
	}
	return h, id, true
}

func (l *effectsLab) modelParentPath() string {
	return filepath.Join(l.lock.path, effectsModelParent)
}

func (l *effectsLab) mkdir(run string) (string, string) {
	if !l.allows(run, effectsModelCase, effectsReady) {
		return "", dataOwnerNeedsCheck
	}
	l.phase = effectsStopped
	if verifyDirectory(l.parent, l.modelParentPath(), l.parentID) != "" ||
		!l.lock.withoutWork() || !l.lock.owns() {
		return "", dataOwnerNeedsCheck
	}

	h, disposition, code := createOwnedChild(l.parent, effectsModel, fileListDirectory|fileReadAttributes|fileAddFile,
		syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE, ntFileDirectoryFile)
	if code != "" {
		return "", dataOwnerNeedsCheck
	}
	l.target = h // Retain the original W1 handle for W2. A failed check leaves the entry intact.
	id, _, ok := handleID(h)
	if disposition != ntFileCreated || !ok || !validNonzeroID(id) ||
		syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil ||
		verifyDirectory(h, filepath.Join(l.modelParentPath(), effectsModel), id) != "" || !l.lock.owns() {
		return "", dataOwnerNeedsCheck
	}
	l.modelID, l.phase = id, effectsMkdirDone
	return id, ""
}

func (l *effectsLab) mark(run string) (string, string) {
	if !l.allows(run, effectsModelCase, effectsMkdirDone) {
		return "", dataOwnerNeedsCheck
	}
	l.phase = effectsStopped
	targetPath := filepath.Join(l.modelParentPath(), effectsModel)
	if verifyDirectory(l.parent, l.modelParentPath(), l.parentID) != "" ||
		verifyDirectory(l.target, targetPath, l.modelID) != "" || !l.lock.withoutWork() {
		return "", dataOwnerNeedsCheck
	}
	volume, _, _ := strings.Cut(l.modelID, ":")
	contents, code := scanTargetChildren(l.target, volume)
	if code != "" || len(contents) != 0 || !l.lock.owns() {
		return "", dataOwnerNeedsCheck
	}

	name := markerPrefix + effectsJob
	h, disposition, code := createOwnedChild(l.target, name, syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, ntFileNonDirectoryFile)
	if code != "" {
		return "", dataOwnerNeedsCheck
	}
	path := filepath.Join(targetPath, name)
	body := []byte(effectsJob)
	id, ok := effectsWriteNew(h, disposition, path, l.modelID, body, l.write)
	if syscall.CloseHandle(h) != nil || !ok || !l.lock.owns() ||
		verifyDirectory(l.target, targetPath, l.modelID) != "" {
		return "", dataOwnerNeedsCheck
	}
	return id, ""
}

func effectsFileID(h syscall.Handle, path, dirID string, size int) (string, bool) {
	id, attrs, identified := handleID(h)
	kind, err := syscall.GetFileType(h)
	volume, _, _ := strings.Cut(dirID, ":")
	if err != nil || kind != syscall.FILE_TYPE_DISK || !identified || !validNonzeroID(id) ||
		!strings.HasPrefix(id, volume+":") || attrs&(fileAttributeDirectory|unsupportedChildAttributes) != 0 ||
		!finalPathEquals(h, path) {
		return "", false
	}
	var standard dataOwnerFileInfo
	ok, _, _ := procGetFileInformationByHandleEx.Call(uintptr(h), classStandardInfo,
		uintptr(unsafe.Pointer(&standard)), unsafe.Sizeof(standard))
	return id, ok != 0 && standard.directory == 0 && standard.deletePending == 0 &&
		standard.links == 1 && standard.size == int64(size)
}

func effectsReadExact(h syscall.Handle, path, dirID, id string, want []byte) bool {
	if actual, ok := effectsFileID(h, path, dirID, len(want)); !ok || actual != id {
		return false
	}
	if _, err := syscall.Seek(h, 0, 0); err != nil {
		return false
	}
	// One extra byte distinguishes exact EOF from an unverified prefix.
	buf := make([]byte, len(want)+1)
	var used int
	for used < len(buf) {
		var n uint32
		err := syscall.ReadFile(h, buf[used:], &n, nil)
		if (err != nil && !errors.Is(err, syscall.ERROR_HANDLE_EOF)) || int(n) > len(buf)-used {
			return false
		}
		used += int(n)
		if n == 0 || errors.Is(err, syscall.ERROR_HANDLE_EOF) {
			after, ok := effectsFileID(h, path, dirID, len(want))
			return ok && after == id && bytes.Equal(buf[:used], want)
		}
	}
	return false
}

func effectsWriteNew(h syscall.Handle, disposition uintptr, path, parentID string, body []byte, write func(syscall.Handle, []byte) bool) (string, bool) {
	if disposition != ntFileCreated || syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return "", false
	}
	id, ok := effectsFileID(h, path, parentID, 0)
	return id, ok && write(h, body) && effectsReadExact(h, path, parentID, id, body)
}

// Use the stage handle for the rename and a simple name in its own directory.
// No ReplaceIfExists flag is set. A destination appearing after inspection must win.
func effectsPublishNew(h syscall.Handle) uint32 {
	var rename struct {
		replace   uint8
		root      syscall.Handle
		nameBytes uint32
		name      [64]uint16
	}
	for i := range len(effectsJournal) {
		rename.name[i] = uint16(effectsJournal[i])
	}
	rename.nameBytes = uint32(len(effectsJournal) * 2)
	var status ioStatusBlock
	result, _, _ := procEffectsSetInformation.Call(uintptr(h), uintptr(unsafe.Pointer(&status)),
		uintptr(unsafe.Pointer(&rename)), unsafe.Sizeof(rename), effectsRenameInfo)
	return uint32(result)
}

func (l *effectsLab) stageStillAlone(name, id string) bool {
	volume, _, _ := strings.Cut(l.lock.dirID, ":")
	items, code := scanTargetChildren(l.dir(), volume)
	if code != "" || !validTargetChildren(items, volume) {
		return false
	}
	found := false
	for _, item := range items {
		switch item.Name {
		case name:
			found = item.Kind == "file" && item.ID == id
		case effectsModelParent, effectsSource, dataOwnerFile:
		case effectsJournal:
			// Leave a late destination to the kernel's no-replace check.
		default:
			return false
		}
	}
	return found
}

func (l *effectsLab) publish(run string) (string, string) {
	if !l.allows(run, effectsJournalCase, effectsReady) {
		return "", dataOwnerNeedsCheck
	}
	l.phase = effectsStopped
	parent, parentID, ok := l.openDirectory(effectsModelParent, 0)
	if !ok {
		return "", dataOwnerNeedsCheck
	}
	defer syscall.CloseHandle(parent)
	source, sourceID, ok := l.openDirectory(effectsSource, 0)
	if !ok {
		return "", dataOwnerNeedsCheck
	}
	defer syscall.CloseHandle(source)
	parentVolume, _, _ := strings.Cut(parentID, ":")
	items, listCode := scanTargetChildren(parent, parentVolume)
	if listCode != "" || len(items) != 0 || !l.lock.withoutWork() || !l.lock.owns() {
		return "", dataOwnerNeedsCheck
	}

	body := effectsRevZero(l.lock.path, sourceID)
	name := effectsStagePrefix + l.run
	path := filepath.Join(l.lock.path, name)
	h, disposition, code := createOwnedChild(l.dir(), name, syscall.GENERIC_READ|syscall.GENERIC_WRITE|effectsDelete,
		0, ntFileNonDirectoryFile)
	if code != "" {
		return "", dataOwnerNeedsCheck
	}
	id, ok := effectsWriteNew(h, disposition, path, l.lock.dirID, body, l.write)
	if ok && l.beforePublish != nil {
		l.beforePublish(id)
	}

	// A relative reopen of the final name follows the successful handle rename.
	// The stage was opened without sharing, so close it first and verify that the name now refers to its ID.
	if !ok || !l.stageStillAlone(name, id) || !l.lock.owns() || !effectsReadExact(h, path, l.lock.dirID, id, body) {
		_ = syscall.CloseHandle(h)
		return "", dataOwnerNeedsCheck
	}
	l.renameStatus = effectsPublishNew(h)
	if l.renameStatus != 0 {
		_ = syscall.CloseHandle(h)
		return "", dataOwnerNeedsCheck
	}
	finalPath := filepath.Join(l.lock.path, effectsJournal)
	valid := effectsReadExact(h, finalPath, l.lock.dirID, id, body)
	if syscall.CloseHandle(h) != nil || !valid {
		return "", dataOwnerNeedsCheck
	}
	h, disposition, status, code := openRelativeChild(l.dir(), effectsJournal, syscall.GENERIC_READ,
		0, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return "", dataOwnerNeedsCheck
	}
	valid = disposition == ntFileOpened && effectsReadExact(h, finalPath, l.lock.dirID, id, body)
	if syscall.CloseHandle(h) != nil || !valid || !l.lock.owns() {
		return "", dataOwnerNeedsCheck
	}
	return id, ""
}

// The synthetic rev 0 record is the one-image copy plan from the fixed V2 contract.
// JSON has the same key order and indentation as persist.mjs. No later rev is encodable here.
func effectsRevZero(root, sourceID string) []byte {
	quote := func(s string) []byte {
		b, _ := json.Marshal(s)
		return b
	}
	parent := quote(filepath.Join(root, effectsModelParent))
	from := quote(filepath.Join(root, effectsSource))
	to := quote(filepath.Join(root, effectsModelParent, effectsModel))
	return fmt.Appendf(nil, effectsRevZeroJSON, effectsJob, from, to, quote(sourceID),
		to, from, to, to, from, from, parent)
}

const effectsRevZeroJSON = `{
  "format": 2,
  "rev": 0,
  "plan": {
    "jobId": "%s",
    "genBefore": 0,
    "steps": [
      {
        "kind": "image",
        "method": "copy",
        "from": %s,
        "to": %s,
        "fromId": %s
      }
    ],
    "ops": [
      {
        "op": "prepare",
        "dirs": [
          %s
        ],
        "marker": true
      },
      {
        "op": "copy",
        "kind": "image",
        "from": %s,
        "to": %s
      },
      {
        "op": "verify",
        "kinds": [
          "image"
        ]
      },
      {
        "op": "commit",
        "set": {
          "imageDir": %s
        },
        "previous": {
          "imageDir": %s
        }
      },
      {
        "op": "cleanup-originals",
        "paths": [
          %s
        ]
      }
    ],
    "intents": [
      {
        "i": 0,
        "op": "prepare",
        "state": "intent"
      }
    ]
  },
  "prepareNative": [
    {
      "kind": "image",
      "parent": %s,
      "parentId": null,
      "name": "Image_Model",
      "targetId": null,
      "phase": "pending"
    }
  ]
}`
