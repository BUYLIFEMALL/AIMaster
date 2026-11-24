// MUS-20261124-ALBUM-STATUS — 앨범 카드가 엔진 꺼짐·미연결·구버전·목록 실패에도 「그림을 읽는 중…」으로 남던 것(메인 PC 엔진 0.5.0 사례)
import test from "node:test";
import assert from "node:assert/strict";
import { albumCardMessage, albumPcState } from "../src/components/albums/useAlbums.ts";

const base = { checking: false, online: true, paired: true, albums: true, listed: true, listFailed: false };

test("이 PC 그림 상태 — 확인 중·꺼짐·미연결·구버전·읽는 중·준비·목록 실패 순서", () => {
  assert.equal(albumPcState({ ...base, checking: true, online: false }), "checking");
  assert.equal(albumPcState({ ...base, online: false, paired: false, albums: false }), "offline");
  assert.equal(albumPcState({ ...base, paired: false }), "unpaired");
  assert.equal(albumPcState({ ...base, albums: false, listed: false }), "oldEngine");
  assert.equal(albumPcState({ ...base, listed: false }), "loading");
  assert.equal(albumPcState(base), "ready");
  assert.equal(albumPcState({ ...base, listed: false, listFailed: true }), "listFailed");
});

test("구버전 엔진은 버전과 0.7.3 기준을 보여 주고 「읽는 중」으로 남지 않음", () => {
  const m = albumCardMessage("oldEngine", null, false, "0.5.0");
  assert.match(m.text, /0\.5\.0/);
  assert.match(m.text, /0\.7\.3/);
  assert.doesNotMatch(m.text, /읽는 중/);
  assert.equal(m.retry, false);
});

test("꺼짐·미연결도 각자 안내, 다시 시도는 실패 때만", () => {
  assert.match(albumCardMessage("offline", null, false).text, /꺼져/);
  assert.match(albumCardMessage("unpaired", null, false).text, /연결/);
  assert.deepEqual(albumCardMessage("listFailed", null, false), { text: "내 PC 그림 목록을 읽지 못했습니다", retry: true });
  assert.deepEqual(albumCardMessage("ready", true, true), { text: "그림을 불러오지 못했습니다", retry: true });
  assert.deepEqual(albumCardMessage("ready", true, false), { text: "그림을 읽는 중…", retry: false });
  assert.deepEqual(albumCardMessage("loading", null, false), { text: "그림을 읽는 중…", retry: false });
});

test("이 PC에 그림 없음 판정은 상태와 상관없이 기존 문구 유지", () => {
  for (const s of ["ready", "listFailed", "oldEngine"]) {
    assert.deepEqual(albumCardMessage(s, false, true), { text: "이 PC에 그림이 없습니다(다른 PC에서 만들었거나 지움)", retry: false });
  }
});
