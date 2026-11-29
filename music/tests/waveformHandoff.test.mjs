// 2026-11-29 BUG-MP-01 회귀 시험(Mac 독립 검수 .ai/results/MUSIC-MINI-PLAYER-MAC-QA-CX-QA-01.md).
// 같은 곡을 하단 플레이어 ↔ 카드 기본 재생기로 넘길 때 파형 진행·막대 이동이 「실제로 재생한 쪽」을 따르는지 확인.
// tsx 없이도 돌도록(맥 검수 환경) WaveformAudio.tsx의 #wave-owner 구간만 꺼내 Node 내장 타입 제거로 실행한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const src = readFileSync(new URL("../components/WaveformAudio.tsx", import.meta.url), "utf8");
const block = src.match(/\/\/ #wave-owner:begin[\s\S]*?\/\/ #wave-owner:end/);

async function load() {
  assert.ok(block, "WaveformAudio.tsx에 재생 소유자 구간(#wave-owner)이 있어야 함");
  const js = stripTypeScriptTypes(block[0]);
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
}

/** 컴포넌트의 상태 흐름을 그대로 흉내 낸다(카드 하나 + 하단 플레이어 하나). */
function makeCard(h, key = "v1") {
  const s = { owner: "player", own: 0, player: { current: null, playing: false, time: 0, duration: 0 } };
  const inPlayer = () => s.player.current === key;
  const sync = () => { if (inPlayer() && s.player.playing) s.owner = h.nextWaveOwner("player-play"); }; // useEffect([playerPlaying])
  const follow = () => h.followsPlayer(inPlayer(), s.owner, s.player.duration);
  return {
    s,
    progress: () => h.pickProgress(follow(), s.player.time, s.player.duration, s.own),
    follow,
    // 「이어 듣기」: 하단 플레이어가 이 곡 재생(카드 재생기는 pausePageAudios로 멈춤)
    listenInPlayer(time = 0, duration = 100) {
      s.owner = h.nextWaveOwner("player-play");
      Object.assign(s.player, { current: key, playing: true, time, duration });
      sync();
    },
    playOther(otherKey, time = 0, duration = 100) {
      Object.assign(s.player, { current: otherKey, playing: true, time, duration });
      sync();
    },
    // 카드 기본 재생기 재생: 문서 캡처 play 리스너가 하단 플레이어를 먼저 멈추고, 카드 onPlay가 소유자를 page로
    playPage(own) {
      s.player.playing = false;
      s.owner = h.nextWaveOwner("page-play");
      s.own = own;
      sync();
    },
    pausePlayer() { s.player.playing = false; sync(); },
    resumePlayer() { s.player.playing = true; sync(); }, // 미니 플레이어 쪽 재생 버튼
    tick(own, playerTime) { if (own != null) s.own = own; if (playerTime != null) s.player.time = playerTime; },
  };
}

test("하단 → 카드 재생기로 넘기면 카드 진행을 따른다(BUG-MP-01 재현 흐름)", async () => {
  const h = await load();
  const c = makeCard(h);
  c.listenInPlayer(40, 100);
  assert.equal(c.progress(), 0.4);
  c.playPage(0.4);
  c.tick(0.7, null); // 카드 재생기는 계속 진행, 멈춘 하단 시간은 0.4에 머묾
  assert.equal(c.progress(), 0.7, "멈춘 하단 플레이어 시간에 고정되면 안 됨");
  assert.equal(c.follow(), false, "막대를 누르면 카드 재생기를 옮겨야 함");
});

test("카드 → 하단으로 다시 넘기면 하단 진행을 따른다(미니 플레이어 재생 버튼·이어 듣기 둘 다)", async () => {
  const h = await load();
  const c = makeCard(h);
  c.listenInPlayer(10, 100);
  c.playPage(0.1);
  c.tick(0.5, null);
  c.resumePlayer();
  c.tick(null, 60);
  assert.equal(c.progress(), 0.6);
  assert.equal(c.follow(), true);
  c.playPage(0.5);
  c.listenInPlayer(20, 100);
  assert.equal(c.progress(), 0.2);
});

test("하단 플레이어 일시정지만 하면 그 위치를 유지하고 막대 이동도 하단 플레이어로", async () => {
  const h = await load();
  const c = makeCard(h);
  c.listenInPlayer(30, 100);
  c.pausePlayer();
  c.tick(0.9, null); // 카드 재생기 값이 바뀌어도(재생 안 함) 무시
  assert.equal(c.progress(), 0.3);
  assert.equal(c.follow(), true);
});

test("하단 플레이어가 다른 곡이면 이 카드는 자기 재생기만 본다", async () => {
  const h = await load();
  const c = makeCard(h, "v1");
  c.tick(0.25, null);
  c.playOther("v2", 80, 100);
  assert.equal(c.progress(), 0.25);
  assert.equal(c.follow(), false);
});

test("길이를 아직 모르면(0) 하단 시간을 쓰지 않는다", async () => {
  const h = await load();
  const c = makeCard(h);
  c.listenInPlayer(0, 0);
  c.tick(0.15, null);
  assert.equal(c.follow(), false);
  assert.equal(c.progress(), 0.15);
});

test("컴포넌트 연결: 진행·막대 이동·재생 사건이 소유자 함수를 거친다", () => {
  assert.match(src, /const progress = pickProgress\(follow,/, "진행 표시는 pickProgress");
  assert.match(src, /if \(follow && player\) \{\s+player\.seek\(/, "막대 이동은 follow일 때만 하단 플레이어");
  assert.match(src, /const onPlay = \(\) => \{\s+setPlayed\(true\);\s+setOwner\(nextWaveOwner\("page-play"\)\);/, "카드 재생 = page");
  assert.match(src, /if \(playerPlaying\) setOwner\(nextWaveOwner\("player-play"\)\);/, "하단 재생 = player");
  assert.match(src, /<audio ref=\{audioRef\} id=\{id\} controls src=\{src\}/, "기본 재생기 유지");
});
