// 올리기 전 판정 서버 동작이 실패해도 화면이 「올리는 중」에서 멈추지 않는지(2026-11-23, 배포 전 점검에서 발견) — 실행: node --test tests/
// Next 14 서버 동작은 네트워크 오류면 거부되고, 5xx·배포 교체·redirect면 값 없이(undefined) 끝날 수 있다.
// lib/uploadImageClient.ts 원본을 그대로 부르고, 바깥 연결(로그인·저장소·서버 동작)만 가짜로 바꾼다.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const stubs = {
  "@/lib/supabase/client": `export const createClient = () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    storage: { from: () => ({
      upload: async () => { globalThis.__uploads++; return { error: null }; },
      getPublicUrl: (path) => ({ data: { publicUrl: "https://storage.test/" + path } }),
    }) },
  });`,
  "@/lib/gifHandoff": "export const isAnimatedWebp = () => false;",
  "@/lib/actions/images": `export const precheckCustomSectionUploadAction = () => globalThis.__precheck();
    export const precheckMemberUploadAction = () => globalThis.__precheck();`,
};
registerHooks({
  resolve: (specifier, context, next) =>
    specifier in stubs
      ? { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true }
      : next(specifier, context),
});

const client = await import("../lib/uploadImageClient.ts");
const png = new File([new Uint8Array(8)], "a.png", { type: "image/png" });
const pdf = new File([new Uint8Array(8)], "a.pdf", { type: "application/pdf" });
const uploads = {
  "상품 사진": () => client.uploadImageDirect(png),
  "섹션 이미지": () => client.uploadCustomSectionImage("p1", "hero", png),
  "사양서 PDF": () => client.uploadSpecDocument(pdf),
};
const run = async (upload, precheck) => {
  globalThis.__uploads = 0;
  globalThis.__precheck = precheck;
  return { result: await upload(), uploaded: globalThis.__uploads };
};

for (const [name, upload] of Object.entries(uploads)) {
  test(`${name} — 판정 호출이 거부되거나 값 없이 끝나면 예외 없이 안내하고 올리지 않는다`, async () => {
    for (const precheck of [async () => { throw new TypeError("Failed to fetch"); }, async () => undefined]) {
      const { result, uploaded } = await run(upload, precheck);
      assert.match(result.error, /새로고침/);
      assert.equal(uploaded, 0);
    }
  });

  test(`${name} — 허용이면 올리고, 막히면 안내와 저장공간 주소`, async () => {
    const ok = await run(upload, async () => ({}));
    assert.ok(ok.result.url);
    assert.equal(ok.uploaded, 1);
    const full = await run(upload, async () => ({ error: "가득 참", upgradeUrl: "https://www.buylife.xyz/storage" }));
    assert.equal(full.result.error, "가득 참 (저장공간 보기: https://www.buylife.xyz/storage)");
    assert.equal(full.uploaded, 0);
  });
}
