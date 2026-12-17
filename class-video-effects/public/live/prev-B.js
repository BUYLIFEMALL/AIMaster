// live/prev-B.js — 편집 효과 사전 «B 자막·타이포그래피» 라이브 견본 23가지
//   계약: live/README.md — export function register(P, H) → P[코드] = { L, still, init(stage, H) → (t) => {…} }
//   · 그림은 t(초)만으로 그린다(같은 t → 같은 그림). Math.random·시계로 그리지 않는다(B03 영상 재생 맞춤만 예외).
//   · 배경 사진·영상은 이 파일 기준 주소(../media/…)로 부른다 → 페이지 주소가 /edit 이든 /edit/ 이든 같은 파일.
//   · 움직임 줄이기 설정이면 사이트가 t = L/2 한 장만 그린다 → 모든 견본은 L/2 에 효과가 보이게 맞췄다.
//   · 정지 화면: 터미널 농장(대표 혼자) — dji 15.0초(원본이 거울로 저장돼 좌우를 뒤집음) · insta 31.9초(A)·37.3초(B)
//     유럽 = 대표 채널(@workai_lab) 4편, 장면 창고(S###) 안전 자르기 창 · 효과음 없음(자막 견본 규칙).
//   · 유럽 셀카 좌우(10/10 글자 인식 ocr.swift + 눈 확인): 뮌헨 S039(«Deutsches Museum»)·트레비소 S008(셔츠 «I get Courage When»)은
//     거울로 저장 → 뒤집음 / 피렌체·시에나 영상 S053(«BRASSERIE BAR AL MANGIA»)·S046(주차 표지)·S041(«PALAZZO»·«RISTORANTE»)은
//     원본이 바로 읽힘 → 그대로 / 사람 없는 풍경 S001(곤돌라)·S024(가게 안 벽)는 그대로.
//   · 만든 곳: ~/Documents/편집효과사전/견본/_work/B/ (prev-B.src.js + B25 글자 윤곽 b25.json)

export const FONTS = [
  { family: 'EditB-BHS', src: 'fonts/edit-B-bhs.woff', weight: '400' },   // 블랙한산스(OFL) — «피렌체 VS 시에나·게임 아님 주의!!·SIENA» 글자만
  { family: 'EditB-Jua', src: 'fonts/edit-B-jua.woff', weight: '400' },   // 주아(OFL) — «무료 공개!·제 에이전트예요!» 글자만
  { family: 'EditB-Serif', src: 'fonts/edit-B-nmj.woff', weight: '400' }, // 나눔명조 ExtraBold(OFL·예약 이름이라 글꼴 속 이름을 바꿈) — «피렌체와 시에나»만
];

const D = '20261010';
const MEDIA = (f) => new URL(`../media/${f}`, import.meta.url).href;
const IMG = {
  talk: `still_B_talk_${D}.jpg`, frontA: `still_B_frontA_${D}.jpg`, frontB: `still_B_frontB_${D}.jpg`,
  siena: `still_B_siena_${D}.jpg`, munich: `still_B_munich_${D}.jpg`, venice: `still_B_venice_${D}.jpg`,
  porta: `still_B_porta_${D}.jpg`, florence: `still_B_florence_${D}.jpg`, nuremberg: `still_B_nuremberg_${D}.jpg`,
  tiramisu: `still_B_tiramisu_${D}.jpg`, phone: `B26_phone_${D}.jpg`,
};
const STILL = (k) => `media/${IMG[k]}`;
const YEL = '#FFD400', RED = '#E8442E', INK = '#16130E', PAPER = '#F4F1EA', HL = '#FFE14D';

// ---------- 작은 도구 ----------
function base(stage, H, key) {
  const root = H.el('div', { style: `position:absolute;inset:0;overflow:hidden;font-family:${H.FONT};font-weight:500;color:#fff;line-height:1.15;word-break:keep-all;letter-spacing:0;text-align:left;-webkit-font-smoothing:antialiased` }, stage);
  const img = key ? photo(root, H, key) : null;
  return { root, img };
}
function photo(parent, H, key, extra = '') {
  return H.el('img', { src: MEDIA(IMG[key]), alt: '', decoding: 'async', draggable: 'false', style: `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;${extra}` }, parent);
}
const div = (H, parent, css, txt) => H.el('div', { style: `position:absolute;${css}`, text: txt }, parent);
// 나타남(a→b)·사라짐(c→d) — 0~1
const fio = (H, t, a, b, c, d) => (c == null ? H.ease.inOut(H.win(t, a, b)) : Math.min(H.ease.inOut(H.win(t, a, b)), 1 - H.ease.inOut(H.win(t, c, d))));
const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// B04·B06 와 같은 대표 실제 말 시각(T1 클립 기준 = dji − 13.60초). 소리 세기 곡선 + whisper DTW 로 잼(10/10).
const WORDS = [['여러분', 1.04], ['게임', 1.32], ['유튜브', 1.59], ['아닙니다', 1.97], ['어디', 2.38], ['나가지', 2.56], ['마세요', 2.94]];
const SPEECH_END = 3.32;

// B25 «티라미수» 붓글씨 윤곽 — 나눔손글씨 붓(OFL)에서 fontTools 로 뽑은 모양(글꼴 파일은 올리지 않음). 좌표: 1000 단위, y 아래로.
const B25 = [{"ch":"티","p":["M292 294Q285 296 263 297.5Q241 299 212 300Q183 301 151 301Q119 301 91 300.5Q63 300 43.5 298.5Q24 297 20 294Q23 288 27.5 285Q32 282 37 278Q40 276 43.5 273Q47 270 51 269Q68 265 87 264.5Q106 264 122 263Q145 262 174.5 264.5Q204 267 230 271.5Q256 276 274 282Q292 288 292 294Z","M523 124Q523 247 520 389Q512 444 510.5 522.5Q509 601 513 685Q513 687 511.5 691.5Q510 696 507 696L500 680Q498 673 493.5 669Q489 665 487 658Q470 598 461.5 527Q453 456 450.5 384Q448 312 451.5 244.5Q455 177 462 124Q462 117 465.5 107.5Q469 98 474 95Q477 93 482.5 95Q488 97 490 98L506 110Q511 114 517.5 116.5Q524 119 523 124Z","M267 417Q276 422 287 428Q298 434 309 437Q313 438 317.5 440.5Q322 443 322 445Q322 447 318.5 448Q315 449 315 451Q310 455 307 462.5Q304 470 296 472Q282 474 261.5 476Q241 478 218 479.5Q195 481 171 482Q147 483 125 483Q125 515 128 545Q131 575 139 607Q171 594 205 576Q239 558 273 538Q307 518 340 496Q373 474 403 453Q402 454 397.5 459.5Q393 465 387.5 471Q382 477 377.5 482.5Q373 488 372 489Q367 496 364.5 500Q362 504 360 507Q358 510 355 513.5Q352 517 347 523Q302 571 249 606Q196 641 139 662Q134 663 132 660Q130 657 126 653Q121 649 115.5 645Q110 641 107 635Q105 631 103.5 627.5Q102 624 100 620Q92 591 89 555.5Q86 520 86 483Q75 482 67 482Q59 482 54 480Q48 479 46.5 469.5Q45 460 45 455Q45 454 43.5 453Q42 452 41.5 450.5Q41 449 43.5 446Q46 443 54 437Q64 428 88 422Q90 390 94 362Q98 334 105 311Q110 311 115 314Q118 316 120.5 320Q123 324 125 327Q128 331 129.5 333Q131 335 131 338Q129 359 128 377.5Q127 396 126 414Q158 409 195.5 409Q233 409 267 417Z"]},{"ch":"라","p":["M701 646Q728 631 757.5 614.5Q787 598 815.5 583Q844 568 870 556Q896 544 915 538Q926 535 937.5 529.5Q949 524 954 527Q931 547 901 568.5Q871 590 839 611Q807 632 774.5 650.5Q742 669 715 682Q698 690 692 693Q686 696 678 693Q670 689 667 682Q664 675 666 658Q680 598 699 547.5Q718 497 746 443Q723 448 700.5 457Q678 466 651 475Q649 476 645 478.5Q641 481 638 479Q633 476 628.5 468.5Q624 461 619 458Q616 452 615 442.5Q614 433 616 428Q619 421 620.5 420.5Q622 420 624 415Q625 412 631 411.5Q637 411 640 409Q665 389 686 366Q707 343 722.5 321.5Q738 300 748.5 282Q759 264 764 252Q765 248 754 246Q743 244 732 244Q722 244 710 245.5Q698 247 686 249Q671 252 657.5 257Q644 262 639 268Q639 271 645.5 274.5Q652 278 655 280Q645 286 629 284Q621 283 614.5 278.5Q608 274 602 269Q597 266 593.5 264.5Q590 263 590 259Q589 237 612 218Q627 206 652 196.5Q677 187 704 182Q731 177 756.5 176.5Q782 176 799 182Q813 187 819 196Q820 198 822.5 203Q825 208 827.5 214Q830 220 832 225Q834 230 834 233Q836 241 832 248Q828 255 826 263Q823 275 813.5 289.5Q804 304 790.5 320.5Q777 337 760.5 354Q744 371 727 387Q746 379 768.5 375Q791 371 808 372Q814 371 819.5 374.5Q825 378 829 383Q833 388 834.5 394.5Q836 401 833 406L824 421Q819 426 813.5 429.5Q808 433 806 437Q793 461 782.5 480.5Q772 500 760.5 522.5Q749 545 735 574Q721 603 701 646Z","M1074 603Q1074 610 1068.5 612Q1063 614 1061 622Q1059 627 1056.5 635Q1054 643 1049 644Q1045 645 1042 638Q1027 595 1020.5 531.5Q1014 468 1012.5 402Q1011 336 1013.5 276.5Q1016 217 1019 182Q1020 172 1027.5 167Q1035 162 1038 161Q1049 156 1052.5 152.5Q1056 149 1058 151Q1062 154 1062.5 160Q1063 166 1065 169Q1070 223 1073.5 280Q1077 337 1078 395Q1102 378 1131 367.5Q1160 357 1189 351.5Q1218 346 1244.5 344.5Q1271 343 1290 343Q1286 353 1280 362.5Q1274 372 1270 374Q1255 379 1232 385.5Q1209 392 1183 400.5Q1157 409 1130 421Q1103 433 1079 449Q1079 489 1077.5 527.5Q1076 566 1074 603Z"]},{"ch":"미","p":["M1785 212Q1787 235 1787.5 270.5Q1788 306 1787.5 347.5Q1787 389 1785.5 433.5Q1784 478 1782 517.5Q1780 557 1777 589.5Q1774 622 1771 639Q1769 635 1767.5 631Q1766 627 1764 620Q1761 611 1758 597Q1755 583 1750 571Q1740 511 1736 415Q1732 319 1734 194Q1740 160 1749 161Q1751 162 1752 165Q1753 168 1755 170Q1760 176 1766 184.5Q1772 193 1777 201Q1780 206 1782 208Q1784 210 1785 212Z","M1521 295Q1529 303 1534 312.5Q1539 322 1543 331Q1546 338 1543.5 348.5Q1541 359 1541 367Q1541 375 1534 397Q1527 419 1517 446L1497 499Q1486 525 1482 541Q1497 531 1523 512Q1549 493 1577.5 470Q1606 447 1633 422.5Q1660 398 1677 378L1691 364Q1691 366 1689.5 370.5Q1688 375 1686.5 381Q1685 387 1684 392Q1683 397 1683 399Q1682 406 1681 416Q1680 426 1677 434Q1659 469 1625.5 506Q1592 543 1557 574Q1522 605 1493 627Q1464 649 1455 655L1439 666Q1437 668 1434.5 665Q1432 662 1429.5 657Q1427 652 1425 647Q1423 642 1422 639Q1420 634 1421.5 627.5Q1423 621 1425 610Q1427 602 1425.5 594.5Q1424 587 1426 579Q1439 518 1454.5 455.5Q1470 393 1486 332Q1482 332 1473 334.5Q1464 337 1453.5 341Q1443 345 1432 349Q1421 353 1414 356Q1409 358 1404.5 356.5Q1400 355 1396 355Q1390 355 1382 353H1379L1378 352Q1376 387 1374 422.5Q1372 458 1370 488.5Q1368 519 1366 543.5Q1364 568 1363 581Q1358 576 1357.5 571.5Q1357 567 1355 562Q1351 553 1348 544Q1345 535 1344 526Q1342 511 1339.5 476.5Q1337 442 1337.5 399Q1338 356 1343.5 311.5Q1349 267 1363 231Q1366 225 1369 225Q1372 225 1373.5 236Q1375 247 1377 258Q1378 263 1379.5 263Q1381 263 1381 268V283Q1381 293 1380 298Q1405 287 1427 280.5Q1449 274 1468 274Q1501 274 1521 295Z"]},{"ch":"수","p":["M1950 359Q1949 361 1951 361.5Q1953 362 1955.5 362Q1958 362 1959.5 362.5Q1961 363 1959 366Q1951 377 1937 389.5Q1923 402 1915 406Q1917 315 1948 237Q1979 159 2036 101Q2038 99 2046 98.5Q2054 98 2057 97Q2062 96 2064.5 93.5Q2067 91 2075 91Q2085 91 2099 93.5Q2113 96 2111 107Q2087 140 2065.5 170Q2044 200 2024.5 230Q2005 260 1986.5 291.5Q1968 323 1950 359Z","M2035 279Q2039 274 2045.5 268.5Q2052 263 2059 261Q2076 258 2095 255.5Q2114 253 2134 255Q2182 259 2227 270.5Q2272 282 2307 302Q2310 304 2310 307Q2310 310 2311 315Q2312 320 2313.5 322.5Q2315 325 2313 327Q2253 311 2192.5 300Q2132 289 2065 281Z","M2165 814Q2160 809 2158 801.5Q2156 794 2152 785Q2150 779 2149 769Q2148 759 2146 752Q2144 745 2141.5 743Q2139 741 2138 736Q2138 719 2139.5 697.5Q2141 676 2143.5 653Q2146 630 2149 608Q2152 586 2155 568Q2117 573 2079.5 577Q2042 581 2007 583Q1972 585 1941.5 585Q1911 585 1887 582Q1882 581 1882 578Q1882 575 1878 574Q1860 568 1860 561Q1860 558 1858.5 553.5Q1857 549 1865 547Q1937 529 2000 517Q2063 505 2120.5 498Q2178 491 2231.5 488Q2285 485 2338 485Q2351 485 2366.5 486Q2382 487 2390 491Q2396 493 2399 493.5Q2402 494 2400 498Q2398 504 2391 510.5Q2384 517 2366 524Q2360 526 2353 531Q2346 536 2337 538Q2307 544 2268.5 550.5Q2230 557 2185 563Q2191 615 2189.5 675Q2188 735 2165 814Z"]}];

let uid = 0;

export function register(P, H) {
  const { clamp, lerp, ease, win } = H;

  // ───────── B03 오픈 캡션 / 클로즈드 캡션 — 영상 2개(B01 박힌 자막 · T1 + 자막 파일 VTT) + CC 단추 ─────────
  P.B03 = {
    L: 8.4, still: `media/src_B_T1_${D}.jpg`,
    init(stage) {
      const { root } = base(stage, H);
      root.style.background = '#000';
      H.el('style', { text: '.b03cc::cue{font-family:Pretendard,"Apple SD Gothic Neo",sans-serif;font-weight:700;font-size:125%;color:#fff;background:rgba(0,0,0,.62)}' }, root);
      const vcss = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;';
      const mk = (src, poster) => {
        const v = H.el('video', { src: MEDIA(src), poster: MEDIA(poster), preload: 'auto', playsinline: true, muted: true, disablepictureinpicture: true, disableremoteplayback: true, style: vcss }, root);
        v.muted = true; v.defaultMuted = true; v.playsInline = true; return v;
      };
      const vA = mk(`B01_after_${D}.mp4`, `B01_after_${D}.jpg`);        // ① 오픈 캡션 = 자막이 그림에 박힌 영상
      const vB = mk(`src_B_T1_${D}.mp4`, `src_B_T1_${D}.jpg`);          // ② 클로즈드 캡션 = 원본 + 자막 파일
      vB.className = 'b03cc';
      const trEl = H.el('track', { kind: 'captions', srclang: 'ko', label: '한국어', src: MEDIA(`B03_ko_${D}.vtt`), default: true }, vB);
      let fb = null;                                                    // 자막 파일을 못 읽으면 같은 글을 브라우저 자막 트랙으로 직접 넣음
      const fallback = () => {
        if (fb) return fb;
        try {
          fb = vB.addTextTrack('captions', '한국어', 'ko');
          const C = window.VTTCue;
          if (C) { for (const [a, b, x] of [[1.0, 2.36, '여러분, 게임 유튜브 아닙니다'], [2.38, 3.6, '어디 나가지 마세요']]) { const q = new C(a, b, x); q.snapToLines = false; q.line = 86; fb.addCue(q); } }
        } catch (e) { fb = null; }
        return fb;
      };
      trEl.addEventListener('error', () => { try { trEl.track.mode = 'disabled'; } catch (e) { /* 무시 */ } fallback(); });
      const track = () => (trEl.readyState === 3 ? fallback() : trEl.track);

      // 이름표·CC 단추: 모서리에서 조금 띄움(10/10 점검 — 왼쪽 위 «✨ 라이브» 꼬리표 자리) · 더 내리면 대표 머리 위를 덮어 위쪽 줄은 그대로
      const lab = (txt) => div(H, root, `left:4.2cqw;top:3.6cqw;padding:.7cqw 1.4cqw;border-radius:.8cqw;background:rgba(16,16,22,.8);font-weight:800;font-size:3cqw;white-space:nowrap;opacity:0`, txt);
      const labA = lab('① 오픈 캡션 — 영상에 박힌 자막');
      const labB = lab('② 클로즈드 캡션 — 자막 파일을 CC로 켜고 끔');
      const cc = div(H, root, 'right:4.2cqw;top:3.6cqw;width:7.4cqw;height:4.6cqw;border-radius:.9cqw;border:.32cqw solid #fff;display:grid;place-items:center;font-weight:900;font-size:2.8cqw;letter-spacing:.05em;box-shadow:0 .3cqw 1cqw rgba(0,0,0,.4)', 'CC');
      const ripple = div(H, root, 'right:4.2cqw;top:3.6cqw;width:7.4cqw;height:4.6cqw;border-radius:50%;background:rgba(255,255,255,.55);opacity:0;pointer-events:none');
      const toast = div(H, root, 'left:50%;top:15cqw;transform:translateX(-50%);padding:1cqw 2.4cqw;border-radius:99px;background:rgba(16,16,22,.88);font-weight:800;font-size:3.2cqw;white-space:nowrap;opacity:0', '');
      const ptr = div(H, root, 'left:0;top:0;width:3.2cqw;height:3.2cqw;margin:-1.6cqw 0 0 -1.6cqw;border-radius:50%;background:rgba(255,255,255,.92);border:.35cqw solid #16130E;box-shadow:0 .4cqw 1cqw rgba(0,0,0,.45);opacity:0');
      const CCX = 100 - 4.2 - 3.7, CCY = (3.6 + 2.3) / 0.5625;   // CC 단추 가운데(가로 %, 세로 %)
      const TAPS = [3.05, 6.4, 7.45];

      let last = -1e9, wd = 0;
      const halt = () => { vA.pause(); vB.pause(); };
      return (t) => {
        const now = performance.now(); const cont = now - last < 250; last = now;
        clearTimeout(wd); wd = setTimeout(halt, 300);                  // 사이트가 멈추면(그리기 끊김) 영상도 멈춤
        const segB = t >= 4.7, segA = !segB;
        const act = segB ? vB : vA, oth = segB ? vA : vB;
        const vt = segB ? t - 4.7 : Math.max(0, t - 1.0);
        vA.style.opacity = segA ? '1' : '0'; vB.style.opacity = segB ? '1' : '0';
        if (!oth.paused) oth.pause();
        const run = cont && t >= 1.0;
        const diff = Math.abs((act.currentTime || 0) - vt);
        if ((run && diff > 0.3) || (!run && diff > 0.04)) { try { act.currentTime = vt; } catch (e) { /* 아직 못 읽음 */ } }
        if (run) { if (act.paused) { const p = act.play(); if (p && p.catch) p.catch(() => {}); } } else if (!act.paused) act.pause();
        // CC: ② 구간에서 6.4초에 끄고 7.45초에 다시 켬
        const ccOn = segB && !(t >= 6.4 && t < 7.45);
        const tr = track(); if (tr) { const m = ccOn ? 'showing' : 'hidden'; if (tr.mode !== m) tr.mode = m; }
        cc.style.background = ccOn ? '#fff' : 'rgba(0,0,0,.35)';
        cc.style.color = ccOn ? '#111' : '#fff';
        const sh = (t >= 3.05 && t < 3.4) ? Math.sin((t - 3.05) * 60) * 0.8 * (1 - win(t, 3.05, 3.4)) : 0;
        cc.style.transform = `translateX(${sh}cqw)`;
        labA.style.opacity = fio(H, t, 0.2, 0.5, 4.55, 4.7); labA.style.transform = `translateX(${(1 - ease.out(win(t, 0.2, 0.5))) * -4}cqw)`;
        labB.style.opacity = fio(H, t, 4.7, 5.0, 8.2, 8.4); labB.style.transform = `translateX(${(1 - ease.out(win(t, 4.7, 5.0))) * -4}cqw)`;
        // 누르는 손가락(점): ① 2.6→3.05 탭 · ② 5.9→6.4 탭, 7.45 다시 탭
        let px = 70, py = 70, po = 0, ps = 1;
        if (t >= 2.5 && t < 3.7) { const k = ease.inOut(win(t, 2.6, 3.0)); px = lerp(72, CCX, k); py = lerp(64, CCY, k); po = fio(H, t, 2.5, 2.65, 3.45, 3.7); }
        else if (t >= 5.8 && t < 8.1) { const k = ease.inOut(win(t, 5.9, 6.35)); px = lerp(72, CCX, k); py = lerp(64, CCY, k); po = fio(H, t, 5.8, 5.95, 7.85, 8.1); }
        for (const tp of TAPS) if (t >= tp - 0.05 && t < tp + 0.07) ps = 0.82;
        ptr.style.left = px + '%'; ptr.style.top = py + '%'; ptr.style.opacity = po; ptr.style.transform = `scale(${ps})`;
        let ro = 0, rs = 1;
        for (const tp of TAPS) if (t >= tp && t < tp + 0.35) { const k = win(t, tp, tp + 0.35); ro = 0.6 * (1 - k); rs = 1 + 1.4 * k; }
        ripple.style.opacity = ro; ripple.style.transform = `scale(${rs})`;
        let msg = '', mo = 0;
        if (t >= 3.1 && t < 4.5) { msg = '박힌 자막은 끌 수 없어요'; mo = fio(H, t, 3.1, 3.25, 4.25, 4.5); }
        else if (t >= 6.45 && t < 7.35) { msg = 'CC 끔 → 자막만 숨겨져요'; mo = fio(H, t, 6.45, 6.6, 7.2, 7.35); }
        else if (t >= 7.5 && t < 8.35) { msg = 'CC 켬 → 자막이 다시 나와요'; mo = fio(H, t, 7.5, 7.65, 8.15, 8.35); }
        if (toast.textContent !== msg) toast.textContent = msg;
        toast.style.opacity = mo;
      };
    },
  };

  // ───────── B04 애니메이티드 캡션 — 2~3단어씩 아래에서 올라오고, 지금 말하는 단어만 노랗게 커짐 ─────────
  P.B04 = {
    L: 4.2, still: STILL('talk'),
    init(stage) {
      const { root } = base(stage, H, 'talk');
      const groups = [[0, 1], [2, 3], [4, 5, 6]].map((ids) => {
        const g = div(H, root, 'left:0;right:0;bottom:5.4cqw;text-align:center;font-weight:900;font-size:5.4cqw;white-space:nowrap;opacity:0');
        const ws = ids.map((i) => H.el('span', { text: WORDS[i][0], style: `display:inline-block;margin:0 .16em;transform-origin:50% 100%;-webkit-text-stroke:.5cqw #111;paint-order:stroke fill;text-shadow:0 .3cqw .8cqw rgba(0,0,0,.45)` }, g));
        return { g, ids, ws, a: WORDS[ids[0]][1] - 0.04 };
      });
      groups.forEach((G, gi) => { G.b = gi < groups.length - 1 ? groups[gi + 1].a : 99; });
      return (t) => {
        for (const G of groups) {
          const inK = ease.out(win(t, G.a, G.a + 0.15));
          const outK = win(t, G.b, G.b + 0.1);
          G.g.style.opacity = t < G.a ? 0 : inK * (1 - outK);
          G.g.style.transform = `translateY(${(1 - inK) * 1.2}cqw)`;
          G.ids.forEach((wi, k) => {
            const s = WORDS[wi][1], e = wi + 1 < WORDS.length ? WORDS[wi + 1][1] : SPEECH_END;
            const on = t >= s && t < e;
            const up = on ? ease.out(win(t, s, s + 0.08)) : (t >= e ? 1 - ease.out(win(t, e, e + 0.08)) : 0);
            const w = G.ws[k];
            w.style.color = on ? HL : '#fff';
            w.style.transform = `scale(${1 + 0.12 * up})`;
          });
        }
      };
    },
  };

  // ───────── B05 키네틱 타이포그래피 — «피렌체 → VS → 시에나»가 박자에 맞춰 쾅쾅 ─────────
  P.B05 = {
    L: 4.0, still: STILL('siena'),
    init(stage) {
      const { root, img } = base(stage, H, 'siena');
      const dark = div(H, root, 'inset:0;background:rgba(12,12,20,.62);opacity:0');
      const flash = div(H, root, 'inset:0;background:#fff;opacity:0');
      const ff = `'EditB-BHS',${H.FONT}`;
      const word = (txt, size, color, y) => div(H, root, `left:0;right:0;top:${y}%;transform-origin:50% 50%;text-align:center;font-family:${ff};font-weight:400;font-size:${size}cqw;line-height:1;color:${color};white-space:nowrap;margin-top:-${size / 2}cqw;text-shadow:0 .5cqw 1.4cqw rgba(0,0,0,.45);opacity:0`, txt);
      const w1 = word('피렌체', 13, '#fff', 25), w2 = word('VS', 16, RED, 50), w3 = word('시에나', 13, YEL, 75);
      root.append(flash);                                               // 번쩍 막은 글자 위
      return (t) => {
        img.style.transform = `scale(${1 + 0.04 * (t / 4)})`;
        const out = 1 - win(t, 3.75, 4.0);
        dark.style.opacity = ease.out(win(t, 1.0, 1.15)) * out;
        const pulse = t >= 2.3 && t < 2.45 ? 1 + 0.06 * Math.sin(Math.PI * win(t, 2.3, 2.45)) : 1;
        // 피렌체: 왼쪽에서 비스듬히 날아와 꽂힘
        const k1 = ease.back(win(t, 1.05, 1.3));
        w1.style.opacity = (t >= 1.05 ? 1 : 0) * out;
        w1.style.transform = `translateX(${(1 - k1) * -70}cqw) skewX(${(1 - win(t, 1.05, 1.3)) * -12}deg) scale(${pulse})`;
        // VS: 3배에서 쾅 → 흔들림
        const k2 = ease.out(win(t, 1.4, 1.6));
        const shake = t >= 1.6 && t < 1.8 ? Math.sin(t * 70) * 0.6 * (1 - win(t, 1.6, 1.8)) : 0;
        w2.style.opacity = clamp(win(t, 1.4, 1.46)) * out;
        w2.style.transform = `translateX(${shake}cqw) rotate(-8deg) scale(${lerp(3, 1, k2) * pulse})`;
        // 시에나: 오른쪽에서 꽂힘
        const k3 = ease.back(win(t, 1.8, 2.05));
        w3.style.opacity = (t >= 1.8 ? 1 : 0) * out;
        w3.style.transform = `translateX(${(1 - k3) * 70}cqw) skewX(${(1 - win(t, 1.8, 2.05)) * 12}deg) scale(${pulse})`;
        flash.style.opacity = t >= 2.3 && t < 2.45 ? 0.35 * (1 - win(t, 2.3, 2.45)) : 0;
      };
    },
  };

  // ───────── B07 팝 인 — 10/9 견본 그대로(단어마다 60% → 0.12초 110% → 100%, 처음 2프레임 흐림) ─────────
  P.B07 = {
    L: 4.6, still: STILL('talk'),
    init(stage) {
      const { root } = base(stage, H, 'talk');
      const cap = div(H, root, 'left:0;right:0;bottom:6.75cqw;text-align:center;font-weight:900;font-size:4.2cqw;white-space:nowrap');
      const ws = ['단어가', '하나씩', '«팡»', '튀어나와요'].map((w) => H.el('span', { text: w, style: 'display:inline-block;margin:0 .15em;opacity:0;text-shadow:0 0 .5cqw #000,0 .25cqw .75cqw #000' }, cap));
      return (t) => {
        const out = 1 - win(t, 4.0, 4.3);
        ws.forEach((w, i) => {
          const d = t - (1.0 + 0.4 * i);
          if (d < 0) { w.style.opacity = 0; return; }
          const sc = d < 0.12 ? lerp(0.6, 1.1, d / 0.12) : lerp(1.1, 1.0, clamp((d - 0.12) / 0.12));
          w.style.opacity = clamp(d / 0.12) * out;
          w.style.transform = `scale(${sc})`;
          w.style.filter = d < 0.067 ? `blur(${2 * (1 - d / 0.067)}px)` : 'none';
        });
      };
    },
  };

  // ───────── B08 타자기 — 한 글자씩(자모가 합쳐지며) 쳐지고, 다 치면 노란 커서가 깜빡 ─────────
  P.B08 = {
    L: 4.0, still: STILL('munich'),
    init(stage) {
      const { root } = base(stage, H, 'munich');
      const box = div(H, root, 'left:5cqw;top:60%;font-weight:700;font-size:4.6cqw;line-height:1.3;text-shadow:0 .2cqw .8cqw rgba(0,0,0,.9),0 0 .3cqw rgba(0,0,0,.9);white-space:pre');
      const lines = ['독일 뮌헨,', '독일박물관 앞에서'];
      const rows = lines.map(() => H.el('div', {}, box));
      const cur = H.el('span', { text: '▌', style: `color:${YEL};text-shadow:none;margin-left:.04em` });
      const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
      const stages = (ch) => {                                          // «독» → ㄷ → 도 → 독 (한글 음절 조합 공식 0xAC00)
        const c = ch.charCodeAt(0) - 0xAC00;
        if (c < 0 || c > 11171) return [ch];
        const L = Math.floor(c / 588), V = Math.floor((c % 588) / 28), T = c % 28;
        const s = [CHO[L], String.fromCharCode(0xAC00 + (L * 21 + V) * 28)];
        if (T) s.push(ch);
        return s;
      };
      const keys = [];                                                  // 글자마다 [줄, 칸, 시작 시각, 단계]
      let k = 0;
      lines.forEach((ln, li) => [...ln].forEach((ch, ci) => { keys.push([li, ci, 1.0 + k / 12 + (li ? 0.25 : 0), stages(ch)]); k++; }));
      const tEnd = keys[keys.length - 1][2] + 3 / 36;
      return (t) => {
        const txt = lines.map(() => '');
        let lastLine = -1;
        for (const [li, , ts, st] of keys) {
          if (t < ts) break;
          const j = Math.min(st.length - 1, Math.floor((t - ts) * 36));
          txt[li] += st[j]; lastLine = li;
        }
        rows.forEach((r, i) => { r.textContent = txt[i]; });
        const out = 1 - win(t, 3.8, 4.0);
        box.style.opacity = out;
        if (t >= 1.0 && lastLine >= 0) { rows[lastLine].append(cur); cur.style.opacity = t < tEnd ? 1 : (fract(t * 2) < 0.5 ? 1 : 0); }
        else if (t >= 1.0) { rows[0].append(cur); cur.style.opacity = 1; }
        else cur.remove();
      };
    },
  };

  // ───────── B09 글자 페이드 — 서서히 나타났다 서서히 사라짐(위치·크기 그대로) ─────────
  P.B09 = {
    L: 4.0, still: STILL('venice'),
    init(stage) {
      const { root } = base(stage, H, 'venice');
      const g = div(H, root, 'left:0;right:0;top:40%;text-align:center;opacity:0');
      H.el('div', { text: '이탈리아 베네치아', style: 'font-weight:800;font-size:6.4cqw;text-shadow:0 .3cqw 1.2cqw rgba(0,0,0,.75),0 0 .5cqw rgba(0,0,0,.5)' }, g);
      H.el('div', { text: 'Venezia, Italia', style: 'margin-top:.6cqw;font-weight:600;font-size:2.8cqw;letter-spacing:.2em;text-shadow:0 .2cqw .8cqw rgba(0,0,0,.95),0 0 .35cqw rgba(0,0,0,.85)' }, g);
      return (t) => { g.style.opacity = fio(H, t, 1.0, 1.6, 3.0, 3.6); };
    },
  };

  // ───────── B10 슬라이드 인 — 왼쪽에서 미끄러져 들어와 멈추고, 3.2초에 다시 빠져나감 ─────────
  P.B10 = {
    L: 4.0, still: STILL('porta'),
    init(stage) {
      const { root } = base(stage, H, 'porta');
      const win0 = div(H, root, 'left:37%;top:63%;overflow:hidden;padding:0 3cqw 2.4cqw 0');   // 보이지 않는 창: 얼굴(왼쪽 0~34%)을 지나가지 않게 이 창 왼쪽 끝에서 미끄러져 나옴
      const g = H.el('div', { style: 'height:10cqw;display:flex;align-items:stretch;box-shadow:0 .5cqw 1.6cqw rgba(0,0,0,.35)' }, win0);
      H.el('div', { style: `width:.8cqw;background:${RED}` }, g);
      const panel = H.el('div', { style: 'background:rgba(255,255,255,.93);padding:0 2.2cqw;display:flex;flex-direction:column;justify-content:center;overflow:hidden' }, g);
      const inner = H.el('div', {}, panel);
      H.el('div', { text: '포르타 로마나', style: `font-weight:800;font-size:4.4cqw;color:${INK};line-height:1.1;white-space:nowrap` }, inner);
      H.el('div', { text: '피렌체 · Porta Romana', style: 'font-weight:600;font-size:2.8cqw;color:#555;margin-top:.3cqw;white-space:nowrap' }, inner);   // 휴대폰(무대 336px)에서도 9px 이상
      return (t) => {
        const x = t < 3.2 ? lerp(-105, 0, ease.out(win(t, 1.0, 1.4))) : lerp(0, -105, ease.inOut(win(t, 3.2, 3.5)));
        g.style.transform = `translateX(${x}%)`;
        g.style.opacity = t < 1.0 ? 0 : 1;
        const k = ease.out(win(t, 1.1, 1.5));
        inner.style.transform = `translateX(${(1 - k) * -20}%)`; inner.style.opacity = k;
      };
    },
  };

  // ───────── B11 바운스 — 위에서 떨어져 세 번 통통 튀고 자리 잡음 ─────────
  P.B11 = {
    L: 4.0, still: STILL('frontB'),
    init(stage) {
      const { root } = base(stage, H, 'frontB');
      const g = div(H, root, `left:69%;top:12%;width:24cqw;text-align:center;font-family:'EditB-Jua',${H.FONT};font-weight:400;font-size:8cqw;line-height:1.05;color:${YEL};-webkit-text-stroke:.55cqw ${INK};paint-order:stroke fill;text-shadow:0 .5cqw 0 ${INK};transform-origin:50% 100%;opacity:0`);
      H.el('div', { text: '무료' }, g); H.el('div', { text: '공개!' }, g);
      const H56 = 56.25;                                                // 무대 높이(cqw)
      return (t) => {
        let y = 0, sx = 1, sy = 1;                                      // y = 무대 높이의 % (위가 −)
        if (t < 1.32) y = lerp(-60, 0, ease.in(win(t, 1.0, 1.32)));
        else if (t < 1.37) { const k = Math.sin(Math.PI * win(t, 1.32, 1.37)); sy = 1 - 0.18 * k; sx = 1 + 0.12 * k; }
        else if (t < 1.52) y = lerp(0, -14, ease.out(win(t, 1.37, 1.52)));
        else if (t < 1.67) y = lerp(-14, 0, ease.in(win(t, 1.52, 1.67)));
        else if (t < 1.70) { const k = Math.sin(Math.PI * win(t, 1.67, 1.70)); sy = 1 - 0.1 * k; sx = 1 + 0.06 * k; }
        else if (t < 1.78) y = lerp(0, -5, ease.out(win(t, 1.70, 1.78)));
        else if (t < 1.86) y = lerp(-5, 0, ease.in(win(t, 1.78, 1.86)));
        else if (t < 1.95) { const k = Math.sin(Math.PI * win(t, 1.86, 1.95)); sy = 1 - 0.04 * k; sx = 1 + 0.03 * k; }
        g.style.transform = `translateY(${y * H56 / 100}cqw) scale(${sx},${sy})`;
        g.style.opacity = t < 1.0 ? 0 : 1 - win(t, 3.8, 4.0);
      };
    },
  };

  // ───────── B12 글리치 텍스트 — 빨강·파랑으로 어긋나며 지지직 → 딱 선명, 2.8초에 한 번 더 ─────────
  P.B12 = {
    L: 4.0, still: STILL('talk'),
    init(stage) {
      const { root } = base(stage, H, 'talk');
      const box = div(H, root, 'left:4.5cqw;top:9cqw;font-weight:900;font-size:6.5cqw;line-height:1.2;white-space:nowrap;opacity:0');   // 왼쪽 위 «✨ 라이브» 꼬리표 아래로(10/10)
      const TXT = 'AI 에이전트';
      const sizer = H.el('div', { text: TXT, style: 'visibility:hidden' }, box);   // 크기만 잡는 자리
      const layer = (color, blend) => H.el('div', { text: TXT, style: `position:absolute;left:0;top:0;color:${color};${blend ? 'mix-blend-mode:multiply;' : ''}` }, box);
      const red = layer('#ff2d55', true), blue = layer('#00c8ff', true);
      const slices = [0, 1, 2, 3, 4].map((i) => { const s = layer('#111', false); s.style.clipPath = `inset(${i * 20}% 0 ${(4 - i) * 20}% 0)`; return s; });
      void sizer;
      return (t) => {
        box.style.opacity = clamp(win(t, 1.0, 1.05)) * (1 - win(t, 3.8, 4.0));
        const amp = t < 1.6 ? 1 - win(t, 1.0, 1.6) : (t >= 2.8 && t < 3.0 ? 0.5 * (1 - win(t, 2.8, 3.0)) : 0);
        const st = Math.floor(t * 24);
        const off = (k) => [amp * (hash(st * 13 + k * 7) * 2 - 1) * 1.6, amp * (hash(st * 17 + k * 3) * 2 - 1) * 0.3];
        const [rx, ry] = off(0), [bx, by] = off(1);
        red.style.transform = `translate(${rx}cqw,${ry}cqw)`; blue.style.transform = `translate(${bx}cqw,${by}cqw)`;
        red.style.opacity = blue.style.opacity = amp > 0 ? 1 : 0;
        slices.forEach((s, i) => {
          const x = amp * (hash(st * 29 + i) * 2 - 1) * 2;
          const sk = amp > 0 && hash(st * 31 + i) < 0.12 ? 8 : 0;
          s.style.transform = `translateX(${x}cqw) skewX(${sk}deg)`;
        });
      };
    },
  };

  // ───────── B13 로어 서드 — 빨간 머리표가 밀려오고 흰 띠가 펼쳐지며 정보 한 줄 ─────────
  P.B13 = {
    L: 4.2, still: STILL('frontA'),
    init(stage) {
      const { root } = base(stage, H, 'frontA');
      const row = div(H, root, 'left:5%;top:74%;display:flex;align-items:center;filter:drop-shadow(0 .4cqw 1cqw rgba(0,0,0,.3))');
      const tag = H.el('div', { text: '오늘의 주제', style: `background:${RED};color:#fff;font-weight:800;font-size:2.8cqw;padding:.6cqw 1.2cqw;white-space:nowrap;position:relative;z-index:1` }, row);
      const band = H.el('div', { style: 'background:rgba(250,248,242,.95);height:7cqw;display:flex;align-items:center;padding:0 2cqw' }, row);
      const txt = H.el('div', { text: '터미널 농장 — AI 에이전트가 일하는 모습', style: `font-weight:800;font-size:3.2cqw;color:${INK};white-space:nowrap` }, band);
      return (t) => {
        const kt = ease.out(win(t, 1.0, 1.25)), kx = ease.inOut(win(t, 3.75, 3.95));
        tag.style.transform = `translateX(${(1 - kt) * -120 + kx * -120}%)`; tag.style.opacity = t < 1.0 ? 0 : kt * (1 - kx);
        const open = ease.out(win(t, 1.15, 1.55)), fold = ease.inOut(win(t, 3.6, 3.85));
        band.style.clipPath = `inset(0 ${(1 - open + fold) * 100}% 0 0)`;
        band.style.opacity = t < 1.15 ? 0 : 1;
        const k = ease.out(win(t, 1.3, 1.7));
        txt.style.transform = `translateX(${(1 - k) * -3}cqw)`; txt.style.opacity = k;
      };
    },
  };

  // ───────── B14 이름 자막 — 노란 막대가 자라고, 막대 뒤에서 이름·직함이 차례로 ─────────
  P.B14 = {
    L: 4.2, still: STILL('frontB'),
    init(stage) {
      const { root } = base(stage, H, 'frontB');
      const wrap = div(H, root, 'left:6%;top:65%;display:flex;align-items:stretch;height:11cqw');
      const bar = H.el('div', { style: `width:.8cqw;background:${YEL};transform-origin:50% 100%;position:relative;z-index:1` }, wrap);
      const clip = H.el('div', { style: 'overflow:hidden;margin-left:.5cqw;border-radius:.6cqw' }, wrap);
      const plate = H.el('div', { style: 'height:100%;background:rgba(16,16,22,.82);padding:0 2.4cqw 0 2cqw;display:flex;flex-direction:column;justify-content:center;border-radius:.6cqw' }, clip);
      const nm = H.el('div', { text: 'BUYLIFE', style: 'font-weight:900;font-size:6cqw;line-height:1.05;white-space:nowrap' }, plate);
      const role = H.el('div', { text: 'AIMaster', style: 'font-weight:600;font-size:2.8cqw;color:#e8e8e8;margin-top:.4cqw;white-space:nowrap' }, plate);
      return (t) => {
        const kb = t < 3.78 ? ease.out(win(t, 1.0, 1.2)) : 1 - ease.inOut(win(t, 3.78, 3.9));
        bar.style.transform = `scaleY(${kb})`; bar.style.visibility = kb > 0.002 ? 'visible' : 'hidden';
        const kp = t < 3.66 ? ease.out(win(t, 1.15, 1.45)) : 1 - ease.inOut(win(t, 3.66, 3.84));
        plate.style.transform = `translateX(${(1 - kp) * -104}%)`;
        clip.style.visibility = kp > 0.002 ? 'visible' : 'hidden';
        const kr = t < 3.6 ? ease.out(win(t, 1.35, 1.7)) : 1 - win(t, 3.6, 3.72);
        role.style.opacity = kr; role.style.transform = `translateY(${(1 - kr) * 1}cqw)`;
      };
    },
  };

  // ───────── B15 상단 고정 제목 — 위 제목 띠가 내려오고, 장면이 바뀌어도 그대로 ─────────
  P.B15 = {
    L: 4.5, still: STILL('talk'),
    init(stage) {
      const { root, img } = base(stage, H, 'talk');
      const img2 = photo(root, H, 'frontA', 'visibility:hidden');
      const bar = div(H, root, 'left:0;right:0;top:0;height:5.4cqw;background:rgba(16,16,22,.74);display:flex;align-items:center;gap:1.2cqw;padding-left:4%;transform:translateY(-100%)');
      H.el('div', { style: `width:1.3cqw;height:1.3cqw;border-radius:50%;background:${YEL};flex:none` }, bar);
      H.el('div', { text: '터미널 농장 | AI 에이전트가 일하는 곳', style: 'font-weight:800;font-size:3.1cqw;white-space:nowrap' }, bar);
      return (t) => {
        const b = t >= 2.2 && t < 3.4;                                  // 2.2~3.4초는 정면 카메라로 딱 바뀜(전환 없음)
        img2.style.visibility = b ? 'visible' : 'hidden'; img.style.visibility = b ? 'hidden' : 'visible';
        bar.style.transform = `translateY(${(1 - ease.out(win(t, 1.0, 1.3))) * -100}%)`;
      };
    },
  };

  // ───────── B16 타이틀 카드 — 배경이 흐려지고 어두워지며 가운데로 큰 제목 ─────────
  P.B16 = {
    L: 4.8, still: STILL('florence'),
    init(stage) {
      const { root, img } = base(stage, H, 'florence');
      const title = div(H, root, `left:0;right:0;top:44%;margin-top:-5.2cqw;text-align:center;font-family:'EditB-Serif',serif;font-weight:400;font-size:8.5cqw;line-height:1.2;color:${PAPER};white-space:nowrap;text-shadow:0 .3cqw 1.4cqw rgba(0,0,0,.5);opacity:0`, '피렌체와 시에나');
      const line = div(H, root, `left:50%;top:57%;height:.3cqw;width:24cqw;margin-left:-12cqw;background:${RED};transform:scaleX(0)`);
      const sub = div(H, root, 'left:0;right:0;top:62%;text-align:center;font-weight:600;font-size:3cqw;letter-spacing:.3em;color:#ddd;opacity:0', '두 도시 이야기');
      return (t) => {
        const k = ease.inOut(win(t, 1.0, 1.6));
        img.style.filter = `blur(${0.8 * k}cqw) brightness(${lerp(1, 0.45, k)})`;
        img.style.transform = `scale(${1 + 0.05 * k})`;
        const out = 1 - win(t, 4.55, 4.8);
        const kt = ease.out(win(t, 1.3, 1.9));
        title.style.opacity = kt * out; title.style.transform = `translateY(${(1 - kt) * 3}cqw)`; title.style.letterSpacing = `${(1 - kt) * 0.06}em`;
        line.style.transform = `scaleX(${ease.out(win(t, 1.85, 2.2))})`; line.style.opacity = out;
        sub.style.opacity = ease.inOut(win(t, 2.0, 2.4)) * out;
      };
    },
  };

  // ───────── B17 엔드 카드·엔딩 크레딧 — 크레딧이 올라가고, 다음 영상 칸·구독 자리가 있는 엔드 카드 ─────────
  P.B17 = {
    L: 5.0, still: STILL('nuremberg'),
    init(stage) {
      const { root, img } = base(stage, H, 'nuremberg');
      const roll = div(H, root, 'left:0;right:0;top:50%;text-align:center;opacity:0');
      [['영상 출처', 'BUYLIFE 유튜브 @workai_lab'], ['장소', '독일 뉘른베르크'], ['견본', '편집 효과 사전']].forEach(([r, c], i) => {
        H.el('div', { text: r, style: `font-weight:700;font-size:2.8cqw;color:${YEL};margin-top:${i ? 2.8 : 0}cqw` }, roll);
        H.el('div', { text: c, style: 'font-weight:700;font-size:3.4cqw;margin-top:.5cqw;white-space:nowrap' }, roll);
      });
      const thanks = div(H, root, 'left:0;right:0;top:15%;text-align:center;font-weight:800;font-size:5cqw;opacity:0;white-space:nowrap', '봐 주셔서 고맙습니다');
      const slot = (side) => div(H, root, `${side}:8%;top:41%;width:24cqw;height:13.5cqw;border:.25cqw dashed rgba(255,255,255,.95);border-radius:1cqw;display:grid;place-items:center;font-weight:700;font-size:2.8cqw;opacity:0;background:rgba(255,255,255,.06)`, '다음 영상');
      const s1 = slot('left'), s2 = slot('right');
      const sub = div(H, root, 'left:50%;top:44%;width:11cqw;height:11cqw;margin-left:-5.5cqw;border:.3cqw dashed #fff;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:2.8cqw;opacity:0;background:rgba(255,255,255,.08)', '구독');
      return (t) => {
        const k = ease.inOut(win(t, 1.0, 1.4));
        img.style.filter = `brightness(${lerp(1, 0.35, k)}) blur(${0.3 * k}cqw)`;
        const kr = win(t, 1.2, 3.4);
        roll.style.transform = `translateY(${lerp(30, -40, kr)}cqw)`;
        roll.style.opacity = t < 1.2 ? 0 : ease.inOut(win(t, 1.2, 1.35)) * (1 - win(t, 3.2, 3.4));
        const kt = ease.out(win(t, 3.3, 3.7));
        thanks.style.opacity = kt; thanks.style.transform = `translateY(${(1 - kt) * 1}cqw)`;
        const kb = ease.out(win(t, 3.45, 3.8));
        for (const s of [s1, s2]) { s.style.opacity = kb; s.style.transform = `scale(${lerp(0.9, 1, kb)})`; }
        const kc = ease.back(win(t, 3.6, 3.9));
        sub.style.opacity = clamp(win(t, 3.6, 3.7)); sub.style.transform = `scale(${t < 3.6 ? 0 : kc})`;
      };
    },
  };

  // ───────── B18 예능 자막 — 상황 상자가 내려오고, «게임 아님 주의!!»가 뿅 튀어나와 흔들림 ─────────
  P.B18 = {
    L: 4.0, still: STILL('talk'),
    init(stage) {
      const { root } = base(stage, H, 'talk');
      // 상황 상자: 한 줄·글자 2.8cqw(휴대폰 9px 이상) · 왼쪽 위 «✨ 라이브» 꼬리표 아래(9cqw)로 — 큰 자막(41%)과 겹치지 않게 한 줄로 줄임(10/10)
      const box = div(H, root, `left:4.5%;top:9cqw;background:#fff;border:.35cqw solid ${INK};border-radius:.4cqw;padding:.6cqw 1.1cqw;font-weight:800;font-size:2.8cqw;line-height:1.3;color:${INK};white-space:nowrap;box-shadow:.4cqw .4cqw 0 ${INK};transform:translateY(-16cqw)`);
      H.el('div', { text: '상황: 게임 화면처럼 보이지만…' }, box);
      const cap = div(H, root, `left:24%;top:44%;transform-origin:50% 50%;text-align:center;font-family:'EditB-BHS',${H.FONT};font-weight:400;font-size:7.5cqw;line-height:1.08;color:${HL};-webkit-text-stroke:1.1cqw ${INK};paint-order:stroke fill;text-shadow:0 .7cqw 0 ${INK};white-space:nowrap;opacity:0`);
      H.el('div', { text: '게임 아님' }, cap); H.el('div', { text: '주의!!' }, cap);
      return (t) => {
        box.style.transform = `translateY(${(1 - ease.out(win(t, 1.0, 1.2))) * -16}cqw)`;   // 시작 전엔 무대 위로 완전히 숨음
        let s = 0;
        if (t >= 1.25 && t < 1.5) s = 1.25 * ease.back(win(t, 1.25, 1.5));
        else if (t >= 1.5) s = lerp(1.25, 1.0, ease.out(win(t, 1.5, 1.6)));
        const wob = t >= 1.6 && t < 1.9 ? 2.5 * Math.sin((t - 1.6) * 40) * (1 - win(t, 1.6, 1.9)) : 0;
        cap.style.opacity = t >= 1.25 ? 1 - win(t, 3.8, 4.0) : 0;
        cap.style.transform = `translate(-50%,-50%) rotate(${-6 + wob}deg) scale(${s})`;
        box.style.opacity = 1 - win(t, 3.8, 4.0);
      };
    },
  };

  // ───────── B19 말풍선 자막 — 입 쪽 꼬리에서 말풍선이 톡 커지고 대사가 한 글자씩 ─────────
  //   꼬리 끝 = Apple Vision(face_pose.swift)으로 잰 얼굴 네모(가운데 425,179 · 폭 148 / 854×480)의 오른쪽 끝, 입 높이(가운데+0.25×폭)로 어림
  P.B19 = {
    L: 4.0, still: STILL('frontA'),
    init(stage) {
      const { root } = base(stage, H, 'frontA');
      const NS = 'http://www.w3.org/2000/svg';
      const sv = H.svg('svg', { viewBox: '0 0 854 480', preserveAspectRatio: 'none', style: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible' }, root);
      const x0 = 512, y0 = 38, x1 = 803, y1 = 144, r = 25.6;          // 말풍선 = 가로 60~94%, 세로 8~30%
      const bx1 = 534, bx2 = 578, tx = 507, ty = 216;                   // 꼬리 밑변(말풍선 아래) · 꼬리 끝(얼굴 오른쪽·입 높이)
      const d = `M${x0 + r},${y0}H${x1 - r}A${r},${r} 0 0 1 ${x1},${y0 + r}V${y1 - r}A${r},${r} 0 0 1 ${x1 - r},${y1}H${bx2}L${tx},${ty}L${bx1},${y1}H${x0 + r}A${r},${r} 0 0 1 ${x0},${y1 - r}V${y0 + r}A${r},${r} 0 0 1 ${x0 + r},${y0}Z`;
      const g = H.svg('g', {}, sv);
      H.svg('path', { d, fill: '#fff', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
      void NS;
      const txt = div(H, root, `left:60%;top:8%;width:34%;height:22%;display:grid;place-items:center;font-family:'EditB-Jua',${H.FONT};font-weight:400;font-size:3.8cqw;color:${INK};white-space:nowrap`);
      const OX = (bx1 + bx2) / 2, OY = y1;                              // 커지는 기준 = 꼬리 밑변
      const TXT = '제 에이전트예요!';
      txt.style.transformOrigin = `${((OX - x0) / (x1 - x0)) * 100}% 100%`;
      return (t) => {
        let s = 0;
        if (t >= 1.0 && t < 1.18) s = lerp(0, 1.08, ease.back(win(t, 1.0, 1.18)));
        else if (t >= 1.18 && t < 3.5) s = lerp(1.08, 1.0, ease.out(win(t, 1.18, 1.28)));
        else if (t >= 3.5) s = 1 - ease.in(win(t, 3.5, 3.7));
        g.setAttribute('transform', `translate(${OX},${OY}) scale(${s}) translate(${-OX},${-OY})`);
        g.style.opacity = s > 0.001 ? 1 : 0;
        const n = Math.round(clamp(win(t, 1.25, 1.75)) * [...TXT].length);
        const shown = [...TXT].slice(0, n).join('');
        if (txt.textContent !== shown) txt.textContent = shown;
        txt.style.transform = `scale(${s})`;
        txt.style.opacity = s > 0.001 ? 1 : 0;
      };
    },
  };

  // ───────── B20 외곽선·그림자 글자 — 흰 커튼 위 흰 글자에 테두리 → 그림자를 더하면 또렷 ─────────
  P.B20 = {
    L: 4.0, still: STILL('frontA'),
    init(stage) {
      const { root } = base(stage, H, 'frontA');
      const cap = div(H, root, 'left:62%;width:35%;top:13%;text-align:center;font-weight:800;font-size:6.8cqw;line-height:1.12;color:#fff;paint-order:stroke fill;white-space:nowrap;opacity:0');   // 흰 커튼 위 = 테두리 없으면 거의 안 보이는 자리
      H.el('div', { text: '어디 나가지' }, cap); H.el('div', { text: '마세요' }, cap);
      // 칩: 글자 2.8cqw(휴대폰 9px 이상) · 왼쪽 위 «✨ 라이브» 꼬리표 아래로 내림(10/10 — 전엔 «+ 테두리»가 꼬리표에 다 가렸음)
      const chip = (txt, top) => div(H, root, `left:4.5%;top:${top}cqw;padding:.5cqw 1.4cqw;border-radius:99px;background:rgba(16,16,22,.82);font-weight:800;font-size:2.8cqw;opacity:0;white-space:nowrap`, txt);
      const c1 = chip('+ 테두리', 9.5), c2 = chip('+ 그림자', 14.3);
      return (t) => {
        const out = 1 - win(t, 3.8, 4.0);
        cap.style.opacity = ease.inOut(win(t, 0.2, 0.5)) * out;
        const ks = ease.out(win(t, 1.2, 1.5)), kd = ease.out(win(t, 1.6, 1.9));
        cap.style.webkitTextStroke = `${0.55 * ks}cqw #111`;
        cap.style.textShadow = kd > 0 ? `0 ${0.35 * kd}cqw ${0.9 * kd}cqw rgba(0,0,0,${0.65 * kd})` : 'none';
        c1.style.opacity = ease.out(win(t, 1.2, 1.35)) * out; c2.style.opacity = ease.out(win(t, 1.6, 1.75)) * out;
      };
    },
  };

  // ───────── B21 형광펜 강조 — «쉽게 이해» 뒤로 노란 형광펜이 왼쪽부터 쓱 ─────────
  P.B21 = {
    L: 4.0, still: STILL('talk'),
    init(stage) {
      const { root } = base(stage, H, 'talk');
      const band = div(H, root, `left:50%;top:84%;transform:translate(-50%,-50%);background:rgba(255,255,255,.93);border-radius:1cqw;padding:.8cqw 2cqw;font-weight:800;font-size:4.4cqw;line-height:1.25;color:${INK};white-space:nowrap;box-shadow:0 .4cqw 1.2cqw rgba(0,0,0,.25);opacity:0`);
      band.append('AI 에이전트를 좀 더 ');
      const mark = H.el('span', { style: 'position:relative;display:inline-block;isolation:isolate' }, band);
      const hl = H.el('span', { style: `position:absolute;left:-.12em;right:-.12em;bottom:.03em;height:.66em;background:${HL};opacity:1;mix-blend-mode:multiply;border-radius:.2em .6em .3em .5em;transform-origin:0 50%;z-index:-1;transform:skewX(-6deg) rotate(-1deg) scaleX(0)` }, mark);
      mark.append('쉽게 이해');
      band.append('하고');
      return (t) => {
        band.style.opacity = ease.inOut(win(t, 0.2, 0.5)) * (1 - win(t, 3.8, 4.0));
        hl.style.transform = `skewX(-6deg) rotate(-1deg) scaleX(${ease.out(win(t, 1.2, 1.65))})`;
      };
    },
  };

  // ───────── B22 숫자 카운트업 — 숫자가 0→196으로 올라가 «톡» 멈춤 ─────────
  P.B22 = {
    L: 4.0, still: STILL('frontB'),
    init(stage) {
      const { root } = base(stage, H, 'frontB');
      // 카드: 폭을 글자에 맞춤(오른쪽 기준) + 오른쪽 안쪽 여백 2.4cqw — 10/10 점검: «개»가 카드 오른쪽 끝에 1px 로 붙었음(폭 25cqw 고정 안에 숫자 줄이 넘침)
      const card = div(H, root, 'right:4.5cqw;top:9%;padding:1.6cqw 2.4cqw 1.8cqw 1.9cqw;border-radius:1.2cqw;background:rgba(16,16,22,.8);box-shadow:0 .6cqw 1.6cqw rgba(0,0,0,.3);opacity:0');
      H.el('div', { text: '편집 효과 사전', style: 'font-weight:700;font-size:2.8cqw;color:#ddd;white-space:nowrap' }, card);
      const row = H.el('div', { style: 'display:flex;align-items:baseline;gap:.6cqw;margin-top:.4cqw;transform-origin:50% 70%' }, card);   // «톡» 커질 때 양쪽으로 → 카드 밖으로 안 나감
      const num = H.el('div', { text: '0', style: `font-weight:900;font-size:9cqw;line-height:1;color:${YEL};font-variant-numeric:tabular-nums;min-width:3ch` }, row);
      const unit = H.el('div', { text: '개', style: 'font-weight:800;font-size:4cqw;opacity:0' }, row);
      const ul = H.el('div', { style: `height:.5cqw;background:${YEL};border-radius:99px;margin-top:.8cqw;transform-origin:0 50%;transform:scaleX(0)` }, card);
      return (t) => {
        const kc = ease.out(win(t, 1.0, 1.25));
        card.style.opacity = kc * (1 - win(t, 3.8, 4.0)); card.style.transform = `translateX(${(1 - kc) * 30}%)`;
        const n = Math.round(196 * ease.out(win(t, 1.2, 2.8)));
        const s = String(n); if (num.textContent !== s) num.textContent = s;
        unit.style.opacity = ease.out(win(t, 2.75, 2.95));
        const p = t >= 2.8 && t < 2.95 ? 1 + 0.12 * Math.sin(Math.PI * win(t, 2.8, 2.95)) : 1;
        row.style.transform = `scale(${p})`;
        ul.style.transform = `scaleX(${ease.out(win(t, 2.85, 3.2))})`;
      };
    },
  };

  // ───────── B23 글자 마스크 등장 — 보이지 않는 선 아래에서 글자가 솟고, 색 막대가 지나가며 작은 글자 ─────────
  P.B23 = {
    L: 4.0, still: STILL('munich'),
    init(stage) {
      const { root } = base(stage, H, 'munich');
      const mask = div(H, root, 'left:4%;top:20%;overflow:hidden;font-weight:900;font-size:8.2cqw;line-height:1.12;letter-spacing:.04em;white-space:nowrap;padding:0 .3cqw');
      const ls = [...'MÜNCHEN'].map((c) => H.el('span', { text: c, style: 'display:inline-block;text-shadow:0 .3cqw 1.2cqw rgba(0,0,0,.55);transform:translateY(110%)' }, mask));
      const sub = div(H, root, 'left:4.6%;top:40%;padding:.3cqw .8cqw');
      const subT = H.el('div', { text: '독일 뮌헨', style: 'font-weight:700;font-size:3.4cqw;white-space:nowrap;text-shadow:0 .2cqw .8cqw rgba(0,0,0,.7);opacity:0' }, sub);
      const bar = H.el('div', { style: `position:absolute;inset:0;background:${RED};transform:scaleX(0);transform-origin:0 50%` }, sub);
      return (t) => {
        const out = 1 - win(t, 3.75, 4.0);
        ls.forEach((s, i) => { s.style.transform = `translateY(${(1 - ease.out(win(t, 1.0 + 0.05 * i, 1.35 + 0.05 * i))) * 110}%)`; });
        mask.style.opacity = out;
        if (t < 1.85) { bar.style.transformOrigin = '0 50%'; bar.style.transform = `scaleX(${ease.inOut(win(t, 1.55, 1.85))})`; }
        else { bar.style.transformOrigin = '100% 50%'; bar.style.transform = `scaleX(${1 - ease.inOut(win(t, 1.85, 2.15))})`; }
        subT.style.opacity = (t >= 1.85 ? 1 : 0) * out;
      };
    },
  };

  // ───────── B24 3D 글자 — 옆으로 돌아간 두꺼운 글자가 정면 쪽으로 돌아오며 멈춤(CSS 3D 판 24장) ─────────
  P.B24 = {
    L: 4.5, still: STILL('siena'),
    init(stage) {
      const { root, img } = base(stage, H, 'siena');
      const persp = div(H, root, 'left:52%;top:20%;width:44cqw;height:20cqw;perspective:120cqw;opacity:0');
      const shadow = div(H, root, 'left:56%;top:52%;width:36cqw;height:3.6cqw;border-radius:50%;background:rgba(0,0,0,.45);filter:blur(1.6cqw);opacity:0');
      const grp = H.el('div', { style: 'position:absolute;inset:0;transform-style:preserve-3d' }, persp);
      const N = 24;
      const mix = (a, b, k) => '#' + [0, 2, 4].map((o) => Math.round(lerp(parseInt(a.substr(1 + o, 2), 16), parseInt(b.substr(1 + o, 2), 16), k)).toString(16).padStart(2, '0')).join('');
      for (let i = N - 1; i >= 0; i--) {
        const front = i === 0;
        H.el('div', {
          text: 'SIENA',
          style: `position:absolute;inset:0;display:grid;place-items:center;font-family:'EditB-BHS',${H.FONT};font-weight:400;font-size:14cqw;line-height:1;white-space:nowrap;transform:translateZ(${-i * 0.22}cqw);` +
            (front ? 'background:linear-gradient(#ffffff,#e7dccb);-webkit-background-clip:text;background-clip:text;color:transparent;' : `color:${mix('#cdb89a', '#5a3d26', i / (N - 1))};`),
        }, grp);
      }
      return (t) => {
        img.style.filter = `brightness(${lerp(1, 0.7, ease.inOut(win(t, 0.75, 1.05)))})`;
        const k = ease.out(win(t, 1.0, 2.2)), k2 = ease.inOut(win(t, 2.2, 4.5));
        const ry = t < 2.2 ? lerp(-55, -12, k) : lerp(-12, -6, k2);
        const rx = lerp(20, 8, k), tz = lerp(-20, 0, k);
        grp.style.transform = `translateZ(${tz}cqw) rotateX(${rx}deg) rotateY(${ry}deg)`;
        const o = t < 1.0 ? 0 : ease.out(win(t, 1.0, 1.2)) * (1 - win(t, 4.25, 4.5));
        persp.style.opacity = o; shadow.style.opacity = o * lerp(0.4, 1, k);
      };
    },
  };

  // ───────── B25 손글씨 쓰기 효과 — «티라미수»가 붓으로 쓰듯 한 획씩(윤곽 순서) ─────────
  P.B25 = {
    L: 4.0, still: STILL('tiramisu'),
    init(stage) {
      const { root } = base(stage, H, 'tiramisu');
      const id = `b25c${++uid}`;
      // 10/10: 정지 그림을 좌우로 뒤집음(S008 셀카가 거울로 저장 — 셔츠 글씨 «I get Courage When» 확인) → 대표가 오른쪽으로 가서 글자는 왼쪽 위(꼬리표 아래 15%)
      const sv = H.svg('svg', { viewBox: '0 60 2420 780', style: 'position:absolute;left:4%;top:15%;width:41%;height:auto;overflow:visible;filter:drop-shadow(0 .3cqw .5cqw rgba(0,0,0,.55))' }, root);
      const defs = H.svg('defs', {}, sv);
      const cp = H.svg('clipPath', { id }, defs);
      const all = B25.flatMap((c) => c.p);
      for (const d of all) H.svg('path', { d }, cp);
      const fill = H.svg('g', { opacity: 0 }, sv);
      for (const d of all) H.svg('path', { d, fill: '#fff' }, fill);
      const strokes = all.map((d) => H.svg('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 150, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'clip-path': `url(#${id})` }, sv));
      const pen = H.svg('circle', { r: 26, fill: '#fff', opacity: 0 }, sv);
      let lens = null, total = 0;
      const measure = () => {
        try { lens = strokes.map((p) => p.getTotalLength()); } catch (e) { lens = strokes.map(() => 1000); }
        total = lens.reduce((a, b) => a + b, 0) || 1;
        strokes.forEach((p, i) => { p.setAttribute('stroke-dasharray', `${lens[i]} ${lens[i] + 1}`); });
      };
      return (t) => {
        if (!lens) measure();
        const done = clamp(win(t, 1.0, 3.0)) * total;
        let acc = 0, px = null;
        strokes.forEach((p, i) => {
          const l = lens[i], drawn = clamp(done - acc, 0, l);
          p.setAttribute('stroke-dashoffset', String(l - drawn));
          if (drawn > 0 && drawn < l) { try { px = p.getPointAtLength(drawn); } catch (e) { px = null; } }
          acc += l;
        });
        const out = 1 - win(t, 3.75, 4.0);
        sv.style.opacity = out;
        fill.setAttribute('opacity', String(ease.inOut(win(t, 3.0, 3.2))));
        if (px && t >= 1.0 && t < 3.0) { pen.setAttribute('cx', px.x); pen.setAttribute('cy', px.y); pen.setAttribute('opacity', 1); }
        else pen.setAttribute('opacity', 0);
      };
    },
  };

  // ───────── B26 자막 안전 영역 — 설명 글에 가리던 자막이 초록 안전 칸 안으로 ─────────
  //   (설계는 세로 무대였지만 사이트 계약이 16:9 무대라, 휴대폰 화면 + 오른쪽 큰 설명으로 바꿈)
  P.B26 = {
    L: 4.5, still: `media/still_B_safearea_${D}.jpg`,
    init(stage) {
      const { root } = base(stage, H);
      root.style.background = 'linear-gradient(135deg,#151821,#232a3a)';
      const PH = 51.75, PW = PH * 9 / 16;                               // 휴대폰 화면 높이·너비(cqw) — 무대 높이의 92%
      const ph = div(H, root, `left:7cqw;top:2.25cqw;width:${PW}cqw;height:${PH}cqw;border-radius:2.6cqw;border:.8cqw solid #050608;overflow:hidden;box-shadow:0 1cqw 3cqw rgba(0,0,0,.5);background:#000`);
      const scr = H.el('div', { style: 'position:absolute;inset:0' }, ph);
      photo(scr, H, 'phone');
      const z = (css) => H.el('div', { style: `position:absolute;background:rgba(232,68,46,.28);${css}` }, scr);
      const zones = [z('left:0;right:0;top:0;height:8%'), z('right:0;width:16%;top:45%;height:40%'), z('left:0;right:0;bottom:0;height:20%')];
      for (let i = 0; i < 4; i++) H.el('div', { style: `position:absolute;right:3.5%;top:${49 + i * 9}%;width:9%;aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.88)` }, scr);
      const safe = H.el('div', { style: 'position:absolute;left:6%;right:18%;top:10%;bottom:22%;border:.35cqw dashed #34d399;border-radius:.6cqw' }, scr);
      const badge = H.el('div', { text: '안전', style: 'position:absolute;left:8%;top:11.5%;padding:.3cqw .9cqw;border-radius:99px;background:#10b981;color:#fff;font-weight:800;font-size:2.8cqw;line-height:1.15;opacity:0' }, scr);   // 10/10: 1.6→2.8cqw(휴대폰 9px 이상)
      // 자막 = 노란 글자(10/10): 설명 글을 키운 뒤 흰 글자끼리 겹치면 어느 쪽이 자막인지 헷갈려서 색으로 구분
      const cap = H.el('div', { style: `position:absolute;left:4%;right:18%;top:90%;transform:translateY(-50%);text-align:center;font-weight:800;font-size:3.1cqw;line-height:1.15;color:${HL};-webkit-text-stroke:.35cqw #000;paint-order:stroke fill` }, scr);
      H.el('div', { text: '어디 나가지' }, cap); H.el('div', { text: '마세요' }, cap);
      // 설명 글: 1.65→2.8cqw(휴대폰 9px 이상) — 폰 화면 폭에 맞게 둘째 줄을 «설명 글…»로 줄임(10/10)
      const desc = H.el('div', { style: 'position:absolute;left:5%;right:20%;bottom:3%;font-size:2.8cqw;line-height:1.3;color:#fff;text-shadow:0 0 .4cqw #000,0 0 .2cqw #000;white-space:nowrap' }, scr);
      H.el('div', { text: '@workai_lab', style: 'font-weight:800' }, desc);
      H.el('div', { text: '설명 글…', style: 'font-weight:600;opacity:.95' }, desc);
      // 오른쪽 큰 설명
      const lg = div(H, root, 'left:44cqw;right:3cqw;top:7cqw;font-weight:700;color:#e8ecf3');
      H.el('div', { text: '세로 영상 자막 안전 영역', style: 'font-weight:900;font-size:3.7cqw;color:#fff;white-space:nowrap' }, lg);
      const item = (sw, txt) => { const r = H.el('div', { style: 'display:flex;align-items:center;gap:1.2cqw;margin-top:2.6cqw;font-size:2.9cqw;line-height:1.3;white-space:nowrap' }, lg); H.el('div', { style: `flex:none;width:3.6cqw;height:2.6cqw;border-radius:.4cqw;${sw}` }, r); H.el('div', { text: txt }, r); return r; };
      item('background:rgba(232,68,46,.55)', '가리는 곳(위 메뉴·버튼·설명 글)');
      item('border:.35cqw dashed #34d399', '안전 영역 — 자막은 이 안에');
      const st = H.el('div', { style: 'margin-top:3.6cqw;font-weight:900;font-size:3.7cqw;white-space:nowrap' }, lg);
      return (t) => {
        const blink = t >= 1.0 && t < 1.4 ? Math.sin(Math.PI * win(t, 1.0, 1.4)) : 0;
        zones.forEach((zz) => { zz.style.background = `rgba(232,68,46,${0.28 + 0.22 * blink})`; });
        const k = ease.inOut(win(t, 1.5, 1.9));
        cap.style.top = `${lerp(90, 66, k)}%`;
        const ok = t >= 1.9;
        safe.style.borderStyle = ok ? 'solid' : 'dashed';
        badge.style.opacity = ease.out(win(t, 1.9, 2.05));
        const msg = t < 1.5 ? '✗ 설명 글에 가려짐' : (ok ? '✓ 안전 영역 안으로' : '… 위로 올리는 중');
        if (st.textContent !== msg) st.textContent = msg;
        st.style.color = t < 1.5 ? '#ff8a7a' : (ok ? '#34d399' : '#e8ecf3');
      };
    },
  };
}
