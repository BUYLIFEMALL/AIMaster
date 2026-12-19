import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

// 합성 저장소와 합성 DB 연결만 쓴다.
const bucket = { upload: vi.fn(), download: vi.fn(), remove: vi.fn() };
const query = vi.fn();
const state = { pool: true };
vi.mock("@/lib/auth/aimaster-access", () => ({ programAdminClient: () => ({ storage: { from: () => bucket } }) }));
vi.mock("@/lib/db/multimedia-pool", () => ({ openMultimediaPool: () => state.pool ? { query } : null }));
import { memberFilePath, openMemberFiles } from "@/lib/storage/member-files";
import { GET } from "@/app/api/cron/files/route";
import { config } from "@/proxy";

const owner = "10000000-0000-4000-8000-000000000011", record = "0190b0b0-0000-7000-8000-00000000b001";
const path = memberFilePath.preview(owner, record, record);
const ok = { data: {}, error: null }, down = { data: null, error: { status: 500 } };
const call = (authorization?: string) => GET(new Request("https://example.invalid/api/cron/files", { headers: authorization ? { authorization } : {} }));
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); state.pool = true; });

describe("회원별 비공개 파일", () => {
  it("경로 첫 칸은 회원 id이고, 모양이 다른 경로는 만들지도 쓰지도 않는다", async () => {
    expect(path).toBe(`${owner}/style/${record}/${record}`);
    expect(memberFilePath.chunk(owner, record, 2097152, "a".repeat(64))).toBe(`${owner}/audio/${record}/2097152-${"a".repeat(64)}`);
    expect(() => memberFilePath.preview("someone", record, record)).toThrow();
    await expect(openMemberFiles()!.get("shared/file")).rejects.toThrow("Invalid member file path");
    expect(bucket.download).not.toHaveBeenCalled();
  });
  it("올리기가 한 번 실패하면 같은 경로로 한 번만 다시 올린다", async () => {
    bucket.upload.mockResolvedValueOnce(down).mockResolvedValueOnce(ok);
    await openMemberFiles()!.put(path, Buffer.from("x"), "image/webp");
    expect(bucket.upload.mock.calls.map(args => args[0])).toEqual([path, path]);
    bucket.upload.mockReset().mockResolvedValue(down);
    await expect(openMemberFiles()!.put(path, Buffer.from("x"), "image/webp")).rejects.toThrow("upload failed");
    expect(bucket.upload).toHaveBeenCalledTimes(2);
  });
  it("없는 파일은 undefined, 연결 오류는 예외로 구분한다", async () => {
    for (const error of [{ status: 404 }, { status: 400, statusCode: "404" }]) {
      bucket.download.mockResolvedValueOnce({ data: null, error });
      expect(await openMemberFiles()!.get(path)).toBeUndefined();
    }
    bucket.download.mockResolvedValueOnce({ data: null, error: { status: 400, statusCode: "403" } });
    await expect(openMemberFiles()!.get(path)).rejects.toThrow("download failed");
  });
});

describe("남은 파일 정리 예약", () => {
  it("로그인 관문은 이 주소 하나만 지나치고, 비밀값이 없거나 틀리면 아무것도 하지 않는다", async () => {
    const gate = new RegExp(`^${config.matcher[0]}$`);
    expect(gate.test("/api/cron/files")).toBe(false);
    for (const guarded of ["/", "/settings", "/api/cron/files/x", "/api/cron/filesx", "/api/admin/style-dna"]) expect(gate.test(guarded), guarded).toBe(true);
    expect((await call("Bearer ")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "fixture-secret");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer other")).status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });
  it("DB에 줄이 없는 파일만 저장소에서 지우고, 실패하면 500으로 알린다", async () => {
    vi.stubEnv("CRON_SECRET", "fixture-secret");
    query.mockResolvedValue({ rows: [{ path }] });
    bucket.remove.mockResolvedValue(ok);
    const done = await call("Bearer fixture-secret");
    expect([done.status, await done.json()]).toEqual([200, { removed: 1 }]);
    expect(bucket.remove).toHaveBeenCalledWith([path]);
    bucket.remove.mockResolvedValue(down);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await call("Bearer fixture-secret")).status).toBe(500);
    state.pool = false;
    expect((await call("Bearer fixture-secret")).status).toBe(503);
  });
});
