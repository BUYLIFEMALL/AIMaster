// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 (../../NOTICE 참고).

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"bytes"
	"encoding/json"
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
	path, parentID, settingsID string
}

type startupEffectLab struct {
	binding                startupEffectBinding
	owner                  *dataOwnerLock
	parent, lock, settings syscall.Handle
	lockID, run            string
	effects                int
}

func newStartupEffectLab(t *testing.T, binding startupEffectBinding, owner *dataOwnerLock) *startupEffectLab {
	t.Helper()
	if !owner.owns() {
		t.Fatal("fixture owner must be live before opening settings")
	}
	lab := &startupEffectLab{
		binding: binding, owner: owner, parent: owner.dirs[len(owner.dirs)-1],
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
	if o.path != b.path || o.dirID != b.parentID || o.file != l.lock ||
		o.fileID != l.lockID || o.run != l.run || len(o.dirs) == 0 ||
		o.dirs[len(o.dirs)-1] != l.parent || !o.owns() {
		return false
	}
	if b.settingsID == b.parentID || b.settingsID == l.lockID ||
		!effectsReadExact(l.settings, filepath.Join(b.path, startupEffectSettings),
			b.parentID, b.settingsID, []byte(startupEffectBody)) {
		return false
	}
	volume, _, _ := strings.Cut(b.parentID, ":")
	items, code := scanTargetChildren(l.parent, volume)
	want := []targetChild{
		{Name: dataOwnerFile, Kind: "file", ID: l.lockID},
		{Name: startupEffectSettings, Kind: "file", ID: b.settingsID},
	}
	return code == "" && slices.Equal(items, want)
}

// The callback is the test barrier. There is no file effect after it, and the
// observations do not make arbitrary changes elsewhere on the volume atomic.
func (l *startupEffectLab) attempt(beforeEffect func() bool) bool {
	if l.effects != 0 || !l.observe() || !l.observe() {
		return false
	}
	if !beforeEffect() || !l.observe() {
		return false
	}
	l.effects++
	return true
}

func seedStartupEffect(t *testing.T, path string) startupEffectBinding {
	t.Helper()
	settings := filepath.Join(path, startupEffectSettings)
	lockLabWrite(t, settings, []byte(startupEffectBody))
	return startupEffectBinding{path: path, parentID: idOfPath(t, path), settingsID: idOfPath(t, settings)}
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
	if idOfPath(t, b.path) != b.parentID || idOfPath(t, path) != b.settingsID ||
		string(lockLabRead(t, path)) != startupEffectBody {
		t.Fatal("fixture parent or settings identity/bytes changed")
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

func TestStartupEffectNativePeer(t *testing.T) {
	if os.Getenv(startupEffectPeerEnv) != "barrier" {
		t.Skip("peer entry only")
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
		settingsID: os.Getenv("FMS_STARTUP_EFFECT_SETTINGS_ID"),
	}
	requireStartupEffectSettings(t, b)
	owner := claimStartupEffectOwner(t, b)
	lab := newStartupEffectLab(t, b, owner)
	send := func(r startupEffectBarrier) {
		if err := json.NewEncoder(os.Stdout).Encode(r); err != nil {
			t.Fatal(err)
		}
	}
	if !lab.attempt(func() bool {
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
	}) {
		t.Fatal("effect continuation absent or ownership unproven")
	}
	send(startupEffectBarrier{State: "after-effect", PID: os.Getpid(), Effects: lab.effects})
}

func TestStartupEffectNativeTerminateBeforeEffect(t *testing.T) {
	f, b := startupEffectFixture(t)
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestStartupEffectNativePeer$")
	cmd.Env = append(cmd.Environ(), startupEffectPeerEnv+"=barrier",
		"FMS_STARTUP_EFFECT_DATADIR="+b.path, "FMS_STARTUP_EFFECT_PARENT_ID="+b.parentID,
		"FMS_STARTUP_EFFECT_SETTINGS_ID="+b.settingsID)
	input, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	defer input.Close()
	output, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: input, lines: make(chan string, 16), wait: make(chan error, 1)}
	f.children = append(f.children, p)
	// Drain before Wait so the final output is available for the exit assertion.
	go func() {
		scan := bufio.NewScanner(output)
		for scan.Scan() {
			p.lines <- scan.Text()
		}
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	t.Cleanup(func() {
		if !p.settled {
			_ = cmd.Process.Kill()
			p.await(t, false)
		}
	})
	var r startupEffectBarrier
	select {
	case line := <-p.lines:
		if err := json.Unmarshal([]byte(line), &r); err != nil {
			t.Fatalf("child barrier message invalid: %q", line)
		}
	case <-time.After(lockLabTimeout):
		t.Fatal("child did not reach the pre-effect barrier")
	}
	if r.State != "before-effect" || r.PID != cmd.Process.Pid || r.Effects != 0 ||
		!validNonzeroID(r.LockID) || r.Armed == "" {
		t.Fatalf("expected a live known child at effect zero: %+v", r)
	}
	if rival, code := acquireDataOwner(b.path, b.parentID, false); rival != nil || code != dataOwnerBusy {
		if rival != nil {
			rival.release(false)
		}
		t.Fatalf("child exclusive lock was not observed: %s", code)
	}
	// No continuation is sent. A missing reply after continuation would be unknown.
	if err := cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	p.await(t, false)
	if !p.settled || cmd.ProcessState == nil || !cmd.ProcessState.Exited() || cmd.ProcessState.Success() {
		t.Fatal("forced child exit unproven")
	}
	if line, ok := <-p.lines; ok {
		t.Fatalf("unexpected output after the pre-effect barrier: %q", line)
	}
	requireStartupEffectArm(t, b, r.LockID, []byte(r.Armed))
	requireStartupEffectSettings(t, b)
	if next, code := acquireDataOwner(b.path, b.parentID, false); next != nil || code != dataOwnerNeedsCheck {
		if next != nil {
			next.release(false)
		}
		t.Fatalf("armed state did not hold later claim: %s", code)
	}
	requireStartupEffectArm(t, b, r.LockID, []byte(r.Armed))
	fmt.Printf("startup effect child PID %d reaped before continuation\n", r.PID)
}
