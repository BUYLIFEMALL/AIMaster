"use client";

// 디자인 빌더 E12 — 본사 템플릿 관리 화면(목록·새로 만들기·검토·공개·철회). 서버 동작과 DB가 다시 검사한다
import { useMemo, useState, useTransition } from "react";
import { useInlineConfirm } from "@/app/inline-confirm";
import { HQ_CHECKLIST, HQ_STATUSES, HQ_STATUS_LABEL, actionsFor, freshChecks, readChecklist, readHqMeta, type CheckState, type HqStatus } from "@/lib/builder/hq-admin-rules";
import {
  captureHqTemplateAction,
  newHqVersionAction,
  publishHqTemplateAction,
  rejectHqTemplateAction,
  republishHqTemplateAction,
  saveHqMetaAction,
  submitHqTemplateAction,
  withdrawHqTemplateAction,
} from "./actions";

type Item = {
  id: string;
  key: string;
  version: number;
  revision: number;
  status: HqStatus;
  name: string;
  description: string;
  industries: string[];
  moods: string[];
  defaultColor: string | null;
  colorPicker: boolean;
  rejectReason: string | null;
  updatedAt: string;
  publishedAt: string | null;
  hasChecklist: boolean;
  otherPublished: boolean;
  problems: string[];
};
type Opt = { id: string; name: string };
type Props = { items: Item[]; stores: (Opt & { slug: string })[]; colors: Opt[]; industries: { id: string; label: string }[] };
type Meta = { name: string; description: string; industries: string[]; moods: string; default_color: string; color_picker: boolean };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) : "—");
const toPayload = (m: Meta) => ({ ...m, moods: m.moods.split(",").map((s) => s.trim()).filter(Boolean), default_color: m.default_color || null });

function MetaFields({ value, onChange, colors, industries, idPrefix }: { value: Meta; onChange: (m: Meta) => void; colors: Opt[]; industries: Props["industries"]; idPrefix: string }) {
  const toggle = (id: string) => onChange({ ...value, industries: value.industries.includes(id) ? value.industries.filter((i) => i !== id) : [...value.industries, id] });
  return (
    <div className="grid gap-2 text-sm sm:grid-cols-2">
      <label className="grid gap-1" htmlFor={`${idPrefix}-name`}>
        <span className="font-semibold">이름 (1~30자)</span>
        <input id={`${idPrefix}-name`} maxLength={30} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} className="min-h-10 rounded border px-2" />
      </label>
      <label className="grid gap-1" htmlFor={`${idPrefix}-desc`}>
        <span className="font-semibold">설명 (80자까지)</span>
        <input id={`${idPrefix}-desc`} maxLength={80} value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} className="min-h-10 rounded border px-2" />
      </label>
      <fieldset className="grid gap-1 sm:col-span-2">
        <legend className="font-semibold">업종 (1~3개)</legend>
        <div className="flex flex-wrap gap-2">
          {industries.map((i) => (
            <label key={i.id} className="flex min-h-10 items-center gap-1 rounded border bg-white px-2">
              <input type="checkbox" checked={value.industries.includes(i.id)} onChange={() => toggle(i.id)} />
              {i.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1" htmlFor={`${idPrefix}-moods`}>
        <span className="font-semibold">분위기 (쉼표로 5개까지)</span>
        <input id={`${idPrefix}-moods`} value={value.moods} onChange={(e) => onChange({ ...value, moods: e.target.value })} className="min-h-10 rounded border px-2" placeholder="깔끔, 고급" />
      </label>
      <label className="grid gap-1" htmlFor={`${idPrefix}-color`}>
        <span className="font-semibold">기본 색</span>
        <select id={`${idPrefix}-color`} value={value.default_color} onChange={(e) => onChange({ ...value, default_color: e.target.value })} className="min-h-10 rounded border px-2">
          <option value="">(원본 색 그대로)</option>
          {colors.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="flex min-h-10 items-center gap-2 sm:col-span-2">
        <input type="checkbox" checked={value.color_picker} onChange={(e) => onChange({ ...value, color_picker: e.target.checked })} />
        몰 운영사가 12색 중에서 색을 바꿀 수 있게 하기 (끄면 원본 색 그대로)
      </label>
    </div>
  );
}

export default function HqTemplatesAdmin({ items, stores, colors, industries }: Props) {
  const [filter, setFilter] = useState<HqStatus | "">("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string; notes?: string[] } | null>(null);
  const [pending, start] = useTransition();
  const confirm = useInlineConfirm();
  const shown = useMemo(() => (filter ? items.filter((i) => i.status === filter) : items), [items, filter]);

  // 새로 만들기
  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  const [key, setKey] = useState("");
  const [meta, setMeta] = useState<Meta>({ name: "", description: "", industries: [], moods: "", default_color: "", color_picker: true });

  const run = (fn: () => Promise<{ ok: boolean; error?: string; notes?: string[] }>, okText: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { kind: "ok", text: okText, notes: r.notes } : { kind: "error", text: r.error ?? "처리하지 못했습니다." });
    });

  const createCheck = readHqMeta(toPayload(meta));
  return (
    <div className="mt-4 grid gap-4">
      {msg && (
        <div role={msg.kind === "error" ? "alert" : "status"} className={`rounded border px-3 py-2 text-sm ${msg.kind === "error" ? "border-rose-300 bg-rose-50 text-rose-900" : "border-emerald-300 bg-emerald-50 text-emerald-900"}`} data-hq-msg>
          {msg.text}
          {msg.notes && msg.notes.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {msg.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
        </div>
      )}

      <section className="rounded-lg border bg-white p-4" aria-labelledby="hq-new" data-hq-new>
        <h2 id="hq-new" className="text-base font-bold">몰에서 새 템플릿 만들기</h2>
        <p className="mt-1 text-xs text-gray-600">내가 운영하는 몰의 <b>게시본</b>을 복사합니다. 그림·상품·카테고리·html·몰 이름과 연락처는 빠지고, 무엇을 뺐는지 아래에 보여 줍니다.</p>
        {stores.length === 0 ? (
          <p className="mt-3 rounded border border-dashed p-4 text-center text-sm text-gray-500">원본으로 쓸 수 있는 몰이 없습니다(내가 직원인 몰만 쓸 수 있습니다).</p>
        ) : (
          <div className="mt-3 grid gap-3">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <label className="grid gap-1" htmlFor="hq-store">
                <span className="font-semibold">원본 몰</span>
                <select id="hq-store" value={storeId} onChange={(e) => setStoreId(e.target.value)} className="min-h-10 rounded border px-2">
                  {stores.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.slug})</option>)}
                </select>
              </label>
              <label className="grid gap-1" htmlFor="hq-key">
                <span className="font-semibold">템플릿 key (영문 소문자·숫자·-)</span>
                <input id="hq-key" maxLength={40} value={key} onChange={(e) => setKey(e.target.value.toLowerCase())} className="min-h-10 rounded border px-2 font-mono" placeholder="spring-wholesale" />
              </label>
            </div>
            <MetaFields value={meta} onChange={setMeta} colors={colors} industries={industries} idPrefix="hq-new" />
            {!createCheck.ok && meta.name && <p className="text-xs text-rose-700">{createCheck.error}</p>}
            <div>
              <button type="button" disabled={pending || !createCheck.ok || !key} onClick={() => run(() => captureHqTemplateAction(storeId, key, toPayload(meta)), "작성 판을 만들었습니다. 아래 목록에서 검토를 요청하세요.")} className="min-h-10 rounded bg-gray-900 px-4 text-sm text-white disabled:opacity-50">
                {pending ? "처리 중…" : "작성 판 만들기"}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-lg border bg-white p-4" aria-labelledby="hq-list">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="hq-list" className="text-base font-bold">템플릿 목록 ({shown.length})</h2>
          <div role="group" aria-label="상태로 거르기" className="flex flex-wrap gap-1 text-xs">
            {(["", ...HQ_STATUSES] as const).map((s) => (
              <button key={s || "all"} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={`min-h-9 rounded border px-3 ${filter === s ? "bg-gray-900 text-white" : "bg-white"}`}>
                {s ? HQ_STATUS_LABEL[s].label : "전체"}
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="mt-3 rounded border border-dashed p-6 text-center text-sm text-gray-500" data-hq-empty>아직 템플릿이 없습니다.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {/* key에 revision을 넣어 내용 판이 바뀌면 행 상태(체크·반려 사유)를 새로 시작 — 예전 판 체크로 공개 0 */}
            {shown.map((it) => <Row key={`${it.id}:${it.revision}`} it={it} pending={pending} run={run} confirm={confirm} colors={colors} industries={industries} />)}
          </ul>
        )}
        {confirm.box}
      </section>
    </div>
  );
}

function Row({ it, pending, run, confirm, colors, industries }: { it: Item; pending: boolean; run: (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => void; confirm: ReturnType<typeof useInlineConfirm>; colors: Opt[]; industries: Props["industries"] }) {
  const st = HQ_STATUS_LABEL[it.status];
  const acts = actionsFor(it.status, { hasChecklist: it.hasChecklist, otherPublished: it.otherPublished });
  // 체크는 「어느 판을 보고 했는지」와 함께 — 판이 다르면 freshChecks가 비운다(행이 다시 쓰여도 이중 안전)
  const [checkState, setCheckState] = useState<CheckState | null>(null);
  const checks = freshChecks(checkState, it.revision).values;
  const setChecks = (values: Record<string, boolean>) => setCheckState({ revision: it.revision, values });
  const [reason, setReason] = useState("");
  const [edit, setEdit] = useState<Meta>({ name: it.name, description: it.description, industries: it.industries, moods: it.moods.join(", "), default_color: it.defaultColor ?? "", color_picker: it.colorPicker });
  const list = readChecklist(checks);
  const blocked = it.problems.length > 0;
  return (
    <li className="rounded border p-3" data-hq-row={it.id}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${st.className}`}>{st.label}</span>
        <b>{it.name}</b>
        <span className="font-mono text-xs text-gray-600">hq-{it.key} · {it.version}판 · 내용 {it.revision}회차</span>
        <span className="text-xs text-gray-600">{it.industries.map((i) => industries.find((x) => x.id === i)?.label ?? i).join("·")}</span>
        <span className="ml-auto text-xs text-gray-500">변경 {when(it.updatedAt)} · 공개 {when(it.publishedAt)}</span>
      </div>
      {it.rejectReason && it.status === "draft" && <p className="mt-1 text-xs text-rose-800">반려 사유: {it.rejectReason}</p>}
      <p className={`mt-1 text-xs ${blocked ? "text-rose-800" : "text-emerald-800"}`} data-hq-autocheck>
        자동 검사: {blocked ? `남은 몰 자료 ${it.problems.length}곳 — ${it.problems.slice(0, 3).join(", ")}${it.problems.length > 3 ? " …" : ""}` : "남은 몰 자료 없음"}
      </p>

      {acts.includes("save") && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-semibold">정보 고치기</summary>
          <div className="mt-2 grid gap-2">
            <MetaFields value={edit} onChange={setEdit} colors={colors} industries={industries} idPrefix={`hq-${it.id}`} />
            <div>
              <button type="button" disabled={pending} onClick={() => run(() => saveHqMetaAction(it.id, toPayload(edit)), "저장했습니다.")} className="min-h-10 rounded border bg-white px-3 text-sm">저장</button>
            </div>
          </div>
        </details>
      )}

      {it.status === "review" && (
        <fieldset className="mt-2 grid gap-1 rounded bg-gray-50 p-2 text-sm" data-hq-checklist>
          <legend className="text-xs font-semibold">공개 전 점검표 (내용 {it.revision}회차 기준, 5개 모두 체크해야 공개됩니다)</legend>
          {HQ_CHECKLIST.map((c) => (
            <label key={c.key} className="flex min-h-9 items-center gap-2">
              <input type="checkbox" checked={!!checks[c.key]} onChange={(e) => setChecks({ ...checks, [c.key]: e.target.checked })} />
              {c.label}
            </label>
          ))}
          <label className="mt-1 grid gap-1" htmlFor={`reason-${it.id}`}>
            <span className="text-xs">반려 사유 (반려할 때 필수, 200자까지)</span>
            <input id={`reason-${it.id}`} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-10 rounded border px-2" />
          </label>
        </fieldset>
      )}

      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {acts.includes("submit") && (
          <button type="button" disabled={pending || blocked} onClick={() => run(() => submitHqTemplateAction(it.id), "검토를 요청했습니다.")} className="min-h-10 rounded border bg-white px-3 disabled:opacity-50">검토 요청</button>
        )}
        {acts.includes("reject") && (
          <button type="button" disabled={pending || !reason.trim()} onClick={() => run(() => rejectHqTemplateAction(it.id, reason), "반려했습니다(작성 중으로 돌아감).")} className="min-h-10 rounded border bg-white px-3 disabled:opacity-50">반려</button>
        )}
        {acts.includes("publish") && (
          <button
            type="button"
            disabled={pending || !list.complete || blocked}
            onClick={() => confirm.ask(`「${it.name}」 ${it.version}판을 공개할까요? 모든 몰의 템플릿 갤러리에 보입니다.${it.otherPublished ? " 같은 템플릿의 이전 공개 판은 철회됩니다." : ""}`, () => run(() => publishHqTemplateAction(it.id, list.value, it.revision), "공개했습니다."))}
            className="min-h-10 rounded bg-emerald-700 px-3 text-white disabled:opacity-50"
          >
            공개
          </button>
        )}
        {acts.includes("withdraw") && (
          <button type="button" disabled={pending} onClick={() => confirm.ask(`「${it.name}」을(를) 철회할까요? 갤러리에서 바로 사라집니다(이미 적용한 몰은 그대로).`, () => run(() => withdrawHqTemplateAction(it.id), "철회했습니다."))} className="min-h-10 rounded border border-rose-300 bg-white px-3 text-rose-800">철회</button>
        )}
        {acts.includes("republish") && (
          <button type="button" disabled={pending} onClick={() => confirm.ask(`「${it.name}」 ${it.version}판을 다시 공개할까요?`, () => run(() => republishHqTemplateAction(it.id), "다시 공개했습니다."))} className="min-h-10 rounded border bg-white px-3">다시 공개</button>
        )}
        {acts.includes("newVersion") && (
          <button type="button" disabled={pending} onClick={() => run(() => newHqVersionAction(it.id), "다음 판(작성 중)을 만들었습니다.")} className="min-h-10 rounded border bg-white px-3">새 판 만들기</button>
        )}
      </div>
    </li>
  );
}
