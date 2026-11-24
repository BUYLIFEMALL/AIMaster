// v1.36 홈(무료음악 자동화와 같은 UI) — 2026-11-24 CC-SNS-01
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("홈: 최근 화보는 갤러리 순서(최신이 앞) 그대로 앞 8장, 시각 글자는 그대로", async () => {
  const src = read("src/components/HomeView.tsx");
  const body = src.match(/export function recentItems[\s\S]*?\n}\n/)[0]
    .replace(/export function recentItems\(items: readonly HistoryItem\[\], limit = HOME_RECENT_LIMIT\): HistoryItem\[\]/, "function recentItems(items, limit = 8)");
  const recentItems = new Function(`${body}; return recentItems;`)();
  const items = Array.from({ length: 10 }, (_, i) => ({ id: `h${i}`, timestamp: `11월 ${24 - i}일 오후 3:00` }));
  const got = recentItems(items).map((i) => i.id);
  assert.equal(got.length, 8);
  assert.deepEqual(got.slice(0, 3), ["h0", "h1", "h2"]);
  assert.doesNotMatch(src, /new Date(item.timestamp)/);
});

test("처음 화면은 홈(0), 홈에서 이어서 다듬기·자료함 적용은 작업 단계로", () => {
  const s = read("src/components/InfluencerStudio.tsx");
  assert.match(s, /const \[activeStep, setActiveStep\] = useState\(0\)/);
  assert.match(s, /setActiveStep\(\(s\) => \(s === 0 \? 5 : s\)\)/);
  assert.match(s, /setActiveStep\(\(s\) => \(s === 0 \? 1 : s\)\)/);
  // 버튼 클릭 이벤트가 갤러리 페르소나 값으로 넘어가지 않게 감싼다
  assert.doesNotMatch(s, /onOpenHistory=\{openGallery\}/);
  assert.doesNotMatch(s, /onOpenGallery=\{openGallery\}/);
});

test("무료음악과 같은 메뉴 모양: 홈 + 01~05 번호 + Settings, 색은 에메랄드", () => {
  const side = read("src/components/Sidebar.tsx");
  assert.match(side, /Influencer Pipeline/);
  assert.match(side, /0\{step\}/);
  assert.match(side, /data-nav-home/);
  const css = read("src/app/globals.css");
  assert.match(css, /--color-if-bg: #060911/);
  assert.match(css, /--color-if-pink: #10b981/);
});
