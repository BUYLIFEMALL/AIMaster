// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows

package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// The test executable runs the production dispatch and session over real pipes.
func TestOwnerLeaseV2Peer(t *testing.T) {
	if len(os.Args) < 2 || os.Args[len(os.Args)-1] != ownerLeaseArg {
		t.Skip("v2 subprocess entry only")
	}
	if err := runOwnerHelper([]string{ownerLeaseArg}, os.Stdin, os.Stdout, queryVolume); err != nil {
		os.Exit(1)
	}
	os.Exit(0)
}

func startOwnerLeasePeer(t *testing.T, f *lockLabFixture) *lockLabPeer {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestOwnerLeaseV2Peer$", "--", ownerLeaseArg)
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		in.Close()
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 8), wait: make(chan error, 1), pid: cmd.Process.Pid}
	f.children = append(f.children, p)
	go func() {
		scanner := bufio.NewScanner(out)
		for scanner.Scan() {
			p.lines <- scanner.Text()
		}
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	t.Cleanup(func() {
		in.Close()
		if p.settled {
			return
		}
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			f.keep = true
			t.Error(err)
			return
		}
		p.await(t, false)
	})
	return p
}

type ownerLeaseReply struct {
	ID     int64           `json:"id"`
	OK     bool            `json:"ok"`
	Result json.RawMessage `json:"result"`
	Code   string          `json:"code"`
}

func recvOwnerLease(t *testing.T, p *lockLabPeer) ownerLeaseReply {
	t.Helper()
	select {
	case line, open := <-p.lines:
		var reply ownerLeaseReply
		if !open || json.Unmarshal([]byte(line), &reply) != nil {
			t.Fatalf("unexpected lease reply: %q", line)
		}
		return reply
	case <-time.After(lockLabTimeout):
		t.Fatal("lease reply deadline exceeded")
		return ownerLeaseReply{}
	}
}

func (reply ownerLeaseReply) grant(t *testing.T, id int64) ownerLeaseProof {
	t.Helper()
	var proof ownerLeaseProof
	if !reply.OK || reply.ID != id || reply.Code != "" || json.Unmarshal(reply.Result, &proof) != nil ||
		!validNonzeroID(proof.ParentID) || !validNonzeroID(proof.DirID) || !validNonzeroID(proof.LockID) ||
		!ownerLeaseNoncePattern.MatchString(proof.Nonce) {
		t.Fatalf("expected lease grant, got %+v", reply)
	}
	return proof
}

func (reply ownerLeaseReply) denied(t *testing.T, id int64, code string) {
	t.Helper()
	if reply.ID != id || reply.OK || reply.Result != nil || reply.Code != code {
		t.Fatalf("expected %d/%s, got %+v", id, code, reply)
	}
}

func registerOwnerLeaseLine(parent, parentID string) string {
	return fmt.Sprintf(`{"id":1,"op":"registerDataOwner","args":{"parent":%s,"parentId":%s}}`, q(parent), q(parentID))
}

func acquireOwnerLeaseLine(parent string, proof ownerLeaseProof, record []byte) string {
	return fmt.Sprintf(`{"id":1,"op":"acquireDataOwner","args":{"parent":%s,"parentId":%s,"dirId":%s,"lockId":%s,"clean":%s}}`,
		q(parent), q(proof.ParentID), q(proof.DirID), q(proof.LockID), q(string(record)))
}

func releaseOwnerLeaseLine(nonce, outcome string) string {
	return fmt.Sprintf(`{"id":3,"op":"releaseDataOwner","args":{"nonce":%s,"outcome":%s}}`, q(nonce), q(outcome))
}

func requireOwnerLeaseDenial(t *testing.T, f *lockLabFixture, line, code string) {
	t.Helper()
	p := startOwnerLeasePeer(t, f)
	p.send(t, line)
	recvOwnerLease(t, p).denied(t, 1, code)
	p.await(t, true)
}

func raceOwnerLease(t *testing.T, f *lockLabFixture, line, loserCode string) (*lockLabPeer, ownerLeaseProof) {
	t.Helper()
	a, b := startOwnerLeasePeer(t, f), startOwnerLeasePeer(t, f)
	a.send(t, line)
	b.send(t, line)
	x, y := recvOwnerLease(t, a), recvOwnerLease(t, b)
	if y.OK {
		a, b, x, y = b, a, y, x
	}
	proof := x.grant(t, 1)
	y.denied(t, 1, loserCode)
	b.await(t, true)
	return a, proof
}

func TestOwnerLeaseV2RegistrationRace(t *testing.T) {
	f := newLockLabFixture(t)
	parentID := idOfPath(t, f.path)
	requireOwnerLeaseDenial(t, f, registerOwnerLeaseLine(f.path, idOfPath(t, lockLabRoot(t))), CodeNeedsCheck)
	if names(t, f.path) != "" {
		t.Fatal("wrong parent ID created a directory")
	}
	line := registerOwnerLeaseLine(f.path, parentID)
	a, proof := raceOwnerLease(t, f, line, CodeNeedsCheck)
	dir := filepath.Join(f.path, startupEvidenceLeaf)
	lock := filepath.Join(dir, dataOwnerFile)
	if proof.ParentID != parentID || proof.DirID != idOfPath(t, dir) || names(t, dir) != dataOwnerFile {
		t.Fatalf("registration did not bind the created directory: %+v", proof)
	}
	if _, err := os.ReadFile(lock); err == nil {
		t.Fatal("registered lock is readable while the helper holds it")
	}
	if err := os.Rename(dir, filepath.Join(f.path, "renamed")); err == nil {
		t.Fatal("registered directory can be renamed while its lease is live")
	}
	prior := dataOwnerRecord(proof.DirID, strings.Repeat("a", 32), "clean")
	requireOwnerLeaseDenial(t, f, acquireOwnerLeaseLine(f.path, proof, prior), CodeBusy)
	a.send(t, `{"id":2,"op":"checkDataOwner","args":{"nonce":`+q(proof.Nonce)+`}}`)
	if verified := recvOwnerLease(t, a).grant(t, 2); verified != proof {
		t.Fatal("live session did not keep the same identities and nonce")
	}
	a.send(t, releaseOwnerLeaseLine(proof.Nonce, "clean"))
	released := recvOwnerLease(t, a)
	if !released.OK || released.ID != 3 || string(released.Result) != `{"state":"clean"}` {
		t.Fatalf("clean release failed: %+v", released)
	}
	a.await(t, true)
	clean := lockLabRead(t, lock)
	if idOfPath(t, lock) != proof.LockID || !bytes.Equal(clean, dataOwnerRecord(proof.DirID, proof.Nonce, "clean")) {
		t.Fatal("clean release changed the lock identity or record unexpectedly")
	}
	requireOwnerLeaseDenial(t, f, line, CodeNeedsCheck)
	requireOwnerLeaseDenial(t, f, acquireOwnerLeaseLine(f.path, proof, prior), CodeNeedsCheck)
	if !bytes.Equal(lockLabRead(t, lock), clean) {
		t.Fatal("stale proof changed the clean record")
	}
	c, next := raceOwnerLease(t, f, acquireOwnerLeaseLine(f.path, proof, clean), CodeBusy)
	if next.Nonce == proof.Nonce || next.LockID != proof.LockID || next.DirID != proof.DirID || next.ParentID != proof.ParentID {
		t.Fatalf("reacquisition failed to bind the same objects with a new nonce: %+v", next)
	}
	c.send(t, releaseOwnerLeaseLine(next.Nonce, "unknown"))
	recvOwnerLease(t, c).denied(t, 3, CodeNeedsCheck)
	c.await(t, true)
	assertOwnerLeaseArmed(t, f, next, clean)
}

func assertOwnerLeaseArmed(t *testing.T, f *lockLabFixture, proof ownerLeaseProof, prior []byte) {
	t.Helper()
	dir := filepath.Join(f.path, startupEvidenceLeaf)
	lock := filepath.Join(dir, dataOwnerFile)
	want := dataOwnerRecord(proof.DirID, proof.Nonce, "armed")
	requireOwnerLeaseDenial(t, f, registerOwnerLeaseLine(f.path, proof.ParentID), CodeNeedsCheck)
	requireOwnerLeaseDenial(t, f, acquireOwnerLeaseLine(f.path, proof, prior), CodeNeedsCheck)
	requireOwnerLeaseDenial(t, f, acquireOwnerLeaseLine(f.path, proof, want), CodeNeedsCheck)
	if !bytes.Equal(lockLabRead(t, lock), want) || idOfPath(t, lock) != proof.LockID || idOfPath(t, dir) != proof.DirID {
		t.Fatal("restart altered the original armed record or identities")
	}
}

func TestOwnerLeaseV2UncertainSession(t *testing.T) {
	for _, mode := range []string{"crash", "eof", "partial-clean", "wrong-nonce", "second-claim", "work-evidence"} {
		t.Run(mode, func(t *testing.T) {
			f := newLockLabFixture(t)
			p := startOwnerLeasePeer(t, f)
			p.send(t, registerOwnerLeaseLine(f.path, idOfPath(t, f.path)))
			proof := recvOwnerLease(t, p).grant(t, 1)
			prior := dataOwnerRecord(proof.DirID, proof.Nonce, "clean")
			normal := false
			switch mode {
			case "crash":
				if err := p.cmd.Process.Kill(); err != nil {
					t.Fatal(err)
				}
			case "eof", "partial-clean":
				if mode == "partial-clean" {
					if _, err := io.WriteString(p.input, releaseOwnerLeaseLine(proof.Nonce, "clean")); err != nil {
						t.Fatal(err)
					}
				}
				if err := p.input.Close(); err != nil {
					t.Fatal(err)
				}
			case "wrong-nonce":
				first := "0"
				if proof.Nonce[0] == '0' {
					first = "1"
				}
				p.send(t, releaseOwnerLeaseLine(first+proof.Nonce[1:], "clean"))
				recvOwnerLease(t, p).denied(t, 3, CodeNeedsCheck)
				normal = true
			case "second-claim":
				p.send(t, acquireOwnerLeaseLine(f.path, proof, prior))
				recvOwnerLease(t, p).denied(t, 1, CodeNeedsCheck)
				normal = true
			case "work-evidence":
				path := filepath.Join(f.path, startupEvidenceLeaf, ".model-root-move.rev-unknown")
				lockLabWrite(t, path, []byte("unknown"))
				id := idOfPath(t, path)
				p.send(t, releaseOwnerLeaseLine(proof.Nonce, "clean"))
				recvOwnerLease(t, p).denied(t, 3, CodeNeedsCheck)
				p.await(t, true)
				if string(lockLabRead(t, path)) != "unknown" || idOfPath(t, path) != id {
					t.Fatal("unresolved work evidence was changed")
				}
				normal = true
			}
			if !p.settled {
				p.await(t, normal)
			}
			if !p.settled || p.cmd.ProcessState == nil || p.cmd.ProcessState.Success() != normal {
				t.Fatal("owner exit not confirmed")
			}
			assertOwnerLeaseArmed(t, f, proof, prior)
		})
	}
}

type lostOwnerLeaseGrant struct{}

func (lostOwnerLeaseGrant) Write([]byte) (int, error) { return 0, io.ErrClosedPipe }

func TestOwnerLeaseV2LostGrant(t *testing.T) {
	f := newLockLabFixture(t)
	parentID := idOfPath(t, f.path)
	in := strings.NewReader(registerOwnerLeaseLine(f.path, parentID) + "\n")
	if err := runOwnerHelper([]string{ownerLeaseArg}, in, lostOwnerLeaseGrant{}, queryVolume); err != errOwnerLease {
		t.Fatalf("lost grant must leave an unconfirmed session, got %v", err)
	}
	dir := filepath.Join(f.path, startupEvidenceLeaf)
	lock := filepath.Join(dir, dataOwnerFile)
	raw := strings.Split(string(lockLabRead(t, lock)), "\n")
	if len(raw) != 5 || !ownerLeaseNoncePattern.MatchString(raw[2]) {
		t.Fatal("lost grant has no valid armed evidence")
	}
	proof := ownerLeaseProof{ParentID: parentID, DirID: idOfPath(t, dir), LockID: idOfPath(t, lock), Nonce: raw[2]}
	assertOwnerLeaseArmed(t, f, proof, dataOwnerRecord(proof.DirID, proof.Nonce, "clean"))
}

func TestOwnerLeaseV2InterruptedRegistration(t *testing.T) {
	for _, state := range []string{"directory-only", "empty-lock", "invalid-lock"} {
		t.Run(state, func(t *testing.T) {
			f := newLockLabFixture(t)
			dir := lockLabDir(t, f.path, startupEvidenceLeaf)
			proof := ownerLeaseProof{ParentID: idOfPath(t, f.path), DirID: idOfPath(t, dir)}
			lock := filepath.Join(dir, dataOwnerFile)
			var raw []byte
			if state != "directory-only" {
				if state == "invalid-lock" {
					raw = []byte("incomplete ownership record")
				}
				lockLabWrite(t, lock, raw)
				proof.LockID = idOfPath(t, lock)
			} else {
				proof.LockID = idOfPath(t, lockLabRoot(t))
			}
			before := snapshot(t, dir)
			requireOwnerLeaseDenial(t, f, registerOwnerLeaseLine(f.path, proof.ParentID), CodeNeedsCheck)
			requireOwnerLeaseDenial(t, f, acquireOwnerLeaseLine(f.path, proof, dataOwnerRecord(proof.DirID, strings.Repeat("a", 32), "clean")), CodeNeedsCheck)
			if idOfPath(t, dir) != proof.DirID || !same(before, snapshot(t, dir)) ||
				(state != "directory-only" && (idOfPath(t, lock) != proof.LockID || !bytes.Equal(lockLabRead(t, lock), raw))) {
				t.Fatal("interrupted registration was altered or adopted")
			}
		})
	}
}

func TestOwnerLeaseV2UnknownWorkBeforeAcquire(t *testing.T) {
	f := newLockLabFixture(t)
	dir := lockLabDir(t, f.path, startupEvidenceLeaf)
	lock := filepath.Join(dir, dataOwnerFile)
	proof := ownerLeaseProof{ParentID: idOfPath(t, f.path), DirID: idOfPath(t, dir)}
	clean := dataOwnerRecord(proof.DirID, strings.Repeat("a", 32), "clean")
	lockLabWrite(t, lock, clean)
	proof.LockID = idOfPath(t, lock)
	evidence := filepath.Join(dir, ".MODEL-ROOT-MOVE.rev-unknown")
	lockLabWrite(t, evidence, []byte("synthetic unknown work"))
	before := snapshot(t, dir)
	requireOwnerLeaseDenial(t, f, acquireOwnerLeaseLine(f.path, proof, clean), CodeNeedsCheck)
	if !same(before, snapshot(t, dir)) || idOfPath(t, lock) != proof.LockID || !bytes.Equal(lockLabRead(t, lock), clean) ||
		string(lockLabRead(t, evidence)) != "synthetic unknown work" {
		t.Fatal("unknown work was altered or the clean record was armed")
	}
}
