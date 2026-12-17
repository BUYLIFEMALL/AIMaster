// 판 고정 NFC(유니코드 17.0.0 표). 런타임 String.prototype.normalize 를 쓰지 않는다 — Node 판(ICU 77/78)과 무관한 결과.
import { NFC_TABLE } from "./nfcTable.generated";

const CCC = new Map<number, number>(Object.entries(NFC_TABLE.ccc).map(([k, v]) => [Number(k), v]));
const DEC = new Map<number, number[]>(Object.entries(NFC_TABLE.dec).map(([k, v]) => [Number(k), v]));
const EXCL = new Set<number>(NFC_TABLE.excl);
const COMP = new Map<number, number>();
for (const [cp, d] of DEC) if (d.length === 2 && !EXCL.has(cp)) COMP.set(d[0] * 0x110000 + d[1], cp);
const SB = 0xac00, LB = 0x1100, VB = 0x1161, TB = 0x11a7, LC = 19, VC = 21, TC = 28, NC = VC * TC, SC = LC * NC;
const ccc = (c: number) => CCC.get(c) ?? 0;

function decompose(cp: number, out: number[]) {
  const s = cp - SB;
  if (s >= 0 && s < SC) {
    out.push(LB + Math.floor(s / NC), VB + Math.floor((s % NC) / TC));
    if (s % TC) out.push(TB + (s % TC));
    return;
  }
  const d = DEC.get(cp);
  if (d) for (const x of d) decompose(x, out);
  else out.push(cp);
}

export function pinnedNFC(str: string): string {
  const cps: number[] = [];
  for (const ch of str) decompose(ch.codePointAt(0)!, cps);
  for (let i = 1; i < cps.length; i++) {
    const c = ccc(cps[i]);
    if (!c) continue;
    let j = i;
    while (j > 0 && ccc(cps[j - 1]) > c) { [cps[j - 1], cps[j]] = [cps[j], cps[j - 1]]; j--; }
  }
  const out: number[] = [];
  let starter = -1, lastCcc = -1;
  for (const cp of cps) {
    const c = ccc(cp);
    if (starter >= 0 && (lastCcc === -1 || (lastCcc !== 0 && lastCcc < c))) {
      const st = out[starter];
      const l = st - LB, v = cp - VB, sIdx = st - SB, t = cp - TB;
      let comp: number | undefined;
      if (l >= 0 && l < LC && v >= 0 && v < VC) comp = SB + (l * VC + v) * TC;
      else if (sIdx >= 0 && sIdx < SC && sIdx % TC === 0 && t > 0 && t < TC) comp = st + t;
      else comp = COMP.get(st * 0x110000 + cp);
      if (comp !== undefined) { out[starter] = comp; continue; }
    }
    if (c === 0) { starter = out.length; lastCcc = -1; } else if (starter >= 0) lastCcc = c;
    out.push(cp);
  }
  return String.fromCodePoint(...out);
}
