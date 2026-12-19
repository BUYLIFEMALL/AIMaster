import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { aimasterLoginUrl, demoAccess, PROGRAM_SLUG } from "@/lib/auth/aimaster-access";
import { authReady } from "@/lib/auth/config";

// 합성 서버 연결: 표 이름별로 정해 둔 값을 돌려준다(체인 메서드는 자기 자신을 돌려줌).
function fakeAdmin(tables: Record<string, unknown>) {
  const chain = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) q[m] = () => q;
    q.maybeSingle = async () => ({ data: tables[table] ?? null, error: null });
    q.single = async () => ({ data: tables[table] ?? null, error: null });
    q.then = (res: (v: unknown) => unknown) => res({ data: tables[table] ?? [], error: null });
    return q;
  };
  return { from: (t: string) => chain(t) } as never;
}
const program = (badges: string[] = []) => ({ id: "p1", badges, required_grade_id: "g", required_grade: { sort_order: 1 }, category: { is_public: true } });
const profile = (over: Record<string, unknown> = {}) => ({ is_admin: false, is_suspended: false, phone: "010-1234-5678", can_view_internal: false, grade: { sort_order: 1 }, ...over });
const user = "00000000-0000-4000-8000-000000000001";

describe("멀티미디어 분석 자동화 권한(공용 판정)", () => {
  it("프로그램 slug와 로그인 복귀 주소는 이 프로그램 것이다", () => {
    expect(PROGRAM_SLUG).toBe("multimedia-analyzer");
    expect(aimasterLoginUrl("/admin")).toBe("https://www.buylife.xyz/login?redirect=" + encodeURIComponent("https://multimedia-analyzer.buylife.xyz/admin"));
    expect(aimasterLoginUrl("//evil.example")).toContain(encodeURIComponent("https://multimedia-analyzer.buylife.xyz/"));
  });
  it("정지 회원은 막고 관리자는 연다", async () => {
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile({ is_suspended: true, is_admin: true }), programs: program() }))).toBe("denied");
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile({ is_admin: true }), programs: program() }))).toBe("allowed");
  });
  it("FREE 배지면 핸드폰 있는 회원은 등급·부여 없이 연다, 핸드폰이 없으면 막는다", async () => {
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile(), programs: program(["free"]) }))).toBe("allowed");
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile({ phone: null }), programs: program(["free"]) }))).toBe("denied");
  });
  it("FREE가 아니면 유효한 개별 부여가 있어야 연다", async () => {
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile(), programs: program() }))).toBe("denied");
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile(), programs: program(), user_program_access: { expires_at: null } }))).toBe("allowed");
    expect(await demoAccess(user, null, fakeAdmin({ profiles: profile(), programs: program(), user_program_access: { expires_at: "2000-01-01T00:00:00Z" } }))).toBe("denied");
  });
  it("서버 연결이 없으면 열지 않는다(unavailable)", async () => {
    expect(await demoAccess(user, null, null)).toBe("unavailable");
  });
  it("로그인 생략 모드는 없고, 서버 키가 없으면 준비되지 않은 것으로 본다", () => {
    const pub = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pk" };
    expect(authReady(pub)).toBe(false);
    expect(authReady({ ...pub, SUPABASE_SECRET_KEY: "sk" })).toBe(true);
  });
});
