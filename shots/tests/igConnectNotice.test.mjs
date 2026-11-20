// 2026-11-21 MOV-SHOTS-IG-NOTICE-PLACE — 인스타 연결 실패 안내 위치
// 연결된 상태의 재연결 실패도 안내가 보이고(PostingSection 분기 밖 1개), /videos는 영상 칸마다가 아니라 화면에 한 번.
// 안내 컴포넌트는 typescript로 변환해 react-dom/server로 실제 렌더(next/navigation만 흉내). 브라우저 화면 검수는 아님.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { CONNECT_FAIL_REASONS, connectFailMessage } from "../src/lib/instagram/connectError.ts";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const connectError = await import("../src/lib/instagram/connectError.ts");

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

// InstagramConnectNotice.tsx를 CommonJS로 변환해 주소 값만 바꿔 가며 렌더한다
function loadNotice(query) {
  const src = read("../src/components/settings/InstagramConnectNotice.tsx");
  const out = ts.transpileModule(src, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const params = new URLSearchParams(query);
  const mod = { exports: {} };
  const req = (name) => {
    if (name === "next/navigation") return { useSearchParams: () => params };
    if (name === "@/lib/instagram/connectError") return connectError;
    return require(name);
  };
  new Function("require", "module", "exports", out)(req, mod, mod.exports);
  return mod.exports.InstagramConnectNotice;
}
const render = (query) => renderToStaticMarkup(React.createElement(loadNotice(query)));
const count = (html) => (html.match(/role="alert"/g) ?? []).length;

test("실패 이유별 안내: 정해진 이유는 그 문구, 모르는 코드·스크립트는 unknown 문구", () => {
  for (const r of CONNECT_FAIL_REASONS) {
    const html = render(`error=instagram_connect_failed&reason=${r}`);
    assert.equal(count(html), 1, r);
    assert.ok(html.includes(connectFailMessage(r)), r);
  }
  const unknown = render("error=instagram_connect_failed&reason=%3Cscript%3Ealert(1)%3C%2Fscript%3E");
  assert.equal(count(unknown), 1);
  assert.ok(unknown.includes(connectFailMessage("unknown")));
  assert.doesNotMatch(unknown, /<script|alert\(1\)/, "주소 값을 화면에 쓰지 않음");
});

test("성공·다른 오류·값 없음이면 안내 없음", () => {
  for (const q of ["instagram_connected=1", "error=no_access", "error=youtube_connect_failed&reason=denied", ""]) {
    assert.equal(render(q), "", q || "(빈 주소)");
  }
});

test("PostingSection: 안내는 연결/미연결 분기 밖에 1개, 표시 끄기 속성 기본값 true", () => {
  const ps = read("../src/components/candidates/PostingSection.tsx");
  assert.equal((ps.match(/<InstagramConnectNotice\b/g) ?? []).length, 1, "안내는 한 곳");
  const notice = ps.indexOf("{showInstagramNotice && <InstagramConnectNotice />}");
  const branch = ps.indexOf("{!instagramAccount ? (");
  assert.ok(notice > 0 && branch > notice, "분기 바로 앞(연결된 상태에서도 보임)");
  assert.equal(ps.slice(notice, branch).includes("<form"), false, "미연결 폼 안이 아님");
  assert.match(ps, /showInstagramNotice = true,/);
  // 기존 연결 폼·연동해제·게시 흐름은 그대로
  assert.match(ps, /<form action=\{connectInstagramFormAction\}>\s*<input type="hidden" name="returnTo" value=\{pathname\} \/>/);
  assert.match(ps, /<form action=\{disconnectInstagramAction\}>/);
});

test("/videos: 화면에 안내 1개, 영상 칸 PostingSection은 안내 숨김 / 스크립트 화면은 기본값(표시)", () => {
  const vp = read("../src/app/(dashboard)/videos/page.tsx");
  assert.equal((vp.match(/<InstagramConnectNotice\b/g) ?? []).length, 1);
  assert.ok(vp.indexOf("<InstagramConnectNotice") < vp.indexOf("videos.map("), "목록 밖(반복되지 않음)");
  assert.match(vp, /showConnectCard=\{false\}\s*showInstagramNotice=\{false\}/);
  const sp = read("../src/app/(dashboard)/scripts/[id]/page.tsx");
  assert.doesNotMatch(sp, /showInstagramNotice/, "스크립트 화면(영상 1개)은 그대로 칸 안에 표시");
});
