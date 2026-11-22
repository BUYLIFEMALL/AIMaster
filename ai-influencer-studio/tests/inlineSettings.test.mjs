// 팝업 없는 키 입력 시험(글자 확인) — 2026-11-23, CC-SNS-01, 주인님 「API입력폼 추가해」·「팝업 띄우지 말고」.
// ★ 이 시험으로 알 수 없는 것: 실제 화면 배치, 브라우저가 자동 채움을 실제로 멈추는지(브라우저에서 따로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const DIR = new URL("../src/components/", import.meta.url);
const read = (f) => readFileSync(new URL(`${f}.tsx`, DIR), "utf8");

test("키 설정은 팝업이 아니라 본문 화면", () => {
  assert.equal(existsSync(new URL("ApiKeyModal.tsx", DIR)), false);
  const view = read("SettingsView");
  assert.equal(view.includes("fixed inset-0"), false);
  assert.match(view, /IMAGE_PROVIDERS\.map/);
  assert.match(view, /<ScheduleSettings \/>/);
  assert.match(view, /📖 연동 매뉴얼/);
});

test("전용 페이지에서 플랫폼마다 키 입력과 모델 선택, 패널에는 고른 모델과 변경만", () => {
  const view = read("SettingsView");
  assert.match(view, /<KeyInput provider=\{p\}/);
  assert.match(view, /IMAGE_MODELS\.filter\(\(m\) => m\.provider === p\)/);
  assert.match(view, /data-image-tier=\{m\.tier\}/);
  const panel = read("ControlPanel");
  assert.match(panel, /data-model-summary/);
  assert.equal(panel.includes("data-image-tier"), false);
});

test("알림 팝업 없음 — 오류는 화면 안", () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".tsx"))) {
    assert.equal(/\balert\(/.test(readFileSync(new URL(f, DIR), "utf8")), false, f);
  }
  assert.match(read("ControlPanel"), /role="alert"/);
  assert.match(read("ImageDisplay"), /role="alert"/);
});

test("키 칸은 비밀번호 칸이 아니다(로그인 비밀번호 자동 채움 방지) — 글자는 가린다", () => {
  for (const f of ["KeyInput", "ScheduleSettings"]) {
    const s = read(f);
    assert.equal(s.includes('type="password"'), false, f);
    assert.match(s, /\{\.\.\.SECRET_INPUT\}/, f);
  }
  const props = read("secretInput");
  assert.match(props, /autoComplete: "off"/);
  assert.match(props, /WebkitTextSecurity: "disc"/);
});
