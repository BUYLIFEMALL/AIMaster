// 내 PC 엔진 화면 조각 — 무료음악 /engine 화면(free-music-studio/src/components/engine/PcCheckPanel·StoragePanel·다운로드 센터 안내)의
// 구성을 그림용으로 옮긴 것(2026-11-25 주인님 지시: 「무료 이미지 자동화 프로그램에 맞게 기능 구현해서 넣어줘」).
// 값 계산은 src/lib/studio/engineView.ts(시험 대상), 이 파일은 그리기만 한다.
import type { ModelState } from "@/lib/studio/presets";
import { SPEED_ROWS, gb, needSpace, pcVerdict, recommended, recommendedRows, storageSummary, systemRows, type PcInfo, type RowState, type StorageGroup, type StorageRowState } from "@/lib/studio/engineView";

const card = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";

/** 「⚙️ 공통 — 엔진 설치·연결」 「🎨 그림용」 같은 묶음 머리 */
export function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2 border-b border-[var(--line)] pb-2 pt-3">
      <h2 className="text-lg font-extrabold">{title}</h2>
      <span className="text-xs text-[var(--muted)]">{sub}</span>
    </div>
  );
}

/** 「Windows의 PC 보호」 창 — 추가 정보 → 실행 두 단계를 그림으로 */
export function PcProtectionNotice() {
  return (
    <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
      <h2 className="text-sm font-bold text-amber-200">⚠️ 「Windows의 PC 보호」 창이 뜨면</h2>
      <p className="text-xs leading-relaxed">
        Windows가 처음 보는 설치 파일에 SmartScreen 경고를 표시할 수 있습니다. 이 페이지의 다운로드 센터에서 받은 파일임을 확인한 뒤, 창에 <b>[추가 정보]</b>와 <b>[실행]</b>이 표시되는 경우 아래 순서대로 진행하세요.
      </p>
      <ol className="grid gap-3 sm:grid-cols-2" aria-label="PC 보호 창 넘기는 순서">
        <li className="rounded-xl bg-[#0b5cad] p-4 text-white shadow">
          <p className="text-base font-bold">Windows의 PC 보호</p>
          <p className="mt-1 text-[11px] opacity-90">Microsoft Defender SmartScreen에서 인식할 수 없는 앱의 시작을 차단했습니다…</p>
          <span className="mt-2 inline-block rounded bg-amber-300 px-1.5 py-0.5 text-[11px] font-bold text-black underline">1단계 · 추가 정보</span>
          <div className="mt-4 flex justify-end">
            <span className="rounded border border-white/70 px-3 py-1 text-xs">실행 안 함</span>
          </div>
        </li>
        <li className="rounded-xl bg-[#0b5cad] p-4 text-white shadow">
          <p className="text-base font-bold">Windows의 PC 보호</p>
          <p className="mt-1 text-[11px] opacity-90">앱: AI-Free-Music-Engine-Setup.exe · 게시자: 알 수 없는 게시자</p>
          <div className="mt-4 flex justify-end gap-2">
            <span className="rounded bg-amber-300 px-3 py-1 text-xs font-bold text-black">2단계 · 실행</span>
            <span className="rounded border border-white/70 px-3 py-1 text-xs">실행 안 함</span>
          </div>
        </li>
      </ol>
      <p className="text-[11px] text-[var(--muted)]">그림 엔진은 AI 무료음악 자동화와 같은 설치 파일이라 파일 이름이 위와 같습니다.</p>
    </section>
  );
}

const ICON: Record<RowState, { mark: string; cls: string; label: string }> = {
  ok: { mark: "✓", cls: "border-emerald-400/60 text-emerald-300", label: "좋음" },
  check: { mark: "!", cls: "border-amber-400/70 text-amber-300", label: "확인할 점 있음" },
  unknown: { mark: "•", cls: "border-[var(--line)] text-[var(--muted)]", label: "확인 불가" },
};

/**
 * 이 PC에 맞는 추천 구성 + 시스템 정보·점검 표.
 * 모양은 무료음악 PcCheckPanel 그대로 — 판정 줄 → 남보라 추천 상자(제목·그래픽카드 줄·2칸 표·필요 공간 합계·안내문) → 하늘색 시스템 상자
 * (2026-11-28 주인님 「무료음악 자동화 페이지처럼」「포맷과 순서」).
 */
export function PcCheckView({ pc, models }: { pc: PcInfo; models: ModelState | null }) {
  const rec = recommended(models, pc);
  // 받아 둠·크기 모름·실제 크기를 구분(크기 모름을 「없음(받아 둠)」으로 보이지 않게, Mac 검수 msg_6a4f42bc9292)
  const space = needSpace(models, pc);
  const rows = systemRows(pc, space.kind === "known" ? space.bytes : undefined);
  const verdict = pcVerdict(rows);
  const head = {
    ok: { box: "border-emerald-500/30 bg-emerald-950/30", text: "text-emerald-300", title: "✅ 이 PC에서 그릴 수 있습니다" },
    check: { box: "border-amber-500/30 bg-amber-950/30", text: "text-amber-300", title: "⚠️ 그릴 수 있습니다(확인할 점이 있습니다)" },
    unknown: { box: "border-[var(--line)]", text: "text-[var(--muted)]", title: "• PC 정보를 다 읽지 못해 확인 불가입니다 — 엔진을 다시 켠 뒤 「PC 사양 검사」를 다시 눌러 주세요" },
  }[verdict];
  const short = space.short;
  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-4 ${head.box}`} role="status">
        <p className={`text-sm font-bold ${head.text}`}>{head.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          {[pc.gpu, pc.vram != null ? `그래픽 메모리 ${pc.vram}GB` : "", pc.ram != null ? `메모리 ${pc.ram}GB` : ""].filter(Boolean).join(" · ") || "PC 정보를 일부 읽지 못했습니다"}
        </p>
      </div>

      {/* 무료음악과 같은 남보라 추천 상자 */}
      <div className="rounded-xl border-2 border-indigo-400/60 bg-gradient-to-br from-indigo-900/70 via-indigo-950/80 to-violet-950/70 p-4 shadow-lg shadow-indigo-950/40">
        <p className="text-[11px] font-bold tracking-wide text-indigo-200">이 PC에 맞는 추천 구성</p>
        <p className="mt-1 text-sm font-bold text-white">✨ {rec ? `${rec.family} ${rec.variant.quant ?? ""}`.trim() : "엔진이 정함"}</p>
        <p className="mt-0.5 text-[11px] text-indigo-200/80">{[pc.gpu, pc.vram != null ? `그래픽 메모리 ${pc.vram}GB` : ""].filter(Boolean).join(" · ") || "그래픽카드 정보 없음"}</p>
        <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
          {recommendedRows(models, pc).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-indigo-300/20 pb-1.5">
              <dt className="text-indigo-200/80">{k}</dt>
              <dd className="text-right font-semibold text-white">{v}</dd>
            </div>
          ))}
        </dl>
        {/* 필요 공간 합계 — 무료음악처럼 받기 전에 모델 폴더 여유 공간과 견준다 */}
        <p className={`mt-3 rounded-lg px-3 py-2 text-[11px] font-semibold ${short ? "bg-rose-950/50 text-rose-200" : "bg-indigo-950/70 text-indigo-100"}`}>
          💾 필요 공간 합계 {space.text} · 여유 공간 {pc.free != null ? `${pc.free}GB` : "확인 불가"}
          {short ? " — 공간이 모자랍니다. 아래 「모델 폴더 옮기기」로 다른 드라이브를 고르거나 안 쓰는 모델을 지워 주세요." : ""}
        </p>
        {(pc.reason || models?.reason) && <p className="mt-3 text-[11px] text-indigo-200/80">엔진 판단: {pc.reason || models?.reason}</p>}
        <p className="mt-3 text-[11px] leading-relaxed text-indigo-200/70">
          엔진이 이 PC 그래픽카드와 메모리를 보고 고른 추천입니다. 모델은 첫 그림을 그릴 때 받고, 실제 속도와 화질은 받은 뒤 그려 봐야 알 수 있습니다.
        </p>
      </div>

      {/* 무료음악과 같은 하늘색 시스템 상자 */}
      <div className="space-y-2.5 rounded-2xl border-2 border-sky-400/50 bg-gradient-to-br from-sky-950/70 via-slate-950/80 to-cyan-950/60 p-4">
        <p className="text-xs font-bold text-sky-200">🖥️ 시스템 정보·점검</p>
        <ul className="grid rounded-xl border border-sky-500/25 bg-slate-950/40 sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.label} className="flex items-start gap-2.5 border-b border-sky-500/15 px-4 py-2.5 text-xs">
              <span aria-label={ICON[r.state].label} className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${ICON[r.state].cls}`}>
                {ICON[r.state].mark}
              </span>
              <span className="w-28 shrink-0 font-semibold text-sky-300/80">{r.label}</span>
              <span className="min-w-0 flex-1 break-all text-slate-200">
                {r.value}
                {r.note && <span className="mt-0.5 block text-[11px] text-slate-500">{r.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** 그림 모델 저장 공간 요약 — 받아 둔 모델(받을 때 크기 기준 어림)·여유 공간·지워서 돌려받을 수 있는 공간 */
export function StorageView({ pc, models, savesToOutput }: { pc: PcInfo | null; models: ModelState | null; savesToOutput: boolean }) {
  const st = storageSummary(models, pc);
  const cells: [string, string, string?][] = [
    ["받아 둔 그림 모델", !st.known ? "모델 목록 확인 전" : st.installedCount ? `${gb(st.installedBytes)} · ${st.installedCount}개` : "없음(0개)"],
    ["모델 폴더 남은 공간", st.free != null ? `${Math.round(st.free * 10) / 10}GB` : "「PC 사양 검사」 뒤 표시"],
    ["지워서 돌려받을 수 있는 공간", !st.known ? "모델 목록 확인 전" : st.removableBytes ? gb(st.removableBytes) : "없음", "text-emerald-300"],
  ];
  return (
    <div>
      <p className="font-bold">💾 그림 모델 저장 공간</p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        모델 파일을 보관하는 공간입니다. {savesToOutput ? "완성 이미지는 위 「그림 저장 폴더」에 저장됩니다." : "완성 이미지는 「작업 결과 갤러리」에서 저장하거나 내려받을 수 있습니다."} 쓰지 않는 모델은 위 목록에서 지워 공간을 확보할 수 있습니다.
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {cells.map(([k, v, cls]) => (
          <div key={k} className="rounded-xl border border-[var(--line)] p-3">
            <p className="text-[11px] text-[var(--muted)]">{k}</p>
            <p className={`mt-0.5 font-bold ${cls ?? ""}`}>{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 「그림 한 장 그리는 데 얼마나 걸리나요?」 — 실측한 것만 */
export function SpeedTable() {
  return (
    <section className={card}>
      <h2 className="text-base font-bold">⏱ 그림 한 장 그리는 데 얼마나 걸리나요?</h2>
      <table className="mt-3 w-full table-fixed break-words text-left text-xs leading-relaxed">
        <colgroup>
          <col className="w-[34%]" />
          <col className="w-[26%]" />
          <col className="w-[40%]" />
        </colgroup>
        <thead className="text-[var(--muted)]">
          <tr className="border-b border-[var(--line)]">
            <th scope="col" className="py-3 pr-2 align-top font-normal sm:pr-5">PC 종류</th>
            <th scope="col" className="py-3 pr-2 align-top font-normal sm:pr-5">동작 방식</th>
            <th scope="col" className="py-3 align-top font-normal">한 장 (1024×1024)</th>
          </tr>
        </thead>
        <tbody>
          {SPEED_ROWS.map((r) => (
            <tr key={r.pc} className="border-b border-[var(--line)]">
              <th scope="row" className="py-3 pr-2 align-top font-normal sm:pr-5">{r.pc}</th>
              <td className="py-3 pr-2 align-top sm:pr-5">{r.mode}</td>
              <td className={`py-3 align-top ${r.speed === "아직 측정 전" ? "text-[var(--muted)]" : "text-balance font-bold text-[var(--accent)]"}`}>{r.speed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">🛡 운영팀이 직접 잰 값입니다. RTX 5080은 모델마다 48장을 반복해 그린 가운데값, 내장 그래픽(Arc)은 모델마다 1장씩 한 번 잰 값이라 실제와 차이가 더 클 수 있습니다. 첫 그림은 모델을 받는 시간이 더해지고, 크기·화풍에 따라 조금 달라집니다. 측정하지 않은 PC는 「아직 측정 전」으로 둡니다.</p>
    </section>
  );
}

/**
 * 「사용하거나 사용할 수 있는 그림 모델」 표 — 무료음악 「모델 저장 공간」 표 모양(2026-11-25 주인님 캡처·지시).
 * 엔진(가족)별 머리 줄에 받아 둔 크기·개수, 줄마다 구성·설명·크기·상태·지우기. 지우기는 관리 기능 엔진에서 「지금 안 씀」만, 두 번 확인.
 */
export function ModelStorageTable(props: {
  groups: StorageGroup[];
  manage: boolean;
  busy: string;
  askId: string | null;
  onAsk: (id: string | null) => void;
  onDelete: (groupId: string, groupName: string, id: string) => void;
}) {
  const { groups, manage, busy, askId, onAsk, onDelete } = props;
  const badge: Record<StorageRowState, string> = {
    "in-use": "border-emerald-400/60 text-emerald-300",
    idle: "border-[var(--line)] text-[var(--muted)]",
    available: "border-sky-400/50 text-sky-300",
    unavailable: "border-red-400/40 text-red-300",
  };
  // 넓은 화면(sm 이상): 4칸 격자 · 좁은 화면(375px 등): 이름·설명이 한 줄 전체를 쓰고, 그 아래 줄에 크기·상태·지우기
  // — 긴 이름·확인 버튼·상태·용량이 서로 가리지 않게(Mac 검수 msg_ba6aa20ec3f2, Master msg_bc4e3fc1fd9a)
  const row = "flex flex-col gap-1.5 border-b border-[var(--line)] px-3 py-2 sm:grid sm:grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_6.5rem] sm:items-center sm:gap-2";
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--line)] text-xs" data-testid="model-storage-table">
      <div className="hidden grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_6.5rem] gap-2 border-b border-[var(--line)] px-3 py-2 text-[var(--muted)] sm:grid">
        <span>항목</span>
        <span className="text-right">크기</span>
        <span>상태</span>
        <span />
      </div>
      {groups.map((g) => (
        <div key={g.id}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--line)] bg-[var(--line)]/30 px-3 py-2 sm:grid sm:grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_6.5rem] sm:gap-2">
            <span className="min-w-0 break-words font-bold sm:truncate">🎨 {g.name}</span>
            <span className="font-bold sm:text-right">{g.installedCount ? gb(g.installedBytes) : "없음"}</span>
            <span className="text-[var(--muted)]">받아 둠 {g.installedCount}개</span>
            <span className="hidden sm:block" />
          </div>
          {g.rows.map((r) => (
            <div key={r.id} className={`${row} ${r.state === "unavailable" ? "opacity-60" : ""}`}>
              <span className="min-w-0">
                <span className="block break-words font-bold sm:truncate" title={r.title}>
                  {r.title}
                </span>
                <span className="block break-words text-[11px] text-[var(--muted)] sm:truncate" title={r.desc}>
                  {r.desc}
                </span>
              </span>
              {/* 좁은 화면에서는 이 세 칸이 한 줄(줄바꿈 허용)로 이름 아래에 */}
              <span className="flex flex-wrap items-center gap-2 sm:contents">
                <span className="font-bold sm:text-right">{r.bytes ? `약 ${gb(r.bytes)}` : "—"}</span>
                <span>
                  <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] ${badge[r.state]}`}>{r.stateLabel}</span>
                </span>
              <span className="ml-auto flex justify-end sm:ml-0">
                {manage &&
                  r.canDelete &&
                  (askId === r.id ? (
                    <span role="group" aria-label={`${r.title} 지우기 확인`} className="flex gap-1">
                      <button type="button" disabled={!!busy} onClick={() => onDelete(g.id, g.name, r.id)} className="whitespace-nowrap rounded-lg border border-red-500/60 px-2 py-1 text-red-200 disabled:opacity-40">
                        {busy === `delf:${g.id}` ? "지우는 중…" : "정말"}
                      </button>
                      <button type="button" autoFocus onClick={() => onAsk(null)} className="whitespace-nowrap rounded-lg border border-[var(--line)] px-2 py-1">
                        그만
                      </button>
                    </span>
                  ) : (
                    <button type="button" disabled={!!busy} onClick={() => onAsk(r.id)} className="whitespace-nowrap rounded-lg border border-red-500/50 px-2 py-1 text-red-200 disabled:opacity-40">
                      🗑 지우기
                    </button>
                  ))}
              </span>
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
