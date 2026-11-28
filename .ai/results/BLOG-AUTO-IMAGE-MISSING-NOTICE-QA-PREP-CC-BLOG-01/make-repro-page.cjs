const fs = require('fs'), path = require('path')
const ts = require(process.env.TSPATH)
const [src, out] = process.argv.slice(2)
let code = fs.readFileSync(src, 'utf8')
const cut = code.indexOf('/**\n * 2026-11-22') >= 0 ? code.indexOf('/**\n * 2026-11-22') : code.indexOf('/**\r\n * 2026-11-22')
code = code.slice(0, cut).replace(/import \{ useEffect, useState \} from 'react'\r?\n/, '')
const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2020 } }).outputText
  .replace(/^"use strict";\s*/, '').replace(/Object\.defineProperty\(exports[^\n]*\n/, '').replace(/exports\.\w+ = [^\n]*\n/g, '').replace(/^exports\./gm, '')
const ok = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#9ad"/><text x="10" y="50">OK</text></svg>').toString('base64')
const HTML = `<p>캠핑 준비물 정리</p><img src="${ok}" alt="캠핑 의자"><img src="./missing-expired-30d.png" alt="텐트 설치"><img src="${ok}" alt="랜턴">`
const page = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>이미지 누락 안내 재현</title>
<style>body{font-family:sans-serif;margin:16px;max-width:720px}#notice{background:#fffbeb;border:1px solid #fcd34d;padding:8px;margin:8px 0}.post-content img{margin:4px;border:1px solid #ccc;min-width:40px;min-height:20px}#log{font:12px monospace;white-space:pre-wrap;background:#f4f4f4;padding:8px}</style></head><body>
<h1>이미지 누락 안내 재현(합성)</h1>
<p>ai-auto-blog HEAD utils/brokenImageWatch.ts의 watchBrokenImages를 그대로 변환해 넣었습니다. 정상 2장은 data URI, 가운데 1장은 없는 로컬 파일입니다. 네트워크 호출 없음.</p>
<p><button id="rerender">다른 상태 변경(본문 그대로)</button> <button id="refetch">재조회(새 본문 칸)</button> <button id="allok">정상 이미지만 있는 글로 바꾸기</button> 상태 변경 횟수: <span id="tick">0</span></p>
<div id="notice" role="status" aria-live="polite" hidden></div>
<div id="slot"></div><h2>기록</h2><div id="log"></div>
<script>
${js}
const HTML = ${JSON.stringify(HTML)}
const ALLOK = ${JSON.stringify(`<img src="${ok}" alt="새 사진">`)}
const notice = document.getElementById('notice'), slot = document.getElementById('slot'), log = document.getElementById('log')
let stop = null, gen = 0
const say = (m) => { log.textContent += new Date().toISOString().slice(11, 19) + ' ' + m + String.fromCharCode(10) }
function show(alts) { notice.hidden = alts.length === 0; notice.innerHTML = alts.length ? '<p>⚠️ ' + brokenImageNotice(alts.length) + '</p><p>불러오지 못한 이미지: ' + alts.join(', ') + '</p>' : ''; say('안내 갱신: ' + alts.length + '개 [' + alts.join(', ') + ']') }
// 훅(useBrokenImageWatch)과 같은 순서: 이전 감시 멈춤 → 안내 비움 → 새 칸에 다시 연결
function attach(html) { if (stop) { stop(); show([]) } slot.innerHTML = ''; const c = document.createElement('div'); c.className = 'post-content'; c.id = 'content-' + (++gen); c.innerHTML = html; slot.appendChild(c); stop = watchBrokenImages(c, show); say('본문 칸 ' + c.id + ' 연결') }
document.getElementById('rerender').onclick = () => { const t = document.getElementById('tick'); t.textContent = String(+t.textContent + 1); say('다른 상태 변경(본문 칸·이미지 그대로)') }
document.getElementById('refetch').onclick = () => attach(HTML)
document.getElementById('allok').onclick = () => attach(ALLOK)
attach(HTML)
</script></body></html>`
fs.writeFileSync(out, page)
console.log('written', out, page.length)
