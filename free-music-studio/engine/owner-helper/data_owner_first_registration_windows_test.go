// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

const (
	firstFolderLabLeaf    = "FreeMusicEngine"
	firstFolderNeedsCheck = "needs-check"
	firstFolderExisting   = "existing"
	firstFolderCreated    = "created"
)

type firstFolderReply struct {
	state string
	id    string
}

type firstFolderObservation struct {
	reply       firstFolderReply
	absent      bool
	attempts    int
	disposition uintptr
	code        string
}

func observeFirstFolderReply(reply *firstFolderReply) firstFolderReply {
	if reply == nil {
		return firstFolderReply{state: firstFolderNeedsCheck}
	}
	return *reply
}

// registerFirstFolderInLab uses the verified parent for both lookup and creation.
// current and beforeEffect stand in for the live startup round inside this test binary.
func registerFirstFolderInLab(parentPath, parentID string, current func() bool, beforeEffect func()) (out firstFolderObservation) {
	out.reply = observeFirstFolderReply(nil)
	if !current() {
		return out
	}

	parents, code := startupEvidenceOpenParent(parentPath, parentID)
	if code != "" {
		return out
	}
	defer func() {
		if !closeDataOwnerHandles(parents) {
			out.reply = observeFirstFolderReply(nil)
		}
	}()
	if len(parents) < 2 {
		return out
	}

	// Reopen only the anchored direct parent with permission to create a subdirectory.
	parent, _, code := startupEvidenceOpenRelative(parents[len(parents)-2], filepath.Base(parentPath),
		startupEvidenceDirAccess|fileAddSubdirectory, startupEvidenceDirShare, ntFileDirectoryFile)
	if code != "" || parent == 0 {
		return out
	}
	parents = append(parents, parent)
	if verifyDirectory(parent, parentPath, parentID) != "" {
		return out
	}

	entry, status, code := startupEvidenceOpenRelative(parent, startupEvidenceLeaf,
		fileReadAttributes, startupEvidenceMetadataShare, 0)
	if status == 0 && code == "" {
		parents = append(parents, entry)
		out.reply.state = firstFolderExisting
		return out
	}
	if !startupEvidenceMissingName(status, code) {
		return out
	}
	out.absent = true

	if beforeEffect != nil {
		beforeEffect()
	}
	if verifyDirectory(parent, parentPath, parentID) != "" || !current() {
		return out
	}

	out.attempts++
	child, disposition, code := createOwnedChild(parent, startupEvidenceLeaf,
		startupEvidenceDirAccess, startupEvidenceDirShare, ntFileDirectoryFile)
	out.disposition, out.code = disposition, code
	if code == CodeEEXIST {
		out.reply.state = firstFolderExisting
		return out
	}
	if code != "" {
		return out
	}
	parents = append(parents, child)

	id, _, ok := handleID(child)
	volume, _, _ := strings.Cut(parentID, ":")
	if disposition != ntFileCreated || !ok || !validNonzeroID(id) || id == parentID ||
		!strings.HasPrefix(id, volume+":") || filepath.Base(finalDOSPath(child)) != startupEvidenceLeaf ||
		verifyDirectory(child, filepath.Join(parentPath, startupEvidenceLeaf), id) != "" ||
		verifyDirectory(parent, parentPath, parentID) != "" || !current() {
		return out
	}
	out.reply = firstFolderReply{state: firstFolderCreated, id: id}
	return out
}

func requireFirstFolderEntries(t *testing.T, path string, want ...string) {
	t.Helper()
	entries, err := os.ReadDir(path)
	if err != nil {
		t.Fatal(err)
	}
	names := make([]string, 0, len(entries))
	for _, entry := range entries {
		names = append(names, entry.Name())
	}
	if !slices.Equal(names, want) {
		t.Fatalf("folder entries = %v, want %v", names, want)
	}
}

func requireFirstFolderAbsent(t *testing.T, path string) {
	t.Helper()
	if _, err := os.Lstat(path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("expected no first folder, stat error = %v", err)
	}
}

func TestDataOwnerFirstRegistrationFolder(t *testing.T) {
	current := func() bool { return true }

	t.Run("creates only the fixed folder", func(t *testing.T) {
		f := newLockLabFixture(t)
		path := filepath.Join(f.path, firstFolderLabLeaf)
		parentID := idOfPath(t, f.path)
		requireFirstFolderAbsent(t, path)
		got := registerFirstFolderInLab(f.path, parentID, current, nil)
		if !got.absent || got.attempts != 1 || got.disposition != ntFileCreated || got.code != "" ||
			got.reply != (firstFolderReply{state: firstFolderCreated, id: idOfPath(t, path)}) ||
			got.reply.id == parentID || idOfPath(t, f.path) != parentID {
			t.Fatalf("first creation = %+v", got)
		}
		requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
		requireFirstFolderEntries(t, path)
	})

	t.Run("revoked or replaced round after absence", func(t *testing.T) {
		for _, mode := range []string{"closed", "replaced"} {
			t.Run(mode, func(t *testing.T) {
				f := newLockLabFixture(t)
				round := new(int)
				active := round
				got := registerFirstFolderInLab(f.path, idOfPath(t, f.path), func() bool { return active == round }, func() {
					active = nil
					if mode == "replaced" {
						active = new(int)
					}
				})
				want := firstFolderObservation{reply: firstFolderReply{state: firstFolderNeedsCheck}, absent: true}
				if got != want {
					t.Fatalf("revoked round = %+v", got)
				}
				requireFirstFolderEntries(t, f.path)
			})
		}
	})

	t.Run("parent identity mismatch", func(t *testing.T) {
		f := newLockLabFixture(t)
		other := lockLabDir(t, f.path, "other")
		got := registerFirstFolderInLab(f.path, idOfPath(t, other), current, nil)
		if got != (firstFolderObservation{reply: firstFolderReply{state: firstFolderNeedsCheck}}) {
			t.Fatalf("parent mismatch = %+v", got)
		}
		requireFirstFolderEntries(t, f.path, "other")
		requireFirstFolderEntries(t, other)
	})

	t.Run("preserves existing file or folder", func(t *testing.T) {
		for _, kind := range []string{"file", "folder"} {
			t.Run(kind, func(t *testing.T) {
				f := newLockLabFixture(t)
				path := filepath.Join(f.path, firstFolderLabLeaf)
				kept := path
				if kind == "folder" {
					lockLabDir(t, f.path, firstFolderLabLeaf)
					kept = filepath.Join(path, "kept.bin")
				}
				body := []byte("original fixture bytes")
				lockLabWrite(t, kept, body)
				id, keptID := idOfPath(t, path), idOfPath(t, kept)
				got := registerFirstFolderInLab(f.path, idOfPath(t, f.path), current, nil)
				if got != (firstFolderObservation{reply: firstFolderReply{state: firstFolderExisting}}) ||
					idOfPath(t, path) != id || idOfPath(t, kept) != keptID || !bytes.Equal(lockLabRead(t, kept), body) {
					t.Fatalf("existing %s = %+v", kind, got)
				}
				requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
				if kind == "folder" {
					requireFirstFolderEntries(t, path, filepath.Base(kept))
				}
			})
		}
	})

	t.Run("two requests after the same absence", func(t *testing.T) {
		f := newLockLabFixture(t)
		path, parentID := filepath.Join(f.path, firstFolderLabLeaf), idOfPath(t, f.path)
		arrived := make(chan struct{}, 2)
		release := make(chan struct{})
		results := make(chan firstFolderObservation, 2)
		for i := 0; i < 2; i++ {
			go func() {
				results <- registerFirstFolderInLab(f.path, parentID, current, func() {
					arrived <- struct{}{}
					<-release
				})
			}()
		}
		timer := time.NewTimer(lockLabTimeout)
		defer timer.Stop()
		for i := 0; i < 2; i++ {
			select {
			case <-arrived:
			case <-timer.C:
				close(release)
				<-results
				<-results
				t.Fatal("both requests did not reach the effect barrier")
			}
		}
		close(release)
		a, b := <-results, <-results
		if a.reply.state != firstFolderCreated {
			a, b = b, a
		}
		if !a.absent || a.attempts != 1 || a.disposition != ntFileCreated || a.code != "" ||
			a.reply != (firstFolderReply{state: firstFolderCreated, id: idOfPath(t, path)}) ||
			b != (firstFolderObservation{reply: firstFolderReply{state: firstFolderExisting}, absent: true, attempts: 1, code: CodeEEXIST}) ||
			idOfPath(t, f.path) != parentID {
			t.Fatalf("winner = %+v, other request = %+v", a, b)
		}
		requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
		requireFirstFolderEntries(t, path)
	})

	t.Run("uncertain or lost acknowledgement leaves evidence", func(t *testing.T) {
		for _, mode := range []string{"revoked after create", "dropped reply"} {
			t.Run(mode, func(t *testing.T) {
				f := newLockLabFixture(t)
				path, parentID := filepath.Join(f.path, firstFolderLabLeaf), idOfPath(t, f.path)
				kept := filepath.Join(f.path, "kept.bin")
				body := []byte("prior bytes")
				lockLabWrite(t, kept, body)
				keptID := idOfPath(t, kept)
				checks := 0
				got := registerFirstFolderInLab(f.path, parentID, func() bool {
					checks++
					return mode == "dropped reply" || checks < 3
				}, nil)
				childID := idOfPath(t, path)
				delivered := &got.reply
				if mode == "dropped reply" {
					if got.reply != (firstFolderReply{state: firstFolderCreated, id: childID}) {
						t.Fatalf("undelivered grant = %+v", got)
					}
					delivered = nil
				}
				if !got.absent || checks != 3 || got.attempts != 1 || got.disposition != ntFileCreated ||
					got.code != "" || observeFirstFolderReply(delivered) != (firstFolderReply{state: firstFolderNeedsCheck}) ||
					idOfPath(t, f.path) != parentID || idOfPath(t, path) != childID || idOfPath(t, kept) != keptID ||
					!bytes.Equal(lockLabRead(t, kept), body) {
					t.Fatalf("uncertain creation = %+v, checks = %d", got, checks)
				}
				requireFirstFolderEntries(t, f.path, firstFolderLabLeaf, "kept.bin")
				requireFirstFolderEntries(t, path)
			})
		}
	})
}
