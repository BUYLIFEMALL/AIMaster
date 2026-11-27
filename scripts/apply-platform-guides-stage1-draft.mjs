#!/usr/bin/env node
/**
 * 메인 사이트 공통 가이드(platform_guides) 1단계 행·링크 보존형 적용/복원 준비 스크립트
 * 근거: docs/PROPOSAL_20261127_PLATFORM_GUIDES_RENEWAL.md (v3, f4725237e)
 *
 * 기본 동작은 --dry-run (읽기 전용 대조만 수행, 운영 DB 쓰기 0).
 * 실제 적용(--apply) 및 복원(--rollback <스냅샷.json>)은 주인님·Codex-master 명시 승인 후에만 실행한다.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

const args = new Set(process.argv.slice(2));
const mode = args.has("--apply") ? "apply" : args.has("--rollback") ? "rollback" : "dry-run";
const f02Mode = args.has("--f02-hide") ? "hide" : "banner"; // 기본: 안 A (행·링크 보존 대체 안내 배너)

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const txt = fs.readFileSync(envPath, "utf8");
  const env = {};
  for (const line of txt.split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0 && !line.trim().startsWith("#")) {
      env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

function sha256(text) {
  return crypto.createHash("sha256").update(String(text ?? ""), "utf8").digest("hex");
}

const TARGETS = {
  F02A: "db4a10cb-36aa-4432-9b5f-880c98b0230b", // AI 블로그 콘텐츠 제작 자동화 (백업)
  F02B: "3255b41b-0ddd-414b-9e45-309b7072cbef", // AI 12단 상세페이지 자동화 (백업)
  F06: "cffe0d83-1e7f-494c-947d-75dcfcaee01e",  // 프로그램 주소 변경(buylife.xyz)
  F07_CLAUDE: "d03f65c2-efbb-421f-a041-a075562e3b7a", // Anthropic Claude API 키
  F07_PPLX: "1df95d8b-6a27-4de0-b1d9-8bbc218534ad",   // Perplexity API 키
};

const BANNER_F02A = `<div class="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100"><strong>안내:</strong> 이 프로그램(AI 블로그 콘텐츠 제작 자동화)은 백업(개발 중지)되었습니다. 현행 <strong>네이버 블로그 에이전트</strong> 또는 <strong>블로그 포스팅 자동화</strong> 앱 내 사용 매뉴얼을 이용해 주세요.</div>\n`;
const BANNER_F02B = `<div class="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100"><strong>안내:</strong> 이 프로그램(AI 12단 상세페이지 자동화)은 백업(개발 중지)되어 <strong>AI 상세페이지 자동화</strong>로 통합되었습니다. 현행 프로그램 내 사용 매뉴얼을 이용해 주세요.</div>\n`;

function buildPlan(rows) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const plans = [];

  for (const [key, banner] of [["F02A", BANNER_F02A], ["F02B", BANNER_F02B]]) {
    const row = byId.get(TARGETS[key]);
    if (!row) continue;
    if (f02Mode === "hide") {
      plans.push({
        key,
        id: row.id,
        title: row.title,
        expectedUpdatedAt: row.updated_at,
        beforeHash: sha256(row.content),
        patch: { is_active: false },
        summary: "목록 숨김 (is_active=false, 행·UUID 보존)",
      });
    } else {
      const nextContent = row.content.includes("백업(개발 중지)") ? row.content : banner + row.content;
      plans.push({
        key,
        id: row.id,
        title: row.title,
        expectedUpdatedAt: row.updated_at,
        beforeHash: sha256(row.content),
        patch: { sort_order: 99, content: nextContent },
        summary: "행·링크 보존 (is_active=true 유지, sort_order=99, 상단 대체 안내 배너 추가)",
      });
    }
  }

  const f06 = byId.get(TARGETS.F06);
  if (f06) {
    plans.push({
      key: "F06",
      id: f06.id,
      title: f06.title,
      expectedUpdatedAt: f06.updated_at,
      beforeHash: sha256(f06.content),
      patch: { sort_order: 99 },
      summary: `SNS sort_order ${f06.sort_order} → 99 하단 이동 (내용·링크 유지)`,
    });
  }

  const claude = byId.get(TARGETS.F07_CLAUDE);
  if (claude) {
    let next = claude.content
      .replace("<span>Claude 3.5 Sonnet & Haiku 모델 활용 팁:</span>", "<span>Claude Sonnet & Haiku 계열 모델 활용 팁:</span>")
      .replace(
        "가장 똑똑하고 세련된 한국어 문체 작성을 원하시면 <strong>Claude 3.5 Sonnet</strong>을, 빠른 속도와 가성비 높은 요약/태깅을 원하시면 <strong>Claude 3 Haiku</strong> 모델을 선택하시면 좋습니다.",
        "세련된 한국어 문체와 정밀 작성을 원하시면 <strong>Claude Sonnet 계열</strong>을, 빠른 속도와 가성비 높은 요약·태깅을 원하시면 <strong>Claude Haiku 계열</strong>을 선택하시면 좋습니다(지원되는 최신 모델 목록은 각 프로그램 설정 화면에서 확인).",
      );
    plans.push({
      key: "F07_CLAUDE",
      id: claude.id,
      title: claude.title,
      expectedUpdatedAt: claude.updated_at,
      beforeHash: sha256(claude.content),
      changed: next !== claude.content,
      patch: { content: next },
      summary: next !== claude.content ? "구 모델명(Claude 3.5/Claude 3) → 계열 표기 교체" : "변경 대상 문구 미발견(이미 반영됨)",
    });
  }

  const pplx = byId.get(TARGETS.F07_PPLX);
  if (pplx) {
    let next = pplx.content.replace(
      "지식 컷오프(환각 현상) 없이 전 세계 최신 웹 정보를 실시간 검색하고 출처 링크를 인용하여 정밀 요약해 주는 <b>Perplexity Sonar API</b> 키 발급 및 크레딧 충전 절차를 완벽하게 안내합니다.",
      "전 세계 최신 웹 정보를 실시간 검색하고 출처 링크를 인용해 요약해 주는 <b>Perplexity API (Sonar · Search API · 선택 모델)</b> 키 발급 및 크레딧 충전 절차를 안내합니다.",
    );
    plans.push({
      key: "F07_PPLX",
      id: pplx.id,
      title: pplx.title,
      expectedUpdatedAt: pplx.updated_at,
      beforeHash: sha256(pplx.content),
      changed: next !== pplx.content,
      patch: { content: next },
      summary: next !== pplx.content ? "Perplexity Search API·선택 모델 안내 문구 보완" : "변경 대상 문구 미발견(이미 반영됨)",
    });
  }

  return plans;
}

async function main() {
  const env = loadEnv();
  const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const ids = Object.values(TARGETS);

  if (mode === "rollback") {
    const snapIdx = process.argv.indexOf("--rollback");
    const snapPath = process.argv[snapIdx + 1];
    if (!snapPath || !fs.existsSync(snapPath)) {
      console.error("✖ 복원 스냅샷 파일 경로를 지정하세요: --rollback <path>");
      process.exit(2);
    }
    const snap = JSON.parse(fs.readFileSync(snapPath, "utf8"));
    const { data: currentRows, error } = await sb.from("platform_guides").select("id, content, updated_at").in("id", snap.rows.map((r) => r.id));
    if (error) throw error;
    const curById = new Map((currentRows ?? []).map((r) => [r.id, r]));

    // 동시 편집 감지 가드: 적용 직후 기록값과 1건이라도 다르면 복원 중단
    for (const expected of snap.afterState ?? []) {
      const cur = curById.get(expected.id);
      if (!cur || cur.updated_at !== expected.updated_at || sha256(cur.content) !== expected.contentHash) {
        console.error(`✖ 동시 편집 감지 — 복원 중단: ${expected.id} (expected updated_at=${expected.updated_at}, actual=${cur?.updated_at})`);
        process.exit(3);
      }
    }
    console.log("✔ 동시 편집 없음 확인. 복원 실행...");
    for (const row of snap.rows) {
      const { error: uErr } = await sb
        .from("platform_guides")
        .update({ title: row.title, content: row.content, sort_order: row.sort_order, is_active: row.is_active })
        .eq("id", row.id);
      if (uErr) throw uErr;
    }
    console.log(`✔ ${snap.rows.length}건 원복 완료`);
    return;
  }

  const { data: rows, error } = await sb.from("platform_guides").select("*").in("id", ids);
  if (error) throw error;

  const plans = buildPlan(rows ?? []);
  console.log(`=== platform_guides 1단계 [${mode.toUpperCase()}] (f02Mode=${f02Mode}) ===`);
  for (const p of plans) {
    console.log(`- [${p.key}] ${p.title} (${p.id})`);
    console.log(`    summary: ${p.summary}`);
    console.log(`    updated_at: ${p.expectedUpdatedAt} | beforeSha256: ${p.beforeHash.slice(0, 12)}`);
  }

  if (mode === "dry-run") {
    console.log("\nℹ DRY-RUN 완료: 운영 DB 변경 0건. 승인 후 --apply 로 실행하세요.");
    return;
  }

  // --apply: 안전장치 — 명시적 환경변수 승인 플래그 없으면 차단
  if (process.env.AIMASTER_APPROVED_GUIDES_STAGE1 !== "YES") {
    console.error("✖ 운영 DB 쓰기 차단: 주인님·Codex-master 승인 후 AIMASTER_APPROVED_GUIDES_STAGE1=YES 와 함께 --apply 를 실행하세요.");
    process.exit(4);
  }

  const backupDir = path.join(process.env.LOCALAPPDATA || process.env.TEMP || ".", "aimaster-backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const snapPath = path.join(backupDir, `platform_guides_stage1_${stamp}.json`);
  const afterState = [];

  for (const p of plans) {
    const { data: updated, error: uErr } = await sb
      .from("platform_guides")
      .update(p.patch)
      .eq("id", p.id)
      .eq("updated_at", p.expectedUpdatedAt)
      .select("id, content, updated_at")
      .maybeSingle();
    if (uErr || !updated) {
      throw new Error(`적용 실패 또는 동시 편집 충돌(${p.id}): ${uErr?.message ?? "0 rows updated"}`);
    }
    afterState.push({ id: updated.id, updated_at: updated.updated_at, contentHash: sha256(updated.content) });
  }

  fs.writeFileSync(snapPath, JSON.stringify({ createdAt: new Date().toISOString(), rows, afterState }, null, 2), "utf8");
  console.log(`✔ 적용 완료(${plans.length}건). 비공개 스냅샷 저장: ${snapPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
