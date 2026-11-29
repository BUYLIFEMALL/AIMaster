// 리믹스 카드 표시 판정 W7(lib/remixDisplayState.ts) 대역 시험 — 2026-11-20 Master msg_a8955574456f. DB·저장소·화면 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { remixDisplayState, DISPLAY_LABEL, FAILED_FALLBACK_MESSAGE, containsInternalMarker } from "../lib/remixDisplayState.ts";
import { lockValue, insertingValue, LEGACY_LOCK, isAcquirable, CasRejectedError } from "../lib/remixSaveLock.ts";
import { UNCERTAIN_SAVE_MESSAGE, UNCERTAIN_RETRY_MESSAGE, NEUTRAL_RECHECK_MESSAGE } from "../lib/remixCallbackView.ts";
import { handleRemixCallback } from "../lib/remixCallbackCore.ts";
import { memoryRemixRow } from "./helpers/remixDoubles.mjs";

const TA = "tokA-0001", TB = "tokB-0002";
const row = (status, error_message = null, extend_hop_count = 0) => ({ status, error_message, extend_hop_count });
const pick = (d) => [d.kind, d.label, d.showRefresh, d.message, d.showRetention, d.isExtending];

test("4종 표 — 생성 중·저장 결과 미확정·실패·완료", () => {
  assert.deepEqual(pick(remixDisplayState(row("generating"))), ["generating", "생성 중...", true, null, false, false]);
  assert.deepEqual(pick(remixDisplayState(row("generating", insertingValue("T0", TA)))), ["save_unknown", "저장 확인 필요", false, UNCERTAIN_SAVE_MESSAGE, false, false]);
  assert.deepEqual(pick(remixDisplayState(row("failed", "Suno 생성에 실패했습니다."))), ["failed", "실패", false, "Suno 생성에 실패했습니다.", true, false]);
  assert.deepEqual(pick(remixDisplayState(row("completed"))), ["completed", "완료", false, null, true, false]);
});

test("영속 표시와 잠금 표시 구분 — __rins__만 미확정, __rsync__·__syncing__는 생성 중(새로고침)", () => {
  for (const em of [insertingValue("T0", TA), insertingValue("T9", TB), "__rins__:", "__rins__:junk"]) {
    assert.equal(remixDisplayState(row("generating", em)).kind, "save_unknown", em);
  }
  for (const em of [lockValue(TA), lockValue(TB), LEGACY_LOCK, "__foo", "__rins", "_rins__:T0:x", "__RINS__:T0:x", "이전 실패 문구", ""]) {
    const d = remixDisplayState(row("generating", em));
    assert.deepEqual([d.kind, d.showRefresh, d.message], ["generating", true, null], em);
  }
});

test("미확정은 연장 중으로 보이지 않음 / 잠금 중·연장 hop>0은 지금처럼 연장 중", () => {
  assert.equal(remixDisplayState(row("generating", insertingValue("T1", TA), 2)).isExtending, false);
  assert.equal(remixDisplayState(row("generating", lockValue(TA), 2)).isExtending, true);
  assert.equal(remixDisplayState(row("generating", null, 1)).isExtending, true);
  assert.equal(remixDisplayState(row("generating", null, 0)).isExtending, false);
});

test("내부 표시를 화면에 노출하지 않음 — 실패 문구에 섞이면 일반 문구로, 어느 경우에도 message에 __ 없음", () => {
  for (const em of [insertingValue("T0", TA), lockValue(TA), LEGACY_LOCK]) {
    assert.equal(remixDisplayState(row("failed", em)).message, FAILED_FALLBACK_MESSAGE, em);
  }
  for (const status of ["generating", "failed", "completed", "weird"]) {
    for (const em of [null, "", "  ", insertingValue("T0", TA), lockValue(TA), LEGACY_LOCK, "평범한 문구"]) {
      const m = remixDisplayState(row(status, em)).message;
      assert.ok(m === null || (!m.includes("__") && !m.includes(TA)), `${status}/${em}`);
    }
  }
  assert.equal(remixDisplayState(row("failed", "   ")).message, null, "공백 문구는 숨김");
});

test("완료는 error_message를 보지 않음(지금과 같음), 모르는 status는 생성 중으로", () => {
  assert.deepEqual(pick(remixDisplayState(row("completed", insertingValue("T0", TA)))), ["completed", "완료", false, null, true, false]);
  assert.equal(remixDisplayState(row("weird")).kind, "generating");
});

test("기존 호환 — 새 표시가 없는 옛 행은 지금 카드와 같은 이름표·버튼·문구·보관 배지", () => {
  const src = readFileSync(new URL("../components/remix/RemixCard.tsx", import.meta.url), "utf8");
  for (const [k, label] of [["generating", "생성 중..."], ["completed", "완료"], ["failed", "실패"]]) {
    assert.match(src, new RegExp(`${k}: \\{\\s*label: "${label.replace(/\./g, "\\.")}"`), `카드 이름표 ${k}`);
    assert.equal(DISPLAY_LABEL[k], label);
  }
  // 2026-11-22 본 연결: 카드가 이 판정을 그대로 쓴다(새로고침·실패 문구·보관 배지·연장 표시). 옛 행이 지금과 같게 보이는지는 아래 표가 확인한다.
  assert.match(src, /const display = remixDisplayState\(remix\);/);
  assert.match(src, /\{display\.showRefresh && \(\s*<div className="mb-4">\s*<button/);
  assert.match(src, /\{display\.kind === "failed" && display\.message && \(/);
  // 2026-11-29: 열외 회원만 숨김(MUSIC-REMIX-RETENTION-BADGE-CANDIDATE) — 일반 회원은 아래 「열외 배지」 시험이 지금과 같음을 확인
  assert.match(src, /\{display\.showRetention && !retentionExempt && <RetentionBadge/);
  assert.match(src, /const isExtending = display\.isExtending;/);
  assert.ok(!/\{remix\.error_message\}/.test(src), "카드는 error_message 원문을 직접 보이지 않음(내부 표시 노출 방지)");
  const legacy = [
    [row("generating"), { kind: "generating", showRefresh: true, message: null, showRetention: false, isExtending: false }],
    [row("generating", null, 2), { kind: "generating", showRefresh: true, message: null, showRetention: false, isExtending: true }],
    [row("generating", LEGACY_LOCK), { kind: "generating", showRefresh: true, message: null, showRetention: false, isExtending: false }],
    [row("completed"), { kind: "completed", showRefresh: false, message: null, showRetention: true, isExtending: false }],
    [row("failed", "곡을 저장하지 못했습니다."), { kind: "failed", showRefresh: false, message: "곡을 저장하지 못했습니다.", showRetention: true, isExtending: false }],
    [row("failed", null), { kind: "failed", showRefresh: false, message: null, showRetention: true, isExtending: false }],
  ];
  for (const [r, want] of legacy) {
    const d = remixDisplayState(r);
    assert.deepEqual({ kind: d.kind, showRefresh: d.showRefresh, message: d.message, showRetention: d.showRetention, isExtending: d.isExtending }, want, JSON.stringify(r));
  }
});

test("열외 배지 — 열외 회원만 자동 삭제 배지 숨김, 판정 실패·일반 회원·옛 행은 지금과 같음(2026-11-29)", () => {
  const card = readFileSync(new URL("../components/remix/RemixCard.tsx", import.meta.url), "utf8");
  const page = readFileSync(new URL("../app/(dashboard)/remix/[sourceId]/page.tsx", import.meta.url), "utf8");
  // 카드: 값을 안 넘기면 false(다른 화면·옛 호출 그대로)
  assert.match(card, /export function RemixCard\(\{ remix, retentionExempt = false \}: \{ remix: RemixCardData; retentionExempt\?: boolean \}\)/);
  // 상세 페이지: 로그인 세션으로 본인 행 하나만, 정확히 true일 때만 열외 — 관리자 클라이언트·다른 표 쓰지 않음
  assert.match(page, /supabase\.from\("profiles"\)\.select\("retention_exempt"\)\.eq\("id", user\.id\)\.maybeSingle\(\)/);
  assert.match(page, /\?\.retention_exempt === true;/);
  assert.match(page, /<RemixCard key=\{remix\.id\} remix=\{remix\} retentionExempt=\{retentionExempt\} \/>/);
  assert.ok(!/createAdminClient/.test(page), "상세 페이지는 관리자 클라이언트를 쓰지 않음");
  // 합성: 페이지 판정(=== true)과 카드 조건(showRetention && !exempt)을 같은 식으로 재현
  const exemptOf = (data) => data?.retention_exempt === true;
  const visible = (r, data) => remixDisplayState(r).showRetention && !exemptOf(data);
  const failures = [null, undefined, {}, { retention_exempt: null }, { retention_exempt: false }, { retention_exempt: "true" }, { retention_exempt: 1 }];
  for (const r of [row("completed"), row("failed", "곡을 저장하지 못했습니다."), row("failed", null), row("completed", insertingValue("T0", TA))]) {
    for (const data of failures) assert.equal(visible(r, data), true, `판정 실패·일반 회원은 배지 유지 ${JSON.stringify(r)}/${JSON.stringify(data)}`);
    assert.equal(visible(r, { retention_exempt: true }), false, `열외 회원은 숨김 ${JSON.stringify(r)}`);
  }
  // 원래 배지가 없던 상태(생성 중·미확정)는 열외 여부와 상관없이 계속 없음
  for (const r of [row("generating"), row("generating", insertingValue("T0", TA)), row("generating", LEGACY_LOCK)]) {
    for (const data of [...failures, { retention_exempt: true }]) assert.equal(visible(r, data), false, JSON.stringify(r));
  }
});

test("미확정 문구는 다른 불확실 문구·실패 문구와 구분", () => {
  const m = remixDisplayState(row("generating", insertingValue("T0", TA))).message;
  assert.equal(m, UNCERTAIN_SAVE_MESSAGE);
  assert.equal(new Set([m, UNCERTAIN_RETRY_MESSAGE, NEUTRAL_RECHECK_MESSAGE, FAILED_FALLBACK_MESSAGE]).size, 4);
});

test("흐름이 남긴 행 그대로 — insert 불확실 뒤 행은 미확정, 완료 뒤는 완료, 제공자 실패 뒤는 실패, 진행 중 해제 뒤는 생성 중", async () => {
  const NOW = new Date("2026-11-20T10:00:00.000Z");
  const REMIX = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, status: "generating", mode: "cover", instrumental: false, lyrics: null, lang: "한국어", vocal_gender: null, target_duration_seconds: null };
  const READY = { state: "ready", tracks: [{ id: "A1", audio_url: "https://cdn1.suno.test/a1.mp3", duration: 120 }] };
  const cases = [
    [READY, { error: null, status: 201 }, "completed"],
    [READY, { error: null, status: 502 }, "save_unknown"],
    [{ state: "failed", error: "Suno 생성에 실패했습니다." }, null, "failed"],
    [{ state: "processing" }, null, "generating"],
  ];
  for (const [poll, insertResp, kind] of cases) {
    const mem = memoryRemixRow({ isAcquirable, CasRejectedError });
    await handleRemixCallback({
      cas: mem.cas, now: () => NOW, newToken: () => TA,
      poll: async () => poll,
      persist: async (p) => `https://store.test/${p}`,
      insert: async () => insertResp,
    }, REMIX, "T0");
    const d = remixDisplayState(mem.row);
    assert.equal(d.kind, kind, JSON.stringify(poll.state));
    assert.ok(d.message === null || !d.message.includes("__"));
  }
});

// 내부 표시 공개 방지(2026-11-20 Master msg_b41bd236667e, Mac msg_458ce10a055d)
test("반례 2 — 선행 공백·접두 문장 뒤의 내부 표시도 실패 문구에서 가림(토큰 포함 전체를 고정 문구로)", () => {
  for (const em of ["  " + insertingValue("T0", TA), "저장 실패: " + lockValue(TA)]) {
    const m = remixDisplayState(row("failed", em)).message;
    assert.equal(m, FAILED_FALLBACK_MESSAGE, JSON.stringify(em));
    assert.ok(!m.includes(TA) && !m.includes("T0:"));
  }
});

test("공백·혼합 형태 회귀 — 탭·줄바꿈·NBSP·폭 없는 문자·전각 밑줄·대문자·밑줄 사이 공백·여러 줄", () => {
  const forms = [
    "\t" + LEGACY_LOCK,
    "\n" + insertingValue("T0", TA),
    "\u00A0" + lockValue(TA),
    "\u3000" + insertingValue("T0", TA),
    "_\u200B_rins__:T0:" + TA,
    "\uFEFF__syncing__",
    "\uFF3F\uFF3Frins\uFF3F\uFF3F:T0:" + TA,
    "__RINS__:T0:" + TA,
    "_ _rsync_ _:" + TA,
    "RSYNC__:" + TA,
    "Suno 생성에 실패했습니다.\n" + insertingValue("T0", TA),
    "실패 사유 " + LEGACY_LOCK + " 다시 시도",
  ];
  for (const em of forms) {
    assert.equal(containsInternalMarker(em), true, JSON.stringify(em));
    assert.equal(remixDisplayState(row("failed", em)).message, FAILED_FALLBACK_MESSAGE, JSON.stringify(em));
  }
});

test("정상 사용자용 사유는 그대로 — 밑줄 하나·영문 오류 코드·숫자·괄호", () => {
  for (const em of ["Suno 생성에 실패했습니다.", "GENERATE_AUDIO_FAILED", "SENSITIVE_WORD_ERROR (금지어)", "file_name 오류", "a_b_c 형식", "가사가 너무 깁니다(5000자)", "곡을 저장하지 못했습니다."]) {
    assert.equal(containsInternalMarker(em), false, em);
    assert.equal(remixDisplayState(row("failed", em)).message, em, em);
  }
});

test("다른 상태는 영향 없음 — 같은 문구라도 생성 중·미확정·완료 판정 그대로", () => {
  const mixed = "저장 실패: " + lockValue(TA);
  assert.deepEqual(pick(remixDisplayState(row("generating", mixed))), ["generating", "생성 중...", true, null, false, false]);
  assert.deepEqual(pick(remixDisplayState(row("completed", mixed))), ["completed", "완료", false, null, true, false]);
  assert.equal(remixDisplayState(row("generating", insertingValue("T0", TA))).kind, "save_unknown");
  // 앞에 공백이 붙은 영속 표시는 정확한 표시가 아니므로 미확정으로 승격하지 않음(행 값은 코드가 정확히 쓴 것만 표시로 인정)
  assert.equal(remixDisplayState(row("generating", " " + insertingValue("T0", TA))).kind, "generating");
});

const CGJ = String.fromCharCode(0x034f), LRM = String.fromCharCode(0x200e);
test("세 반례 직접 회귀 — 이름 부분 일치는 원문 그대로, U+034F·U+200E가 끼어도 알려진 표시는 가림", () => {
  for (const em of ["resyncing_status 확인 필요", "rsync_daemon 오류", "syncing_rate 초과"]) {
    assert.equal(containsInternalMarker(em), false, em);
    assert.equal(remixDisplayState(row("failed", em)).message, em, em);
  }
  for (const em of ["_" + CGJ + "_rins__:T0:" + TA, LRM + "__rsync__:" + TA, "__rs" + LRM + "ync__:" + TA, "실패 " + LRM + "__syncing__"]) {
    assert.equal(containsInternalMarker(em), true, JSON.stringify(em));
    assert.equal(remixDisplayState(row("failed", em)).message, FAILED_FALLBACK_MESSAGE, JSON.stringify(em));
  }
});

test("정상 문구는 원문 그대로 표시 — 기본 무시 문자가 들어 있어도 비교용 정규화만 하고 화면은 원문", () => {
  const em = "Suno" + LRM + " 생성 실패" + CGJ;
  assert.equal(remixDisplayState(row("failed", em)).message, em);
});

test("저장 미확정 판정은 정확한 원문 접두만 — 정규화로 넓히지 않음", () => {
  assert.equal(remixDisplayState(row("generating", insertingValue("T0", TA))).kind, "save_unknown");
  for (const em of [LRM + insertingValue("T0", TA), "__ri" + CGJ + "ns__:T0:" + TA, String.fromCharCode(0xff3f, 0xff3f) + "rins__:T0:" + TA, "__RINS__:T0:" + TA]) {
    assert.equal(remixDisplayState(row("generating", em)).kind, "generating", JSON.stringify(em));
  }
});

test("경계 — 구분자로 둘러싸인 알려진 이름·이름__:만 가림, 알려지지 않은 표시·밑줄 사이 공백만·이름_ 은 원문", () => {
  for (const em of ["실패 __SYNCING__ 상태", "x__rins__ 남음", "(rsync__:" + TA + ")", "RSYNC__:" + TA, "_ _rsync_ _:" + TA]) assert.equal(containsInternalMarker(em), true, em);
  for (const em of ["abcrsync__:x", "prins__:x", "__foo bar", "오류 _ _ 발생", "잠금 RSYNC_ 상태", "Rins_ 표시", "오류(rsync_ 잠금 " + TA + ")"]) {
    assert.equal(containsInternalMarker(em), false, em);
    assert.equal(remixDisplayState(row("failed", em)).message, em, em);
  }
});

test("v1.62 연장만 실패해 완료 — 정해진 안내만 보이고 다른 완료 문구는 계속 숨김", async () => {
  const { EXTEND_FAILED_KEPT_MESSAGE } = await import("../lib/remixSaveLock.ts");
  const d = remixDisplayState(row("completed", EXTEND_FAILED_KEPT_MESSAGE, 1));
  assert.deepEqual([d.kind, d.message, d.showRetention], ["completed", EXTEND_FAILED_KEPT_MESSAGE, true]);
  assert.equal(remixDisplayState(row("completed", "다른 문구", 1)).message, null);
  const src = readFileSync(new URL("../components/remix/RemixCard.tsx", import.meta.url), "utf8");
  assert.ok(src.includes('display.kind === "completed") && display.message'), "카드가 완료 안내를 그림");
});
