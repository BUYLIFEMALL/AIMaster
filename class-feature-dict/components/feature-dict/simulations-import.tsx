"use client";

import { useEffect, useState } from "react";
import { Check, X, RotateCcw, Download } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 업로드·가져오기·내보내기 묶음(F-033, 034, 036, 043, 044, 045, 046, 048) 전용 시뮬레이션.
 * 저작권 귀속: BUYLIFE.
 */

/** F-033 중단된 업로드 이어 올리기 — 받은 부분은 두고 남은 부분만. */
export function SimResumeUpload() {
  const [pct, setPct] = useState(0);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    if (pct >= 100) { setRunning(false); return; }
    const t = setTimeout(() => setPct((p) => Math.min(100, p + 10)), 400);
    return () => clearTimeout(t);
  }, [running, pct]);
  return (
    <Shell title="올리다가 끊어 보세요" hint="와이파이가 끊겨도 이미 올라간 부분은 남습니다. 이어 올리기를 누르면 남은 부분만 보냅니다.">
      <div className="h-3 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-gold/70 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-gray-400">
        수업영상.mp4 · {pct}% {pct === 100 ? "완료" : running ? "업로드 중" : pct > 0 ? "끊김 — 서버에 " + pct + "% 보관(3일간)" : ""}
      </p>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={running || pct >= 100} onClick={() => setRunning(true)}>{pct > 0 && pct < 100 ? "이어 올리기" : "올리기"}</Btn>
        <Btn disabled={!running} tone="no" onClick={() => setRunning(false)}>연결 끊기</Btn>
        <Btn onClick={() => { setRunning(false); setPct(0); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
    </Shell>
  );
}

/** F-034 여러 파일 묶음 내려받기 — 체크한 파일만, 최대 20개, 강좌명_날짜.zip. */
export function SimZipDownload() {
  const files = ["1주차 교재.pdf", "2주차 교재.pdf", "3주차 교재.pdf", "정답지.pdf"];
  const [sel, setSel] = useState<string[]>([]);
  const toggle = (f: string) => setSel(sel.includes(f) ? sel.filter((x) => x !== f) : [...sel, f]);
  return (
    <Shell title="필요한 교재만 체크해 보세요" hint="하나씩 받지 않고 고른 파일을 상자 하나로 받습니다. 한 번에 최대 20개입니다.">
      <ul className="space-y-1">
        {files.map((f) => (
          <li key={f}>
            <label className={`${row} cursor-pointer`}>
              <span>{f}</span>
              <input type="checkbox" checked={sel.includes(f)} onChange={() => toggle(f)} className="accent-yellow-500" />
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center gap-2">
        <Btn tone="ok" disabled={sel.length === 0} onClick={() => undefined}><Download size={12} /> {sel.length}개 내려받기</Btn>
        {sel.length > 0 && <span className="text-[11px] text-gray-400">엑셀기초_2026-03-04.zip</span>}
      </div>
    </Shell>
  );
}

/** F-036 문서 미리보기 — 내려받기 전에 첫 장만 본다. */
export function SimPreview() {
  const [page, setPage] = useState<number | null>(null);
  return (
    <Shell title="받기 전에 먼저 살펴보세요" hint="파일을 내려받지 않고 첫 장(또는 앞 3쪽)만 미리 봅니다. 무슨 내용인지 알고 나서 받으면 됩니다.">
      <div className={row}>
        <span>3월 교안.pdf · 24쪽</span>
        <Btn onClick={() => setPage(1)}>미리보기</Btn>
      </div>
      {page !== null && (
        <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.04] p-3 text-[11px] text-gray-300">
          <p className="mb-2 font-semibold text-gray-100">{page}쪽 / 3쪽까지 미리보기</p>
          <p>{["1장. 강의 개요와 목표", "수강 전 준비물 체크리스트", "주차별 진행 일정표"][page - 1]}</p>
          <div className="mt-2 flex gap-1.5">
            <Btn disabled={page <= 1} onClick={() => setPage(page - 1)}>이전</Btn>
            <Btn disabled={page >= 3} onClick={() => setPage(page + 1)}>다음</Btn>
            <Btn onClick={() => setPage(null)}>닫기</Btn>
          </div>
        </div>
      )}
    </Shell>
  );
}

const SAMPLE = [
  { no: 1, name: "김하늘", tel: "010-1111-2222" },
  { no: 2, name: "", tel: "010-3333-4444" },
  { no: 3, name: "이도윤", tel: "010-5555-6666" },
  { no: 4, name: "", tel: "" },
  { no: 5, name: "최민아", tel: "010-7777-8888" },
];

/** F-043 가져오기 사전 점검 + F-044 오류 행 내려받기 공용 로직. */
const reason = (r: (typeof SAMPLE)[number]) => (!r.name ? "이름 누락" : !r.tel ? "연락처 누락" : "");

/** F-043 가져오기 사전 점검 — 저장 전에 전체 검사, 예상 결과를 보여 준다. */
export function SimPreflight() {
  const [saved, setSaved] = useState(false);
  const bad = SAMPLE.filter((r) => reason(r));
  return (
    <Shell title="저장하기 전에 먼저 점검하세요" hint="올린 명단 전체를 먼저 검사해 몇 줄이 들어가고 몇 줄이 막히는지 보여 줍니다. 저장한 뒤에야 알게 되는 일이 없습니다.">
      <ul className="space-y-1">
        {SAMPLE.map((r) => (
          <li key={r.no} className={`${row} ${reason(r) ? "!border-red-400/40" : ""}`}>
            <span>{r.no}줄 · {r.name || "(빈칸)"} · {r.tel || "(빈칸)"}</span>
            {reason(r) ? <span className="text-red-300">{reason(r)}</span> : <Check size={12} className="text-emerald-400" />}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-gray-300">예상 결과: 등록 {SAMPLE.length - bad.length}건 · 건너뜀 {bad.length}건</p>
      <div className="mt-2 flex gap-1.5">
        <Btn tone="ok" disabled={saved} onClick={() => setSaved(true)}>정상 {SAMPLE.length - bad.length}건만 저장</Btn>
        <Btn onClick={() => setSaved(false)}><RotateCcw size={12} /> 처음</Btn>
      </div>
      {saved && <p className="mt-2 text-[11px] text-emerald-300">{SAMPLE.length - bad.length}건 저장됨. 오류 {bad.length}건은 저장하지 않았습니다.</p>}
    </Shell>
  );
}

/** F-044 오류 행 내려받기 — 실패한 줄만 사유와 함께. */
export function SimErrorRows() {
  const [dl, setDl] = useState(false);
  const bad = SAMPLE.filter((r) => reason(r));
  return (
    <Shell title="실패한 줄만 받아 보세요" hint="전체를 다시 열 필요 없이 실패한 줄만 원래 줄 번호와 짧은 사유를 붙여 파일로 받습니다.">
      <p className="mb-2 text-xs text-gray-300">5줄 중 {bad.length}줄 실패</p>
      <Btn onClick={() => setDl(true)}><Download size={12} /> 오류 행 내려받기</Btn>
      {dl && (
        <table className="mt-2 w-full text-[11px]">
          <thead><tr className="text-gray-400"><th className="text-left font-normal">줄 번호</th><th className="text-left font-normal">이름</th><th className="text-left font-normal">사유</th></tr></thead>
          <tbody>
            {bad.map((r) => <tr key={r.no} className="text-gray-100"><td>{r.no}</td><td>{r.name || "-"}</td><td className="text-red-300">{reason(r)}</td></tr>)}
          </tbody>
        </table>
      )}
    </Shell>
  );
}

/** F-045 Upsert — 회원번호가 같으면 갱신, 없으면 추가. */
export function SimUpsert() {
  const [db, setDb] = useState([
    { id: "00123", org: "영업부", tel: "010-1111-2222" },
    { id: "00124", org: "개발부", tel: "010-3333-4444" },
  ]);
  const upload = [
    { id: "00123", org: "마케팅부", tel: "010-1111-2222" },
    { id: "00125", org: "인사부", tel: "010-9999-0000" },
  ];
  const [done, setDone] = useState(false);
  const run = () => {
    const m = new Map(db.map((r) => [r.id, r]));
    upload.forEach((u) => m.set(u.id, u));
    setDb([...m.values()]);
    setDone(true);
  };
  return (
    <Shell title="최신 명단을 올려 보세요" hint="회원번호가 같으면 기존 회원을 고치고, 없으면 새로 추가합니다. 기존 회원이 한 명 더 생기지 않습니다.">
      <ul className="space-y-1">
        {db.map((r) => <li key={r.id} className={row}><span>{r.id} · {r.org}</span><span className="text-gray-400">{r.tel}</span></li>)}
      </ul>
      <div className="mt-2 flex items-center gap-1.5">
        <Btn tone="ok" disabled={done} onClick={run}>명단 2줄 올리기</Btn>
        <Btn onClick={() => { setDb([{ id: "00123", org: "영업부", tel: "010-1111-2222" }, { id: "00124", org: "개발부", tel: "010-3333-4444" }]); setDone(false); }}><RotateCcw size={12} /> 처음</Btn>
        {done && <span className={chip}>갱신 1 · 추가 1</span>}
      </div>
    </Shell>
  );
}

/** F-046 선택 자료 엑셀 내보내기 — 조건에 맞는 행과 고른 열만. */
export function SimExportSelect() {
  const rows = [
    { name: "김하늘", dept: "영업부", days: 18, no: "00123" },
    { name: "박서준", dept: "개발부", days: 20, no: "00124" },
    { name: "이도윤", dept: "영업부", days: 15, no: "00125" },
  ];
  const [onlySales, setOnlySales] = useState(true);
  const [withNo, setWithNo] = useState(false);
  const out = rows.filter((r) => !onlySales || r.dept === "영업부");
  return (
    <Shell title="내보낼 조건과 열을 골라 보세요" hint="지금 조건에 맞는 줄과 고른 열만 파일로 나갑니다. 회원번호처럼 필요 없는 열은 빼면 나가지 않습니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn active={onlySales} onClick={() => setOnlySales(!onlySales)}>부서 = 영업부</Btn>
        <Btn active={withNo} onClick={() => setWithNo(!withNo)}>회원번호 열 포함</Btn>
      </div>
      <table className="w-full text-[11px]">
        <thead><tr className="text-gray-400"><th className="text-left font-normal">이름</th><th className="text-left font-normal">출석 일수</th>{withNo && <th className="text-left font-normal">회원번호</th>}</tr></thead>
        <tbody>{out.map((r) => <tr key={r.name} className="text-gray-100"><td>{r.name}</td><td>{r.days}</td>{withNo && <td>{r.no}</td>}</tr>)}</tbody>
      </table>
      <p className="mt-2 text-[11px] text-gray-500">엑셀로 나가는 줄 {out.length}개 / 전체 {rows.length}개</p>
    </Shell>
  );
}

/** F-048 식별번호 문자 보존 — 숫자로 읽으면 앞자리 0이 사라진다. */
export function SimKeepZero() {
  const [asText, setAsText] = useState(false);
  const raw = "00123";
  return (
    <Shell title="가져오는 방식을 바꿔 보세요" hint="회원번호는 숫자가 아니라 이름표입니다. 숫자로 읽으면 00123이 123으로 바뀌어 다른 사람과 헷갈립니다.">
      <div className="mb-3 flex gap-1.5">
        <Btn active={!asText} onClick={() => setAsText(false)}>숫자로 읽기</Btn>
        <Btn active={asText} onClick={() => setAsText(true)}>문자로 읽기</Btn>
      </div>
      <div className={row}>
        <span>파일 속 회원번호 {raw}</span>
        {asText ? <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> {raw} 유지</span>
          : <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> {Number(raw)} 로 변함</span>}
      </div>
    </Shell>
  );
}
