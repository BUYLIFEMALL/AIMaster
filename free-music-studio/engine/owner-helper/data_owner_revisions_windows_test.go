// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
)

const revisionPeerEnv = "FMS_OWNER_REVISION_TEST_MODE"

func revisionStart(t *testing.T, f *effectsFixture) *revisionLab {
	t.Helper()
	lab, code := startRevisionLab(f.data, f.dataID)
	if code != "" || lab == nil {
		t.Fatalf("개정 시험 잠금 획득 실패: %s", code)
	}
	t.Cleanup(lab.close)
	return lab
}

func revisionBegin(t *testing.T, lab *revisionLab) revisionWitness {
	t.Helper()
	witness, code := lab.begin(lab.run)
	if code != "" || !validNonzeroID(witness.ID) || witness.SHA256 != revisionDigest(lab.initial) {
		t.Fatalf("rev 0 발행 실패: %+v, %s", witness, code)
	}
	return witness
}

func verifyRevisionOne(t *testing.T, f *effectsFixture, id string, previous revisionWitness) []byte {
	t.Helper()
	path := filepath.Join(f.data, revisionName)
	raw := lockLabRead(t, path)
	if idOfPath(t, path) != id {
		t.Fatal("발행 파일 ID 불일치")
	}
	var entry revisionEnvelope
	if err := json.Unmarshal(raw, &entry); err != nil {
		t.Fatalf("개정 봉투를 읽지 못함: %v", err)
	}
	if entry.Format != revisionFormat || entry.JobID != effectsJob || entry.Previous != previous ||
		entry.Record.Format != 2 || entry.Record.Rev != 1 ||
		revisionPlanDigest(entry.Record.Plan) != previous.PlanSHA256 ||
		len(entry.Record.PrepareNative) != 1 {
		t.Fatalf("고정 개정 계약 불일치: %+v", entry)
	}
	row := entry.Record.PrepareNative[0]
	if row.Kind != "image" || row.Name != effectsModel || row.Parent != f.models || row.ParentID == nil ||
		*row.ParentID != idOfPath(t, f.models) || row.TargetID != nil || row.Phase != "mkdir-intent" {
		t.Fatalf("rev 1 의도 불일치: %+v", row)
	}
	effectsAbsent(t, f.model)
	return raw
}

func TestOwnerRevisionPublishesOnce(t *testing.T) {
	f := newEffectsFixture(t)
	lab := revisionStart(t, f)
	prev := revisionBegin(t, lab)
	effectsWitness(t, f.journal, prev.ID, lab.initial)
	requireLockLabDenial(t, f.peer(t, "owner", f.data, f.dataID), dataOwnerBusy)
	var stageID string
	lab.beforeRename = func(rev int, id string, _ []byte) {
		if rev != 1 {
			t.Error("예상치 않은 개정")
			return
		}
		stageID = id
		if err := os.Rename(f.journal, filepath.Join(f.data, "other-journal")); err == nil {
			t.Error("이전 기록 핸들 보유 중 이름 변경 허용")
		}
		if err := os.Remove(f.journal); err == nil {
			t.Error("이전 기록 핸들 보유 중 삭제 허용")
		}
		h, err := os.OpenFile(f.journal, os.O_WRONLY, 0)
		if err == nil {
			_ = h.Close()
			t.Error("이전 기록 핸들 보유 중 쓰기 열기 허용")
		}
	}
	id, code := lab.advance(lab.run, prev)
	if code != "" || !validNonzeroID(id) || id != stageID || id == prev.ID {
		t.Fatalf("rev 1 최초 발행 실패: %q %q", id, code)
	}
	verifyRevisionOne(t, f, id, prev)
	repeatID, repeatCode := lab.advance(lab.run, prev)
	effectsDenied(t, repeatID, repeatCode)
	lab.close()
	effectsWitness(t, f.journal, prev.ID, lab.initial)
	verifyRevisionOne(t, f, id, prev)
	effectsAbsent(t, filepath.Join(f.data, lab.stageName(0)))
	effectsAbsent(t, filepath.Join(f.data, lab.stageName(1)))
	requireLockLabDenial(t, f.peer(t, "owner", f.data, f.dataID), dataOwnerNeedsCheck)
}

func TestOwnerRevisionNameCollisions(t *testing.T) {
	for _, name := range []string{"late-canonical", "late-revision", "existing-revision"} {
		t.Run(name, func(t *testing.T) {
			f := newEffectsFixture(t)
			lab := revisionStart(t, f)
			var prior revisionWitness
			number, final := 0, f.journal
			if name != "late-canonical" {
				prior = revisionBegin(t, lab)
				number, final = 1, filepath.Join(f.data, revisionName)
			}
			collision := []byte("unrelated record")
			var collisionID, stageID string
			var stagedBytes []byte
			putCollision := func() {
				lockLabWrite(t, final, collision)
				collisionID = idOfPath(t, final)
			}
			if name == "existing-revision" {
				putCollision()
			} else {
				lab.beforeRename = func(rev int, id string, verified []byte) {
					if rev != number {
						t.Error("예상치 않은 충돌 장벽")
						return
					}
					stageID, stagedBytes = id, verified
					putCollision()
				}
			}
			if number == 0 {
				witness, code := lab.begin(lab.run)
				if witness != (revisionWitness{}) || code != dataOwnerNeedsCheck {
					t.Fatal("늦게 나타난 정규 이름에 쓰기 허용")
				}
			} else {
				id, code := lab.advance(lab.run, prior)
				effectsDenied(t, id, code)
			}
			id, code := lab.advance(lab.run, prior)
			effectsDenied(t, id, code)
			lab.close()
			effectsWitness(t, final, collisionID, collision)
			stage := filepath.Join(f.data, lab.stageName(number))
			if name == "existing-revision" {
				effectsAbsent(t, stage)
			} else {
				if lab.renameStatus != statusNameCollision {
					t.Fatalf("커널이 이름 충돌을 반환하지 않음: 0x%x", lab.renameStatus)
				}
				if number == 0 {
					effectsWitness(t, stage, stageID, lab.initial)
				} else {
					var entry revisionEnvelope
					if err := json.Unmarshal(stagedBytes, &entry); err != nil || entry.Previous != prior || entry.Record.Rev != 1 {
						t.Fatal("충돌한 임시 개정의 증거 불일치")
					}
					effectsWitness(t, stage, stageID, stagedBytes)
				}
			}
			if number == 1 {
				effectsWitness(t, f.journal, prior.ID, lab.initial)
			} else {
				effectsAbsent(t, filepath.Join(f.data, revisionName))
			}
			effectsAbsent(t, f.model)
		})
	}
}

func TestOwnerRevisionPredecessorHolds(t *testing.T) {
	for _, name := range []string{"wrong-run", "wrong-plan", "wrong-hash", "changed-bytes", "changed-id", "missing", "existing-writer"} {
		t.Run(name, func(t *testing.T) {
			f := newEffectsFixture(t)
			lab := revisionStart(t, f)
			prev := revisionBegin(t, lab)
			request := prev
			run := lab.run
			witnessPath, witnessID, want := f.journal, prev.ID, bytes.Clone(lab.initial)
			old := filepath.Join(f.data, "observed-before")
			switch name {
			case "wrong-run":
				run = "old-run"
			case "wrong-plan":
				request.PlanSHA256 = strings.Repeat("0", 64)
			case "wrong-hash":
				request.SHA256 = strings.Repeat("0", 64)
			case "changed-bytes":
				want[len(want)-1] = ' '
				if err := os.WriteFile(f.journal, want, 0o600); err != nil {
					t.Fatal(err)
				}
			case "changed-id", "missing":
				if err := os.Rename(f.journal, old); err != nil {
					t.Fatal(err)
				}
				if name == "changed-id" {
					lockLabWrite(t, f.journal, want) // Same exact bytes at a different ID.
					witnessID = idOfPath(t, f.journal)
					if witnessID == prev.ID {
						t.Fatal("서로 다른 합성 파일 ID가 같음")
					}
				} else {
					witnessPath = old
				}
			}
			var writer *os.File
			if name == "existing-writer" {
				var err error
				writer, err = os.OpenFile(f.journal, os.O_WRONLY, 0)
				if err != nil {
					t.Fatal(err)
				}
				defer writer.Close()
			}
			id, code := lab.advance(run, request)
			effectsDenied(t, id, code)
			id, code = lab.advance(lab.run, prev)
			effectsDenied(t, id, code)
			lab.close()
			if writer != nil {
				_ = writer.Close()
			}
			effectsAbsent(t, filepath.Join(f.data, lab.stageName(1)))
			effectsAbsent(t, filepath.Join(f.data, revisionName))
			effectsWitness(t, witnessPath, witnessID, want)
			if name == "changed-id" {
				effectsWitness(t, old, prev.ID, lab.initial)
			}
			if name == "missing" {
				effectsAbsent(t, f.journal)
			}
			effectsAbsent(t, f.model)
		})
	}
}

func TestOwnerRevisionPartialPreserved(t *testing.T) {
	f := newEffectsFixture(t)
	lab := revisionStart(t, f)
	prev := revisionBegin(t, lab)
	var stageID string
	var partial []byte
	lab.write = func(h syscall.Handle, body []byte) bool {
		id, _, ok := handleID(h)
		if !ok {
			t.Error("부분 쓰기 전 파일 ID 미확인")
			return false
		}
		stageID = id
		partial = bytes.Clone(body[:len(body)/2])
		return effectsPartialWrite(h, body)
	}
	id, code := lab.advance(lab.run, prev)
	effectsDenied(t, id, code)
	id, code = lab.advance(lab.run, prev)
	effectsDenied(t, id, code)
	lab.close()
	stage := filepath.Join(f.data, lab.stageName(1))
	if len(partial) == 0 || !bytes.Contains(partial, []byte(prev.SHA256)) || json.Valid(partial) {
		t.Fatal("양수 부분 기록 증거가 없음")
	}
	effectsWitness(t, stage, stageID, partial)
	effectsWitness(t, f.journal, prev.ID, lab.initial)
	effectsAbsent(t, filepath.Join(f.data, revisionName))
	effectsAbsent(t, f.model)
	requireLockLabDenial(t, f.peer(t, "owner", f.data, f.dataID), dataOwnerNeedsCheck)
}

func TestOwnerRevisionProcessEntry(t *testing.T) {
	mode := os.Getenv(revisionPeerEnv)
	if mode == "" {
		t.Skip("revision fixture process entry only")
	}
	if mode != "stage" && mode != "commit" {
		t.Fatal("모르는 개정 시험 장벽")
	}
	root := lockLabRoot(t)
	data := os.Getenv("FMS_OWNER_REVISION_TEST_DIR")
	real, err := filepath.EvalSymlinks(data)
	if err != nil || real != data || filepath.Base(data) != "Data" ||
		filepath.Dir(filepath.Dir(data)) != root || !strings.HasPrefix(filepath.Base(filepath.Dir(data)), "case-lock-") {
		t.Fatal("합성 자식 경로가 아님")
	}
	enc := json.NewEncoder(os.Stdout)
	send := func(reply lockLabReply) {
		if err := enc.Encode(reply); err != nil {
			t.Fatal(err)
		}
	}
	in := bufio.NewScanner(os.Stdin)
	send(lockLabReply{State: "ready", PID: os.Getpid()})
	if !in.Scan() || in.Text() != "start" {
		return
	}
	lab, code := startRevisionLab(data, os.Getenv("FMS_OWNER_REVISION_TEST_ID"))
	if code != "" || lab == nil {
		t.Fatal("자식 잠금 획득 실패")
	}
	defer lab.close()
	guard, ok := lab.lock.read()
	if !ok {
		t.Fatal("잠금 증거 불명")
	}
	send(lockLabReply{State: "armed", ID: lab.lock.fileID, Record: string(guard)})
	prev := revisionBegin(t, lab)
	send(lockLabReply{State: "rev-zero", ID: prev.ID, Record: lab.run})
	if !in.Scan() || in.Text() != "advance" {
		return
	}
	var stagedHash string
	lab.beforeRename = func(rev int, id string, verified []byte) {
		if rev != 1 {
			t.Fatal("예상치 않은 개정")
		}
		stagedHash = revisionDigest(verified)
		if mode == "stage" {
			send(lockLabReply{State: "staged", ID: id, Record: stagedHash})
			in.Scan() // Hold before the kernel rename until the controller terminates this process.
			t.Fatal("발행 전 종료 장벽이 풀림")
		}
	}
	id, code := lab.advance(lab.run, prev)
	if code != "" || !validNonzeroID(id) {
		t.Fatal("자식 최초 개정 발행 실패")
	}
	// Test-only evidence that the write finished. No normal operation response is sent.
	send(lockLabReply{State: "reply-suppressed", ID: id, Record: stagedHash})
	in.Scan()
}

func revisionPeer(t *testing.T, f *effectsFixture, mode string) *lockLabPeer {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestOwnerRevisionProcessEntry$")
	cmd.Env = append(cmd.Environ(), revisionPeerEnv+"="+mode,
		"FMS_OWNER_REVISION_TEST_DIR="+f.data, "FMS_OWNER_REVISION_TEST_ID="+f.dataID)
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	p := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 16), wait: make(chan error, 1)}
	f.children = append(f.children, p)
	t.Cleanup(func() {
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
	go func() {
		scanner := bufio.NewScanner(out)
		for scanner.Scan() {
			p.lines <- scanner.Text()
		}
		close(p.lines)
		p.wait <- cmd.Wait()
	}()
	if ready := p.recv(t); ready.State != "ready" || ready.PID != cmd.Process.Pid || ready.PID == os.Getpid() {
		t.Fatal("개정 시험의 별도 프로세스 불명")
	}
	return p
}

func TestOwnerRevisionProcessBoundaries(t *testing.T) {
	for _, mode := range []string{"stage", "commit"} {
		t.Run(mode, func(t *testing.T) {
			f := newEffectsFixture(t)
			p := revisionPeer(t, f, mode)
			guard := p.request(t, "start")
			initial := p.recv(t)
			if guard.State != "armed" || !validNonzeroID(guard.ID) ||
				initial.State != "rev-zero" || !validNonzeroID(initial.ID) || len(initial.Record) != 32 {
				t.Fatalf("프로세스 초기 장벽 실패: %+v, %+v", guard, initial)
			}
			last := p.request(t, "advance")
			expected := "staged"
			if mode == "commit" {
				expected = "reply-suppressed"
			}
			if last.State != expected || !validNonzeroID(last.ID) || len(last.Record) != 64 {
				t.Fatalf("프로세스 종료 경계 불명: %+v", last)
			}
			if next, code := startRevisionLab(f.data, f.dataID); next != nil || code != dataOwnerBusy {
				t.Fatal("보유 중 경쟁자가 개정 권한 획득")
			}
			if err := p.cmd.Process.Kill(); err != nil {
				t.Fatal(err)
			}
			p.await(t, false)
			if !p.settled {
				t.Fatal("실제 프로세스 종료 미확인")
			}
			original := effectsRevZero(f.data, idOfPath(t, f.source))
			effectsWitness(t, f.journal, initial.ID, original)
			effectsWitness(t, filepath.Join(f.data, dataOwnerFile), guard.ID, []byte(guard.Record))
			if next, code := startRevisionLab(f.data, f.dataID); next != nil || code != dataOwnerNeedsCheck {
				t.Fatal("응답 유실·종료로 남은 시험 상태에서 자동 재개 허용")
			}
			stage := filepath.Join(f.data, effectsStagePrefix+initial.Record+"-1")
			if mode == "stage" {
				staged := lockLabRead(t, stage)
				if idOfPath(t, stage) != last.ID || revisionDigest(staged) != last.Record {
					t.Fatal("발행 전 종료의 임시 개정 증거 손실")
				}
				effectsAbsent(t, filepath.Join(f.data, revisionName))
			} else {
				effectsAbsent(t, stage)
				var record revisionNativeRecord
				if err := json.Unmarshal(original, &record); err != nil {
					t.Fatal(err)
				}
				raw := verifyRevisionOne(t, f, last.ID, revisionWitness{
					ID: initial.ID, SHA256: revisionDigest(original), PlanSHA256: revisionPlanDigest(record.Plan),
				})
				if revisionDigest(raw) != last.Record {
					t.Fatal("응답 유실 이후 개정 바이트가 바뀜")
				}
			}
			effectsAbsent(t, f.model)
		})
	}
}
