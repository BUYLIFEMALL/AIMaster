// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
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

func startupBridgeReadRequest(in io.Reader) (startupBridgeRequest, bool) {
	frame, err := io.ReadAll(io.LimitReader(in, startupBridgeRequestLimit+1))
	if err != nil || len(frame) < 2 || len(frame) > startupBridgeRequestLimit || !utf8.Valid(frame) ||
		frame[len(frame)-1] != '\n' || bytes.Count(frame, []byte("\n")) != 1 || bytes.ContainsRune(frame, '\r') {
		return startupBridgeRequest{}, false
	}
	line := frame[:len(frame)-1]
	if !bytes.Equal(line, bytes.TrimSpace(line)) {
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
	outcomes := make([]startupBridgeOutcome, 0, 3)
	for _, entry := range list.Entries {
		entries = append(entries, startupBridgeEntry(entry))
		limit := startupFileLimit(entry.Name)
		if entry.Kind != "file" || limit == 0 {
			continue
		}
		before := len(p.audit.opens)
		proof, detail := p.read(entry.Name, limit)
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
	line, err := json.Marshal(reply)
	if err != nil || len(line)+1 > startupBridgeReplyLimit {
		return 1
	}
	line = append(line, '\n')
	n, err := out.Write(line)
	if err != nil || n != len(line) {
		return 1
	}
	return 0
}

func TestMain(m *testing.M) {
	switch os.Getenv(startupBridgeModeEnv) {
	case "":
		os.Exit(m.Run())
	case "observe-v1":
		if len(os.Args) == 1 {
			os.Exit(startupBridgeRun(os.Stdin, os.Stdout, os.Getenv(lockLabRootEnv)))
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
