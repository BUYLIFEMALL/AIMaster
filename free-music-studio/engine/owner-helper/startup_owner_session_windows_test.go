// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 (../../NOTICE 참고).

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"testing"
	"time"
	"unicode/utf8"
)

const (
	startupSessionPeerEnv = "FMS_STARTUP_OWNER_SESSION_TEST_PEER"
	startupSessionLimit   = 2048
)

type startupSessionRequest struct {
	State      string `json:"state"`
	Request    string `json:"request"`
	Path       string `json:"path"`
	ParentID   string `json:"parentId"`
	DataID     string `json:"dataId"`
	SettingsID string `json:"settingsId"`
	LockID     string `json:"lockId"`
	Settings   string `json:"settings"`
	Clean      string `json:"clean"`
}

type startupSessionFrame struct {
	State   string `json:"state"`
	Request string `json:"request"`
	Nonce   string `json:"nonce"`
}

var startupSessionOpenKeys = map[string]bool{
	"state": true, "request": true, "path": true, "parentId": true, "dataId": true,
	"settingsId": true, "lockId": true, "settings": true, "clean": true,
}

var startupSessionFrameKeys = map[string]bool{"state": true, "request": true, "nonce": true}

func startupSessionDecode(raw []byte, keys map[string]bool, target any) bool {
	if len(raw) >= startupSessionLimit || !utf8.Valid(raw) {
		return false
	}
	fields, ok := strictObject(raw, keys)
	return ok && len(fields) == len(keys) && json.Unmarshal(raw, target) == nil
}

func startupSessionRead(reader *bufio.Reader) []byte {
	line, err := reader.ReadSlice('\n')
	if err != nil || len(line) > startupSessionLimit {
		return nil
	}
	return line[:len(line)-1]
}

func startupSessionToken(t *testing.T) string {
	t.Helper()
	var raw [16]byte
	if _, err := rand.Read(raw[:]); err != nil {
		t.Fatal(err)
	}
	return hex.EncodeToString(raw[:])
}

func startupSessionValidToken(token string) bool {
	if len(token) != 32 || token != strings.ToLower(token) {
		return false
	}
	_, err := hex.DecodeString(token)
	return err == nil
}

func (r startupSessionRequest) valid(root string) bool {
	parent := filepath.Dir(r.Path)
	if r.State != "open" || !startupSessionValidToken(r.Request) || filepath.Clean(r.Path) != r.Path ||
		filepath.Base(r.Path) != startupEvidenceLeaf || filepath.Join(parent, startupEvidenceLeaf) != r.Path ||
		filepath.Dir(parent) != root || !strings.HasPrefix(filepath.Base(parent), "case-lock-") ||
		r.Settings != startupEffectBody || !cleanDataOwnerRecord([]byte(r.Clean), r.DataID) {
		return false
	}
	volume, _, _ := strings.Cut(r.DataID, ":")
	seen := make(map[string]bool, 4)
	for _, id := range []string{r.ParentID, r.DataID, r.SettingsID, r.LockID} {
		if !validNonzeroID(id) || !strings.HasPrefix(id, volume+":") || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

// Open only the registered fixture files. Keep the same directory, settings
// and exclusive lock handles from the clean comparison through the effect.
func armStartupSession(t *testing.T, req startupSessionRequest) (*startupEffectLab, bool) {
	t.Helper()
	dirs, ok := openDataOwnerDirs(req.Path, req.DataID)
	if !ok {
		return nil, false
	}
	owner := &dataOwnerLock{dirs: dirs, path: req.Path, dirID: req.DataID, fileID: req.LockID}
	t.Cleanup(func() {
		if !owner.close() {
			t.Error("synthetic owner handles did not close")
		}
	})
	if len(dirs) < 2 {
		return nil, false
	}
	parent, data := dirs[len(dirs)-2], dirs[len(dirs)-1]
	lock, disposition, status, code := openRelativeChild(data, dataOwnerFile,
		syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return nil, false
	}
	owner.file = lock
	if disposition != ntFileOpened || syscall.SetHandleInformation(lock, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, false
	}
	settings, disposition, status, code := openRelativeChild(data, startupEffectSettings,
		fileReadData|fileReadAttributes|synchronize, syscall.FILE_SHARE_READ, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return nil, false
	}
	t.Cleanup(func() {
		if err := syscall.CloseHandle(settings); err != nil {
			t.Errorf("synthetic settings handle close: %v", err)
		}
	})
	if disposition != ntFileOpened || syscall.SetHandleInformation(settings, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, false
	}

	owner.run = startupSessionToken(t)
	clean, readOK := owner.read()
	if !readOK || !bytes.Equal(clean, []byte(req.Clean)) ||
		!effectsReadExact(settings, filepath.Join(req.Path, startupEffectSettings), req.DataID, req.SettingsID, []byte(req.Settings)) ||
		verifyDirectory(data, req.Path, req.DataID) != "" ||
		verifyDirectory(parent, filepath.Dir(req.Path), req.ParentID) != "" {
		return nil, false
	}
	volume, _, _ := strings.Cut(req.DataID, ":")
	items, code := scanTargetChildren(data, volume)
	want := []targetChild{
		{Name: dataOwnerFile, Kind: "file", ID: req.LockID},
		{Name: startupEffectSettings, Kind: "file", ID: req.SettingsID},
	}
	if code != "" || !slices.Equal(items, want) {
		return nil, false
	}
	if !owner.writeState("armed") || !owner.owns() {
		return nil, true
	}
	return &startupEffectLab{
		binding: startupEffectBinding{path: req.Path, parentID: req.DataID, directParentID: req.ParentID, settingsID: req.SettingsID},
		owner:   owner, parent: data, directParent: parent, lock: lock, settings: settings,
		lockID: req.LockID, run: owner.run,
	}, true
}

func TestStartupOwnerSessionPeer(t *testing.T) {
	mode := os.Getenv(startupSessionPeerEnv)
	if mode == "" {
		t.Skip("session peer only")
	}
	if mode != "normal" && mode != "drop-final" && mode != "wrong-final" {
		t.Fatal("unknown synthetic mode")
	}
	root := lockLabRoot(t)
	reader := bufio.NewReaderSize(os.Stdin, startupSessionLimit+1)
	proof := startupEffectChildEvidence{PID: os.Getpid(), Phase: "pre-arm-held"}
	defer func() {
		if err := json.NewEncoder(os.Stderr).Encode(proof); err != nil {
			t.Fatal(err)
		}
	}()

	var req startupSessionRequest
	if !startupSessionDecode(startupSessionRead(reader), startupSessionOpenKeys, &req) || !req.valid(root) {
		return
	}
	lab, attemptedArm := armStartupSession(t, req)
	if lab == nil {
		if attemptedArm {
			proof.Phase = "arm-unknown"
		}
		return
	}
	proof.Phase = "armed-held"
	if !lab.observe() {
		return
	}
	ready := startupSessionFrame{State: "ready", Request: req.Request, Nonce: lab.run}
	out := json.NewEncoder(os.Stdout)
	if err := out.Encode(ready); err != nil {
		return
	}
	var next startupSessionFrame
	authorized := startupSessionDecode(startupSessionRead(reader), startupSessionFrameKeys, &next) &&
		next == (startupSessionFrame{State: "continue", Request: ready.Request, Nonce: ready.Nonce})
	if !authorized || !lab.attempt(startupEffectAllowed) {
		return
	}
	proof.Phase, proof.Effects = "effect", lab.effects
	if mode != "drop-final" {
		final := startupSessionFrame{State: "final", Request: ready.Request, Nonce: ready.Nonce}
		if mode == "wrong-final" {
			final.Nonce = startupSessionToken(t)
		}
		_ = out.Encode(final)
	}
	// Dropped or observed final frames do not allow any more commands.
}

func seedStartupSession(t *testing.T) (*lockLabFixture, startupSessionRequest, startupEffectBinding) {
	t.Helper()
	f := newLockLabFixture(t)
	t.Cleanup(func() { f.keep = f.keep || t.Failed() })
	b := seedStartupEffect(t, lockLabDir(t, f.path, startupEvidenceLeaf))
	lock := filepath.Join(b.path, dataOwnerFile)
	lockLabWrite(t, lock, dataOwnerRecord(b.parentID, startupSessionToken(t), "clean"))
	req := startupSessionRequest{
		State: "open", Request: startupSessionToken(t), Path: b.path, ParentID: b.directParentID, DataID: b.parentID,
		SettingsID: b.settingsID, LockID: idOfPath(t, lock), Settings: string(lockLabRead(t, filepath.Join(b.path, startupEffectSettings))),
		Clean: string(lockLabRead(t, lock)),
	}
	return f, req, b
}

type startupSessionChild struct {
	*lockLabPeer
	private bytes.Buffer
	scanErr error
}

func startStartupSession(t *testing.T, f *lockLabFixture, mode string) *startupSessionChild {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestStartupOwnerSessionPeer$")
	cmd.Env = append(cmd.Environ(), startupSessionPeerEnv+"="+mode)
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = in.Close() })
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 16), wait: make(chan error, 1)}
	child := &startupSessionChild{lockLabPeer: p}
	cmd.Stderr = &child.private
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	f.children = append(f.children, p)
	go func() {
		child.scanErr = readStartupSessionOutput(out, p.lines)
		_ = out.Close()
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	t.Cleanup(func() {
		if !p.settled {
			if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
				t.Errorf("synthetic child kill: %v", err)
			}
			p.await(t, false)
		}
	})
	return child
}

func readStartupSessionOutput(out io.Reader, frames chan<- string) error {
	reader := bufio.NewReaderSize(out, startupSessionLimit+1)
	count := 0
	testPassed := false
	for {
		line, err := reader.ReadSlice('\n')
		if err == io.EOF && len(line) == 0 {
			return nil
		}
		if err != nil || len(line) > startupSessionLimit || testPassed {
			return errors.New("unproven synthetic output frame")
		}
		frame := string(line[:len(line)-1])
		if frame == "PASS" { // The Go test executable writes this after the peer returns.
			testPassed = true
			continue
		}
		count++
		if count > 2 {
			return errors.New("unexpected synthetic output frame")
		}
		frames <- frame
	}
}

func startupSessionJSON(t *testing.T, value any) string {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil || len(raw) >= startupSessionLimit {
		t.Fatalf("invalid fixture frame size=%d err=%v", len(raw), err)
	}
	return string(raw)
}

func (p *startupSessionChild) open(t *testing.T, req startupSessionRequest) startupSessionFrame {
	t.Helper()
	p.send(t, startupSessionJSON(t, req))
	select {
	case raw, ok := <-p.lines:
		var ready startupSessionFrame
		if !ok || !startupSessionDecode([]byte(raw), startupSessionFrameKeys, &ready) ||
			ready.State != "ready" || ready.Request != req.Request || !startupSessionValidToken(ready.Nonce) {
			t.Fatal("synthetic session did not provide matching readiness")
		}
		return ready
	case <-time.After(lockLabTimeout):
		t.Fatal("synthetic session readiness timed out")
		return startupSessionFrame{}
	}
}

func (p *startupSessionChild) result(t *testing.T, expected startupSessionFrame) string {
	t.Helper()
	p.await(t, false)
	if !p.settled {
		return dataOwnerNeedsCheck
	}
	var frames []string
	for raw := range p.lines {
		frames = append(frames, raw)
	}
	var final startupSessionFrame
	expected.State = "final"
	if p.scanErr != nil || p.cmd.ProcessState == nil || !p.cmd.ProcessState.Exited() || !p.cmd.ProcessState.Success() ||
		len(frames) != 1 || !startupSessionDecode([]byte(frames[0]), startupSessionFrameKeys, &final) || final != expected {
		return dataOwnerNeedsCheck
	}
	return startupEffectConfirmed
}

func (p *startupSessionChild) requirePrivate(t *testing.T, phase string, effects int) {
	t.Helper()
	var proof startupEffectChildEvidence
	if !p.settled || p.scanErr != nil || p.cmd.ProcessState == nil || !p.cmd.ProcessState.Success() ||
		json.Unmarshal(p.private.Bytes(), &proof) != nil || proof.PID != p.cmd.Process.Pid ||
		proof.Phase != phase || proof.Effects != effects {
		t.Fatalf("unexpected synthetic result: %s", p.private.String())
	}
}

func requireSessionArmed(t *testing.T, b startupEffectBinding, req startupSessionRequest, ready startupSessionFrame) {
	t.Helper()
	requireStartupEffectArm(t, b, req.LockID, dataOwnerRecord(req.DataID, ready.Nonce, "armed"))
	requireStartupEffectSettings(t, b)
}

func requireSessionExclusive(t *testing.T, path string) {
	t.Helper()
	file, err := os.Open(filepath.Join(path, dataOwnerFile))
	if file != nil {
		_ = file.Close()
	}
	if !errors.Is(err, syscall.Errno(32)) {
		t.Fatalf("existing lock is not exclusively held: %v", err)
	}
}

func TestStartupOwnerSessionOutputBounds(t *testing.T) {
	for _, tc := range []struct {
		name, output string
		valid        bool
	}{
		{"two-complete-frames", "{}\n{}\nPASS\n", true},
		{"extra-frame", "{}\n{}\n{}\nPASS\n", false},
		{"after-pass", "{}\nPASS\n{}\n", false},
		{"truncated", "{}\n{}", false},
		{"oversized", strings.Repeat("x", startupSessionLimit) + "\n", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			frames := make(chan string, 2)
			if err := readStartupSessionOutput(strings.NewReader(tc.output), frames); (err == nil) != tc.valid {
				t.Fatalf("synthetic output accepted=%t, want %t", err == nil, tc.valid)
			}
		})
	}
}

func TestStartupOwnerSessionCleanMismatchBeforeArming(t *testing.T) {
	for _, name := range []string{
		"parent", "data", "lock-bytes", "lock-id", "missing-lock", "settings-bytes", "settings-id", "existing-journal",
	} {
		t.Run(name, func(t *testing.T) {
			f, req, b := seedStartupSession(t)
			lock := filepath.Join(b.path, dataOwnerFile)
			settings := filepath.Join(b.path, startupEffectSettings)
			replace := func(path, moved string) {
				t.Helper()
				current := lockLabRead(t, path)
				if err := os.Rename(path, filepath.Join(f.path, moved)); err != nil {
					t.Fatal(err)
				}
				lockLabWrite(t, path, current)
			}
			switch name {
			case "parent":
				req.ParentID = idOfPath(t, lockLabDir(t, f.path, "OtherParent"))
			case "data":
				req.DataID = idOfPath(t, lockLabDir(t, f.path, "OtherData"))
				req.Clean = string(dataOwnerRecord(req.DataID, startupSessionToken(t), "clean"))
			case "lock-bytes":
				changed := dataOwnerRecord(req.DataID, startupSessionToken(t), "clean")
				if err := os.WriteFile(lock, changed, 0o600); err != nil {
					t.Fatal(err)
				}
				if string(changed) == req.Clean || idOfPath(t, lock) != req.LockID {
					t.Fatal("expected changed clean bytes at the same identity")
				}
			case "lock-id":
				replace(lock, "RegisteredLock")
				if idOfPath(t, lock) == req.LockID {
					t.Fatal("expected a different lock ID at equal bytes")
				}
			case "missing-lock":
				if err := os.Rename(lock, filepath.Join(f.path, "RegisteredLock")); err != nil {
					t.Fatal(err)
				}
			case "settings-bytes":
				if err := os.WriteFile(settings, []byte(strings.Replace(req.Settings, `"gen":4`, `"gen":5`, 1)), 0o600); err != nil {
					t.Fatal(err)
				}
				if idOfPath(t, settings) != req.SettingsID {
					t.Fatal("expected changed settings at the same identity")
				}
			case "settings-id":
				replace(settings, "RegisteredSettings")
				if idOfPath(t, settings) == req.SettingsID {
					t.Fatal("expected a different settings ID at equal bytes")
				}
			case "existing-journal":
				lockLabWrite(t, filepath.Join(b.path, "model-root-move.json"), []byte("synthetic unfinished work"))
			}
			lockBefore, lockErr := os.ReadFile(lock)
			var lockID string
			if lockErr == nil {
				lockID = idOfPath(t, lock)
			} else if !errors.Is(lockErr, os.ErrNotExist) || name != "missing-lock" {
				t.Fatal(lockErr)
			}
			settingsBefore, settingsID := lockLabRead(t, settings), idOfPath(t, settings)
			namesBefore := names(t, b.path)

			child := startStartupSession(t, f, "normal")
			child.send(t, startupSessionJSON(t, req))
			if err := child.input.Close(); err != nil {
				t.Fatal(err)
			}
			child.await(t, true)
			child.requirePrivate(t, "pre-arm-held", 0)
			if frame, ok := <-child.lines; ok {
				t.Fatalf("pre-arm mismatch returned an observable frame: %q", frame)
			}
			if lockErr == nil {
				requireStartupEffectArm(t, b, lockID, lockBefore)
			} else if _, err := os.Lstat(lock); !errors.Is(err, os.ErrNotExist) {
				t.Fatalf("missing lock did not remain absent: %v", err)
			}
			if names(t, b.path) != namesBefore || idOfPath(t, settings) != settingsID ||
				!bytes.Equal(lockLabRead(t, settings), settingsBefore) {
				t.Fatal("pre-arm mismatch changed the fixture")
			}
		})
	}
}

func TestStartupOwnerSessionOneEffectOrUnacknowledged(t *testing.T) {
	for _, mode := range []string{"normal", "drop-final", "wrong-final"} {
		t.Run(mode, func(t *testing.T) {
			f, req, b := seedStartupSession(t)
			child := startStartupSession(t, f, mode)
			ready := child.open(t, req)
			requireSessionExclusive(t, b.path)
			send := ready
			send.State = "continue"
			// Queue the same request twice on this pipe. Only the first is accepted.
			signal := startupSessionJSON(t, send)
			child.send(t, signal+"\n"+signal)
			expected := startupEffectConfirmed
			if mode != "normal" {
				expected = dataOwnerNeedsCheck
			}
			if got := child.result(t, ready); got != expected || len(f.children) != 1 {
				t.Fatalf("session result=%s, want %s, starts=%d", got, expected, len(f.children))
			}
			child.requirePrivate(t, "effect", 1)
			requireSessionArmed(t, b, req, ready)
			if names(t, b.path) != dataOwnerFile+"|"+startupEffectSettings {
				t.Fatal("session added unexpected files")
			}
		})
	}
}

func TestStartupOwnerSessionStopsBeforeEffect(t *testing.T) {
	for _, name := range []string{
		"wrong-request", "wrong-nonce", "wrong-state", "duplicate-key", "oversized", "EOF", "incomplete-frame",
		"timeout", "terminated", "late-journal",
	} {
		t.Run(name, func(t *testing.T) {
			f, req, b := seedStartupSession(t)
			child := startStartupSession(t, f, "normal")
			ready := child.open(t, req)
			requireSessionExclusive(t, b.path)
			next := ready
			next.State = "continue"
			writeFrame := true
			switch name {
			case "wrong-request":
				next.Request = startupSessionToken(t)
			case "wrong-nonce":
				next.Nonce = startupSessionToken(t)
			case "wrong-state":
				next.State = "open"
			case "duplicate-key":
				child.send(t, strings.TrimSuffix(startupSessionJSON(t, next), "}")+`,"state":"continue"}`)
				writeFrame = false
			case "oversized":
				child.send(t, strings.Repeat("x", startupSessionLimit+1))
				writeFrame = false
			case "incomplete-frame":
				if _, err := fmt.Fprint(child.input, startupSessionJSON(t, next)); err != nil {
					t.Fatal(err)
				}
				fallthrough
			case "EOF":
				if err := child.input.Close(); err != nil {
					t.Fatal(err)
				}
				writeFrame = false
			case "timeout":
				// Model a caller abandoning this private channel before sending continuation.
				select {
				case <-child.lines:
					t.Fatal("unexpected result before continuation")
				case <-time.After(25 * time.Millisecond):
					if err := child.input.Close(); err != nil {
						t.Fatal(err)
					}
				}
				writeFrame = false
			case "terminated":
				if err := child.cmd.Process.Kill(); err != nil {
					t.Fatal(err)
				}
				writeFrame = false
			case "late-journal":
				lockLabWrite(t, filepath.Join(b.path, "model-root-move.json"), []byte("synthetic late work"))
			}
			if writeFrame {
				child.send(t, startupSessionJSON(t, next))
			}
			if got := child.result(t, ready); got != dataOwnerNeedsCheck || len(f.children) != 1 {
				t.Fatalf("unconfirmed session result=%s starts=%d", got, len(f.children))
			}
			if name == "terminated" {
				if !child.settled || child.cmd.ProcessState == nil || !child.cmd.ProcessState.Exited() ||
					child.cmd.ProcessState.Success() || child.private.Len() != 0 {
					t.Fatal("termination before any continuation was not verified")
				}
			} else {
				child.requirePrivate(t, "armed-held", 0)
			}
			requireSessionArmed(t, b, req, ready)
			if name == "late-journal" && string(lockLabRead(t, filepath.Join(b.path, "model-root-move.json"))) != "synthetic late work" {
				t.Fatal("late journal was not preserved")
			}
		})
	}
}
