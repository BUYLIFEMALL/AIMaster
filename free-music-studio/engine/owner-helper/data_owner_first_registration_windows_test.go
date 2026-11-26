// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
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

// The handle belongs to the folder phase and stays open only during the follow-up.
type firstRegistrationDirectory struct {
	handle             syscall.Handle
	path, id, parentID string
	current            func() bool
}

func observeFirstFolderReply(reply *firstFolderReply) firstFolderReply {
	if reply == nil {
		return firstFolderReply{state: firstFolderNeedsCheck}
	}
	return *reply
}

// registerFirstFolderInLab uses the verified parent for both lookup and creation.
// current and beforeEffect stand in for the live startup round inside this test binary.
func registerFirstFolderInLab(parentPath, parentID string, current func() bool, beforeEffect func()) firstFolderObservation {
	return registerFirstFolderWithFollowupInLab(parentPath, parentID, current, beforeEffect, nil)
}

func registerFirstFolderWithFollowupInLab(parentPath, parentID string, current func() bool, beforeEffect func(),
	followup func(firstRegistrationDirectory)) (out firstFolderObservation) {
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

	access := uint32(startupEvidenceDirAccess)
	if followup != nil {
		access |= fileAddFile
	}
	out.attempts++
	child, disposition, code := createOwnedChild(parent, startupEvidenceLeaf, access, startupEvidenceDirShare, ntFileDirectoryFile)
	out.disposition, out.code = disposition, code
	if code == CodeEEXIST {
		out.reply.state = firstFolderExisting
		return out
	}
	if code != "" {
		return out
	}
	parents = append(parents, child)

	path := filepath.Join(parentPath, startupEvidenceLeaf)
	id, _, ok := handleID(child)
	volume, _, _ := strings.Cut(parentID, ":")
	if disposition != ntFileCreated || !ok || !validNonzeroID(id) || id == parentID ||
		!strings.HasPrefix(id, volume+":") || filepath.Base(finalDOSPath(child)) != startupEvidenceLeaf ||
		verifyDirectory(child, path, id) != "" ||
		verifyDirectory(parent, parentPath, parentID) != "" || !current() {
		return out
	}
	out.reply = firstFolderReply{state: firstFolderCreated, id: id}
	if followup != nil {
		followup(firstRegistrationDirectory{
			handle: child, path: path, id: id, parentID: parentID,
			current: func() bool {
				return verifyDirectory(parent, parentPath, parentID) == "" &&
					verifyDirectory(child, path, id) == "" && current()
			},
		})
	}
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

const firstLockLabName = ".aimaster-data-owner.lock"

type firstLockLabHooks struct {
	onFolder     func(firstRegistrationDirectory)
	beforeCreate func()
	write        func(syscall.Handle, []byte) (int, error)
	flush        func(dir, file syscall.Handle) error
}

type firstLockReply struct {
	state            string
	folderID, lockID string
}

type firstLockEffects struct {
	creates, writes, flushes, reads int
}

type firstLockObservation struct {
	reply       firstLockReply
	effects     firstLockEffects
	disposition uintptr
	code        string
}

func observeFirstLockReply(reply *firstLockReply) firstLockReply {
	if reply == nil {
		return firstLockReply{state: dataOwnerNeedsCheck}
	}
	return *reply
}

func registerFirstLockInLab(parentPath, parentID, run string, current func() bool, hooks firstLockLabHooks) firstLockObservation {
	out := firstLockObservation{reply: observeFirstLockReply(nil)}
	folder := registerFirstFolderWithFollowupInLab(parentPath, parentID, current, nil, func(dir firstRegistrationDirectory) {
		if hooks.onFolder != nil {
			hooks.onFolder(dir)
		}
		out = createFirstLockInLab(dir, run, hooks)
	})
	if folder.reply.state != firstFolderCreated {
		out.reply = observeFirstLockReply(nil)
	}
	return out
}

func createFirstLockInLab(dir firstRegistrationDirectory, run string, hooks firstLockLabHooks) (out firstLockObservation) {
	out.reply = observeFirstLockReply(nil)
	if !dir.current() {
		return out
	}
	volume, _, _ := strings.Cut(dir.id, ":")
	items, code := scanTargetChildren(dir.handle, volume)
	if code != "" || len(items) != 0 {
		return out
	}
	if hooks.beforeCreate != nil {
		hooks.beforeCreate()
	}
	if !dir.current() {
		return out
	}

	out.effects.creates++
	file, disposition, code := createOwnedChild(dir.handle, dataOwnerFile,
		syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, ntFileNonDirectoryFile)
	out.disposition, out.code = disposition, code
	if code != "" {
		return out
	}
	defer func() {
		if syscall.CloseHandle(file) != nil {
			out.reply = observeFirstLockReply(nil)
		}
	}()
	id, size, ok := inspectDataOwnerFile(file, dir.path, dir.id)
	if disposition != ntFileCreated || !ok || size != 0 || id == dir.id || id == dir.parentID ||
		filepath.Base(finalDOSPath(file)) != dataOwnerFile ||
		syscall.SetHandleInformation(file, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return out
	}

	// Listing the held directory never opens an existing lock by name.
	onlyNewLock := func() bool {
		items, code := scanTargetChildren(dir.handle, volume)
		return code == "" && len(items) == 1 &&
			items[0] == (targetChild{Name: dataOwnerFile, Kind: "file", ID: id})
	}
	if !onlyNewLock() || !dir.current() {
		return out
	}

	want := dataOwnerRecord(dir.id, run, "armed")
	write := hooks.write
	if write == nil {
		write = writeFirstLockLabBytes
	}
	out.effects.writes++
	wrote, err := write(file, want)
	if err != nil || wrote != len(want) || !dir.current() {
		return out
	}

	out.effects.flushes++
	if hooks.flush != nil {
		err = hooks.flush(dir.handle, file)
	} else {
		err = syscall.FlushFileBuffers(file)
	}
	if err != nil || !dir.current() {
		return out
	}
	owned := dataOwnerLock{file: file, path: dir.path, dirID: dir.id, fileID: id}
	out.effects.reads++
	got, ok := owned.read()
	if !ok || !bytes.Equal(got, want) || !onlyNewLock() || !dir.current() {
		return out
	}
	out.reply = firstLockReply{state: "registered", folderID: dir.id, lockID: id}
	return out
}

func writeFirstLockLabBytes(file syscall.Handle, body []byte) (int, error) {
	var wrote uint32
	err := syscall.WriteFile(file, body, &wrote, nil)
	return int(wrote), err
}

func firstLockLabRun(t *testing.T) string {
	t.Helper()
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		t.Fatal(err)
	}
	return hex.EncodeToString(nonce[:])
}

func firstLockLabArmed(folderID, run string) []byte {
	return []byte("aimaster-data-owner-v1\n" + folderID + "\n" + run + "\narmed\n")
}

func TestDataOwnerFirstRegistrationLock(t *testing.T) {
	current := func() bool { return true }
	hold := firstLockReply{state: "needs-check"}

	t.Run("records one armed lock under the held new folder", func(t *testing.T) {
		f := newLockLabFixture(t)
		folder := filepath.Join(f.path, firstFolderLabLeaf)
		lock := filepath.Join(folder, firstLockLabName)
		run := firstLockLabRun(t)
		sharingVerified := false
		got := registerFirstLockInLab(f.path, idOfPath(t, f.path), run, current, firstLockLabHooks{
			flush: func(dir, file syscall.Handle) error {
				other, _, status, code := openRelativeChild(dir, firstLockLabName,
					syscall.GENERIC_READ, syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE, ntFileNonDirectoryFile, ntFileOpen)
				if code == "" && status == 0 {
					_ = syscall.CloseHandle(other)
				}
				sharingVerified = code == "" && status == statusSharing
				return syscall.FlushFileBuffers(file)
			},
		})
		dirID, lockID := idOfPath(t, folder), idOfPath(t, lock)
		want := firstLockObservation{
			reply:       firstLockReply{state: "registered", folderID: dirID, lockID: lockID},
			effects:     firstLockEffects{creates: 1, writes: 1, flushes: 1, reads: 1},
			disposition: ntFileCreated,
		}
		if got != want || !sharingVerified || !bytes.Equal(lockLabRead(t, lock), firstLockLabArmed(dirID, run)) {
			t.Fatalf("first lock = %+v, sharing denied = %v", got, sharingVerified)
		}
		requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
		requireFirstFolderEntries(t, folder, firstLockLabName)
	})

	t.Run("preserves prior evidence without opening it", func(t *testing.T) {
		for _, scenario := range []struct {
			name, evidence string
			late           bool
		}{
			{name: "prior lock", evidence: firstLockLabName},
			{name: "prior work", evidence: "model-root-move.json"},
			{name: "lock appears after scan", evidence: firstLockLabName, late: true},
			{name: "work appears after scan", evidence: "model-root-move.json", late: true},
		} {
			t.Run(scenario.name, func(t *testing.T) {
				f := newLockLabFixture(t)
				folder := filepath.Join(f.path, firstFolderLabLeaf)
				path := filepath.Join(folder, scenario.evidence)
				run := firstLockLabRun(t)
				var id string
				var body []byte
				placeEvidence := func() {
					body = []byte("prior work evidence")
					if scenario.evidence == firstLockLabName {
						body = dataOwnerRecord(idOfPath(t, folder), firstLockLabRun(t), "clean")
					}
					lockLabWrite(t, path, body)
					id = idOfPath(t, path)
				}
				hooks := firstLockLabHooks{}
				want := firstLockObservation{reply: hold}
				if scenario.late {
					hooks.beforeCreate = placeEvidence
					want.effects.creates = 1
					if scenario.evidence == firstLockLabName {
						want.code = CodeEEXIST
					} else {
						want.disposition = ntFileCreated
					}
				} else {
					hooks.onFolder = func(firstRegistrationDirectory) { placeEvidence() }
				}
				got := registerFirstLockInLab(f.path, idOfPath(t, f.path), run, current, hooks)
				if got != want || id == "" || idOfPath(t, path) != id || !bytes.Equal(lockLabRead(t, path), body) {
					t.Fatalf("prior evidence changed or exposed: got %+v, want %+v", got, want)
				}
				if want.disposition == ntFileCreated {
					requireFirstFolderEntries(t, folder, firstLockLabName, scenario.evidence)
					if len(lockLabRead(t, filepath.Join(folder, firstLockLabName))) != 0 {
						t.Fatal("work appeared before registration but the lock was written")
					}
				} else {
					requireFirstFolderEntries(t, folder, scenario.evidence)
				}
			})
		}
	})

	t.Run("never follows an existing folder", func(t *testing.T) {
		f := newLockLabFixture(t)
		folder := lockLabDir(t, f.path, firstFolderLabLeaf)
		dirID := idOfPath(t, folder)
		hooks := firstLockLabHooks{onFolder: func(firstRegistrationDirectory) {
			t.Fatal("existing folder reached the lock stage")
		}}
		got := registerFirstLockInLab(f.path, idOfPath(t, f.path), firstLockLabRun(t), current, hooks)
		if got != (firstLockObservation{reply: hold}) || idOfPath(t, folder) != dirID {
			t.Fatalf("existing data folder = %+v", got)
		}
		requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
		requireFirstFolderEntries(t, folder)
	})

	t.Run("revoked immediately before lock create", func(t *testing.T) {
		f := newLockLabFixture(t)
		round := new(int)
		active := round
		revoked := false
		got := registerFirstLockInLab(f.path, idOfPath(t, f.path), firstLockLabRun(t),
			func() bool { return active == round },
			firstLockLabHooks{beforeCreate: func() { active, revoked = nil, true }})
		if got != (firstLockObservation{reply: hold}) || !revoked {
			t.Fatalf("revoked lock create = %+v", got)
		}
		requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
		requireFirstFolderEntries(t, filepath.Join(f.path, firstFolderLabLeaf))
	})

	t.Run("uncertain write flush or reply preserves the lock", func(t *testing.T) {
		for _, mode := range []string{"short write", "flush error", "dropped reply"} {
			t.Run(mode, func(t *testing.T) {
				f := newLockLabFixture(t)
				folder := filepath.Join(f.path, firstFolderLabLeaf)
				lock := filepath.Join(folder, firstLockLabName)
				run := firstLockLabRun(t)
				hooks := firstLockLabHooks{}
				wantEffects := firstLockEffects{creates: 1, writes: 1}
				const prefix = len("aimaster-data-owner-v1\n")
				switch mode {
				case "short write":
					hooks.write = func(file syscall.Handle, body []byte) (int, error) {
						return writeFirstLockLabBytes(file, body[:prefix])
					}
				case "flush error":
					hooks.flush = func(_, _ syscall.Handle) error { return syscall.EINVAL }
					wantEffects.flushes = 1
				case "dropped reply":
					wantEffects.flushes, wantEffects.reads = 1, 1
				}
				got := registerFirstLockInLab(f.path, idOfPath(t, f.path), run, current, hooks)
				dirID, lockID := idOfPath(t, folder), idOfPath(t, lock)
				wantBody := firstLockLabArmed(dirID, run)
				if mode == "short write" {
					wantBody = wantBody[:prefix]
				}
				delivered := &got.reply
				if mode == "dropped reply" {
					if got.reply != (firstLockReply{state: "registered", folderID: dirID, lockID: lockID}) {
						t.Fatalf("reply before loss = %+v", got.reply)
					}
					delivered = nil
				}
				if got.effects != wantEffects || got.disposition != ntFileCreated || got.code != "" ||
					observeFirstLockReply(delivered) != hold || !bytes.Equal(lockLabRead(t, lock), wantBody) {
					t.Fatalf("uncertain first lock = %+v, want effects %+v", got, wantEffects)
				}
				requireFirstFolderEntries(t, f.path, firstFolderLabLeaf)
				requireFirstFolderEntries(t, folder, firstLockLabName)
			})
		}
	})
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
