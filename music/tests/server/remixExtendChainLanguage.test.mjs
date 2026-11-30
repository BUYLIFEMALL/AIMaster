// 자동 연장 3 hop 연쇄 + 새 연장 가사 언어 확인 후보(2026-11-30 Master msg_8af98777224e·msg_a8f5d1932ac4) — 운영 v1.68 고정본 별도 사본 전용.
// 실제 연결 코드(buildRemixCallbackDeps: 상태 조회·연장 가사 OpenAI·Suno 연장 요청)를 그대로 쓰고,
// DB 잠금만 메모리 행 대역(memoryRemixRow), 파일 복사만 대역으로 바꾼다. 전역 fetch는 OpenAI·Suno 두 주소만 대역 응답,
// 그 밖 주소는 즉시 실패(실제 API 호출 차단). 가사 원문은 출력하지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRemixCallbackDeps } from "../../lib/remixCallbackWiring.ts";
import { handleRemixCallback } from "../../lib/remixCallbackCore.ts";
import { isAcquirable, CasRejectedError } from "../../lib/remixSaveLock.ts";
import { MAX_AUTO_EXTEND_HOPS, AUTO_EXTEND_TOLERANCE, EXTEND_TAIL_MARGIN_SECONDS } from "../../lib/remixSaveFlow.ts";
import { memoryRemixRow } from "../helpers/remixDoubles.mjs";
import { remixInstructionCandidates } from "../../lib/remixLyrics.ts";

const SUNO = "https://api.sunoapi.org";
const OPENAI = "https://api.openai.com/";
const KO_EXTEND = "[Bridge]\n새로운 길 위에서 다시 노래해\n너와 함께 걸어가는 이 밤";
const KO_SOURCE = "[Verse 1]\n창밖에 비가 내리고\n나는 너를 기다려\n[Chorus]\n다시 만나는 그날까지";
const EN_INSTRUCTION = "Continue the song with a new bridge section in the same style and mood.";

function fakeClient(counts) {
  return {
    from: () => ({
      select: () => {
        const q = { eq: () => q, maybeSingle: async () => ({ data: { api_key: "k-openai-test" } }) };
        return q;
      },
      insert: async () => { counts.insert++; return { error: null, status: 201 }; },
      update: () => { throw new Error("대역: update 쓰지 않음"); },
    }),
    storage: { from: () => ({ upload: async () => ({ data: null, error: null }), getPublicUrl: (p) => ({ data: { publicUrl: p } }) }) },
  };
}

/**
 * world: 전역 fetch 차단 대역 + 메모리 행 + 실제 연결 deps.
 * durations[hop] = 그 hop 완료 응답의 곡 길이(초), extendResp(n) = n번째 연장 요청 응답, openaiText = 연장 가사 대역 응답.
 */
function world({ mode = "cover", instrumental = false, target = 200, durations, extendResp, openaiText = KO_EXTEND }) {
  const counts = { openai: 0, sunoExtend: 0, sunoPoll: 0, insert: 0, persist: 0, blocked: 0 };
  const bodies = [];
  const blocked = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith(OPENAI)) {
      counts.openai++;
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: openaiText } }] }), text: async () => "" };
    }
    if (u.startsWith(`${SUNO}/api/v1/generate/extend`)) {
      counts.sunoExtend++;
      bodies.push(JSON.parse(init.body));
      return extendResp ? extendResp(counts.sunoExtend) : { ok: true, status: 200, json: async () => ({ code: 200, msg: "success", data: { taskId: `T${counts.sunoExtend}` } }) };
    }
    if (u.startsWith(`${SUNO}/api/v1/generate/record-info`)) {
      counts.sunoPoll++;
      const hop = Number(new URL(u).searchParams.get("taskId").slice(1));
      const d = durations[Math.min(hop, durations.length - 1)];
      return {
        ok: true,
        status: 200,
        text: async () => "",
        json: async () => ({ code: 200, data: { status: "SUCCESS", response: { sunoData: [
          { id: `A${hop}`, audioUrl: `https://cdn1.suno.test/h${hop}a.mp3`, duration: d },
          { id: `B${hop}`, audioUrl: `https://cdn1.suno.test/h${hop}b.mp3`, duration: Math.max(1, d - 5) },
        ] } } }),
      };
    }
    counts.blocked++;
    blocked.push(u);
    throw new Error(`차단: 허용하지 않은 실제 호출 ${u}`);
  };
  const remix = {
    id: "R1", user_id: "U1", mode, instrumental, lyrics: instrumental ? null : KO_SOURCE, lang: "한국어", vocal_gender: null,
    target_duration_seconds: target, source_title: "원곡", style_description: "k-pop ballad", suno_model: "V6",
  };
  const mem = memoryRemixRow({ isAcquirable, CasRejectedError }, { status: "generating", task_id: "T0", extend_hop_count: 0 });
  const real = buildRemixCallbackDeps(fakeClient(counts), "k-suno-test", remix);
  const deps = { ...real, cas: mem.cas, persist: async (p) => { counts.persist++; return `https://store.test/${p}`; } };
  const snap = () => ({ ...remix, task_id: mem.row.task_id, extend_hop_count: mem.row.extend_hop_count, status: mem.row.status });
  const notify = (kind) => { const s = snap(); return handleRemixCallback(deps, s, kind === "webhook" ? s.task_id : null); };
  /** 웹훅 알림을 연장이 끝날 때까지 이어서 보낸다(최대 10번 — 무한 연쇄면 시험 실패) */
  const chain = async () => {
    const results = [];
    for (let i = 0; i < 10; i++) {
      if (mem.row.status !== "generating") break;
      const r = await notify("webhook");
      results.push(r);
      if (r.stage !== "saved_flow" || r.flow.end !== "extending") break;
    }
    return results;
  };
  const restore = () => { globalThis.fetch = realFetch; };
  return { counts, bodies, blocked, mem, notify, chain, restore };
}

async function inWorld(opts, fn) {
  const w = world(opts);
  try { await fn(w); } finally { w.restore(); }
  assert.deepEqual(w.blocked, [], "실제 API 호출 0(차단된 호출 없음)");
}

test("상수 — 상한 3·허용 비율 0.9·끝 30초(고정본 값)", () => {
  assert.deepEqual([MAX_AUTO_EXTEND_HOPS, AUTO_EXTEND_TOLERANCE, EXTEND_TAIL_MARGIN_SECONDS], [3, 0.9, 30]);
});

test("(가)(다) 보컬 커버 — 계속 짧으면 hop마다 연장 1회, 총 3회에서 멈춤, hop마다 OpenAI 1회", () =>
  inWorld({ durations: [120, 120, 120, 120] }, async (w) => {
    const rs = await w.chain();
    assert.deepEqual(rs.map((r) => r.flow?.extend), ["handed_off", "handed_off", "handed_off", "not_needed"]);
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai, w.counts.sunoPoll], [3, 3, 4]);
    assert.deepEqual([w.mem.row.status, w.mem.row.extend_hop_count, w.mem.row.task_id], ["completed", 3, "T3"]);
    assert.equal(w.counts.insert, 4, "hop마다 변주 insert 1회");
  }));

test("(나) 이어 붙일 지점 — 60초 초과면 끝 30초 전, 60초 이하면 절반", async () => {
  await inWorld({ durations: [120, 61, 60, 45], target: 400 }, async (w) => {
    await w.chain();
    assert.deepEqual(w.bodies.map((b) => b.continueAt), [90, 31, 30]);
    assert.deepEqual(w.bodies.map((b) => b.audioId), ["A0", "A1", "A2"], "가장 긴 곡에서 잇는다");
  });
});

test("(다) 연주곡 커버 — 연장 3회, OpenAI 0회, 본문에 가사 칸 없음", () =>
  inWorld({ instrumental: true, durations: [120, 120, 120, 120] }, async (w) => {
    await w.chain();
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai], [3, 0]);
    assert.ok(w.bodies.every((b) => b.instrumental === true && !("prompt" in b) && !("lyrics" in b)));
  }));

test("(라) 연장 가사 — 한국어 대역이 그대로 실리고 영어 지시문 줄 0", () =>
  inWorld({ durations: [120, 200] }, async (w) => {
    await w.chain();
    assert.equal(w.counts.sunoExtend, 1);
    const b = w.bodies[0];
    assert.equal(b.lyrics, KO_EXTEND.trim());
    assert.equal(b.prompt, b.lyrics);
    assert.ok(/[가-힣]/.test(b.lyrics));
    const lines = b.lyrics.split("\n").filter((l) => l.trim() && !/^\[.*\]$/.test(l.trim()));
    assert.equal(lines.filter((l) => !/[가-힣]/.test(l)).length, 0, "한글 없는 가사 줄 0");
  }));

for (const [i, echo] of remixInstructionCandidates("한국어", null).entries()) {
  test(`(라) 연장 가사 — OpenAI가 우리 지시문 원문 #${i + 1}을 돌려주면 유료 연장 요청 0, 저장 곡으로 완료`, () =>
    inWorld({ durations: [120, 120], openaiText: echo }, async (w) => {
      const rs = await w.chain();
      assert.equal(rs[0].flow.extend, "request_rejected");
      assert.deepEqual([w.counts.openai, w.counts.sunoExtend, w.mem.row.status], [1, 0, "completed"], "지시문을 가사로 보내는 연장 0");
    }));
}

for (const [label, text] of [["영어 지시 문장", EN_INSTRUCTION], ["영어 가사", "[Bridge]\nWe walk this road again\nUnder the silver moon"]]) {
  test(`(후보) 한국어 선택인데 새 연장 가사가 전부 영어(${label}) — 연장 차단: Suno 연장 0·작사 재시도 0·저장 곡으로 완료, 재알림에도 0`, () =>
    inWorld({ durations: [120, 120, 120, 120], openaiText: text }, async (w) => {
      const rs = await w.chain();
      assert.deepEqual(rs.map((r) => r.flow?.extend), ["request_rejected"]);
      assert.deepEqual([w.counts.sunoExtend, w.counts.openai, w.counts.sunoPoll, w.mem.row.status, w.mem.row.extend_hop_count], [0, 1, 1, "completed", 0]);
      for (const kind of ["webhook", "manual"]) assert.equal((await w.notify(kind)).stage, "not_generating", kind);
      assert.deepEqual([w.counts.sunoExtend, w.counts.openai, w.counts.sunoPoll], [0, 1, 1], "재알림 뒤에도 추가 호출 0");
    }));
}

test("(후보) 한국어+영어 혼용 새 가사는 그대로 연장", () =>
  inWorld({ durations: [120, 200], openaiText: "[Chorus]\nLove you 사랑해\nForever 너와 함께" }, async (w) => {
    await w.chain();
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai], [1, 1]);
    assert.ok(/[가-힣]/.test(w.bodies[0].lyrics));
  }));

test("90% 경계 — 목표 200초: 180초면 연장 0, 179초면 1회", async () => {
  await inWorld({ durations: [180] }, async (w) => {
    const rs = await w.chain();
    assert.deepEqual([rs[0].flow.extend, w.counts.sunoExtend, w.counts.openai, w.mem.row.status], ["not_needed", 0, 0, "completed"]);
  });
  await inWorld({ durations: [179, 180] }, async (w) => {
    const rs = await w.chain();
    assert.deepEqual(rs.map((r) => r.flow.extend), ["handed_off", "not_needed"]);
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai, w.mem.row.status], [1, 1, "completed"]);
  });
});

test("일반 보컬 추가 — 생성 액션이 목표 길이를 null로 두므로 짧아도 연장 0·OpenAI 0", async () => {
  // 생성 액션 규칙은 정적 확인(액션 자체는 인증·DB가 필요해 실행하지 않음)
  const action = readFileSync(new URL("../../lib/actions/remix.ts", import.meta.url), "utf8");
  assert.ok(action.includes('target_duration_seconds: mode === "cover" ? durationSeconds : null'), "cover만 목표 길이");
  await inWorld({ mode: "add_vocals", target: null, durations: [30] }, async (w) => {
    const rs = await w.chain();
    assert.deepEqual([rs.length, rs[0].flow.extend, w.counts.sunoExtend, w.counts.openai, w.mem.row.status], [1, "not_needed", 0, 0, "completed"]);
  });
});

test("(마) 연장 응답 불확실(500) — 표시 유지, 웹훅·수동 재알림에도 재요청 0", () =>
  inWorld({ durations: [120], extendResp: () => ({ ok: false, status: 500, json: async () => ({ code: 500 }) }) }, async (w) => {
    const first = await w.notify("webhook");
    assert.deepEqual([first.flow.extend, first.flow.end, w.counts.sunoExtend, w.counts.openai], ["request_uncertain", "marker_kept", 1, 1]);
    for (const kind of ["webhook", "manual", "webhook", "manual"]) {
      const r = await w.notify(kind);
      assert.equal(r.stage, "acquire_lost", kind);
    }
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai, w.counts.sunoPoll], [1, 1, 1], "추가 연장·가사·조회 0");
    assert.equal(w.mem.row.status, "generating");
  }));

test("(마) 연장 거절(본문 code 429) — 저장 곡으로 완료, 재요청 0", () =>
  inWorld({ durations: [120], extendResp: () => ({ ok: true, status: 200, json: async () => ({ code: 429, msg: "insufficient credits" }) }) }, async (w) => {
    const first = await w.notify("webhook");
    assert.deepEqual([first.flow.extend, w.mem.row.status], ["request_rejected", "completed"]);
    for (const kind of ["webhook", "manual"]) await w.notify(kind);
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai], [1, 1]);
  }));

test("(바) 웹훅과 수동 확인이 동시에 와도 연장 1회·가사 1회", () =>
  inWorld({ durations: [120, 200] }, async (w) => {
    const rs = await Promise.all([w.notify("webhook"), w.notify("manual")]);
    console.log(`  [관찰] 동시 알림 단계: ${rs.map((r) => r.stage).join(", ")}`);
    assert.equal(rs.filter((r) => r.stage === "saved_flow").length, 1);
    assert.deepEqual([w.counts.sunoExtend, w.counts.openai], [1, 1]);
    assert.equal(w.mem.row.extend_hop_count, 1);
  }));
