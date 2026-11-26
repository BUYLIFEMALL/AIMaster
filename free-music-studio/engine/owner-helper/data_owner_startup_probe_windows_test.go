// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"testing"
	"unsafe"
)

const (
	startupPeerEnv        = "FMS_OWNER_STARTUP_PROBE_PEER"
	startupJournalCap     = 65536
	startupAccessDenied   = 0xC0000022
	startupDirAccess      = fileListDirectory | fileReadAttributes | synchronize
	startupBodyAccess     = fileReadData | fileReadAttributes | synchronize
	startupMetadataAccess = fileReadAttributes | synchronize
)

type startupOpen struct {
	purpose             string
	access, disposition uint32
	status              uint32
	native              bool
}

type startupAudit struct {
	opens        []startupOpen
	scans, reads int
}

type startupEntry struct {
	Name, Kind, ID string
	Plain          bool
}

type startupList struct {
	DirID, Kind     string
	Plain, Complete bool
	Entries         []startupEntry
}

type startupProof struct {
	DirID, EntryID, OpenedID, FinalID, Kind string
	Plain                                   bool
	LinkCount                               uint32
	EOF                                     bool
	Bytes                                   []byte
}

// A failure returns no complete listing or file proof. The probe is local to the tagged Go test.
type startupProbe struct {
	dir, dirID, volume string
	handles            []syscall.Handle
	audit              *startupAudit
	listing            []startupEntry

	scan           func(syscall.Handle, string) ([]targetChild, string)
	readBytes      func(syscall.Handle, []byte, *uint32, *syscall.Overlapped) error
	afterFirstScan func()
	openFailure    func(purpose string) uint32
}

func startupValidFixture(base, dir string) bool {
	rel, err := filepath.Rel(base, dir)
	if err != nil || filepath.Clean(dir) != dir || !strings.HasPrefix(dir, "D:\\") {
		return false
	}
	parts := strings.Split(rel, "\\")
	if len(parts) < 2 || !strings.HasPrefix(parts[0], "case-lock-") {
		return false
	}
	for _, name := range parts {
		if name == "." || name == ".." || !validTargetChildName(name) {
			return false
		}
	}
	return true
}

func openStartupProbe(base, dir, dirID string, audit *startupAudit) (*startupProbe, string) {
	if !startupValidFixture(base, dir) || !validNonzeroID(dirID) {
		return nil, "parent-unproven"
	}
	volume, _, _ := strings.Cut(dirID, ":")
	p := &startupProbe{dir: dir, dirID: dirID, volume: volume, audit: audit, scan: scanTargetChildren, readBytes: syscall.ReadFile}
	root := dir[:3]
	rootName, err := syscall.UTF16PtrFromString(root)
	if err != nil {
		return nil, "parent-unproven"
	}
	shareDir := uint32(syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE)
	p.audit.opens = append(p.audit.opens, startupOpen{
		purpose: "drive", access: startupDirAccess, disposition: syscall.OPEN_EXISTING, native: true,
	})
	h, err := syscall.CreateFile(rootName, startupDirAccess, shareDir, nil, syscall.OPEN_EXISTING,
		fileFlagBackupSemantics|fileFlagOpenReparsePoint, 0)
	if err != nil {
		return nil, "parent-unproven"
	}
	p.handles = append(p.handles, h)
	keep := false
	defer func() {
		if !keep {
			p.close()
		}
	}()
	rootID, attrs, ok := handleID(h)
	if !ok || !p.sameVolume(rootID) || attrs&fileAttributeDirectory == 0 || attrs&fileAttributeReparse != 0 ||
		!dataOwnerNTFS(h) || !finalPathEquals(h, root) || syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, "parent-unproven"
	}

	prefix := root
	for _, name := range strings.Split(dir[3:], "\\") {
		child, status, code := p.openChild(h, name, "directory", startupDirAccess, shareDir, ntFileDirectoryFile)
		if status != 0 || code != "" {
			return nil, "parent-unproven"
		}
		p.handles = append(p.handles, child)
		prefix = filepath.Join(prefix, name)
		id, _, ok := handleID(child)
		if !ok || !p.sameVolume(id) || verifyDirectory(child, prefix, id) != "" {
			return nil, "parent-unproven"
		}
		h = child
	}
	if !p.verifyParent() {
		return nil, "parent-unproven"
	}
	keep = true
	return p, ""
}

func (p *startupProbe) dirHandle() syscall.Handle {
	return p.handles[len(p.handles)-1]
}

func (p *startupProbe) close() bool {
	ok := closeDataOwnerHandles(p.handles)
	p.handles, p.listing = nil, nil
	return ok
}

func (p *startupProbe) verifyParent() bool {
	return len(p.handles) != 0 && verifyDirectory(p.dirHandle(), p.dir, p.dirID) == "" && dataOwnerNTFS(p.dirHandle())
}

func (p *startupProbe) sameVolume(id string) bool {
	return validNonzeroID(id) && strings.HasPrefix(id, p.volume+":")
}

func (p *startupProbe) openChild(parent syscall.Handle, name, purpose string, access, share, kind uint32) (syscall.Handle, uint32, string) {
	attempt := startupOpen{purpose: purpose, access: access, disposition: ntFileOpen}
	if p.openFailure != nil {
		if status := p.openFailure(purpose); status != 0 {
			attempt.status = status
			p.audit.opens = append(p.audit.opens, attempt)
			return 0, status, ""
		}
	}
	h, opened, status, code := openRelativeChild(parent, name, access, share, kind, ntFileOpen)
	attempt.status, attempt.native = status, true
	p.audit.opens = append(p.audit.opens, attempt)
	if status != 0 || code != "" {
		return 0, status, code
	}
	if opened != ntFileOpened || syscall.SetHandleInformation(h, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		_ = syscall.CloseHandle(h)
		return 0, 0, "open-unproven"
	}
	return h, 0, ""
}

func (p *startupProbe) readMetadata(h syscall.Handle, entry targetChild) bool {
	kind, err := syscall.GetFileType(h)
	id, attrs, ok := handleID(h)
	final := finalDOSPath(h)
	return err == nil && kind == syscall.FILE_TYPE_DISK && ok && p.sameVolume(id) &&
		id == entry.ID && observedChildKind(attrs) == entry.Kind &&
		filepath.Base(final) == entry.Name && strings.EqualFold(filepath.Dir(final), p.dir)
}

func (p *startupProbe) scanOnce() ([]targetChild, bool) {
	p.audit.scans++
	entries, code := p.scan(p.dirHandle(), p.volume)
	return entries, code == "" && validTargetChildren(entries, p.volume)
}

func (p *startupProbe) list() (startupList, string) {
	p.listing = nil
	if !p.verifyParent() {
		return startupList{}, "parent-unproven"
	}
	before, ok := p.scanOnce()
	if !ok {
		return startupList{}, "listing-unknown"
	}
	if p.afterFirstScan != nil {
		p.afterFirstScan()
	}
	children := make([]syscall.Handle, 0, len(before))
	defer func() { _ = closeDataOwnerHandles(children) }()
	entries := make([]startupEntry, 0, len(before))
	for _, entry := range before {
		kind := uint32(ntFileNonDirectoryFile)
		if entry.Kind == "directory" {
			kind = ntFileDirectoryFile
		}
		// Attribute-only opens can observe a share-zero holder without reading its bytes.
		share := uint32(syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE | fileShareDelete)
		h, status, code := p.openChild(p.dirHandle(), entry.Name, "metadata", startupMetadataAccess, share, kind)
		if status != 0 || code != "" {
			return startupList{}, startupOpenDetail(status, "listing-unknown", false)
		}
		children = append(children, h)
		if !p.readMetadata(h, entry) {
			return startupList{}, "evidence-changed"
		}
		entries = append(entries, startupEntry{entry.Name, entry.Kind, entry.ID, true})
	}
	after, ok := p.scanOnce()
	if !ok {
		return startupList{}, "listing-unknown"
	}
	if !slices.Equal(before, after) || !p.verifyParent() {
		return startupList{}, "evidence-changed"
	}
	if !closeDataOwnerHandles(children) {
		children = nil
		return startupList{}, "listing-unknown"
	}
	children = nil
	p.listing = entries
	return startupList{DirID: p.dirID, Kind: "directory", Plain: true, Complete: true, Entries: slices.Clone(entries)}, ""
}

func startupOpenDetail(status uint32, unknown string, confirmedOwnerRead bool) string {
	switch status {
	case statusObjectNameNotFound, statusNoSuchFile:
		return "evidence-changed"
	case statusSharing:
		if confirmedOwnerRead {
			return "owner-busy"
		}
	case startupAccessDenied:
		return "read-denied"
	}
	return unknown
}

func startupFileLimit(name string) int {
	switch name {
	case dataOwnerFile:
		return dataOwnerMaxBytes
	case effectsJournal, revisionName:
		return startupJournalCap
	default:
		return 0
	}
}

func (p *startupProbe) read(name string, limit int) (startupProof, string) {
	if limit <= 0 || limit != startupFileLimit(name) {
		return startupProof{}, "read-unproven"
	}
	return p.readListed(name, limit)
}

// Callers select a fixed, bounded file before using the listed-entry proof.
func (p *startupProbe) readListed(name string, limit int) (startupProof, string) {
	if !p.verifyParent() {
		return startupProof{}, "parent-unproven"
	}
	at := slices.IndexFunc(p.listing, func(entry startupEntry) bool { return entry.Name == name })
	if at < 0 {
		if p.listing == nil {
			return startupProof{}, "listing-unknown"
		}
		return startupProof{}, "not-listed"
	}
	entry := p.listing[at]
	if entry.Kind != "file" {
		return startupProof{}, "read-unproven"
	}
	h, status, code := p.openChild(p.dirHandle(), name, "body", startupBodyAccess, syscall.FILE_SHARE_READ, ntFileNonDirectoryFile)
	if status != 0 || code != "" {
		attempt := p.audit.opens[len(p.audit.opens)-1]
		return startupProof{}, startupOpenDetail(status, "read-unknown", name == dataOwnerFile && attempt.native && code == "")
	}
	result, detail := p.readBound(h, targetChild{Name: entry.Name, ID: entry.ID, Kind: entry.Kind}, limit)
	if syscall.CloseHandle(h) != nil || !p.verifyParent() {
		return startupProof{}, "read-unknown"
	}
	return result, detail
}

func startupFileShape(h syscall.Handle, limit int) (dataOwnerFileInfo, bool) {
	var shape dataOwnerFileInfo
	ok, _, _ := procGetFileInformationByHandleEx.Call(uintptr(h), classStandardInfo,
		uintptr(unsafe.Pointer(&shape)), unsafe.Sizeof(shape))
	return shape, ok != 0 && shape.size >= 0 && shape.size <= int64(limit) &&
		shape.links == 1 && shape.deletePending == 0 && shape.directory == 0
}

func (p *startupProbe) readBound(h syscall.Handle, entry targetChild, limit int) (startupProof, string) {
	if !p.readMetadata(h, entry) {
		return startupProof{}, "evidence-changed"
	}
	opened, _, ok := handleID(h)
	shape, stable := startupFileShape(h, limit)
	if !ok || !stable || opened != entry.ID {
		return startupProof{}, "read-unproven"
	}
	buf := make([]byte, limit+1)
	used := 0
	for used < len(buf) {
		var n uint32
		p.audit.reads++
		err := p.readBytes(h, buf[used:], &n, nil)
		eof := errors.Is(err, syscall.ERROR_HANDLE_EOF)
		if n > uint32(len(buf)-used) || (err != nil && !eof) {
			return startupProof{}, "read-unknown"
		}
		used += int(n)
		if n != 0 && !eof {
			continue
		}
		final, _, ok := handleID(h)
		after, stable := startupFileShape(h, limit)
		if !ok || !stable || opened != final || shape.size != after.size || int64(used) != after.size || !p.readMetadata(h, entry) {
			return startupProof{}, "read-unproven"
		}
		return startupProof{DirID: p.dirID, EntryID: entry.ID, OpenedID: opened, FinalID: final,
			Kind: "file", Plain: true, LinkCount: after.links, EOF: true, Bytes: bytes.Clone(buf[:used])}, ""
	}
	return startupProof{}, "read-unproven"
}

func assertStartupAudit(t *testing.T, audit *startupAudit) {
	t.Helper()
	const readOnlyMask = uint32(fileReadData | fileReadAttributes | synchronize)
	for _, intent := range audit.opens {
		access, disposition := uint32(startupDirAccess), uint32(ntFileOpen)
		switch intent.purpose {
		case "drive":
			disposition = syscall.OPEN_EXISTING
		case "directory":
		case "metadata":
			access = startupMetadataAccess
		case "body":
			access = startupBodyAccess
		default:
			t.Fatalf("미등록 읽기 의도: %+v", intent)
		}
		if intent.access&^readOnlyMask != 0 || intent.access != access || intent.disposition != disposition {
			t.Fatalf("읽기 이외 권한 또는 생성 디스포지션: %+v", intent)
		}
	}
}

func newStartupProbe(t *testing.T, dir, id string) *startupProbe {
	t.Helper()
	audit := &startupAudit{}
	p, code := openStartupProbe(lockLabRoot(t), dir, id, audit)
	if code != "" || p == nil {
		t.Fatalf("합성 읽기 핸들 검증 실패: %s", code)
	}
	t.Cleanup(func() {
		if !p.close() {
			t.Error("읽기 핸들 닫기 실패")
		}
		assertStartupAudit(t, audit)
	})
	return p
}

func requireStartupList(t *testing.T, p *startupProbe) startupList {
	t.Helper()
	base := p.audit.scans
	list, code := p.list()
	if code != "" || !list.Complete || !list.Plain || list.Kind != "directory" || list.DirID != p.dirID ||
		list.Entries == nil || p.audit.scans != base+2 {
		t.Fatalf("합성 목록 2회 완결 미확인: %+v / %s", list, code)
	}
	return list
}

func requireStartupListHold(t *testing.T, p *startupProbe, want string) {
	t.Helper()
	list, code := p.list()
	if code != want || list.Complete || list.Entries != nil {
		t.Fatalf("목록 보류 %s 기대, 목록 %+v 응답 %s", want, list, code)
	}
}

func requireStartupReadHold(t *testing.T, p *startupProbe, name string, cap int, want string) {
	t.Helper()
	proof, code := p.read(name, cap)
	if code != want || proof.EOF || proof.Bytes != nil || proof.OpenedID != "" {
		t.Fatalf("본문 보류 %s 기대, 응답 %s", want, code)
	}
}

func requireStartupProof(t *testing.T, p *startupProbe, name string, expected []byte, id string) {
	t.Helper()
	opened := len(p.audit.opens)
	proof, code := p.read(name, startupFileLimit(name))
	if code != "" || proof.DirID != p.dirID || proof.EntryID != id || proof.OpenedID != id || proof.FinalID != id ||
		proof.Kind != "file" || !proof.Plain || !proof.EOF || proof.LinkCount != 1 ||
		!bytes.Equal(proof.Bytes, expected) || len(p.audit.opens) != opened+1 {
		t.Fatalf("단일 열기의 읽기 증거 검증 실패: %s", code)
	}
}

func TestStartupProbeCompleteListAndFixedReads(t *testing.T) {
	f := newLockLabFixture(t)
	data := lockLabDir(t, f.path, "Data")
	p := newStartupProbe(t, data, idOfPath(t, data))
	if len(requireStartupList(t, p).Entries) != 0 || len(requireStartupList(t, p).Entries) != 0 {
		t.Fatal("합성 폴더가 비어 있지 않음")
	}
	count := len(p.audit.opens)
	requireStartupReadHold(t, p, dataOwnerFile, dataOwnerMaxBytes, "not-listed")
	requireStartupReadHold(t, p, "other", startupJournalCap, "read-unproven")
	if len(p.audit.opens) != count || names(t, data) != "" {
		t.Fatal("없는 증거/가변 이름을 열거나 새 파일을 만듦")
	}

	models := lockLabDir(t, data, "Models")
	files := map[string][]byte{
		effectsJournal:                 []byte("exact journal bytes"),
		revisionName:                   []byte("exact revision bytes"),
		dataOwnerFile:                  dataOwnerRecord(p.dirID, strings.Repeat("a", 32), "clean"),
		effectsStagePrefix + "fixture": []byte("unused stage evidence"),
	}
	for name, body := range files {
		lockLabWrite(t, filepath.Join(data, name), body)
	}
	first, second := requireStartupList(t, p), requireStartupList(t, p)
	if !slices.Equal(first.Entries, second.Entries) || len(first.Entries) != len(files)+1 {
		t.Fatal("두 합성 목록 불일치")
	}
	for _, entry := range first.Entries {
		wantKind := "file"
		if entry.Name == filepath.Base(models) {
			wantKind = "directory"
		}
		if !entry.Plain || entry.ID != idOfPath(t, filepath.Join(data, entry.Name)) ||
			entry.Kind != wantKind {
			t.Fatalf("이름·종류·정체성 불일치: %+v", entry)
		}
	}
	reads := p.audit.reads
	for _, name := range []string{effectsJournal, revisionName, dataOwnerFile} {
		requireStartupProof(t, p, name, files[name], idOfPath(t, filepath.Join(data, name)))
	}
	if p.audit.reads <= reads {
		t.Fatal("실제 ReadFile 호출이 없었음")
	}
	requireStartupReadHold(t, p, effectsStagePrefix+"fixture", startupJournalCap, "read-unproven")
	for name, body := range files {
		if !bytes.Equal(lockLabRead(t, filepath.Join(data, name)), body) {
			t.Fatal("읽기 이후 고정 합성 바이트가 바뀜")
		}
	}
}

func TestStartupProbeBoundsAndLinkCount(t *testing.T) {
	t.Run("entry-limit", func(t *testing.T) {
		f := newLockLabFixture(t)
		data := lockLabDir(t, f.path, "Data")
		p := newStartupProbe(t, data, idOfPath(t, data))
		// Reuse the fixed listing cap, with exact and one-over real directory contents.
		for i := range maxTargetChildren {
			lockLabWrite(t, filepath.Join(data, fmt.Sprintf("fixed-%02d", i)), []byte("x"))
		}
		if len(requireStartupList(t, p).Entries) != maxTargetChildren {
			t.Fatal("정확한 상한의 목록이 비어 있음")
		}
		lockLabWrite(t, filepath.Join(data, "overflow"), []byte("x"))
		before := p.audit.scans
		requireStartupListHold(t, p, "listing-unknown")
		if p.audit.scans != before+1 {
			t.Fatal("상한 초과 후 재시도함")
		}
		requireStartupReadHold(t, p, effectsJournal, startupJournalCap, "listing-unknown")
	})
	for _, name := range []string{effectsJournal, revisionName, dataOwnerFile} {
		t.Run(name, func(t *testing.T) {
			f := newLockLabFixture(t)
			data := lockLabDir(t, f.path, "Data")
			p := newStartupProbe(t, data, idOfPath(t, data))
			path := filepath.Join(data, name)
			limit := startupFileLimit(name)
			body := bytes.Repeat([]byte{0xa5}, limit)
			lockLabWrite(t, path, body)
			requireStartupList(t, p)
			id := idOfPath(t, path)
			requireStartupProof(t, p, name, body, id)
			if err := os.WriteFile(path, append(bytes.Clone(body), byte(7)), 0o600); err != nil {
				t.Fatal(err)
			}
			requireStartupList(t, p)
			before := p.audit.reads
			requireStartupReadHold(t, p, name, limit, "read-unproven")
			if p.audit.reads != before || idOfPath(t, path) != id || len(lockLabRead(t, path)) != limit+1 {
				t.Fatal("한도 초과 파일을 읽거나 바꿈")
			}
		})
	}
	t.Run("external-link-in-same-fixture", func(t *testing.T) {
		f := newLockLabFixture(t)
		data := lockLabDir(t, f.path, "Data")
		path := filepath.Join(data, effectsJournal)
		link := filepath.Join(f.path, "second-link")
		body := []byte("preserve linked bytes")
		lockLabWrite(t, path, body)
		if err := os.Link(path, link); err != nil {
			t.Fatal(err)
		}
		id := idOfPath(t, path)
		p := newStartupProbe(t, data, idOfPath(t, data))
		requireStartupList(t, p)
		requireStartupReadHold(t, p, effectsJournal, startupJournalCap, "read-unproven")
		if p.audit.reads != 0 {
			t.Fatal("링크 수 검증 전 바이트를 읽음")
		}
		effectsWitness(t, path, id, body)
		effectsWitness(t, link, id, body)
	})
}

func TestStartupProbeRejectsUnverifiedPaths(t *testing.T) {
	f := newLockLabFixture(t)
	actual := lockLabDir(t, f.path, "Actual")
	data := lockLabDir(t, actual, "Data")
	body := []byte("ordinary data")
	journal := filepath.Join(data, effectsJournal)
	lockLabWrite(t, journal, body)
	id := idOfPath(t, data)
	journalID := idOfPath(t, journal)
	alias := filepath.Join(f.path, "Alias")
	finalAlias := filepath.Join(f.path, "Final")
	for _, pair := range [][2]string{{alias, actual}, {finalAlias, data}} {
		if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", pair[0], pair[1]).CombinedOutput(); err != nil {
			t.Fatalf("합성 정션 생성 실패: %v / %s", err, out)
		}
	}
	volume, leaf, _ := strings.Cut(id, ":")
	otherVolume := "0"
	if volume == otherVolume {
		otherVolume = "1"
	}
	for _, sample := range []struct{ dir, want string }{
		{filepath.Join(alias, "Data"), id},
		{finalAlias, id},
		{data, idOfPath(t, actual)},
		{data, otherVolume + ":" + leaf},
		{filepath.Join(f.path, "Missing"), id},
	} {
		audit := &startupAudit{}
		p, code := openStartupProbe(lockLabRoot(t), sample.dir, sample.want, audit)
		if p != nil || code != "parent-unproven" || audit.scans != 0 || audit.reads != 0 {
			t.Fatalf("경로/부모/볼륨 정체성을 확인하지 않고 관측함: %s", code)
		}
		assertStartupAudit(t, audit)
	}
	p := newStartupProbe(t, data, id)
	link := filepath.Join(data, "Child")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", link, actual).CombinedOutput(); err != nil {
		t.Fatalf("합성 직계 정션 생성 실패: %v / %s", err, out)
	}
	requireStartupListHold(t, p, "listing-unknown")
	if err := os.Remove(link); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(journal, filepath.Join(data, "Saved")); err != nil {
		t.Fatal(err)
	}
	dirSlot := lockLabDir(t, data, effectsJournal)
	requireStartupList(t, p)
	requireStartupReadHold(t, p, effectsJournal, startupJournalCap, "read-unproven")
	effectsWitness(t, filepath.Join(data, "Saved"), journalID, body)
	if idOfPath(t, dirSlot) == journalID {
		t.Fatal("파일과 디렉터리의 증거 ID가 같음")
	}
}

func TestStartupProbeRealNamespaceRaces(t *testing.T) {
	for _, mode := range []string{"late-new", "gone", "replacement"} {
		t.Run(mode, func(t *testing.T) {
			f := newLockLabFixture(t)
			data := lockLabDir(t, f.path, "Data")
			path := filepath.Join(data, effectsJournal)
			body := []byte("same bytes, checked identity")
			if mode != "late-new" {
				lockLabWrite(t, path, body)
			}
			p := newStartupProbe(t, data, idOfPath(t, data))
			change := func() {
				if mode != "late-new" {
					if err := os.Rename(path, filepath.Join(f.path, "earlier")); err != nil {
						t.Fatal(err)
					}
				}
				if mode != "gone" {
					lockLabWrite(t, path, body)
				}
			}
			p.afterFirstScan = change
			requireStartupListHold(t, p, "evidence-changed")
			if p.audit.reads != 0 {
				t.Fatal("경합한 열거 중 파일 본문 접근")
			}
			requireStartupReadHold(t, p, effectsJournal, startupJournalCap, "listing-unknown")
		})
	}
	for _, mode := range []string{"missing-after-list", "same-bytes-different-id-after-list"} {
		t.Run(mode, func(t *testing.T) {
			f := newLockLabFixture(t)
			data := lockLabDir(t, f.path, "Data")
			path := filepath.Join(data, effectsJournal)
			body := []byte("observed evidence")
			lockLabWrite(t, path, body)
			p := newStartupProbe(t, data, idOfPath(t, data))
			id := idOfPath(t, path)
			requireStartupList(t, p)
			saved := filepath.Join(f.path, "earlier")
			if err := os.Rename(path, saved); err != nil {
				t.Fatal(err)
			}
			if mode != "missing-after-list" {
				lockLabWrite(t, path, body)
			}
			before := len(p.audit.opens)
			requireStartupReadHold(t, p, effectsJournal, startupJournalCap, "evidence-changed")
			if len(p.audit.opens) != before+1 || p.audit.reads != 0 {
				t.Fatal("사라짐/교체 보류 뒤 재시도 또는 본문 읽기")
			}
			effectsWitness(t, saved, id, body)
		})
	}
}

func TestStartupProbeInjectedFailuresNoRetry(t *testing.T) {
	for _, mode := range []string{"partial-scan", "access-denied", "simulated-sharing", "io", "short-eof"} {
		t.Run(mode, func(t *testing.T) {
			f := newLockLabFixture(t)
			data := lockLabDir(t, f.path, "Data")
			name := effectsJournal
			if mode == "simulated-sharing" {
				name = dataOwnerFile
			}
			path := filepath.Join(data, name)
			body := []byte("keep these bytes")
			lockLabWrite(t, path, body)
			id := idOfPath(t, path)
			p := newStartupProbe(t, data, idOfPath(t, data))
			if mode == "partial-scan" {
				p.scan = func(syscall.Handle, string) ([]targetChild, string) {
					return []targetChild{{Name: effectsJournal, ID: id, Kind: "file"}}, CodeIO
				}
				requireStartupListHold(t, p, "listing-unknown")
				if p.audit.scans != 1 || p.audit.reads != 0 {
					t.Fatal("부분 목록을 받은 뒤 재시도")
				}
				effectsWitness(t, path, id, body)
				return
			}
			requireStartupList(t, p)
			var detail string
			switch mode {
			case "access-denied":
				detail = "read-denied"
				p.openFailure = func(string) uint32 { return startupAccessDenied }
			case "simulated-sharing":
				detail = "read-unknown"
				p.openFailure = func(string) uint32 { return statusSharing }
			case "io":
				detail = "read-unknown"
				p.readBytes = func(syscall.Handle, []byte, *uint32, *syscall.Overlapped) error { return syscall.Errno(30) }
			case "short-eof":
				detail = "read-unproven"
				p.readBytes = func(syscall.Handle, []byte, *uint32, *syscall.Overlapped) error { return syscall.ERROR_HANDLE_EOF }
			}
			before := len(p.audit.opens)
			requireStartupReadHold(t, p, name, startupFileLimit(name), detail)
			expectedReads := 1
			if mode == "access-denied" || mode == "simulated-sharing" {
				expectedReads = 0
			}
			if len(p.audit.opens) != before+1 || p.audit.reads != expectedReads {
				t.Fatal("주입 오류 뒤 재시도 또는 초과 읽기")
			}
			effectsWitness(t, path, id, body)
		})
	}
}

func TestStartupProbeActualSharingAndOwnerExit(t *testing.T) {
	f := newLockLabFixture(t)
	data := lockLabDir(t, f.path, "Data")
	id := idOfPath(t, data)
	p := newStartupProbe(t, data, id)
	owner := f.peer(t, "owner", data, id)
	if r := owner.request(t, "claim"); r.State != "held" {
		t.Fatalf("합성 보유자 잠금 실패: %+v", r)
	}
	before := owner.request(t, "snapshot")
	if before.State != "snapshot" || !strings.HasSuffix(before.Record, "\narmed\n") {
		t.Fatal("별도 보유 프로세스의 상태 확인 실패")
	}
	requireStartupList(t, p)
	calls := len(p.audit.opens)
	requireStartupReadHold(t, p, dataOwnerFile, dataOwnerMaxBytes, "owner-busy")
	if len(p.audit.opens) != calls+1 || p.audit.reads != 0 {
		t.Fatal("실제 공유 충돌에서 재시도하거나 바이트에 접근")
	}
	if attempt := p.audit.opens[calls]; !attempt.native || attempt.status != statusSharing {
		t.Fatalf("실제 NTFS 공유 충돌 상태 미확인: %+v", attempt)
	}
	if err := owner.cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	owner.await(t, false)
	if !owner.settled {
		t.Fatal("만든 소유 프로세스가 종료되지 않음")
	}
	requireStartupList(t, p)
	requireStartupProof(t, p, dataOwnerFile, []byte(before.Record), before.ID)
	effectsWitness(t, filepath.Join(data, dataOwnerFile), before.ID, []byte(before.Record))
	effectsAbsent(t, filepath.Join(data, effectsJournal))
}

func TestStartupProbeSharingOnJournalIsUncertain(t *testing.T) {
	f := newLockLabFixture(t)
	data := lockLabDir(t, f.path, "Data")
	path := filepath.Join(data, effectsJournal)
	body := []byte("journal held by a synthetic writer")
	lockLabWrite(t, path, body)
	id := idOfPath(t, path)
	name, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		t.Fatal(err)
	}
	// This is fixture setup outside the probe and its read-only permission audit.
	h, err := syscall.CreateFile(name, syscall.GENERIC_WRITE, 0, nil, syscall.OPEN_EXISTING, 0, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if h != 0 {
			_ = syscall.CloseHandle(h)
		}
	}()
	p := newStartupProbe(t, data, idOfPath(t, data))
	requireStartupList(t, p)
	calls := len(p.audit.opens)
	requireStartupReadHold(t, p, effectsJournal, startupJournalCap, "read-unknown")
	if len(p.audit.opens) != calls+1 {
		t.Fatal("일반 저널 공유 충돌에서 열기 수가 달라짐")
	}
	attempt := p.audit.opens[calls]
	if !attempt.native || attempt.status != statusSharing || p.audit.reads != 0 {
		t.Fatalf("일반 저널 공유 충돌과 소유 잠금 혼동: %+v", attempt)
	}
	if syscall.CloseHandle(h) != nil {
		t.Fatal("합성 작성 핸들을 닫지 못함")
	}
	h = 0
	effectsWitness(t, path, id, body)
}

func TestStartupProbePeerEntry(t *testing.T) {
	if os.Getenv(startupPeerEnv) != "read" {
		t.Skip("startup reader fixture process entry only")
	}
	base := lockLabRoot(t)
	dir := os.Getenv("FMS_OWNER_STARTUP_PROBE_DIR")
	id := os.Getenv("FMS_OWNER_STARTUP_PROBE_ID")
	if !startupValidFixture(base, dir) {
		t.Fatal("합성 자식 경로 확인 실패")
	}
	input := bufio.NewScanner(os.Stdin)
	enc := json.NewEncoder(os.Stdout)
	send := func(r lockLabReply) {
		if err := enc.Encode(r); err != nil {
			t.Fatal(err)
		}
	}
	send(lockLabReply{State: "ready", PID: os.Getpid()})
	if !input.Scan() || input.Text() != "observe" {
		return
	}
	p := newStartupProbe(t, dir, id)
	p.afterFirstScan = func() {
		send(lockLabReply{State: "before-complete"}) // Only a barrier, never a successful listing.
		input.Scan()
		t.Fatal("읽기 종료 장벽이 풀림")
	}
	requireStartupList(t, p)
}

func TestStartupProbeReaderExitBeforeComplete(t *testing.T) {
	f := newLockLabFixture(t)
	data := lockLabDir(t, f.path, "Data")
	id := idOfPath(t, data)
	path := filepath.Join(data, effectsJournal)
	body := []byte("keep me")
	lockLabWrite(t, path, body)
	journalID := idOfPath(t, path)

	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestStartupProbePeerEntry$")
	cmd.Env = append(cmd.Environ(), startupPeerEnv+"=read",
		"FMS_OWNER_STARTUP_PROBE_DIR="+data, "FMS_OWNER_STARTUP_PROBE_ID="+id)
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	peer := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 16), wait: make(chan error, 1)}
	f.children = append(f.children, peer)
	t.Cleanup(func() {
		if peer.settled {
			return
		}
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			f.keep = true
			t.Error(err)
			return
		}
		peer.await(t, false)
	})
	go func() {
		lines := bufio.NewScanner(out)
		for lines.Scan() {
			peer.lines <- lines.Text()
		}
		close(peer.lines)
		peer.wait <- cmd.Wait()
	}()
	if ready := peer.recv(t); ready.State != "ready" || ready.PID != cmd.Process.Pid || ready.PID == os.Getpid() {
		t.Fatal("시험이 만든 NTFS 자식 정체성 불명")
	}
	if barrier := peer.request(t, "observe"); barrier.State != "before-complete" {
		t.Fatal("완결 전 종료 장벽 미확인")
	}
	if err := cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	peer.await(t, false)
	if !peer.settled {
		t.Fatal("만든 읽기 프로세스 종료 미확인")
	}
	if line, ok := <-peer.lines; ok {
		t.Fatalf("부분 결과를 종료 뒤 내보냄: %q", line)
	}
	effectsWitness(t, path, journalID, body)
	if names(t, data) != effectsJournal {
		t.Fatal("읽기 프로세스가 빚은 추가 파일")
	}
}
