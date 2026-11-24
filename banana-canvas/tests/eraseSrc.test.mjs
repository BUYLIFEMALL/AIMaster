// 스튜디오 결과 → 무료 지우기 화면으로 넘기는 주소(?src=) 판정 시험
import test from "node:test";
import assert from "node:assert/strict";
import { eraseSrcFrom, eraseLinkFor } from "../src/lib/eraseSrc.ts";

const SB = "https://abc.supabase.co";
const signed = `${SB}/storage/v1/object/sign/banana/u1/r.png?token=x`;

test("우리 저장소 서명 주소는 받는다", () => {
  assert.equal(eraseSrcFrom(`?src=${encodeURIComponent(signed)}`, SB), signed);
});

test("다른 사이트·http·저장소 밖 경로는 거절", () => {
  for (const bad of ["https://evil.com/storage/v1/object/a.png", "http://abc.supabase.co/storage/v1/object/a.png", `${SB}/rest/v1/profiles`, "javascript:alert(1)", "data:image/png;base64,AAAA", ""]) {
    assert.equal(eraseSrcFrom(`?src=${encodeURIComponent(bad)}`, SB), null, bad);
  }
});

test("src가 없거나 설정 주소가 없으면 null", () => {
  assert.equal(eraseSrcFrom("?from=thumbnail", SB), null);
  assert.equal(eraseSrcFrom(`?src=${encodeURIComponent(signed)}`, undefined), null);
});

test("링크는 받을 수 있는 주소에만 만든다", () => {
  assert.equal(eraseLinkFor(signed, SB), `/erase?src=${encodeURIComponent(signed)}`);
  assert.equal(eraseLinkFor("blob:https://x/1", SB), null);
});
