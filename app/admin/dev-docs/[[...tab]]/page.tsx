import { notFound, redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import GoldGradientText from "@/components/ui/GoldGradientText";
import DevDocsBoard, { type DevDocsTab } from "@/components/admin/devdocs/DevDocsBoard";
import { fetchManifest, fetchRepoText } from "@/lib/devDocs/github";
import { loadDevRequests } from "@/lib/devDocs/requests";
import { parseActiveWork, parseCategoryMap, parseRegistry, parseRoleFile, type RoleStatus } from "@/lib/devDocs/parse";

export const dynamic = "force-dynamic";
export const fetchCache = "default-no-store";
export const metadata = { title: "개발 문서 관리" };

const TABS: Record<string, { tab: DevDocsTab; title: string; desc: string }> = {
  "": { tab: "overview", title: "한눈에 보기", desc: "개발 진행 중 · 대기 중 · 예정을 역할 파일과 개발분석표에서 모아 보여 줍니다" },
  "in-progress": { tab: "in-progress", title: "개발 진행 중", desc: "작업 중 표와 역할별 「지금 하는 일」" },
  completed: { tab: "completed", title: "개발완료", desc: "완료된 작업을 카테고리(담당)별·프로그램별로 모아 봅니다 — 역할별 「최근 완료」와 요청 작업 결과" },
  waiting: { tab: "waiting", title: "개발승인 대기중", desc: "주인님 승인·결정을 기다려 멈춰 있는 작업과 외부 분석" },
  planned: { tab: "planned", title: "개발 예정", desc: "역할별 「다음 첫 단계」와 남은 묶음이 있는 분석" },
  analyzed: { tab: "analyzed", title: "분석 완료 · 판단", desc: "외부 프로그램 분석 결과 — 핵심 기능과 병합/독립 판단" },
  "admin-action": { tab: "admin-action", title: "관리자 실행요청", desc: "주인님이 직접 해 주셔야 다음이 진행되는 일(승인·화면 확인·로그인·DB 실행·설치) — 빨리 처리할수록 막힌 작업이 풀립니다" },
  guidelines: { tab: "guidelines", title: "지침 관리", desc: "메인 지침·분야별 지침·기준 문서를 보고 직접 수정하거나 관리자 지시를 답니다" },
  programs: { tab: "programs", title: "프로그램별 지침", desc: "프로그램 폴더의 AGENTS·README·docs 문서" },
};

export default async function AdminDevDocsPage({ params }: { params: { tab?: string[] } }) {
  const key = params.tab?.[0] ?? "";
  // 「수정 요청함」은 2026-10-29 「관리자 실행요청」으로 합침(주인님 「기능 중복되」) — 옛 주소는 넘긴다
  if (key === "requests") redirect("/admin/dev-docs/admin-action");
  const meta = TABS[key];
  if (!meta || (params.tab?.length ?? 0) > 1) notFound();

  // 미들웨어가 /admin을 막지만, 이 페이지도 관리자인지 다시 확인한다(대시보드와 같은 방식)
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/admin/dev-docs${key ? `/${key}` : ""}`)}`);
  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) redirect("/dashboard");

  const service = createServiceClient();
  const loadErrors: string[] = [];
  const [manifest, activeMd, registryMd, categoryMd, reqRes, progRes] = await Promise.all([
    fetchManifest(),
    fetchRepoText("docs/ACTIVE_WORK.md", 120),
    fetchRepoText("docs/EXTERNAL_PROGRAM_ANALYSIS_REGISTRY.md", 300),
    fetchRepoText("docs/CATEGORY_GUIDE_MAP.md", 300),
    loadDevRequests(service),
    service.from("programs").select("slug, name, version, app_url"),
  ]);
  if (!manifest) loadErrors.push("문서 목록");
  if (!activeMd) loadErrors.push("작업 중 표");
  if (!registryMd) loadErrors.push("외부 프로그램 개발분석표");
  if (!categoryMd) loadErrors.push("카테고리 지침 지도");
  if (reqRes.error) loadErrors.push("관리자 요청(DB)");
  if (progRes.error) loadErrors.push("프로그램 목록(DB)");

  const roles: RoleStatus[] = (
    await Promise.all(
      (manifest?.roles ?? []).map(async (e) => {
        const md = await fetchRepoText(e.path, 300);
        return md ? parseRoleFile(e.path, md) : null;
      }),
    )
  ).filter((r): r is RoleStatus => !!r);
  const missingRoles = (manifest?.roles.length ?? 0) - roles.length;
  if (missingRoles) loadErrors.push(`역할 지침 ${missingRoles}건`);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">
          <GoldGradientText>개발 문서</GoldGradientText> 관리 · {meta.title}
        </h1>
        <p className="text-subtext mt-1">{meta.desc}</p>
        <p className="mt-1 text-xs text-subtext/70">
          문서 원문은 GitHub에 게시된 버전을 읽습니다. 문서 목록 생성 {manifest ? new Date(manifest.generatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "미확인"}
        </p>
      </div>
      <DevDocsBoard
        key={meta.tab}
        tab={meta.tab}
        roles={roles}
        activeWork={activeMd ? parseActiveWork(activeMd) : []}
        registry={registryMd ? parseRegistry(registryMd) : null}
        categoryMap={categoryMd ? parseCategoryMap(categoryMd) : null}
        manifest={manifest}
        programs={progRes.data ?? []}
        initialRequests={reqRes.data ?? []}
        requestsUnavailable={!!reqRes.error}
        loadErrors={loadErrors}
      />
    </div>
  );
}
