// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

const (
	revisionName   = ".model-root-move.rev-0001"
	revisionFormat = "aimaster-native-prepare-revision-v1"
)

type revisionWitness struct {
	ID         string `json:"id"`
	SHA256     string `json:"sha256"`
	PlanSHA256 string `json:"planSha256"`
}

type revisionIntent struct {
	Kind     string  `json:"kind"`
	Parent   string  `json:"parent"`
	ParentID *string `json:"parentId"`
	Name     string  `json:"name"`
	TargetID *string `json:"targetId"`
	Phase    string  `json:"phase"`
}

type revisionNativeRecord struct {
	Format        int              `json:"format"`
	Rev           int              `json:"rev"`
	Plan          json.RawMessage  `json:"plan"`
	PrepareNative []revisionIntent `json:"prepareNative"`
}

type revisionEnvelope struct {
	Format   string               `json:"format"`
	JobID    string               `json:"jobId"`
	Previous revisionWitness      `json:"previous"`
	Record   revisionNativeRecord `json:"record"`
}

type revisionLab struct {
	lock     *dataOwnerLock
	run      string
	next     int
	parent   syscall.Handle
	parentID string
	source   syscall.Handle
	sourceID string
	initial  []byte
	previous revisionWitness

	write        func(syscall.Handle, []byte) bool
	beforeRename func(rev int, stageID string, verifiedBytes []byte)
	renameStatus uint32
}

func startRevisionLab(path, id string) (*revisionLab, string) {
	lock, code := acquireDataOwner(path, id, true)
	if code != "" {
		return nil, code
	}
	l := &revisionLab{lock: lock, run: lock.run, write: writeAndFlushMarker}
	// Use the tagged relative directory verification without invoking either effects case.
	view := effectsLab{lock: lock}
	var ok bool
	l.parent, l.parentID, ok = view.openDirectory(effectsModelParent, 0)
	if !ok {
		l.close()
		return nil, dataOwnerNeedsCheck
	}
	l.source, l.sourceID, ok = view.openDirectory(effectsSource, 0)
	if !ok {
		l.close()
		return nil, dataOwnerNeedsCheck
	}
	l.initial = effectsRevZero(path, l.sourceID)
	return l, ""
}

func (l *revisionLab) close() {
	if l.source != 0 {
		_ = syscall.CloseHandle(l.source)
		l.source = 0
	}
	if l.parent != 0 {
		_ = syscall.CloseHandle(l.parent)
		l.parent = 0
	}
	l.next = -1
	l.lock.release(false) // Keep armed evidence. This laboratory never resumes or cleans.
}

func (l *revisionLab) ready() bool {
	return l.lock.run == l.run && l.lock.owns() &&
		verifyDirectory(l.parent, filepath.Join(l.lock.path, effectsModelParent), l.parentID) == "" &&
		verifyDirectory(l.source, filepath.Join(l.lock.path, effectsSource), l.sourceID) == ""
}

func (l *revisionLab) take(run string, rev int) bool {
	ok := run == l.run && l.next == rev
	l.next = -1 // One attempt per phase, including a rejected or ambiguous request.
	return ok && l.ready()
}

func revisionDigest(raw []byte) string {
	hash := sha256.Sum256(raw)
	return hex.EncodeToString(hash[:])
}

func revisionPlanDigest(plan json.RawMessage) string {
	var canonical bytes.Buffer
	if json.Compact(&canonical, plan) != nil {
		return ""
	}
	return revisionDigest(canonical.Bytes())
}

func (l *revisionLab) initialRecord() (revisionNativeRecord, bool) {
	var record revisionNativeRecord
	err := json.Unmarshal(l.initial, &record)
	return record, err == nil && record.Format == 2 && record.Rev == 0 && len(record.Plan) != 0 &&
		len(record.PrepareNative) == 1 && record.PrepareNative[0] == (revisionIntent{
		Kind: "image", Parent: filepath.Join(l.lock.path, effectsModelParent), Name: effectsModel, Phase: "pending",
	})
}

func (l *revisionLab) begin(run string) (revisionWitness, string) {
	if !l.take(run, 0) {
		return revisionWitness{}, dataOwnerNeedsCheck
	}
	record, ok := l.initialRecord()
	if !ok {
		return revisionWitness{}, dataOwnerNeedsCheck
	}
	id, ok := l.publish(0, l.initial, nil)
	if !ok {
		return revisionWitness{}, dataOwnerNeedsCheck
	}
	l.previous = revisionWitness{ID: id, SHA256: revisionDigest(l.initial), PlanSHA256: revisionPlanDigest(record.Plan)}
	l.next = 1
	return l.previous, ""
}

func (l *revisionLab) advance(run string, expected revisionWitness) (string, string) {
	if !l.take(run, 1) || expected != l.previous {
		return "", dataOwnerNeedsCheck
	}
	record, ok := l.initialRecord()
	if !ok || revisionDigest(l.initial) != expected.SHA256 || revisionPlanDigest(record.Plan) != expected.PlanSHA256 {
		return "", dataOwnerNeedsCheck
	}
	// Keep this exact file open across the stage and publication. An existing incompatible
	// writer, a missing name, or a different object prevents any new stage.
	journal := filepath.Join(l.lock.path, effectsJournal)
	h, ok := l.openRecord(effectsJournal, syscall.FILE_SHARE_READ)
	if !ok {
		return "", dataOwnerNeedsCheck
	}
	previousStillMatches := func() bool {
		return effectsReadExact(h, journal, l.lock.dirID, expected.ID, l.initial)
	}
	if !previousStillMatches() {
		_ = syscall.CloseHandle(h)
		return "", dataOwnerNeedsCheck
	}
	record.Rev = 1
	record.PrepareNative[0].ParentID = &l.parentID
	record.PrepareNative[0].Phase = "mkdir-intent"
	body, err := json.MarshalIndent(revisionEnvelope{
		Format: revisionFormat, JobID: effectsJob, Previous: expected, Record: record,
	}, "", "  ")
	if err != nil {
		_ = syscall.CloseHandle(h)
		return "", dataOwnerNeedsCheck
	}
	id, published := l.publish(1, body, previousStillMatches)
	if syscall.CloseHandle(h) != nil || !published {
		return "", dataOwnerNeedsCheck
	}
	return id, ""
}

func (l *revisionLab) dir() syscall.Handle {
	return l.lock.dirs[len(l.lock.dirs)-1]
}

func (l *revisionLab) openRecord(name string, share uint32) (syscall.Handle, bool) {
	h, disposition, status, code := openRelativeChild(l.dir(), name, syscall.GENERIC_READ, share, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return 0, false
	}
	if disposition != ntFileOpened || syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		_ = syscall.CloseHandle(h)
		return 0, false
	}
	return h, true
}

func (l *revisionLab) stageName(rev int) string {
	return effectsStagePrefix + l.run + "-" + u64(uint64(rev))
}

func (l *revisionLab) namespace(want map[string]string, lateName string) bool {
	volume, _, _ := strings.Cut(l.lock.dirID, ":")
	entries, code := scanTargetChildren(l.dir(), volume)
	if code != "" || !validTargetChildren(entries, volume) {
		return false
	}
	var matched int
	for _, entry := range entries {
		if entry.Name == lateName && entry.Kind == "file" {
			// The kernel will refuse to overwrite the late destination.
			continue
		}
		if want[entry.Name] != entry.ID {
			return false
		}
		matched++
	}
	return matched == len(want)
}

func (l *revisionLab) publish(rev int, body []byte, previousStillMatches func() bool) (string, bool) {
	name := effectsJournal
	if rev == 1 {
		name = revisionName
	}
	want := map[string]string{dataOwnerFile: l.lock.fileID, effectsModelParent: l.parentID, effectsSource: l.sourceID}
	if rev == 1 {
		want[effectsJournal] = l.previous.ID
	}
	stillBound := func() bool {
		return l.ready() && (previousStillMatches == nil || previousStillMatches())
	}
	if !l.namespace(want, "") || !stillBound() {
		return "", false
	}

	stage := l.stageName(rev)
	path := filepath.Join(l.lock.path, stage)
	h, disposition, code := createOwnedChild(l.dir(), stage, syscall.GENERIC_READ|syscall.GENERIC_WRITE|effectsDelete,
		0, ntFileNonDirectoryFile)
	if code != "" {
		return "", false
	}
	id, ok := effectsWriteNew(h, disposition, path, l.lock.dirID, body, l.write)
	if ok && l.beforeRename != nil {
		l.beforeRename(rev, id, bytes.Clone(body))
	}
	want[stage] = id
	if !ok || !l.namespace(want, name) || !stillBound() || !effectsReadExact(h, path, l.lock.dirID, id, body) {
		_ = syscall.CloseHandle(h)
		return "", false
	}
	if rev == 0 {
		l.renameStatus = effectsPublishNew(h)
	} else {
		l.renameStatus = publishRevisionOne(h)
	}
	if l.renameStatus != 0 {
		_ = syscall.CloseHandle(h)
		return "", false
	}
	final := filepath.Join(l.lock.path, name)
	ok = effectsReadExact(h, final, l.lock.dirID, id, body)
	if syscall.CloseHandle(h) != nil || !ok {
		return "", false
	}
	opened, ok := l.openRecord(name, syscall.FILE_SHARE_READ)
	if !ok {
		return "", false
	}
	ok = effectsReadExact(opened, final, l.lock.dirID, id, body)
	delete(want, stage)
	want[name] = id
	valid := ok && l.namespace(want, "") && stillBound()
	return id, syscall.CloseHandle(opened) == nil && valid
}

// Only the fixed revision-one basename can be published. Zero flags mean no replacement.
// Windows resolves the simple name in the same directory as the open stage.
func publishRevisionOne(h syscall.Handle) uint32 {
	var rename struct {
		replace   uint8
		root      syscall.Handle
		nameBytes uint32
		name      [64]uint16
	}
	for i := range len(revisionName) {
		rename.name[i] = uint16(revisionName[i])
	}
	rename.nameBytes = uint32(len(revisionName) * 2)
	var result ioStatusBlock
	status, _, _ := procEffectsSetInformation.Call(uintptr(h), uintptr(unsafe.Pointer(&result)),
		uintptr(unsafe.Pointer(&rename)), unsafe.Sizeof(rename), effectsRenameInfo)
	return uint32(status)
}
