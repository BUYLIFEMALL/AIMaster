// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 (../../NOTICE 참고).

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

const startupSessionPeerEnv = "FMS_STARTUP_OWNER_SESSION_TEST_PEER"

func startupSessionToken(t *testing.T) string {
	t.Helper()
	var raw [16]byte
	if _, err := rand.Read(raw[:]); err != nil {
		t.Fatal(err)
	}
	return hex.EncodeToString(raw[:])
}

type startupSessionTestOutput struct {
	out  io.Writer
	mode string
}

func (w startupSessionTestOutput) Write(raw []byte) (int, error) {
	var frame startupSessionFrame
	if json.Unmarshal(raw, &frame) != nil || frame.State != "final" {
		return w.out.Write(raw)
	}
	switch w.mode {
	case "drop-final":
		return 0, io.ErrClosedPipe
	case "wrong-final":
		frame.Nonce = strings.Repeat("0", 32)
		if !startupSessionSend(w.out, frame) {
			return 0, io.ErrShortWrite
		}
		return len(raw), nil
	default:
		return w.out.Write(raw)
	}
}

func TestStartupOwnerSessionPeer(t *testing.T) {
	mode := os.Getenv(startupSessionPeerEnv)
	switch mode {
	case "":
		t.Skip("session peer only")
	case "command":
		// Exercise the real argument dispatcher in the temporary test child.
		// Exit before the test runner can append PASS to the protocol stream.
		if err := runOwnerHelper([]string{startupSessionArg}, os.Stdin, os.Stdout, queryVolume); err != nil {
			os.Exit(1)
		}
		os.Exit(0)
	case "normal", "drop-final", "wrong-final":
	default:
		t.Fatal("unknown synthetic mode")
	}
	root := lockLabRoot(t)
	ctx, cancel := context.WithTimeout(context.Background(), lockLabTimeout)
	defer cancel()
	result, _ := serveStartupOwnerSession(ctx, os.Stdin, startupSessionTestOutput{os.Stdout, mode}, root, openStartupSession)
	proof := startupEffectChildEvidence{PID: os.Getpid(), Phase: result.phase, Effects: result.effects}
	if err := json.NewEncoder(os.Stderr).Encode(proof); err != nil {
		t.Fatal(err)
	}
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
		child.scanErr = readStartupSessionOutput(out, p.lines, mode != "command")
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

func readStartupSessionOutput(out io.Reader, frames chan<- string, allowTestPass bool) error {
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
			if !allowTestPass {
				return errors.New("test runner output on the synthetic protocol")
			}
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

func TestStartupOwnerSessionModeDispatch(t *testing.T) {
	const versionRequest = "{\"id\":1,\"op\":\"version\"}\n"
	var output bytes.Buffer
	if err := runOwnerHelper(nil, strings.NewReader(versionRequest), &output, queryVolume); err != nil {
		t.Fatal(err)
	}
	const legacy = "{\"id\":1,\"ok\":true,\"result\":{\"version\":\"r6\",\"protocol\":1,\"ops\":[\"version\",\"volumeInfo\",\"mkdirOwned\",\"openOwned\",\"createAdoptLock\",\"readAdoptLock\",\"listTargetChildren\",\"readStartupEvidence\"]}}\n"
	if output.String() != legacy {
		t.Fatalf("unexpected legacy dispatch: %s", output.String())
	}
	output.Reset()
	input := strings.NewReader(versionRequest)
	const identity = "{\"version\":\"r7\",\"feature\":\"startup-owner-session\",\"protocol\":1,\"maxFrameBytes\":2048}\n"
	if err := runOwnerHelper([]string{startupSessionVersionArg}, input, &output, queryVolume); err != nil ||
		input.Len() != len(versionRequest) || output.String() != identity {
		t.Fatal("isolated identity is unconfirmed")
	}
	t.Setenv(startupSessionRootEnv, "")
	for _, args := range [][]string{
		{"--startup-owner-session"}, {"--startup-owner-session-v1=other"},
		{startupSessionVersionArg, startupSessionArg}, {startupSessionArg},
	} {
		output.Reset()
		if err := runOwnerHelper(args, input, &output, queryVolume); err != errStartupSession ||
			input.Len() != len(versionRequest) || output.Len() != 0 {
			t.Fatalf("unsupported arguments reached the protocol: %q", args)
		}
	}
}

func TestStartupOwnerSessionRejectsUnapprovedRootOrPath(t *testing.T) {
	for _, wrongRoot := range []bool{true, false} {
		f, req, b := seedStartupSession(t)
		root := filepath.Dir(f.path)
		if wrongRoot {
			root = filepath.Join(startupSessionRootBase, "not-a-registered-root")
		} else {
			req.Path = filepath.Join(root, "not-a-registered-case", startupEvidenceLeaf)
		}
		ctx, cancel := context.WithTimeout(context.Background(), lockLabTimeout)
		var out bytes.Buffer
		result, err := serveStartupOwnerSession(ctx, strings.NewReader(startupSessionJSON(t, req)+"\n"), &out, root,
			func(context.Context, startupSessionRequest) (startupSessionOwner, bool) {
				t.Error("unapproved path reached the native owner")
				return nil, false
			})
		cancel()
		if err != errStartupSession || result.effects != 0 || out.Len() != 0 {
			t.Fatal("unapproved synthetic root or path produced an effect")
		}
		requireStartupEffectArm(t, b, req.LockID, []byte(req.Clean))
	}
}

type startupSessionTestOwner struct {
	token       string
	observed    int
	closeCount  int
	secondGood  bool
	closeResult bool
}

func (o *startupSessionTestOwner) nonce() string { return o.token }

func (o *startupSessionTestOwner) verified() bool {
	o.observed++
	return o.observed == 1 || o.secondGood
}

func (o *startupSessionTestOwner) close() bool {
	o.closeCount++
	return o.closeResult
}

func TestStartupOwnerSessionNoSuccessWithoutFinalProofAndCleanup(t *testing.T) {
	for _, tc := range []struct {
		name        string
		secondGood  bool
		closeResult bool
		expired     bool
		effects     int
	}{
		{name: "final-proof-lost", closeResult: true},
		{name: "cleanup-failed", secondGood: true, effects: 1},
		{name: "deadline-before-first-frame", expired: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f, req, _ := seedStartupSession(t)
			held := &startupSessionTestOwner{
				token: startupSessionToken(t), secondGood: tc.secondGood, closeResult: tc.closeResult,
			}
			in := strings.NewReader(startupSessionJSON(t, req) + "\n" + startupSessionJSON(t, startupSessionFrame{
				State: "continue", Request: req.Request, Nonce: held.token,
			}) + "\n")
			var out bytes.Buffer
			deadline := lockLabTimeout
			if tc.expired {
				deadline = -time.Second
			}
			ctx, cancel := context.WithTimeout(context.Background(), deadline)
			defer cancel()
			opens := 0
			result, err := serveStartupOwnerSession(ctx, in, &out, filepath.Dir(f.path),
				func(context.Context, startupSessionRequest) (startupSessionOwner, bool) {
					opens++
					return held, true
				})
			if err != errStartupSession || result.effects != tc.effects || strings.Contains(out.String(), "\"state\":\"final\"") {
				t.Fatalf("unconfirmed synthetic session escaped: %+v", result)
			}
			if tc.expired {
				if opens != 0 || held.closeCount != 0 || out.Len() != 0 {
					t.Fatal("expired session produced side effects before its first frame")
				}
			} else if opens != 1 || held.closeCount != 1 || held.observed != 2 ||
				!strings.Contains(out.String(), "\"state\":\"ready\"") {
				t.Fatal("expected one acquisition, two observations and one cleanup")
			}
			requireStartupEffectArm(t, startupEffectBinding{path: req.Path}, req.LockID, []byte(req.Clean))
		})
	}
}

func TestStartupOwnerSessionCommandChild(t *testing.T) {
	for _, timeout := range []bool{false, true} {
		name := "normal"
		if timeout {
			name = "actual-input-timeout"
		}
		t.Run(name, func(t *testing.T) {
			f, req, b := seedStartupSession(t)
			child := startStartupSession(t, f, "command")
			ready := child.open(t, req)
			requireSessionExclusive(t, b.path)
			want := dataOwnerNeedsCheck
			exitCode := 1
			if !timeout {
				next := ready
				next.State = "continue"
				child.send(t, startupSessionJSON(t, next))
				want = startupEffectConfirmed
				exitCode = 0
			}
			// In the timeout case the parent leaves stdin open and sends nothing.
			if got := child.result(t, ready); got != want || len(f.children) != 1 || child.scanErr != nil ||
				!child.settled || child.cmd.ProcessState == nil || child.cmd.ProcessState.ExitCode() != exitCode ||
				child.private.Len() != 0 {
				t.Fatalf("isolated command result=%s, want %s", got, want)
			}
			requireSessionArmed(t, b, req, ready)
		})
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
			if err := readStartupSessionOutput(strings.NewReader(tc.output), frames, true); (err == nil) != tc.valid {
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
