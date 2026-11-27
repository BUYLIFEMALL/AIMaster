// 작업 결과 갤러리 — 묶음별 보기·묶음 일괄 저장(플랜 docs/PLAN_20261125_GALLERY_SEND_OVERLAY.md A).
// 접수 기록의 tag(`batch:<묶음번호>:<장>`, src/lib/studio/batch.ts가 맡길 때 적음)로 묶는다 — 저장 형식은 바꾸지 않는다.
// 묶음 표시가 없는 접수(낱장·다시 만들기·옛 기록)는 「낱장」 한 묶음으로 모은다.
import type { Submission } from "../engine.ts";
import { summarize, type Row } from "./jobsView.ts";

export const SINGLE_KEY = "__single__";
const BATCH_TAG = /^batch:([^:]{1,80}):/;

export type BatchGroup = {
  key: string;
  /** 묶음 이름 — 첫 장 제목에서 「N번(-M)」을 뗀 용도 이름 */
  label: string;
  /** 묶음에서 가장 이른 접수 시각 */
  at: number;
  rows: Row[];
  counts: ReturnType<typeof summarize>;
};

export function batchKeyOf(tag: string | undefined): string {
  const m = typeof tag === "string" ? BATCH_TAG.exec(tag) : null;
  return m ? m[1] : SINGLE_KEY;
}

const labelOf = (title: string) => title.replace(/\s*\d+번(-\d+)?\s*$/, "").replace(/ 비교 · .+$/, " 비교").trim() || "묶음";

/** 줄들을 묶음으로 나눈다. 묶음은 최근 것부터, 묶음 안의 줄 순서는 그대로, 낱장 묶음은 맨 뒤 */
export function groupByBatch(rows: Row[], subs: Submission[]): BatchGroup[] {
  const tagOf = new Map(subs.map((s) => [s.requestId, s.tag]));
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = batchKeyOf(tagOf.get(r.requestId));
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  const out: BatchGroup[] = [...groups].map(([key, list]) => ({
    key,
    label: key === SINGLE_KEY ? "낱장" : labelOf(list[0].title),
    at: Math.min(...list.map((r) => r.at)),
    rows: list,
    counts: summarize(list),
  }));
  return out.sort((a, b) => (a.key === SINGLE_KEY ? 1 : b.key === SINGLE_KEY ? -1 : b.at - a.at));
}

/** 묶음에서 한꺼번에 저장할 장 — 완료·그림 있음·저장 가능·아직 저장 안 함 */
export function bulkTargets(group: BatchGroup, saved: Record<string, unknown>): Row[] {
  return group.rows.filter((r) => r.phase === "done" && !!r.jobId && r.actions.includes("save") && !saved[r.requestId]);
}
