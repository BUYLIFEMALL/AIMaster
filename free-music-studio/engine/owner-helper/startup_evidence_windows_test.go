// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"bytes"
	"io"
	"slices"
	"strconv"
	"strings"
	"testing"
)

func TestStartupEvidenceWindowsPath(t *testing.T) {
	for _, tc := range []struct {
		path  string
		parts []string
	}{
		{`D:\`, nil},
		{`D:\AIMaster\한글 폴더`, []string{"AIMaster", "한글 폴더"}},
	} {
		parts, ok := startupEvidencePathParts(tc.path)
		if !ok || !slices.Equal(parts, tc.parts) {
			t.Fatalf("canonical drive path rejected: %q: %v", tc.path, parts)
		}
	}
	for _, input := range []string{
		"", `D:Relative`, `D:/Forward`, `\\share\disk`, `\\?\D:\Device`, `D:\A\..\B`,
		`D:\A\\B`, `D:\Name.`, `D:\Name `, `D:\CON`, `D:\A:stream`, "D:\\control\n",
	} {
		if _, ok := startupEvidencePathParts(input); ok {
			t.Fatalf("unproven path accepted: %q", input)
		}
	}
}

func TestStartupEvidenceWindowsAbsenceSources(t *testing.T) {
	for _, status := range []uint32{statusObjectNameNotFound, statusNoSuchFile} {
		if !startupEvidenceMissingName(status, "") || startupEvidenceMissingName(status, CodeIO) {
			t.Fatalf("absence must be a specific native status: %#x", status)
		}
	}
	for _, status := range []uint32{0, 0xc000003a /* path not found */, 0xc0000022 /* access denied */, statusSharing, statusFileIsDirectory} {
		if startupEvidenceMissingName(status, "") {
			t.Fatalf("non-absence status accepted: %#x", status)
		}
	}
}

func TestStartupEvidenceWindowsVerifiedEntries(t *testing.T) {
	const parent, dir, file = "11:99", "11:100", "11:101"
	if !startupEvidenceEntriesValid([]targetChild{}, dir, parent, false) ||
		!startupEvidenceEntriesValid([]targetChild{}, parent, "", true) ||
		startupEvidenceEntriesValid(nil, dir, parent, false) {
		t.Fatal("verified empty and missing listings must differ")
	}
	for _, name := range []string{startupEvidenceLeaf, strings.ToLower(startupEvidenceLeaf)} {
		entry := targetChild{Name: name, Kind: "directory", ID: dir}
		if startupEvidenceEntriesValid([]targetChild{entry}, parent, "", true) {
			t.Fatal("name collision accepted as absence")
		}
	}
	valid := []targetChild{
		{Name: startupEvidenceSettings, Kind: "file", ID: file},
		{Name: "unrelated", Kind: "directory", ID: "11:102"},
	}
	if !startupEvidenceEntriesValid(valid, dir, parent, false) {
		t.Fatal("verified unique listing rejected")
	}
	for _, bad := range []targetChild{
		{Name: "unrelated", Kind: "directory", ID: parent},
		{Name: "unrelated", Kind: "directory", ID: dir},
		{Name: "unrelated", Kind: "file", ID: file},
		{Name: "unrelated", Kind: "file", ID: "12:102"},
		{Name: "ENGINE-SETTINGS.JSON", Kind: "file", ID: "11:102"},
		{Name: dataOwnerFile, Kind: "directory", ID: "11:102"},
	} {
		if startupEvidenceEntriesValid([]targetChild{valid[0], bad}, dir, parent, false) {
			t.Fatalf("unverified observation accepted: %+v", bad)
		}
	}
}

func TestStartupEvidenceWindowsListingLimits(t *testing.T) {
	var entries []targetChild
	for n := range 25 {
		entries = append(entries, targetChild{
			Name: "item-" + strconv.Itoa(n), Kind: "file", ID: "11:" + strconv.Itoa(n+200),
		})
	}
	for _, tc := range []struct {
		dirID, parentID string
		absence         bool
	}{{"11:100", "11:99", false}, {"11:99", "", true}} {
		if !startupEvidenceEntriesValid(entries[:24], tc.dirID, tc.parentID, tc.absence) ||
			startupEvidenceEntriesValid(entries, tc.dirID, tc.parentID, tc.absence) {
			t.Fatal("bounded listing must hold on overflow")
		}
	}
}

func TestStartupEvidenceWindowsFixedBodyLimits(t *testing.T) {
	for _, name := range []string{startupEvidenceSettings, startupEvidenceJournal, startupEvidenceRevision} {
		if startupEvidenceLimit(name) != 65536 {
			t.Fatalf("unexpected evidence limit: %s", name)
		}
	}
	if startupEvidenceLimit(dataOwnerFile) != 160 {
		t.Fatal("owner format limit changed")
	}
	for _, name := range []string{"settings.json", "ENGINE-SETTINGS.JSON", "other", ".model-root-move.rev-0002", "nested\\engine-settings.json"} {
		if startupEvidenceLimit(name) != 0 {
			t.Fatalf("non-evidence read: %s", name)
		}
	}
}

func TestStartupEvidenceWindowsReadExact(t *testing.T) {
	for _, tc := range []struct {
		label    string
		input    []byte
		expected int
		ok       bool
	}{
		{"empty with EOF", []byte{}, 0, true},
		{"exact bytes with embedded NUL and LF", []byte{0, 13, 10, 0xff}, 4, true},
		{"early EOF", []byte("short"), 6, false},
		{"bytes beyond declared length", []byte("long"), 3, false},
	} {
		t.Run(tc.label, func(t *testing.T) {
			r := bytes.NewReader(tc.input)
			out, ok := startupEvidenceReadExact(tc.expected, func(b []byte) (int, error) {
				return r.Read(b[:1])
			})
			if ok != tc.ok || (ok && (out == nil || !bytes.Equal(out, tc.input))) || (!ok && out != nil) {
				t.Fatalf("unexpected bounded proof: %v, %t", out, ok)
			}
		})
	}
	for _, read := range []func([]byte) (int, error){
		func([]byte) (int, error) { return 0, io.ErrUnexpectedEOF },
		func(b []byte) (int, error) { return len(b) + 1, nil },
		func([]byte) (int, error) { return -1, nil },
	} {
		if out, ok := startupEvidenceReadExact(4, read); ok || out != nil {
			t.Fatal("an invalid reader produced a body proof")
		}
	}
}
