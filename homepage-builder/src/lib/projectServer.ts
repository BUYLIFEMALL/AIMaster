import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBlockCode, assetBase, type BlockCode } from "@/lib/blockSource";
import { buildDocument, rewriteAssetPaths } from "@/lib/render";
import { applyOverrides, extractImages, extractTexts, orderBlocks, parseObjRef, sanitizeDoc, type ProjectDoc } from "@/lib/project";
import { signRefs } from "@/lib/userFiles";

export type ProjectRow = { id: string; user_id: string; name: string; doc: ProjectDoc; published_url: string | null; created_at: string; updated_at: string };

/** 회원 본인 프로젝트만 읽는다(서버 키를 쓰므로 user_id 조건을 반드시 건다). */
export async function loadProject(userId: string, id: string): Promise<ProjectRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await createAdminClient().from("homepage_builder_projects").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) return null;
  return { ...(data as ProjectRow), doc: sanitizeDoc((data as ProjectRow).doc) ?? { v: 1, title: data.name, blocks: [] } };
}

export async function saveProjectDoc(userId: string, id: string, doc: ProjectDoc, name?: string): Promise<string | null> {
  const patch: Record<string, unknown> = { doc, updated_at: new Date().toISOString() };
  if (name) patch.name = name.slice(0, 80);
  const { error } = await createAdminClient().from("homepage_builder_projects").update(patch).eq("id", id).eq("user_id", userId);
  return error ? "저장하지 못했습니다." : null;
}

function allRefs(doc: ProjectDoc): string[] {
  return doc.blocks.flatMap((b) => Object.values(b.images ?? {})).filter((v) => v.startsWith("obj:"));
}

/** 미리보기 문서. 회원 파일은 1시간짜리 주소로 바꿔 넣는다. */
export async function renderPreview(userId: string, doc: ProjectDoc): Promise<string> {
  const signed = await signRefs(userId, allRefs(doc));
  const codes = await withOverrides(doc, (v) => (v.startsWith("obj:") ? signed.get(v) ?? "" : v));
  return buildDocument(codes, { title: doc.title, assetBase: assetBase() });
}

async function withOverrides(doc: ProjectDoc, resolve: (v: string) => string) {
  const ordered = orderBlocks(doc.blocks);
  const codes = await Promise.all(ordered.map((b) => getBlockCode(b.blockId)));
  const out: { code: BlockCode; area: (typeof ordered)[number]["area"] }[] = [];
  ordered.forEach((b, i) => {
    const c = codes[i];
    if (!c) return;
    // 같은 블록을 두 번 넣어도 id가 겹치지 않게 프로젝트 안 번호를 붙인다.
    out.push({ area: b.area, code: { ...c, id: `${c.id}-${b.uid}`, html: applyOverrides(c.html, b.texts, b.images, resolve), js: c.js.split(`'${c.id}'`).join(`'${c.id}-${b.uid}'`).split(`"${c.id}"`).join(`"${c.id}-${b.uid}"`) } });
  });
  return out;
}

export type ExportPlan = { html: string; files: { path: string; url: string }[] };

/**
 * 내보내기(ZIP·Vercel 공개)용 파일 목록. 그림은 사이트 안 상대 경로로 바꾸고, 가져올 주소를 함께 돌려준다.
 * origin: 이 프로그램 주소(/kit 파일을 받는 곳).
 */
export async function buildExport(userId: string, doc: ProjectDoc, origin: string): Promise<ExportPlan> {
  const signed = await signRefs(userId, allRefs(doc), 3600);
  const files = new Map<string, string>();
  const media = (v: string): string => {
    if (v.startsWith("obj:")) {
      const o = parseObjRef(v);
      const url = signed.get(v);
      if (!o || !url) return "";
      const name = `media/${o.path.split("/").pop()}`;
      files.set(name, url);
      return `./${name}`;
    }
    const ext = (/\.(webp|png|jpe?g|gif|svg)(?:[?#]|$)/i.exec(v)?.[1] ?? "jpg").toLowerCase();
    const name = `media/ext-${hash(v)}.${ext}`;
    files.set(name, v);
    return `./${name}`;
  };
  const codes = await withOverrides(doc, media);
  let html = buildDocument(codes, { title: doc.title, assetBase: "." });
  // 템플릿 그림: ./assets/<템플릿>/resources/... → 공개 저장소에서 받는다.
  const base = assetBase().startsWith("/") ? `${origin}${assetBase()}` : assetBase();
  for (const m of html.matchAll(/\.\/assets\/(\d+\/resources\/(?:images|icons|videos)\/[^"')\s?#]+)/g)) files.set(`assets/${m[1]}`, `${base}/assets/${m[1]}`);
  // 공용 꾸밈 파일(/kit)과 그 안에서 부르는 글꼴·아이콘
  html = html.replace(/(href|src)="\/kit\//g, '$1="./kit/');
  for (const k of KIT_FILES) files.set(`kit/${k}`, `${origin}/kit/${k}`);
  // 만든 사이트도 0번 규칙 고지를 따른다: 검색엔진·광고 로봇은 허용, AI 학습 수집만 거부(robots.txt·ai.txt).
  files.set("robots.txt", `${origin}/robots.txt`);
  files.set("ai.txt", `${origin}/ai.txt`);
  return { html, files: [...files].map(([path, url]) => ({ path, url })) };
}

const KIT_FILES = ["css/plugin.css", "css/setting.css", "css/aimaster.css", "icon/AIMaster-Icon.css", "icon/AIMaster-Icon.woff", "icon/AIMaster-Icon.ttf", "js/plugin.js", "js/setting.js", "js/aimaster.js"];

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** 블록의 글 조각·그림 자리(덮어쓰기 반영 전 원본). */
export async function blockFields(blockId: number): Promise<{ texts: string[]; images: string[] } | null> {
  const code = await getBlockCode(blockId);
  if (!code) return null;
  // 화면 칸에 원래 그림을 보여 주려고 상대 주소를 실제 주소로 바꿔 돌려준다(번호 순서는 그대로).
  return { texts: extractTexts(code.html), images: extractImages(code.html).map((src) => rewriteAssetPaths(src, code.templateId, assetBase())) };
}
