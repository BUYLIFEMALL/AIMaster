// 직접 올리는 섹션 이미지 업로드 전 용량 판정 시험(2026-11-22 ECOM-DETAIL-CUSTOM-IMAGE-QUOTA) — 실행: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkStorageQuota, STORAGE_FULL_CODE } from "../lib/storage/storageQuota.ts";

const rpcReturning = (data, error = null, calls = []) => ({
  rpc: (fn, args) => {
    calls.push({ fn, args });
    return Promise.resolve({ data, error });
  },
});

test("가득 찬 회원은 막고, 안내 문장·업그레이드 주소를 돌려준다", async () => {
  const calls = [];
  const q = await checkStorageQuota(
    rpcReturning([{ allowed: false, used_bytes: 520, quota_bytes: 500, ratio: 1.04, message: "가득 참", upgradeUrl: null }], null, calls),
    "u1",
    1234.6,
  );
  assert.equal(q.allowed, false);
  assert.equal(q.message, "가득 참");
  assert.equal(q.upgradeUrl, "https://www.buylife.xyz/storage");
  assert.deepEqual(calls, [{ fn: "member_storage_check", args: { uid: "u1", add_bytes: 1235 } }]);
  assert.equal(STORAGE_FULL_CODE, "STORAGE_FULL");
});

test("여유가 있거나 판정이 실패하면 막지 않는다(서비스 중단 방지)", async () => {
  assert.equal((await checkStorageQuota(rpcReturning([{ allowed: true, used_bytes: 1, quota_bytes: null }]), "u1", 10)).allowed, true);
  assert.equal((await checkStorageQuota(rpcReturning(null, { message: "db down" }), "u1", 10)).allowed, true);
  assert.equal((await checkStorageQuota(rpcReturning([]), "u1", 10)).allowed, true);
  const throwing = { rpc: () => { throw new Error("boom"); } };
  assert.equal((await checkStorageQuota(throwing, "u1", 10)).allowed, true);
  const calls = [];
  await checkStorageQuota(rpcReturning([{ allowed: true }], null, calls), "u1", -5);
  assert.equal(calls[0].args.add_bytes, 0); // 음수 크기는 0으로
});

test("화면 연결 — 판정 액션은 권한·본인 상품·용량 순서, 업로드는 올리기 전에 판정(소스 구조)", () => {
  const act = readFileSync(new URL("../lib/actions/images.ts", import.meta.url), "utf8");
  const fn = act.slice(act.indexOf("export async function precheckCustomSectionUploadAction"), act.indexOf("export async function addCustomSectionImageAction"));
  const access = fn.indexOf("requireProgramAccess()");
  const owner = fn.indexOf('.eq("user_id", user.id)');
  const quota = fn.indexOf("checkStorageQuota(");
  assert.ok(access > 0 && access < owner && owner < quota, "권한 → 본인 상품 → 용량");

  const up = readFileSync(new URL("../lib/uploadImageClient.ts", import.meta.url), "utf8");
  const ufn = up.slice(up.indexOf("export async function uploadCustomSectionImage"), up.indexOf("export async function uploadSpecDocument"));
  const pre = ufn.indexOf("precheckCustomSectionUploadAction(");
  assert.ok(pre > 0 && pre < ufn.indexOf(".upload(path"), "판정이 저장소 올리기보다 앞");
});

test("상품 사진·사양서 PDF도 올리기 전에 판정 — 권한 → 용량 순서(ECOM-DETAIL-UPLOAD-QUOTA-REST, 소스 구조)", () => {
  const act = readFileSync(new URL("../lib/actions/images.ts", import.meta.url), "utf8");
  const start = act.indexOf("export async function precheckMemberUploadAction");
  assert.ok(start > 0, "상품 없는 업로드 판정 액션이 있다");
  const fn = act.slice(start, act.indexOf("export async function addCustomSectionImageAction"));
  const access = fn.indexOf("requireProgramAccess()");
  const quota = fn.indexOf("checkStorageQuota(");
  assert.ok(access > 0 && access < quota, "권한 → 용량");

  const up = readFileSync(new URL("../lib/uploadImageClient.ts", import.meta.url), "utf8");
  const cut = (from, to) => up.slice(up.indexOf(from), to ? up.indexOf(to) : undefined);
  for (const [name, body] of [
    ["uploadImageDirect", cut("export async function uploadImageDirect", "export async function uploadCustomSectionImage")],
    ["uploadSpecDocument", cut("export async function uploadSpecDocument")],
  ]) {
    const pre = body.indexOf("precheckMemberUploadAction(");
    const upload = body.indexOf(".upload(path");
    assert.ok(pre > 0 && upload > 0 && pre < upload, `${name}: 판정이 저장소 올리기보다 앞`);
    assert.ok(body.indexOf("auth.getUser()") < pre, `${name}: 로그인 확인 뒤 판정`);
  }
});
