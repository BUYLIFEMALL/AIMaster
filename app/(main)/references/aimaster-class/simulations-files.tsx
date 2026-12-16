"use client";

import { useState } from "react";
import { Check, X, RotateCcw, FileText, Image as ImageIcon } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 파일·문서·잔여 예약 묶음(F-031, 032, 035, 037, 040, 059, 067, 070) 전용 시뮬레이션.
 * 저작권 귀속: BUYLIFE.
 */

/** F-031 첨부파일 형식 검사 — PDF만 받는다. */
export function SimFileType() {
  const files = ["교안.pdf", "교안.hwp", "사진.jpg", "자료.zip"];
  const [pick, setPick] = useState(files[0]);
  const ext = pick.split(".").pop()!;
  const ok = ext === "pdf";
  return (
    <Shell title="올릴 파일을 골라 보세요" hint="교안 게시판은 PDF만 받습니다. 다른 종류는 저장 전에 안내 문구와 함께 돌려보냅니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {files.map((f) => <Btn key={f} active={pick === f} onClick={() => setPick(f)}>{f}</Btn>)}
      </div>
      <div className={row}>
        <span className="inline-flex items-center gap-1"><FileText size={12} /> {pick}</span>
        {ok ? <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> 접수</span>
          : <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> 반환</span>}
      </div>
      {!ok && <p className="mt-2 text-[11px] text-red-300">교안은 PDF만 받아요. 변환해서 다시 올려 주세요.</p>}
    </Shell>
  );
}

/** F-032 첨부 용량 제한 — 하나당 10MB, 한 번에 50MB. */
export function SimFileSize() {
  const [sizes, setSizes] = useState<number[]>([]);
  const add = (mb: number) => setSizes([...sizes, mb]);
  const total = sizes.reduce((a, b) => a + b, 0);
  // 앞에서 실제로 저장된 파일만 합계에 넣는다.
  const accepted: boolean[] = [];
  let run = 0;
  sizes.forEach((mb) => { const ok = mb <= 10 && run + mb <= 50; accepted.push(ok); if (ok) run += mb; });
  const rejected = (_mb: number, i: number) => !accepted[i];
  return (
    <Shell title="파일을 추가해 보세요" hint="파일 하나당 10MB, 한 번에 합계 50MB까지입니다. 넘으면 저장 전에 반환됩니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {[3, 8, 12, 25].map((mb) => <Btn key={mb} onClick={() => add(mb)}>+{mb}MB</Btn>)}
        <Btn onClick={() => setSizes([])}><RotateCcw size={12} /> 비우기</Btn>
      </div>
      <ul className="space-y-1">
        {sizes.map((mb, i) => (
          <li key={i} className={row}>
            <span>파일 {i + 1} · {mb}MB</span>
            {rejected(mb, i) ? <span className="text-red-300">{mb > 10 ? "한 개 한도 초과" : "합계 한도 초과"}</span> : <span className="text-emerald-400">저장</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-500">저장된 합계 {sizes.filter((m, i) => !rejected(m, i)).reduce((a, b) => a + b, 0)}MB / 50MB (시도한 합계 {total}MB)</p>
    </Shell>
  );
}

/** F-035 파일명 자동 정리 — 차수_강좌명_원래 이름, 겹치면 번호. */
export function SimFileRename() {
  const [lesson, setLesson] = useState("엑셀 기초");
  const [uploads, setUploads] = useState<string[]>([]);
  const make = () => {
    const base = `1차_${lesson}_교안`;
    const n = uploads.filter((u) => u.startsWith(base)).length;
    setUploads([...uploads, `${base}${n ? `_${n + 1}` : ""}.pdf`]);
  };
  return (
    <Shell title="같은 이름의 교안을 여러 번 올려 보세요" hint="모두 '교안.pdf'로 올라와도 규칙대로 이름이 바뀌고, 같은 이름이면 뒤에 번호가 붙어 덮어쓰지 않습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {["엑셀 기초", "AI 글쓰기"].map((l) => <Btn key={l} active={lesson === l} onClick={() => setLesson(l)}>{l}</Btn>)}
        <Btn onClick={make}>「교안.pdf」 올리기</Btn>
        <Btn onClick={() => setUploads([])}><RotateCcw size={12} /> 비우기</Btn>
      </div>
      <ul className="space-y-1">
        {uploads.map((u) => <li key={u} className={row}><span>{u}</span><span className={chip}>저장됨</span></li>)}
      </ul>
    </Shell>
  );
}

/** F-037 이미지 크기 최적화 — 비율 유지, 가로 최대 500px, 원본은 따로. */
export function SimImageResize() {
  const sizes = [
    { n: "원본 4000×3000", w: 4000, h: 3000 },
    { n: "원본 1200×1200", w: 1200, h: 1200 },
    { n: "원본 320×240", w: 320, h: 240 },
  ];
  const [i, setI] = useState(0);
  const s = sizes[i];
  const w = Math.min(500, s.w);
  const h = Math.round((s.h * w) / s.w);
  return (
    <Shell title="올린 사진을 골라 보세요" hint="가로가 500픽셀보다 크면 비율 그대로 줄인 사본을 만들고, 화면에는 사본만 씁니다. 원본은 따로 보관합니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {sizes.map((x, k) => <Btn key={x.n} active={i === k} onClick={() => setI(k)}>{x.n}</Btn>)}
      </div>
      <div className={row}>
        <span className="inline-flex items-center gap-1"><ImageIcon size={12} /> 화면용 사본</span>
        <span className="text-gold-light">{w}×{h}{s.w <= 500 ? " (이미 작아 그대로)" : ""}</span>
      </div>
      <p className="mt-2 text-[11px] text-gray-500">원본 {s.w}×{s.h} 은(는) 따로 보관됩니다.</p>
    </Shell>
  );
}

/** F-040 열람자 워터마크 — 받는 사람마다 다른 표시가 찍힌다. */
export function SimWatermark() {
  const people = [
    { n: "김하늘", o: "서울지부" },
    { n: "박서준", o: "부산지부" },
  ];
  const [i, setI] = useState(0);
  const p = people[i];
  return (
    <Shell title="받는 사람을 바꿔 보세요" hint="같은 교재라도 받는 사람 이름·소속·받은 날짜가 가운데 대각선으로 찍힙니다. 밖에서 돌아도 누구 것인지 알 수 있습니다.">
      <div className="mb-3 flex gap-1.5">
        {people.map((x, k) => <Btn key={x.n} active={i === k} onClick={() => setI(k)}>{x.n}</Btn>)}
      </div>
      <div className="relative h-28 overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
        <div className="space-y-1 p-3 text-[11px] text-gray-400">
          <p>1장. 강의 개요</p><p>본문 내용이 여기에 이어집니다.</p>
        </div>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="-rotate-12 whitespace-nowrap text-sm font-bold text-gold/40">{p.n} · {p.o} · 2026-03-04</span>
        </div>
      </div>
    </Shell>
  );
}

/** F-059 알림에서 해당 자료 열기 — 알림이 그 신청서 상세로 바로 간다. */
export function SimDeepLink() {
  const [open, setOpen] = useState<null | "ok" | "gone">(null);
  return (
    <Shell title="반려 알림을 눌러 보세요" hint="알림에 신청서 위치가 들어 있어 누르면 그 상세 화면이 바로 열립니다. 없어진 자료면 안내와 함께 목록으로 보냅니다.">
      <div className="space-y-1">
        <button type="button" onClick={() => setOpen("ok")} className={`${row} w-full text-left hover:border-gold/40`}>
          <span>신청서 #A-2041이 반려되었습니다</span><span className={chip}>열기</span>
        </button>
        <button type="button" onClick={() => setOpen("gone")} className={`${row} w-full text-left hover:border-gold/40`}>
          <span>신청서 #A-1999 처리 알림 (삭제됨)</span><span className={chip}>열기</span>
        </button>
      </div>
      {open === "ok" && <p className="mt-2 text-[11px] text-emerald-300">→ 신청서 #A-2041 상세 화면으로 이동했습니다.</p>}
      {open === "gone" && <p className="mt-2 text-[11px] text-amber-300">열 수 없어요. 목록으로 이동합니다.</p>}
    </Shell>
  );
}

/** F-067 예약 사이 준비 시간 — 상담 끝나고 15분은 다음 예약을 받지 않는다. */
export function SimBuffer() {
  const slots = ["10:00", "10:30", "10:45", "11:00"];
  const [useBuffer, setUseBuffer] = useState(true);
  // 기존 예약 10:00~10:30(30분 상담). 준비 15분이면 10:45부터.
  const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const free = (s: string) => minutes(s) >= minutes("10:30") + (useBuffer ? 15 : 0);
  return (
    <Shell title="다음 손님 시간을 골라 보세요" hint="10:00 상담이 10:30에 끝납니다. 준비 시간을 켜면 15분 동안 다음 예약을 받지 않아 정리할 틈이 생깁니다.">
      <div className="mb-2"><Btn active={useBuffer} onClick={() => setUseBuffer(!useBuffer)}>준비 15분 {useBuffer ? "켬" : "끔"}</Btn></div>
      <ul className="space-y-1">
        {slots.map((s) => {
          const ok = free(s) && s !== "10:00";
          return (
            <li key={s} className={row}>
              <span>{s}</span>
              {s === "10:00" ? <span className="text-gray-500">기존 상담</span>
                : ok ? <span className="text-emerald-400">예약 가능</span> : <span className="text-red-300">준비 시간 / 예약 불가</span>}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}

/** F-070 출석 확인 — 입장표 번호로 예약 명단에 바로 기록, 시작 후 20분까지 인정. */
export function SimAttendance() {
  const [elapsed, setElapsed] = useState(5);
  const [att, setAtt] = useState<Record<string, string>>({});
  const names: Record<string, string> = { "101": "김하늘", "102": "박서준", "103": "이도윤" };
  const [code, setCode] = useState("101");
  const check = () => setAtt({ ...att, [code]: elapsed <= 20 ? "출석" : "지각(미인정)" });
  return (
    <Shell title="입장표 번호를 입력해 보세요" hint="입력하면 예약 명단에 바로 출석이 기록됩니다. 시작 후 20분까지만 출석으로 인정합니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {Object.keys(names).map((c) => <Btn key={c} active={code === c} onClick={() => setCode(c)}>{c}번</Btn>)}
        {[5, 25].map((m) => <Btn key={m} active={elapsed === m} onClick={() => setElapsed(m)}>시작 후 {m}분</Btn>)}
        <Btn tone="ok" onClick={check}>확인</Btn>
        <Btn onClick={() => setAtt({})}><RotateCcw size={12} /> 비우기</Btn>
      </div>
      <ul className="space-y-1">
        {Object.entries(names).map(([c, n]) => (
          <li key={c} className={row}>
            <span>{c} · {n}</span>
            <span className={att[c] === "출석" ? "text-emerald-400" : att[c] ? "text-amber-300" : "text-gray-500"}>{att[c] ?? "미확인"}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-500">출석 {Object.values(att).filter((v) => v === "출석").length}명 / 예약 {Object.keys(names).length}명</p>
    </Shell>
  );
}
