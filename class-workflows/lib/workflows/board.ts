// © BUYLIFE. 사례 상세 화면을 «에디토리얼 보드»로 배치한다.
// 조각 100개의 글과 id는 그대로 두고 자리만 옮긴다: 흐름 → 체험 → (확인할 것 | 프롬프트) → 내 업무로 바꾸기 → 관련 사례.
// 모양이 예상과 다르면 원래 조각을 그대로 돌려준다(빈 화면 방지).

const MARK = {
  stage: '<section class="wf-stagebox"',
  flow: '<h2 class="wf-h2" id="wf-flow-h">',
  ban: '<div class="wf-flowban">',
  pat: '<h2 class="wf-h2" id="wf-pat-h">',
  base: '<h2 class="wf-h2" id="wf-base-h">',
  glow: '<section class="wf-glow"',
  where: '<details class="wf-fold"><summary>어디서 만들까요?',
  rel: '<h2 class="wf-h2">관련 사례</h2>',
  end: "</main>",
};

export function boardLayout(html: string): string {
  const open = '<main id="wf-main">';
  const a = html.indexOf(open) + open.length;
  const at = [MARK.stage, MARK.flow, MARK.ban, MARK.pat, MARK.base, MARK.glow, MARK.where, MARK.rel, MARK.end].map((m) => html.indexOf(m));
  const sorted = at.every((v, i) => v > (i ? at[i - 1] : a));
  if (!html.includes(open) || !sorted) return html;

  const [stage, flow, ban, pat, base, glow, where, rel, end] = at;
  const cut = (from: number, to: number) => html.slice(from, to).trim();

  // 흐름 첫 칸은 «들어오는 일», 마지막 칸은 «끝나는 일»이라고 알려 준다
  const steps = cut(flow, ban);
  const n = steps.split('<div class="st ').length - 1;
  let i = 0;
  const flowHtml = steps.replace(/<div class="st [^>]*>/g, (tag) => {
    i += 1;
    const where = i === 1 ? "시작" : i === n ? "마무리" : "처리";
    return `${tag}<span class="wb-at">${i}. ${where}</span>`;
  });

  return (
    html.slice(0, a) +
    `\n<div class="wb-head">${cut(a, stage)}</div>` +
    `\n<section class="wb-flow" aria-labelledby="wf-flow-h">${flowHtml}</section>\n` +
    cut(stage, flow) +
    `\n<div class="wb-two"><div class="wb-l"><section><h2 class="wf-h2">먼저 확인할 것</h2>${cut(ban, pat)}</section><section>${cut(pat, base)}</section></div>` +
    `<div class="wb-r">${cut(base, glow)}</div></div>\n` +
    cut(glow, where).replace("① 칸 적기", "1. 칸 적기").replace("② 바로 바뀌는", "2. 바로 바뀌는").replace("③ 복사", "3. 복사") +
    "\n" +
    cut(where, rel) +
    `\n<section class="wb-rel">${cut(rel, end)}</section>\n` +
    html.slice(end)
  );
}
