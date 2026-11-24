// 키 지우기(2026-11-24, CC-SNS-01, 주인님 「진행해」 — 남은 작업 1번). 실제 DB·호출 0.
// user_api_keys는 모든 프로그램이 함께 쓰는 공용 표라, 본인 행만·허용된 제공자만 지우고 화면은 두 번 눌러야 지운다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("서버: 삭제는 권한 확인 뒤 허용된 제공자만, 본인 행만 지운다", () => {
  const route = read("src/app/api/user-key/route.ts");
  const start = route.indexOf("export async function DELETE");
  assert.ok(start > 0, "DELETE 처리가 있어야 합니다");
  const fn = route.slice(start);
  assert.ok(fn.indexOf("checkProgramAccessApi()") > 0, "권한 확인");
  assert.ok(fn.includes("IMAGE_PROVIDERS.includes(provider)"), "허용된 제공자만");
  assert.ok(fn.includes("deleteUserApiKey(auth.user.id, provider)"), "로그인 회원 본인 id로만");

  const lib = read("src/lib/apiKeys.ts");
  const d = lib.slice(lib.indexOf("export async function deleteUserApiKey"));
  assert.ok(d.length > 50, "deleteUserApiKey가 있어야 합니다");
  const body = d.slice(0, d.indexOf("\n}\n"));
  assert.ok(body.includes(".delete()"));
  assert.ok(body.includes('.eq("user_id", userId)'), "본인 행 조건");
  assert.ok(body.includes('.eq("provider", provider)'), "제공자 조건");
});

test("화면: 등록된 키만 「지우기」, 한 번 더 눌러야 지우고 공용 키임을 알린다(브라우저 확인 창 없음)", () => {
  const ui = read("src/components/KeyInput.tsx");
  assert.ok(ui.includes("onDelete"), "지우기 연결");
  assert.ok(ui.includes("confirming"), "두 단계 확인 상태");
  assert.ok(ui.includes("다른 AIMaster 프로그램에서도"), "공용 키 안내");
  assert.ok(!ui.includes("confirm("), "브라우저 확인 창을 쓰지 않음");
  assert.ok(ui.includes("masked && onDelete"), "등록된 키일 때만 버튼");

  const studio = read("src/components/InfluencerStudio.tsx");
  assert.ok(studio.includes('method: "DELETE"'), "삭제 요청");
  assert.ok(read("src/components/SettingsView.tsx").includes("onDelete={onDeleteKey}"), "설정 화면에 연결");
});

test("화면: Gemini·OpenAI 키를 넣는 텍스트 상자에도 지우기가 연결된다", () => {
  assert.ok(read("src/components/TextModelBox.tsx").includes("onDelete={onDeleteKey}"));
  assert.ok(read("src/components/SettingsView.tsx").includes("<TextModelBox keys={keys} onSaveKey={onSaveKey} onDeleteKey={onDeleteKey} />"));
});
