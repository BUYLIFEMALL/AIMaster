// 설정 화면 가로 넘침 회귀 시험(2026-12-10). 실제 globals.css 를 Edge에 넣고 설정 화면과 같은 구조로 폭을 잰다.
// 구조는 app/settings/page.tsx(StudioSidebar의 mobile-bar·sidebar + settings-card)와 같다.
// 360px = 375px 창에서 세로 스크롤바(15px)를 뺀 내부 폭(배포 뒤 검수에서 8px 넘침이 남았던 조건).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

const chromePath = process.env.EDGE_PATH || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8").replace(/@import[^;]*;/g, "");
const longName = "SEOStudioChromeExtensionTokenForVeryLongDeviceNameWithoutAnySpacesAtAll_1234567890";

const markup = `<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body>
<main class="settings-layout"><header class="mobile-bar"><strong>N SEO 블로그 스튜디오</strong><button class="mobile-toggle" aria-label="메뉴 열기">☰</button></header><aside class="sidebar"><a href="#">대시보드</a><a href="#">설정</a></aside><section class="settings-card">
  <div class="eyebrow">Settings</div><h1>API 키 등록 · 플랫폼 연동</h1>
  <div class="settings-stack">
    <div class="key-row"><div><strong>OpenAI (ChatGPT)</strong><span>등록 완료</span></div><p>제목·본문·SEO 분석 생성에 사용합니다.</p>
      <div class="key-actions"><input type="password" size="20"><button class="small-button">키 변경</button><button class="text-button">해제</button></div></div>
    <div class="key-row"><strong>글쓰기 기본 AI</strong>
      <div class="key-actions" id="model-actions"><select aria-label="글쓰기 기본 AI 회사"><option>Anthropic Claude</option></select><select aria-label="글쓰기 기본 AI 모델"><option>GPT-6.2 Astra · 최신 · 최상위 품질 (느림·비쌈)</option></select><button class="small-button">저장</button></div></div>
    <label class="field"><span>글감 검색 방식</span><select id="perplexity-mode"><option>기본 방식(Perplexity Agent API · fast)</option><option>검색만(Search API) + 본인 정리 AI 키로 정리</option></select></label>
  </div>
  <div class="token-manager">
    <div class="token-create"><input placeholder="토큰 이름 (선택)"><button>새 토큰 발급</button></div>
    <ul class="token-list"><li><span><strong>${longName}</strong><small>최근 사용: 없음</small></span><button>폐기</button></li>
      <li><span><strong>SEO Studio Chrome 확장</strong><small>최근 사용: 2026. 12. 10.</small></span><button>폐기</button></li></ul>
  </div>
</section></main></body></html>`;

let browser;
before(async () => { browser = await chromium.launch({ executablePath: chromePath, headless: true }); });
after(async () => { await browser?.close(); });

async function measure(width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.setContent(markup);
  const r = await page.evaluate(() => {
    const de = document.documentElement;
    const [company, model] = document.querySelectorAll("#model-actions select");
    return { overflow: de.scrollWidth - de.clientWidth, sameLine: Math.abs(company.getBoundingClientRect().top - model.getBoundingClientRect().top) < 2,
      buttonsInside: [...document.querySelectorAll(".token-list button, .token-create button")].every((b) => b.getBoundingClientRect().right <= de.clientWidth && b.getBoundingClientRect().width > 20) };
  });
  await page.close();
  return r;
}

for (const width of [360, 375, 390]) {
  test(`설정 화면 ${width}px: 가로 넘침 0, 토큰 버튼 화면 안`, async () => {
    const r = await measure(width);
    assert.equal(r.overflow, 0);
    assert.equal(r.buttonsInside, true);
  });
}

test("설정 화면 1280px: 넘침 0, 회사·모델 선택은 한 줄 유지", async () => {
  const r = await measure(1280);
  assert.equal(r.overflow, 0);
  assert.equal(r.sameLine, true);
});
