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

const effectsPeerEnv = "FMS_OWNER_EFFECTS_TEST_MODE"

type effectsFixture struct {
	*lockLabFixture
	data, dataID, models, model, marker, source, journal string
}

func newEffectsFixture(t *testing.T) *effectsFixture {
	t.Helper()
	f := &effectsFixture{lockLabFixture: newLockLabFixture(t)}
	f.data = lockLabDir(t, f.path, "Data")
	f.dataID = idOfPath(t, f.data)
	f.models = lockLabDir(t, f.data, effectsModelParent)
	f.source = lockLabDir(t, f.data, effectsSource)
	f.model = filepath.Join(f.models, effectsModel)
	f.marker = filepath.Join(f.model, markerPrefix+effectsJob)
	f.journal = filepath.Join(f.data, effectsJournal)
	return f
}

func (f *effectsFixture) begin(t *testing.T, mode effectsCase) *effectsLab {
	t.Helper()
	lab, code := startEffectsLab(f.data, f.dataID, mode)
	if code != "" || lab == nil {
		t.Fatalf("잠금 획득 실패: %s", code)
	}
	t.Cleanup(lab.close)
	return lab
}

func effectsAbsent(t *testing.T, path string) {
	t.Helper()
	if _, err := os.Lstat(path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("예상한 부재가 확인되지 않음: %v", err)
	}
}

func effectsDenied(t *testing.T, id, code string) {
	t.Helper()
	if id != "" || code != dataOwnerNeedsCheck {
		t.Fatalf("보류 기대, id=%q code=%q", id, code)
	}
}

func effectsWitness(t *testing.T, file, id string, want []byte) {
	t.Helper()
	if idOfPath(t, file) != id || !bytes.Equal(lockLabRead(t, file), want) {
		t.Fatal("기록 ID 또는 바이트가 달라짐")
	}
}

func effectsPartialWrite(h syscall.Handle, body []byte) bool {
	var written uint32
	part := body[:len(body)/2]
	if err := syscall.WriteFile(h, part, &written, nil); err != nil || int(written) != len(part) {
		return false
	}
	_ = syscall.FlushFileBuffers(h)
	return false
}

func effectsMustMkdir(t *testing.T, lab *effectsLab) string {
	t.Helper()
	id, code := lab.mkdir(lab.run)
	if code != "" || !validNonzeroID(id) {
		t.Fatalf("고정 W1 실패: %q %q", id, code)
	}
	return id
}

func TestOwnerEffectsModel(t *testing.T) {
	f := newEffectsFixture(t)
	lab := f.begin(t, effectsModelCase)
	requireLockLabDenial(t, f.peer(t, "owner", f.data, f.dataID), dataOwnerBusy)
	modelID := effectsMustMkdir(t, lab)
	if err := os.Rename(f.models, filepath.Join(f.data, "other-parent")); err == nil {
		t.Fatal("보유 중 모델 부모 이름 변경")
	}
	if err := os.Rename(f.model, filepath.Join(f.models, "other-model")); err == nil {
		t.Fatal("보유 중 W1 대상 이름 변경")
	}
	markerID, code := lab.mark(lab.run)
	if code != "" || !validNonzeroID(markerID) {
		t.Fatalf("고정 W2 실패: %s", code)
	}
	lab.close()
	if idOfPath(t, f.model) != modelID || names(t, f.models) != effectsModel ||
		names(t, f.model) != markerPrefix+effectsJob || names(t, f.source) != "" {
		t.Fatal("예상한 모델 폴더와 표식만 있어야 함")
	}
	effectsWitness(t, f.marker, markerID, []byte(effectsJob))
	effectsAbsent(t, f.journal)
	requireLockLabDenial(t, f.peer(t, "owner", f.data, f.dataID), dataOwnerNeedsCheck)
}

func TestOwnerEffectsModelHolds(t *testing.T) {
	for _, test := range []string{"wrong-run", "before-mkdir", "mixed-case", "wrong-id", "wrong-parent-id", "wrong-target-id", "repeated-mkdir", "existing-model", "target-not-empty", "short-marker"} {
		t.Run(test, func(t *testing.T) {
			f := newEffectsFixture(t)
			var priorDir string
			if test == "existing-model" {
				path := lockLabDir(t, f.models, effectsModel)
				priorDir = idOfPath(t, path)
			}
			if test == "wrong-id" {
				lab, code := startEffectsLab(f.data, idOfPath(t, f.models), effectsModelCase)
				if lab != nil || code != dataOwnerNeedsCheck {
					t.Fatal("다른 데이터 폴더 ID로 소유 획득")
				}
				effectsAbsent(t, filepath.Join(f.data, dataOwnerFile))
				effectsAbsent(t, f.model)
				return
			}

			lab := f.begin(t, effectsModelCase)
			var id, code string
			switch test {
			case "wrong-run":
				id, code = lab.mkdir("old-run")
			case "before-mkdir":
				id, code = lab.mark(lab.run)
			case "mixed-case":
				id, code = lab.publish(lab.run)
			case "wrong-parent-id":
				lab.parentID = f.dataID
				id, code = lab.mkdir(lab.run)
			case "wrong-target-id":
				priorDir = effectsMustMkdir(t, lab)
				lab.modelID = f.dataID
				id, code = lab.mark(lab.run)
			case "repeated-mkdir":
				priorDir = effectsMustMkdir(t, lab)
				id, code = lab.mkdir(lab.run)
			case "existing-model":
				id, code = lab.mkdir(lab.run)
			case "target-not-empty":
				priorDir = effectsMustMkdir(t, lab)
				lockLabWrite(t, filepath.Join(f.model, "other"), []byte("unchanged"))
				id, code = lab.mark(lab.run)
			case "short-marker":
				priorDir = effectsMustMkdir(t, lab)
				lab.write = effectsPartialWrite
				id, code = lab.mark(lab.run)
			}
			effectsDenied(t, id, code)
			id, code = lab.mkdir(lab.run)
			effectsDenied(t, id, code)
			id, code = lab.mark(lab.run)
			effectsDenied(t, id, code)
			lab.close()
			effectsAbsent(t, f.journal)
			if priorDir == "" {
				effectsAbsent(t, f.model)
			} else if idOfPath(t, f.model) != priorDir {
				t.Fatal("원래 모델 ID가 바뀜")
			}
			if test == "short-marker" {
				if got := string(lockLabRead(t, f.marker)); got != effectsJob[:len(effectsJob)/2] {
					t.Fatalf("짧은 실제 쓰기 증거가 달라짐: %q", got)
				}
			} else {
				effectsAbsent(t, f.marker)
			}
			if test == "target-not-empty" && string(lockLabRead(t, filepath.Join(f.model, "other"))) != "unchanged" {
				t.Fatal("기존 대상 내용이 바뀜")
			}
		})
	}
}

func TestOwnerEffectsModelJunction(t *testing.T) {
	f := newEffectsFixture(t)
	other := lockLabDir(t, f.path, "Elsewhere")
	if err := os.Remove(f.models); err != nil {
		t.Fatal(err)
	}
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", f.models, other).CombinedOutput(); err != nil {
		t.Fatalf("합성 정션 생성 실패: %v / %s", err, out)
	}
	lab, code := startEffectsLab(f.data, f.dataID, effectsModelCase)
	if lab != nil || code != dataOwnerNeedsCheck {
		t.Fatal("정션을 부모로 허용")
	}
	if names(t, other) != "" {
		t.Fatal("정션 목적지 변경")
	}
	effectsAbsent(t, f.journal)
}

func TestOwnerEffectsFirstJournal(t *testing.T) {
	f := newEffectsFixture(t)
	lab := f.begin(t, effectsJournalCase)
	sourceID := idOfPath(t, f.source)
	want := effectsRevZero(f.data, sourceID)
	var stageID string
	lab.beforePublish = func(id string) { stageID = id }
	id, code := lab.publish(lab.run)
	if code != "" || !validNonzeroID(id) || id != stageID {
		t.Fatalf("최초 발행 실패 또는 stage ID 불일치: %q %q %q", id, code, stageID)
	}
	repeatedID, repeatedCode := lab.publish(lab.run)
	effectsDenied(t, repeatedID, repeatedCode)
	lab.close()
	effectsAbsent(t, filepath.Join(f.data, effectsStagePrefix+lab.run))
	effectsAbsent(t, f.model)
	effectsWitness(t, f.journal, id, want)
	var record struct {
		Format int
		Rev    *int
		Plan   struct {
			Steps []struct {
				From, To, FromID string
			}
			Intents []struct{ Op, State string }
		}
		PrepareNative []struct{ Phase string }
	}
	if err := json.Unmarshal(want, &record); err != nil || record.Format != 2 || record.Rev == nil || *record.Rev != 0 ||
		len(record.Plan.Steps) != 1 || record.Plan.Steps[0].FromID != sourceID ||
		record.Plan.Steps[0].From != f.source || record.Plan.Steps[0].To != f.model ||
		len(record.Plan.Intents) != 1 || record.Plan.Intents[0].Op != "prepare" || record.Plan.Intents[0].State != "intent" ||
		len(record.PrepareNative) != 1 || record.PrepareNative[0].Phase != "pending" {
		t.Fatalf("정규 V2 초기 픽스처 불일치: %+v / %v", record, err)
	}
	requireLockLabDenial(t, f.peer(t, "owner", f.data, f.dataID), dataOwnerNeedsCheck)
}

func TestOwnerEffectsJournalHolds(t *testing.T) {
	for _, test := range []string{"prior-journal", "prior-stage", "late-journal", "late-stage", "short-stage", "wrong-case"} {
		t.Run(test, func(t *testing.T) {
			f := newEffectsFixture(t)
			want := effectsRevZero(f.data, idOfPath(t, f.source))
			collision := []byte("existing journal")
			switch test {
			case "prior-journal", "prior-stage":
				path := f.journal
				if test == "prior-stage" {
					path = filepath.Join(f.data, effectsStagePrefix+"old")
				}
				lockLabWrite(t, path, collision)
				fileID := idOfPath(t, path)
				lab, code := startEffectsLab(f.data, f.dataID, effectsJournalCase)
				if lab != nil || code != dataOwnerNeedsCheck {
					t.Fatal("이전 증거를 가진 폴더에 대한 잠금 획득")
				}
				effectsAbsent(t, filepath.Join(f.data, dataOwnerFile))
				effectsWitness(t, path, fileID, collision)
				return
			}

			lab := f.begin(t, effectsJournalCase)
			stagePath := filepath.Join(f.data, effectsStagePrefix+lab.run)
			otherStage := filepath.Join(f.data, effectsStagePrefix+"other")
			var stageID, collisionID string
			var id, code string
			switch test {
			case "late-journal", "late-stage":
				path := f.journal
				if test == "late-stage" {
					path = otherStage
				}
				lab.beforePublish = func(id string) {
					stageID = id
					if err := os.Rename(stagePath, filepath.Join(f.data, "renamed-stage")); err == nil {
						t.Error("열린 임시 파일 이름 변경이 허용됨")
					}
					lockLabWrite(t, path, collision)
					collisionID = idOfPath(t, path)
				}
				id, code = lab.publish(lab.run)
			case "short-stage":
				lab.write = effectsPartialWrite
				id, code = lab.publish(lab.run)
			case "wrong-case":
				id, code = lab.mkdir(lab.run)
			}
			effectsDenied(t, id, code)
			id, code = lab.publish(lab.run)
			effectsDenied(t, id, code)
			lab.close()
			effectsAbsent(t, f.model)
			switch test {
			case "late-journal":
				if lab.renameStatus != statusNameCollision {
					t.Fatalf("정규 이름 충돌을 커널이 반환하지 않음: 0x%x", lab.renameStatus)
				}
				effectsWitness(t, stagePath, stageID, want)
				effectsWitness(t, f.journal, collisionID, collision)
			case "late-stage":
				effectsWitness(t, stagePath, stageID, want)
				effectsWitness(t, otherStage, collisionID, collision)
				effectsAbsent(t, f.journal)
			case "short-stage":
				if !bytes.Equal(lockLabRead(t, stagePath), want[:len(want)/2]) {
					t.Fatal("부분 임시 기록이 남지 않음")
				}
				effectsAbsent(t, f.journal)
			default:
				effectsAbsent(t, stagePath)
				effectsAbsent(t, f.journal)
			}
		})
	}
}

// The controller owns the test process handle. The effect process itself launches no children.
func TestOwnerEffectsProcessEntry(t *testing.T) {
	mode := os.Getenv(effectsPeerEnv)
	if mode == "" {
		t.Skip("effect fixture process entry only")
	}
	root := lockLabRoot(t)
	data := os.Getenv("FMS_OWNER_EFFECTS_TEST_DIR")
	real, err := filepath.EvalSymlinks(data)
	if err != nil || real != data || filepath.Base(data) != "Data" ||
		filepath.Dir(filepath.Dir(data)) != root || !strings.HasPrefix(filepath.Base(filepath.Dir(data)), "case-lock-") {
		t.Fatal("합성 자식 경로가 아님")
	}
	id := os.Getenv("FMS_OWNER_EFFECTS_TEST_ID")
	enc := json.NewEncoder(os.Stdout)
	send := func(reply lockLabReply) {
		if err := enc.Encode(reply); err != nil {
			t.Fatal(err)
		}
	}
	in := bufio.NewScanner(os.Stdin)
	wait := func(want string) bool {
		return in.Scan() && in.Text() == want
	}
	send(lockLabReply{State: "ready", PID: os.Getpid()})
	if !wait("start") {
		return
	}
	var effect effectsCase
	switch mode {
	case "after-mkdir", "before-grant":
		effect = effectsModelCase
	case "after-publish":
		effect = effectsJournalCase
	default:
		t.Fatal("승인되지 않은 합성 장벽")
	}
	lab, code := startEffectsLab(data, id, effect)
	if code != "" || lab == nil {
		t.Fatalf("자식 소유 획득 실패: %q", code)
	}
	defer lab.close()
	witness, ok := lab.lock.read()
	if !ok {
		t.Fatal("소유 증거를 읽지 못함")
	}
	barrier := "held"
	if mode == "before-grant" {
		barrier = "grant-suppressed"
	}
	send(lockLabReply{State: barrier, ID: lab.lock.fileID, Record: string(witness)})
	if !wait("effect") {
		return
	}
	switch mode {
	case "after-mkdir":
		send(lockLabReply{State: "mkdir-done", ID: effectsMustMkdir(t, lab)})
	case "after-publish":
		id, code := lab.publish(lab.run)
		if code != "" || !validNonzeroID(id) {
			t.Fatalf("자식이 합성 기록을 발행하지 못함: %q", code)
		}
		// The test channel reports reaching the barrier, and sends no normal operation success.
		send(lockLabReply{State: "publish-barrier", ID: id})
	default:
		t.Fatal("승인 응답이 없는 자식에서 효과 요청")
	}
	wait("done")
}

func (f *effectsFixture) effectPeer(t *testing.T, mode string) *lockLabPeer {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(exe, "-test.run=^TestOwnerEffectsProcessEntry$")
	cmd.Env = append(cmd.Environ(), effectsPeerEnv+"="+mode,
		"FMS_OWNER_EFFECTS_TEST_DIR="+f.data, "FMS_OWNER_EFFECTS_TEST_ID="+f.dataID)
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
	peer := &lockLabPeer{cmd: cmd, input: in, lines: make(chan string, 16), wait: make(chan error, 1)}
	f.children = append(f.children, peer)
	t.Cleanup(func() {
		if peer.settled {
			return
		}
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			f.keep = true
			t.Error(err)
			return
		}
		peer.await(t, false)
	})
	go func() {
		lines := bufio.NewScanner(out)
		for lines.Scan() {
			peer.lines <- lines.Text()
		}
		close(peer.lines)
		peer.wait <- cmd.Wait()
	}()
	ready := peer.recv(t)
	if ready.State != "ready" || ready.PID != cmd.Process.Pid || ready.PID == os.Getpid() {
		t.Fatal("별도 Windows 시험 프로세스 확인 실패")
	}
	return peer
}

func TestOwnerEffectsProcessBoundaries(t *testing.T) {
	for _, mode := range []string{"before-grant", "after-mkdir", "after-publish"} {
		t.Run(mode, func(t *testing.T) {
			f := newEffectsFixture(t)
			child := f.effectPeer(t, mode)
			held := child.request(t, "start")
			barrier := "held"
			if mode == "before-grant" {
				barrier = "grant-suppressed"
			}
			if held.State != barrier || !validNonzeroID(held.ID) || !strings.HasSuffix(held.Record, "\narmed\n") {
				t.Fatalf("소유 장벽 실패: %+v", held)
			}
			var last lockLabReply
			if mode != "before-grant" {
				last = child.request(t, "effect")
				if expected := map[string]string{"after-mkdir": "mkdir-done", "after-publish": "publish-barrier"}[mode]; last.State != expected {
					t.Fatalf("효과 장벽 실패: %+v", last)
				}
			}
			for _, effect := range []effectsCase{effectsModelCase, effectsJournalCase} {
				contender, code := startEffectsLab(f.data, f.dataID, effect)
				if contender != nil || code != dataOwnerBusy {
					t.Fatal("보유자가 있을 때 다른 프로세스 효과 권한 허용")
				}
			}
			effectsAbsent(t, f.marker)
			if mode == "before-grant" {
				if err := child.input.Close(); err != nil {
					t.Fatal(err)
				}
				child.await(t, true)
			} else {
				if err := child.cmd.Process.Kill(); err != nil {
					t.Fatal(err)
				}
				child.await(t, false)
				if !child.settled {
					t.Fatal("만든 보유 프로세스의 종료가 미확인")
				}
			}

			effectsWitness(t, filepath.Join(f.data, dataOwnerFile), held.ID, []byte(held.Record))
			for _, effect := range []effectsCase{effectsModelCase, effectsJournalCase} {
				lab, code := startEffectsLab(f.data, f.dataID, effect)
				if lab != nil || code != dataOwnerNeedsCheck {
					t.Fatal("보유 프로세스 종료 뒤 미확정 작업 재실행")
				}
			}
			switch mode {
			case "before-grant":
				effectsAbsent(t, f.journal)
				effectsAbsent(t, f.model)
			case "after-mkdir":
				effectsAbsent(t, f.journal)
				if idOfPath(t, f.model) != last.ID || names(t, f.model) != "" {
					t.Fatal("종료 후 W1 폴더의 ID 또는 빈 상태가 바뀜")
				}
			case "after-publish":
				effectsAbsent(t, f.model)
				effectsWitness(t, f.journal, last.ID, effectsRevZero(f.data, idOfPath(t, f.source)))
			default:
				t.Fatalf("알 수 없는 모드 %s", mode)
			}
			effectsAbsent(t, f.marker)
		})
	}
}
