// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 (../../NOTICE 참고).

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
	"time"
)

const (
	startupEffectSettings = "engine-settings.json"
	startupEffectBody     = `{"gen":4,"imageDir":"synthetic-images","modelsDir":"synthetic-models"}`
	startupEffectPeerEnv  = "FMS_STARTUP_EFFECT_PEER"
)

type startupEffectBinding struct {
	path, parentID, directParentID, settingsID string // parentID identifies the data directory.
}

type startupEffectLab struct {
	binding                              startupEffectBinding
	owner                                *dataOwnerLock
	parent, directParent, lock, settings syscall.Handle
	lockID, run                          string
	effects                              int
}

func newStartupEffectLab(t *testing.T, binding startupEffectBinding, owner *dataOwnerLock) *startupEffectLab {
	t.Helper()
	if !owner.owns() || len(owner.dirs) < 2 {
		t.Fatal("fixture owner must be live before opening settings")
	}
	n := len(owner.dirs)
	lab := &startupEffectLab{
		binding: binding, owner: owner, parent: owner.dirs[n-1], directParent: owner.dirs[n-2],
		lock: owner.file, lockID: owner.fileID, run: owner.run,
	}
	settings, disposition, status, code := openRelativeChild(lab.parent, startupEffectSettings,
		fileReadData|fileReadAttributes|synchronize, syscall.FILE_SHARE_READ, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		t.Fatalf("fixture settings open failed: status=%#x code=%s", status, code)
	}
	t.Cleanup(func() {
		if err := syscall.CloseHandle(settings); err != nil {
			t.Errorf("settings handle close failed: %v", err)
		}
	})
	if disposition != ntFileOpened || syscall.SetHandleInformation(settings, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		t.Fatal("expected an existing settings file on a non-inherited handle")
	}
	lab.settings = settings
	return lab
}

func (l *startupEffectLab) observe() bool {
	b := l.binding
	o := l.owner
	n := len(o.dirs)
	if o.path != b.path || o.dirID != b.parentID || o.file != l.lock ||
		o.fileID != l.lockID || o.run != l.run || n < 2 ||
		o.dirs[n-1] != l.parent || o.dirs[n-2] != l.directParent || !o.owns() {
		return false
	}
	volume, _, _ := strings.Cut(b.parentID, ":")
	if filepath.VolumeName(b.path) != "D:" || l.directParent == l.parent ||
		!validNonzeroID(b.directParentID) || b.directParentID == b.parentID ||
		!strings.HasPrefix(b.directParentID, volume+":") {
		return false
	}
	if b.settingsID == b.parentID || b.settingsID == l.lockID ||
		!effectsReadExact(l.settings, filepath.Join(b.path, startupEffectSettings),
			b.parentID, b.settingsID, []byte(startupEffectBody)) {
		return false
	}
	items, code := scanTargetChildren(l.parent, volume)
	want := []targetChild{
		{Name: dataOwnerFile, Kind: "file", ID: l.lockID},
		{Name: startupEffectSettings, Kind: "file", ID: b.settingsID},
	}
	// The data handle was opened relative to this pinned directory. Check the
	// direct parent's independent identity and final path on that same handle.
	return code == "" && slices.Equal(items, want) &&
		verifyDirectory(l.directParent, filepath.Dir(b.path), b.directParentID) == ""
}

// The callback is the test barrier. There is no file effect after it, and the
// observations do not make arbitrary changes elsewhere on the volume atomic.
func (l *startupEffectLab) attempt(beforeEffect func() bool) bool {
	if !l.readyForEffect(beforeEffect) {
		return false
	}
	l.effects++
	return true
}

func (l *startupEffectLab) readyForEffect(beforeEffect func() bool) bool {
	return l.effects == 0 && l.observe() && l.observe() && beforeEffect() && l.observe()
}

func seedStartupEffect(t *testing.T, path string) startupEffectBinding {
	t.Helper()
	settings := filepath.Join(path, startupEffectSettings)
	lockLabWrite(t, settings, []byte(startupEffectBody))
	return startupEffectBinding{
		path: path, parentID: idOfPath(t, path), directParentID: idOfPath(t, filepath.Dir(path)),
		settingsID: idOfPath(t, settings),
	}
}

func startupEffectFixture(t *testing.T) (*lockLabFixture, startupEffectBinding) {
	t.Helper()
	f := newLockLabFixture(t)
	t.Cleanup(func() { f.keep = f.keep || t.Failed() })
	return f, seedStartupEffect(t, lockLabDir(t, f.path, "Data"))
}

func claimStartupEffectOwner(t *testing.T, b startupEffectBinding) *dataOwnerLock {
	t.Helper()
	owner, code := acquireDataOwner(b.path, b.parentID, true)
	if code != "" || owner == nil {
		t.Fatalf("fixture owner unavailable: %s", code)
	}
	t.Cleanup(func() {
		if owner.file != 0 && owner.release(false) != "" {
			t.Error("fixture owner could not be closed")
		}
	})
	return owner
}

func startupEffectAllowed() bool { return true }

func requireStartupEffectHold(t *testing.T, lab *startupEffectLab, barrier func() bool) {
	t.Helper()
	if lab.attempt(barrier) || lab.effects != 0 {
		t.Fatalf("unproven attempt produced an effect: %d", lab.effects)
	}
}

func requireStartupEffectEarlyHold(t *testing.T, lab *startupEffectLab) {
	t.Helper()
	requireStartupEffectHold(t, lab, func() bool {
		t.Error("unproven first observation reached the effect barrier")
		return true
	})
}

func requireStartupEffectArm(t *testing.T, b startupEffectBinding, lockID string, armed []byte) {
	t.Helper()
	name := filepath.Join(b.path, dataOwnerFile)
	if idOfPath(t, name) != lockID || !bytes.Equal(lockLabRead(t, name), armed) {
		t.Fatal("original lock identity or armed bytes changed")
	}
}

func requireStartupEffectSettings(t *testing.T, b startupEffectBinding) {
	t.Helper()
	path := filepath.Join(b.path, startupEffectSettings)
	if idOfPath(t, filepath.Dir(b.path)) != b.directParentID ||
		idOfPath(t, b.path) != b.parentID || idOfPath(t, path) != b.settingsID ||
		string(lockLabRead(t, path)) != startupEffectBody {
		t.Fatal("fixture direct parent, data directory or settings identity/bytes changed")
	}
}

func TestStartupEffectNativeOnce(t *testing.T) {
	_, b := startupEffectFixture(t)
	owner := claimStartupEffectOwner(t, b)
	lab := newStartupEffectLab(t, b, owner)
	if !lab.attempt(startupEffectAllowed) || lab.effects != 1 {
		t.Fatalf("verified owner must produce exactly one memory effect: %d", lab.effects)
	}
	if lab.attempt(func() bool {
		t.Error("repeated attempt reached the barrier")
		return true
	}) || lab.effects != 1 {
		t.Fatalf("repeat attempt changed the effect count: %d", lab.effects)
	}
	requireStartupEffectSettings(t, b)
}

func startupEffectNestedFixture(t *testing.T) (*lockLabFixture, startupEffectBinding) {
	t.Helper()
	f := newLockLabFixture(t)
	t.Cleanup(func() { f.keep = f.keep || t.Failed() })
	parent := lockLabDir(t, f.path, "Parent")
	return f, seedStartupEffect(t, lockLabDir(t, parent, "Data"))
}

func TestStartupEffectNativeDirectParentRenameBlocked(t *testing.T) {
	const sharingViolation = syscall.Errno(32)
	f, b := startupEffectNestedFixture(t)
	parent := filepath.Dir(b.path)
	moved := filepath.Join(f.path, "MovedParent")
	lab := newStartupEffectLab(t, b, claimStartupEffectOwner(t, b))
	reached := false
	if !lab.attempt(func() bool {
		reached = true
		err := os.Rename(parent, moved)
		if err == nil {
			if restoreErr := os.Rename(moved, parent); restoreErr != nil {
				t.Errorf("synthetic parent restoration: %v", restoreErr)
			}
			t.Error("Windows allowed a rename of the pinned direct parent")
			return false
		}
		if !errors.Is(err, sharingViolation) && !errors.Is(err, syscall.ERROR_ACCESS_DENIED) {
			t.Errorf("unexpected native rename result: %v", err)
			return false
		}
		if _, err := os.Lstat(moved); !errors.Is(err, os.ErrNotExist) {
			t.Errorf("rename destination was not absent: %v", err)
			return false
		}
		t.Logf("Windows denied the synthetic direct-parent rename: %v", err)
		return true
	}) || !reached || lab.effects != 1 {
		t.Fatalf("a blocked rename must leave the original owner eligible for one memory effect: %d", lab.effects)
	}
	requireStartupEffectSettings(t, b)
}

func TestStartupEffectNativeDirectParentReplaced(t *testing.T) {
	f, before := startupEffectNestedFixture(t)
	parent := filepath.Dir(before.path)
	moved := filepath.Join(f.path, "MovedParent")
	if err := os.Rename(parent, moved); err != nil {
		t.Fatal(err)
	}
	lockLabDir(t, f.path, "Parent")
	if err := os.Rename(filepath.Join(moved, "Data"), before.path); err != nil {
		t.Fatal(err)
	}
	current := before
	current.directParentID = idOfPath(t, parent)
	if current.directParentID == before.directParentID || idOfPath(t, moved) != before.directParentID {
		t.Fatal("expected a real replacement of only the direct parent")
	}
	requireStartupEffectSettings(t, current)
	owner := claimStartupEffectOwner(t, current)
	lab := newStartupEffectLab(t, before, owner)
	requireStartupEffectEarlyHold(t, lab)
	lab.binding = current
	if !lab.observe() || lab.effects != 0 {
		t.Fatal("the new parent should be observable while the old binding produced no effect")
	}
}

func TestStartupEffectNativeDirectParentEvidenceAtBarrier(t *testing.T) {
	for _, name := range []string{"unknown-id", "data-id-alias", "other-volume", "other-parent-id", "other-parent-path", "closed-handle"} {
		t.Run(name, func(t *testing.T) {
			f, b := startupEffectNestedFixture(t)
			sibling := lockLabDir(t, f.path, "OtherParent")
			siblingID := idOfPath(t, sibling)
			owner := claimStartupEffectOwner(t, b)
			lab := newStartupEffectLab(t, b, owner)
			dirs := owner.dirs
			i := len(dirs) - 2
			original := dirs[i]
			defer func() { dirs[i] = original }()
			reached := false
			requireStartupEffectHold(t, lab, func() bool {
				reached = true
				switch name {
				case "unknown-id":
					lab.binding.directParentID = ""
				case "data-id-alias":
					lab.binding.directParentID = b.parentID
				case "other-volume":
					volume, id, _ := strings.Cut(b.directParentID, ":")
					otherVolume := "1"
					if volume == otherVolume {
						otherVolume = "2"
					}
					lab.binding.directParentID = otherVolume + ":" + id
				case "other-parent-id":
					lab.binding.directParentID = siblingID
				case "other-parent-path":
					handle, code := openVerifiedDirectory(sibling, siblingID, 0)
					if code != "" {
						t.Fatalf("synthetic sibling open: %s", code)
					}
					t.Cleanup(func() {
						if err := syscall.CloseHandle(handle); err != nil {
							t.Errorf("synthetic sibling close: %v", err)
						}
					})
					lab.binding.directParentID = siblingID
					lab.directParent, dirs[i] = handle, handle
				case "closed-handle":
					process, err := syscall.GetCurrentProcess()
					if err != nil {
						t.Fatal(err)
					}
					var duplicate syscall.Handle
					if err := syscall.DuplicateHandle(process, original, process, &duplicate,
						0, false, syscall.DUPLICATE_SAME_ACCESS); err != nil {
						t.Fatal(err)
					}
					if err := syscall.CloseHandle(duplicate); err != nil {
						t.Fatal(err)
					}
					lab.directParent, dirs[i] = duplicate, duplicate
				}
				return true
			})
			if !reached {
				t.Fatal("expected the direct parent to change after both initial observations")
			}
			requireStartupEffectSettings(t, b)
		})
	}
}

func TestStartupEffectNativeReleaseAtBarrier(t *testing.T) {
	_, b := startupEffectFixture(t)
	owner := claimStartupEffectOwner(t, b)
	lab := newStartupEffectLab(t, b, owner)
	armed := dataOwnerRecord(owner.dirID, owner.run, "armed")
	reached := false
	requireStartupEffectHold(t, lab, func() bool {
		reached = true
		if code := owner.release(false); code != "" {
			t.Fatalf("fixture ownership release failed: %s", code)
		}
		return true
	})
	if !reached {
		t.Fatal("expected release after both initial observations")
	}
	requireStartupEffectArm(t, b, lab.lockID, armed)
	requireStartupEffectSettings(t, b)
}

func TestStartupEffectNativeReplacedParent(t *testing.T) {
	f, old := startupEffectFixture(t)
	original := claimStartupEffectOwner(t, old)
	armed := dataOwnerRecord(original.dirID, original.run, "armed")
	if original.release(false) != "" {
		t.Fatal("cannot close the original fixture owner")
	}
	saved := old
	saved.path = filepath.Join(f.path, "OriginalData")
	if err := os.Rename(old.path, saved.path); err != nil {
		t.Fatal(err)
	}
	replacement := seedStartupEffect(t, lockLabDir(t, f.path, "Data"))
	if replacement.parentID == old.parentID {
		t.Fatal("replacement must have a different parent ID")
	}
	// A live owner of the replacement cannot act on the earlier parent binding.
	lab := newStartupEffectLab(t, old, claimStartupEffectOwner(t, replacement))
	requireStartupEffectEarlyHold(t, lab)
	requireStartupEffectSettings(t, replacement)
	requireStartupEffectSettings(t, saved)
	requireStartupEffectArm(t, saved, original.fileID, armed)
}

func TestStartupEffectNativeAliasedSettingsID(t *testing.T) {
	for _, alias := range []string{"parent", "lock"} {
		t.Run(alias, func(t *testing.T) {
			_, b := startupEffectFixture(t)
			owner := claimStartupEffectOwner(t, b)
			lab := newStartupEffectLab(t, b, owner)
			if !lab.observe() {
				t.Fatal("expected a real settings identity before ID injection")
			}
			lab.binding.settingsID = b.parentID
			if alias == "lock" {
				lab.binding.settingsID = owner.fileID
			}
			requireStartupEffectEarlyHold(t, lab)
			requireStartupEffectSettings(t, b)
		})
	}
}

func TestStartupEffectNativeSettingsHardlink(t *testing.T) {
	f, b := startupEffectFixture(t)
	alias := filepath.Join(f.path, "SettingsAlias.json")
	settings := filepath.Join(b.path, startupEffectSettings)
	if err := os.Link(settings, alias); err != nil {
		t.Fatal(err)
	}
	if idOfPath(t, alias) != b.settingsID {
		t.Fatal("expected a real second name for the settings identity")
	}
	lab := newStartupEffectLab(t, b, claimStartupEffectOwner(t, b))
	requireStartupEffectEarlyHold(t, lab)
	if idOfPath(t, alias) != b.settingsID || string(lockLabRead(t, alias)) != startupEffectBody {
		t.Fatal("hardlink identity or bytes changed")
	}
	requireStartupEffectSettings(t, b)
}

func TestStartupEffectNativeSettingsBytes(t *testing.T) {
	_, b := startupEffectFixture(t)
	path := filepath.Join(b.path, startupEffectSettings)
	changed := strings.Replace(startupEffectBody, `"gen":4`, `"gen":5`, 1)
	if err := os.WriteFile(path, []byte(changed), 0o600); err != nil {
		t.Fatal(err)
	}
	if changed == startupEffectBody || idOfPath(t, path) != b.settingsID {
		t.Fatal("test requires altered bytes on the original settings identity")
	}
	lab := newStartupEffectLab(t, b, claimStartupEffectOwner(t, b))
	requireStartupEffectEarlyHold(t, lab)
	if idOfPath(t, path) != b.settingsID || string(lockLabRead(t, path)) != changed {
		t.Fatal("altered synthetic settings were not preserved")
	}
}

func TestStartupEffectNativeLateJournal(t *testing.T) {
	_, b := startupEffectFixture(t)
	lab := newStartupEffectLab(t, b, claimStartupEffectOwner(t, b))
	journal := filepath.Join(b.path, "model-root-move.json")
	seed := []byte("synthetic unfinished journal")
	reached := false
	requireStartupEffectHold(t, lab, func() bool {
		reached = true
		lockLabWrite(t, journal, seed)
		return true
	})
	if !reached || !bytes.Equal(lockLabRead(t, journal), seed) {
		t.Fatal("expected late synthetic journal to be preserved")
	}
	requireStartupEffectSettings(t, b)
}

type startupEffectBarrier struct {
	State   string
	PID     int
	LockID  string
	Armed   string
	Effects int
}

const (
	startupEffectNormal    = "normal"
	startupEffectStop      = "stop-before-effect"
	startupEffectDropFinal = "drop-final"
	startupEffectConfirmed = "confirmed"
)

type startupEffectChildEvidence struct {
	PID     int
	Phase   string
	Effects int
}

func TestStartupEffectNativePeer(t *testing.T) {
	mode := os.Getenv(startupEffectPeerEnv)
	switch mode {
	case "":
		t.Skip("peer entry only")
	case startupEffectNormal, startupEffectStop, startupEffectDropFinal:
	default:
		t.Fatal("unknown startup effect peer mode")
	}
	root := lockLabRoot(t)
	path := os.Getenv("FMS_STARTUP_EFFECT_DATADIR")
	caseDir := filepath.Dir(path)
	actual, err := filepath.EvalSymlinks(path)
	if err != nil || actual != path || filepath.Base(path) != "Data" ||
		filepath.Dir(caseDir) != root || !strings.HasPrefix(filepath.Base(caseDir), "case-lock-") {
		t.Fatal("expected a direct synthetic Data fixture in the approved root")
	}
	b := startupEffectBinding{
		path: path, parentID: os.Getenv("FMS_STARTUP_EFFECT_PARENT_ID"),
		directParentID: os.Getenv("FMS_STARTUP_EFFECT_DIRECT_PARENT_ID"),
		settingsID:     os.Getenv("FMS_STARTUP_EFFECT_SETTINGS_ID"),
	}
	requireStartupEffectSettings(t, b)
	owner := claimStartupEffectOwner(t, b)
	lab := newStartupEffectLab(t, b, owner)
	send := func(r startupEffectBarrier) {
		if err := json.NewEncoder(os.Stdout).Encode(r); err != nil {
			t.Fatal(err)
		}
	}
	beforeEffect := func() bool {
		armed, ok := owner.read()
		if !ok {
			t.Fatal("could not read live armed bytes at the barrier")
		}
		send(startupEffectBarrier{
			State: "before-effect", PID: os.Getpid(), LockID: lab.lockID,
			Armed: string(armed), Effects: lab.effects,
		})
		in := bufio.NewScanner(os.Stdin)
		return in.Scan() && in.Text() == "continue"
	}
	if mode == startupEffectStop {
		// The continuation and final ownership check succeeded. Stop at the
		// point where attempt would have incremented the memory counter.
		if !lab.readyForEffect(beforeEffect) {
			t.Fatal("stopped case did not reach the effect boundary")
		}
	} else if !lab.attempt(beforeEffect) {
		t.Fatal("effect continuation absent or ownership unproven")
	}
	final := startupEffectBarrier{State: "after-effect", PID: os.Getpid(), Effects: lab.effects}
	// stderr is test evidence. The caller's final observation uses stdout only.
	if err := json.NewEncoder(os.Stderr).Encode(startupEffectChildEvidence{
		PID: os.Getpid(), Phase: mode, Effects: lab.effects,
	}); err != nil {
		t.Fatal(err)
	}
	if mode == startupEffectNormal {
		send(final)
	}
}

type startupEffectChild struct {
	*lockLabPeer
	evidence  bytes.Buffer
	scanErr   error
	continues int
}

func startStartupEffectChild(t *testing.T, f *lockLabFixture, b startupEffectBinding, mode string) *startupEffectChild {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestStartupEffectNativePeer$")
	cmd.Env = append(cmd.Environ(), startupEffectPeerEnv+"="+mode,
		"FMS_STARTUP_EFFECT_DATADIR="+b.path, "FMS_STARTUP_EFFECT_PARENT_ID="+b.parentID,
		"FMS_STARTUP_EFFECT_DIRECT_PARENT_ID="+b.directParentID, "FMS_STARTUP_EFFECT_SETTINGS_ID="+b.settingsID)
	input, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = input.Close() })
	output, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: input, lines: make(chan string, 16), wait: make(chan error, 1)}
	child := &startupEffectChild{lockLabPeer: p}
	cmd.Stderr = &child.evidence
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	f.children = append(f.children, p)
	// Drain before Wait so the final output is available for the exit assertion.
	go func() {
		scan := bufio.NewScanner(output)
		for scan.Scan() {
			// Go's child test runner prints its own terminal PASS after the peer.
			if scan.Text() != "PASS" {
				p.lines <- scan.Text()
			}
		}
		child.scanErr = scan.Err()
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	t.Cleanup(func() {
		if !p.settled {
			_ = cmd.Process.Kill()
			p.await(t, false)
		}
	})
	return child
}

func (p *startupEffectChild) barrier(t *testing.T) startupEffectBarrier {
	t.Helper()
	var r startupEffectBarrier
	select {
	case line, ok := <-p.lines:
		if !ok || json.Unmarshal([]byte(line), &r) != nil {
			t.Fatalf("child barrier message invalid: %q", line)
		}
	case <-time.After(lockLabTimeout):
		t.Fatal("child did not reach the pre-effect barrier")
	}
	if r.State != "before-effect" || r.PID != p.cmd.Process.Pid || r.PID == os.Getpid() || r.Effects != 0 ||
		!validNonzeroID(r.LockID) || r.Armed == "" {
		t.Fatalf("expected a live known child at effect zero: %+v", r)
	}
	return r
}

func requireStartupEffectBusy(t *testing.T, b startupEffectBinding) {
	t.Helper()
	if rival, code := acquireDataOwner(b.path, b.parentID, false); rival != nil || code != dataOwnerBusy {
		if rival != nil {
			rival.release(false)
		}
		t.Fatalf("child exclusive lock was not observed: %s", code)
	}
}

func requireStartupEffectPreserved(t *testing.T, b startupEffectBinding, r startupEffectBarrier) {
	t.Helper()
	requireStartupEffectArm(t, b, r.LockID, []byte(r.Armed))
	requireStartupEffectSettings(t, b)
	if next, code := acquireDataOwner(b.path, b.parentID, false); next != nil || code != dataOwnerNeedsCheck {
		if next != nil {
			next.release(false)
		}
		t.Fatalf("armed state did not hold later claim: %s", code)
	}
	requireStartupEffectArm(t, b, r.LockID, []byte(r.Armed))
}

func TestStartupEffectNativeTerminateBeforeEffect(t *testing.T) {
	f, b := startupEffectFixture(t)
	p := startStartupEffectChild(t, f, b, startupEffectNormal)
	r := p.barrier(t)
	requireStartupEffectBusy(t, b)
	if err := p.cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	p.await(t, false)
	if !p.settled || p.cmd.ProcessState == nil || !p.cmd.ProcessState.Exited() || p.cmd.ProcessState.Success() {
		t.Fatal("forced child exit unproven")
	}
	if line, ok := <-p.lines; ok || p.scanErr != nil || p.evidence.Len() != 0 {
		t.Fatalf("unexpected output after the pre-effect barrier: %q / %s", line, p.evidence.String())
	}
	requireStartupEffectPreserved(t, b, r)
	fmt.Printf("startup effect child PID %d reaped before continuation\n", r.PID)
}

// The caller requires both a complete final frame and a known clean exit.
// Extra/malformed frames, EOF before the final frame, and uncertain exits hold.
func observeStartupEffectFinal(pid int, frames []string, normalExit bool, onConfirmed func()) string {
	var final startupEffectBarrier
	if !normalExit || len(frames) != 1 || json.Unmarshal([]byte(frames[0]), &final) != nil ||
		final.State != "after-effect" || final.PID != pid || final.Effects != 1 {
		return dataOwnerNeedsCheck
	}
	onConfirmed()
	return startupEffectConfirmed
}

func (p *startupEffectChild) continueAndObserve(t *testing.T, onConfirmed func()) (string, []string) {
	t.Helper()
	p.continues++
	p.send(t, "continue")
	p.await(t, false)
	if !p.settled {
		return dataOwnerNeedsCheck, nil
	}
	var frames []string
	for line := range p.lines {
		frames = append(frames, line)
	}
	state := p.cmd.ProcessState
	normal := p.scanErr == nil && state != nil && state.Exited() && state.Success()
	return observeStartupEffectFinal(p.cmd.Process.Pid, frames, normal, onConfirmed), frames
}

func TestStartupEffectNativeContinuationFinalFrame(t *testing.T) {
	for _, tc := range []struct {
		mode, result         string
		effects, finalFrames int
	}{
		{startupEffectNormal, startupEffectConfirmed, 1, 1},
		{startupEffectStop, dataOwnerNeedsCheck, 0, 0},
		{startupEffectDropFinal, dataOwnerNeedsCheck, 1, 0},
	} {
		t.Run(tc.mode, func(t *testing.T) {
			f, b := startupEffectFixture(t)
			p := startStartupEffectChild(t, f, b, tc.mode)
			r := p.barrier(t)
			requireStartupEffectBusy(t, b)

			var adoptCalls, cleanupCalls int
			result, frames := p.continueAndObserve(t, func() {
				// Count possible follow-up calls in the harness.
				adoptCalls++
				cleanupCalls++
			})
			if result != tc.result || len(frames) != tc.finalFrames {
				t.Fatalf("caller result=%s frames=%d, want %s/%d", result, len(frames), tc.result, tc.finalFrames)
			}
			if len(f.children) != 1 || p.continues != 1 ||
				adoptCalls != tc.finalFrames || cleanupCalls != tc.finalFrames {
				t.Fatalf("caller actions: starts=%d continue=%d adopt=%d cleanup=%d",
					len(f.children), p.continues, adoptCalls, cleanupCalls)
			}

			// The test inspects the private evidence only after the caller has resolved.
			if !p.settled || p.scanErr != nil || p.cmd.ProcessState == nil ||
				!p.cmd.ProcessState.Exited() || !p.cmd.ProcessState.Success() {
				t.Fatal("controlled peer termination unproven")
			}
			var evidence startupEffectChildEvidence
			if err := json.Unmarshal(p.evidence.Bytes(), &evidence); err != nil ||
				evidence.PID != r.PID || evidence.Phase != tc.mode || evidence.Effects != tc.effects {
				t.Fatalf("private child evidence mismatch: %q", p.evidence.String())
			}
			requireStartupEffectPreserved(t, b, r)
			t.Logf("child PID %d: effect=%d final frames=%d result=%s replay/adopt/cleanup=%d/%d/%d",
				r.PID, evidence.Effects, len(frames), result, p.continues-1, adoptCalls, cleanupCalls)
		})
	}
}
