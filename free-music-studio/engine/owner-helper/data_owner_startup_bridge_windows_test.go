// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"testing"
	"unicode/utf8"
)

const (
	startupBridgeModeEnv      = "FMS_STARTUP_BRIDGE_MODE"
	startupBridgeRequestLimit = 1024
	startupBridgeReplyLimit   = 256 * 1024
)

var startupBridgeCase = regexp.MustCompile("^case-lock-[a-f0-9]{32}$")

type startupBridgeRequest struct {
	id             int64
	fixture, dirID string
}

type startupBridgeEntry struct {
	Name  string `json:"name"`
	Kind  string `json:"kind"`
	ID    string `json:"id"`
	Plain bool   `json:"plain"`
}

type startupBridgeList struct {
	DirID    string               `json:"dirId"`
	Kind     string               `json:"kind"`
	Plain    bool                 `json:"plain"`
	Complete bool                 `json:"complete"`
	Entries  []startupBridgeEntry `json:"entries"`
}

type startupBridgeProof struct {
	DirID     string `json:"dirId"`
	EntryID   string `json:"entryId"`
	OpenedID  string `json:"openedId"`
	FinalID   string `json:"finalId"`
	Kind      string `json:"kind"`
	Plain     bool   `json:"plain"`
	LinkCount uint32 `json:"linkCount"`
	EOF       bool   `json:"eof"`
	Length    int    `json:"length"`
	Base64    string `json:"base64"`
}

type startupBridgeOutcome struct {
	Name  string              `json:"name"`
	Proof *startupBridgeProof `json:"proof,omitempty"`
	Error string              `json:"error,omitempty"`
}

type startupBridgeObservation struct {
	List  startupBridgeList      `json:"list"`
	Files []startupBridgeOutcome `json:"files"`
}

type startupBridgeReply struct {
	Version int                       `json:"v"`
	ID      int64                     `json:"id"`
	OK      bool                      `json:"ok"`
	Result  *startupBridgeObservation `json:"result,omitempty"`
	Error   string                    `json:"error,omitempty"`
}

func startupBridgeRequestLine(in io.Reader) []byte {
	frame, err := io.ReadAll(io.LimitReader(in, startupBridgeRequestLimit+1))
	if err != nil || len(frame) < 2 || len(frame) > startupBridgeRequestLimit || !utf8.Valid(frame) ||
		frame[len(frame)-1] != '\n' || bytes.Count(frame, []byte("\n")) != 1 || bytes.ContainsRune(frame, '\r') {
		return nil
	}
	line := frame[:len(frame)-1]
	if !bytes.Equal(line, bytes.TrimSpace(line)) {
		return nil
	}
	return line
}

func startupBridgeReadRequest(in io.Reader) (startupBridgeRequest, bool) {
	line := startupBridgeRequestLine(in)
	if line == nil {
		return startupBridgeRequest{}, false
	}
	fields, ok := strictObject(line, map[string]bool{"v": true, "id": true, "case": true, "dirId": true})
	if !ok || len(fields) != 4 || !bytes.Equal(fields["v"], []byte("1")) {
		return startupBridgeRequest{}, false
	}
	id, ok := parseID(fields["id"])
	var fixture, dirID string
	if !ok || id == 0 || json.Unmarshal(fields["case"], &fixture) != nil ||
		!startupBridgeCase.MatchString(fixture) || json.Unmarshal(fields["dirId"], &dirID) != nil || !validNonzeroID(dirID) {
		return startupBridgeRequest{}, false
	}
	return startupBridgeRequest{id: id, fixture: fixture, dirID: dirID}, true
}

func startupBridgeRoot(root string) bool {
	return filepath.Clean(root) == root && filepath.Dir(root) == lockLabBase &&
		lockLabRootName.MatchString(filepath.Base(root))
}

func startupBridgeReadError(name, detail string, opened []startupOpen) string {
	last := startupOpen{}
	if len(opened) != 0 {
		last = opened[len(opened)-1]
	}
	switch detail {
	case "owner-busy":
		if name == dataOwnerFile && len(opened) == 1 && last.native && last.status == statusSharing {
			return "owner-busy"
		}
	case "evidence-changed":
		if len(opened) == 1 && last.native &&
			(last.status == statusObjectNameNotFound || last.status == statusNoSuchFile) {
			return "entry-gone"
		}
		return "evidence-changed"
	case "read-denied", "read-unproven":
		return detail
	}
	return "read-unknown"
}

func startupBridgeObserve(p *startupProbe) (*startupBridgeObservation, string) {
	return startupBridgeObserveFiles(p, "", startupFileLimit)
}

func startupBridgeObserveFiles(p *startupProbe, parentID string, limitFor func(string) int) (*startupBridgeObservation, string) {
	list, detail := p.list()
	if detail != "" {
		switch detail {
		case "parent-unproven", "evidence-changed", "read-denied":
			return nil, detail
		default:
			return nil, "listing-unknown"
		}
	}
	entries := make([]startupBridgeEntry, 0, len(list.Entries))
	for _, entry := range list.Entries {
		if entry.ID == parentID {
			return nil, "listing-unknown"
		}
		entries = append(entries, startupBridgeEntry(entry))
	}
	outcomes := make([]startupBridgeOutcome, 0, 3)
	for _, entry := range list.Entries {
		limit := limitFor(entry.Name)
		if entry.Kind != "file" || limit == 0 {
			continue
		}
		before := len(p.audit.opens)
		proof, detail := p.readListed(entry.Name, limit)
		if detail != "" {
			outcomes = append(outcomes, startupBridgeOutcome{
				Name: entry.Name, Error: startupBridgeReadError(entry.Name, detail, p.audit.opens[before:]),
			})
			continue
		}
		outcomes = append(outcomes, startupBridgeOutcome{
			Name: entry.Name, Proof: &startupBridgeProof{
				DirID: proof.DirID, EntryID: proof.EntryID, OpenedID: proof.OpenedID, FinalID: proof.FinalID,
				Kind: proof.Kind, Plain: proof.Plain, LinkCount: proof.LinkCount, EOF: proof.EOF,
				Length: len(proof.Bytes), Base64: base64.StdEncoding.EncodeToString(proof.Bytes),
			},
		})
	}
	return &startupBridgeObservation{
		List:  startupBridgeList{DirID: list.DirID, Kind: list.Kind, Plain: list.Plain, Complete: list.Complete, Entries: entries},
		Files: outcomes,
	}, ""
}

func startupBridgeRun(in io.Reader, out io.Writer, root string) int {
	req, ok := startupBridgeReadRequest(in)
	if !ok || !startupBridgeRoot(root) {
		return 2
	}
	reply := startupBridgeReply{Version: 1, ID: req.id}
	probe, detail := openStartupProbe(root, filepath.Join(root, req.fixture, "Data"), req.dirID, &startupAudit{})
	if detail != "" {
		reply.Error = "parent-unproven"
	} else {
		reply.Result, reply.Error = startupBridgeObserve(probe)
		parentOK := probe.verifyParent()
		if !probe.close() || !parentOK {
			reply.Result, reply.Error = nil, "read-unknown"
		}
		reply.OK = reply.Error == ""
	}
	return startupBridgeWriteReply(out, reply, startupBridgeReplyLimit)
}

func startupBridgeWriteReply(out io.Writer, reply any, limit int) int {
	line, err := json.Marshal(reply)
	if err != nil || len(line)+1 > limit {
		return 1
	}
	line = append(line, '\n')
	n, err := out.Write(line)
	if err != nil || n != len(line) {
		return 1
	}
	return 0
}

const (
	startupBoundarySettings   = "engine-settings.json"
	startupBoundaryReplyLimit = 320 * 1024
	startupBoundaryTargetName = "Data"
)

type startupBoundaryRequest struct {
	id                           int64
	op, fixture, parentID, dirID string
}

type startupBoundaryLookup struct {
	ParentID    string  `json:"parentId"`
	Name        string  `json:"name"`
	ParentKind  string  `json:"parentKind"`
	ParentPlain bool    `json:"parentPlain"`
	Supported   bool    `json:"supported"`
	Direct      bool    `json:"direct"`
	Complete    bool    `json:"complete"`
	Kind        string  `json:"kind"`
	ChildID     *string `json:"childId"`
	ChildPlain  *bool   `json:"childPlain"`
}

type startupBoundaryReply struct {
	Version int    `json:"v"`
	ID      int64  `json:"id"`
	Op      string `json:"op"`
	OK      bool   `json:"ok"`
	Result  any    `json:"result,omitempty"`
	Error   string `json:"error,omitempty"`
}

func startupBoundaryReadRequest(in io.Reader) (startupBoundaryRequest, bool) {
	line := startupBridgeRequestLine(in)
	if line == nil {
		return startupBoundaryRequest{}, false
	}
	fields, ok := strictObject(line, map[string]bool{"v": true, "id": true, "op": true, "case": true, "parentId": true, "dirId": true})
	if !ok || !bytes.Equal(fields["v"], []byte("2")) {
		return startupBoundaryRequest{}, false
	}
	id, ok := parseID(fields["id"])
	req := startupBoundaryRequest{id: id}
	if !ok || id == 0 || json.Unmarshal(fields["op"], &req.op) != nil ||
		json.Unmarshal(fields["case"], &req.fixture) != nil || !startupBridgeCase.MatchString(req.fixture) ||
		json.Unmarshal(fields["parentId"], &req.parentID) != nil || !validNonzeroID(req.parentID) {
		return startupBoundaryRequest{}, false
	}
	switch req.op {
	case "lookup":
		if len(fields) == 5 {
			return req, true
		}
	case "observe":
		if len(fields) == 6 && json.Unmarshal(fields["dirId"], &req.dirID) == nil &&
			validNonzeroID(req.dirID) && req.dirID != req.parentID {
			return req, true
		}
	}
	return startupBoundaryRequest{}, false
}

func startupBoundaryReadTarget(parent *startupProbe, allowAbsence bool) (syscall.Handle, string, string) {
	const share = syscall.FILE_SHARE_READ | syscall.FILE_SHARE_WRITE
	h, status, code := parent.openChild(parent.dirHandle(), startupBoundaryTargetName, "directory", startupDirAccess, share, ntFileDirectoryFile)
	if status != 0 || code != "" {
		attempt := parent.audit.opens[len(parent.audit.opens)-1]
		if status == startupAccessDenied && attempt.native && code == "" {
			return 0, "", "read-denied"
		}
		if !allowAbsence || !attempt.native || code != "" ||
			(status != statusObjectNameNotFound && status != statusNoSuchFile) {
			return 0, "", "parent-unproven"
		}
		list, detail := parent.list()
		if detail != "" || !list.Complete {
			return 0, "", "listing-unknown"
		}
		for _, entry := range list.Entries {
			if strings.EqualFold(entry.Name, startupBoundaryTargetName) || entry.ID == parent.dirID {
				return 0, "", "evidence-changed"
			}
		}
		return 0, "", ""
	}
	// The exact leaf returned by the same handle detects a case-only alias.
	id, _, ok := handleID(h)
	path := filepath.Join(parent.dir, startupBoundaryTargetName)
	if !ok || id == parent.dirID || !parent.readMetadata(h, targetChild{Name: startupBoundaryTargetName, ID: id, Kind: "directory"}) ||
		verifyDirectory(h, path, id) != "" {
		if syscall.CloseHandle(h) != nil {
			return 0, "", "read-unknown"
		}
		return 0, "", "parent-unproven"
	}
	return h, id, ""
}

func startupBoundaryLimit(name string) int {
	if name == startupBoundarySettings {
		return startupJournalCap
	}
	return startupFileLimit(name)
}

func startupBoundaryInspect(root string, req startupBoundaryRequest) (result any, detail string) {
	anchor := filepath.Join(root, req.fixture, "Anchor")
	parent, detail := openStartupProbe(root, anchor, req.parentID, &startupAudit{})
	if detail != "" {
		return nil, "parent-unproven"
	}
	var dataHandle syscall.Handle
	defer func() {
		dataClosed := dataHandle == 0 || syscall.CloseHandle(dataHandle) == nil
		if !parent.close() || !dataClosed {
			result, detail = nil, "read-unknown"
		}
	}()
	if finalDOSPath(parent.dirHandle()) != anchor {
		return nil, "parent-unproven"
	}
	var id string
	dataHandle, id, detail = startupBoundaryReadTarget(parent, req.op == "lookup")
	if detail != "" {
		return nil, detail
	}
	path := filepath.Join(anchor, startupBoundaryTargetName)
	switch req.op {
	case "lookup":
		lookup := startupBoundaryLookup{
			ParentID: req.parentID, Name: startupBoundaryTargetName, ParentKind: "directory",
			ParentPlain: true, Supported: true, Direct: true, Complete: true, Kind: "absent",
		}
		if dataHandle != 0 {
			plain := true
			lookup.Kind, lookup.ChildID, lookup.ChildPlain = "directory", &id, &plain
		}
		result = lookup
	case "observe":
		if dataHandle == 0 || id != req.dirID {
			return nil, "evidence-changed"
		}
		// The child relative to the held Anchor uses the existing bounded read probe.
		data := &startupProbe{dir: path, dirID: id, volume: parent.volume, handles: []syscall.Handle{dataHandle},
			audit: parent.audit, scan: parent.scan, readBytes: parent.readBytes}
		result, detail = startupBridgeObserveFiles(data, req.parentID, startupBoundaryLimit)
	}
	if !parent.verifyParent() || finalDOSPath(parent.dirHandle()) != anchor ||
		(dataHandle != 0 && (verifyDirectory(dataHandle, path, id) != "" || filepath.Base(finalDOSPath(dataHandle)) != startupBoundaryTargetName)) {
		return nil, "evidence-changed"
	}
	return result, detail
}

func startupBoundaryRun(in io.Reader, out io.Writer, root string) int {
	req, ok := startupBoundaryReadRequest(in)
	if !ok || !startupBridgeRoot(root) {
		return 2
	}
	reply := startupBoundaryReply{Version: 2, ID: req.id, Op: req.op}
	result, detail := startupBoundaryInspect(root, req)
	if detail == "" {
		reply.OK, reply.Result = true, result
	} else {
		reply.Error = detail
	}
	return startupBridgeWriteReply(out, reply, startupBoundaryReplyLimit)
}

func TestMain(m *testing.M) {
	switch os.Getenv(startupBridgeModeEnv) {
	case "":
		os.Exit(m.Run())
	case "observe-v1":
		if len(os.Args) == 1 {
			os.Exit(startupBridgeRun(os.Stdin, os.Stdout, os.Getenv(lockLabRootEnv)))
		}
	case "observe-v2":
		if len(os.Args) == 1 {
			os.Exit(startupBoundaryRun(os.Stdin, os.Stdout, os.Getenv(lockLabRootEnv)))
		}
	}
	os.Exit(2)
}

func TestStartupBridgeRequestFraming(t *testing.T) {
	good := "{\"v\":1,\"id\":4,\"case\":\"case-lock-" + strings.Repeat("c", 32) + "\",\"dirId\":\"11:22\"}\n"
	if request, ok := startupBridgeReadRequest(strings.NewReader(good)); !ok ||
		request.id != 4 || request.dirID != "11:22" || request.fixture != "case-lock-"+strings.Repeat("c", 32) {
		t.Fatal("정확한 합성 요청 프레임을 거절함")
	}
	for _, raw := range []string{"", strings.TrimSuffix(good, "\n"), good + good, good + "\n", " " + good,
		strings.Replace(good, "\"id\":4", "\"id\":4,\"id\":4", 1),
		strings.Replace(good, "\"id\":4", "\"id\":9007199254740992", 1),
		strings.Replace(good, "\"v\":1", "\"v\":2", 1),
		strings.Replace(good, "case-lock-", "../case-lock-", 1),
		strings.Replace(good, "11:22", "11:0", 1),
		strings.Repeat("x", startupBridgeRequestLimit+1),
		string([]byte{0xff, 0x0a}),
	} {
		if _, ok := startupBridgeReadRequest(strings.NewReader(raw)); ok {
			t.Fatal("불완전·잘못된 요청이 프레임 검사를 통과함")
		}
	}
}

func TestStartupBridgeReadErrorProvenance(t *testing.T) {
	realShare := []startupOpen{{native: true, status: statusSharing}}
	realGone := []startupOpen{{native: true, status: statusObjectNameNotFound}}
	if startupBridgeReadError(dataOwnerFile, "owner-busy", realShare) != "owner-busy" ||
		startupBridgeReadError(effectsJournal, "owner-busy", realShare) != "read-unknown" ||
		startupBridgeReadError(dataOwnerFile, "owner-busy", []startupOpen{{status: statusSharing}}) != "read-unknown" ||
		startupBridgeReadError(effectsJournal, "evidence-changed", realGone) != "entry-gone" ||
		startupBridgeReadError(effectsJournal, "evidence-changed", nil) != "evidence-changed" {
		t.Fatal("NTFS 오류 출처의 고정 판정이 바뀜")
	}
}

func TestStartupBoundaryRequestFraming(t *testing.T) {
	lookup := fmt.Sprintf(`{"v":2,"id":1,"op":"lookup","case":"case-lock-%s","parentId":"11:99"}`, strings.Repeat("c", 32))
	observe := strings.Replace(lookup[:len(lookup)-1]+`,"dirId":"11:100"}`, `"lookup"`, `"observe"`, 1)
	for _, raw := range []string{lookup, observe} {
		if _, ok := startupBoundaryReadRequest(strings.NewReader(raw + "\n")); !ok {
			t.Fatal("valid v2 operation rejected")
		}
	}
	for _, raw := range []string{
		lookup, lookup + "\r\n", lookup + "\n{}\n",
		strings.Replace(lookup, `"v":2`, `"v":1`, 1) + "\n",
		strings.Replace(lookup, `"id":1`, `"id":1,"id":1`, 1) + "\n",
		strings.Replace(lookup, `"lookup"`, `"mkdir"`, 1) + "\n",
		strings.Replace(lookup, `"lookup"`, `"observe"`, 1) + "\n",
		strings.Replace(observe, `"observe"`, `"lookup"`, 1) + "\n",
		strings.Replace(observe, `"11:100"`, `"11:99"`, 1) + "\n",
		strings.Replace(lookup, "case-lock-", "../case-lock-", 1) + "\n",
		lookup[:len(lookup)-1] + `,"name":"Data"}` + "\n",
		lookup[:len(lookup)-1] + `,"path":"D:\\Tools"}` + "\n",
		strings.Repeat("x", startupBridgeRequestLimit+1) + "\n",
	} {
		if _, ok := startupBoundaryReadRequest(strings.NewReader(raw)); ok {
			t.Fatal("invalid v2 request accepted")
		}
	}
}

func TestStartupBoundaryAbsentNeedsNativeResultAndCompleteList(t *testing.T) {
	f := newLockLabFixture(t)
	anchor := lockLabDir(t, f.path, "Anchor")
	parent := newStartupProbe(t, anchor, idOfPath(t, anchor))
	for _, status := range []uint32{startupAccessDenied, statusObjectNameNotFound, statusNoSuchFile} {
		parent.openFailure = func(string) uint32 { return status }
		h, id, detail := startupBoundaryReadTarget(parent, true)
		if h != 0 || id != "" || detail != "parent-unproven" || parent.audit.scans != 0 {
			t.Fatalf("injected status %#x yielded absence or triggered a list", status)
		}
	}
	parent.openFailure = nil
	parent.scan = func(syscall.Handle, string) ([]targetChild, string) { return nil, CodeUnprovable }
	if h, id, detail := startupBoundaryReadTarget(parent, true); h != 0 || id != "" || detail != "listing-unknown" {
		t.Fatal("native name absence bypassed an incomplete list")
	}
	parent.scan = scanTargetChildren
	if h, id, detail := startupBoundaryReadTarget(parent, true); h != 0 || id != "" || detail != "" {
		t.Fatal("verified native and listed absence was not observed")
	}
	assertStartupAudit(t, parent.audit)
}

func TestStartupBoundarySettingsShortReadHasNoProof(t *testing.T) {
	f := newLockLabFixture(t)
	dir := lockLabDir(t, lockLabDir(t, f.path, "Anchor"), "Data")
	lockLabWrite(t, filepath.Join(dir, startupBoundarySettings), []byte("{\"gen\":4}"))
	p := newStartupProbe(t, dir, idOfPath(t, dir))
	requireStartupList(t, p)
	if _, detail := p.read(startupBoundarySettings, startupJournalCap); detail != "read-unproven" {
		t.Fatal("v1 allowed settings body")
	}
	p.readBytes = func(_ syscall.Handle, buf []byte, got *uint32, _ *syscall.Overlapped) error {
		buf[0], *got = '{', 1
		return syscall.ERROR_HANDLE_EOF
	}
	if proof, detail := p.readListed(startupBoundarySettings, startupJournalCap); detail != "read-unproven" || proof.Bytes != nil {
		t.Fatal("injected partial body released a file proof")
	}
	assertStartupAudit(t, p.audit)
}
