// R5: 변환 스크립트를 고쳐 소개·설치 영상 칸을 되살리고 자체 제작 사진 3장·영상 2개를 연결한다
import fs from 'node:fs';
const P = process.argv[2]; let s = fs.readFileSync(P, 'utf8');
const one = (a, b, label) => { if (s.split(a).length !== 2) throw new Error('찾기 실패: ' + label); s = s.replace(a, () => b); };
const all = (a, b, n, label) => { if (s.split(a).length - 1 !== n) throw new Error('횟수 불일치: ' + label); s = s.split(a).join(b); };
one('// 소개·설치 영상과 인물 배경 사진은 포함 범위 미확정 → 넣지 않는다(글 안내로 대신).', '// 소개·설치 영상과 인물 배경 사진 3장은 BUYLIFE 자체 제작본(사람·목소리 없음)으로 바꿔 넣는다(2026-12-17 주인님 「7영상은 새로 생성해서 넣어」 + 무료 자체 제작 선택, R5).', '머리 주석');
const a = s.indexOf('// 4. 소개 영상 → 글 안내'), b = s.indexOf('// 6. 인기 순위');
if (a < 0 || b < 0 || b < a) throw new Error('4·5 묶음 위치');
s = s.slice(0, a) + `// 4·5. 소개·설치 영상 → BUYLIFE 자체 제작본(R5, 사람·목소리 없음, 자막 영상). 칸·재생 단추·작게 접기는 원본 그대로
html = sw(html, "소개 영상 파일", g("media/motion-intro-2026-09-26.mp4"), "media/motion-intro.mp4", 2);
html = sw(html, "설치 영상 파일", g("media/install-guide-2026-09-25.mp4"), "media/install-guide.mp4", 2);
html = sw(html, "소개 영상 길이", g("1분 42초"), "56초", 5);
html = sw(html, "설치 영상 길이", g("2분 8초"), "1분 7초", 3);
html = sw(html, "영상 배지", g("▶ 2분 영상"), "▶ 1분 영상", 1);
html = sw(html, "영상 소리 안내", g("자막이 영상에 들어 있어요."), "소리 없이 자막으로 보여 드려요.", 1);

` + s.slice(b);
one(`fl = once(fl, "D: { image: 'ph_bag', title: '포장 작업장'", "D: { image: 'ph_parcel', title: '포장 작업장'", "F01 사진");\n`, '', 'F01 사진 규칙');
one(`fl = once(fl, "images: ['ph_bag', 'ph_ceramic'", "images: ['ph_box', 'ph_ceramic'", "F04 사진");\n`, '', 'F04 사진 규칙');
one(`fl2 = once(fl2, "image: 'ph_bag', pen:", "image: 'ph_parcel', pen:", "F 펜 사진");\n`, '', 'F 펜 사진 규칙');
all(`{ bg_talk: 'bg_studio.svg', bg_wood: 'bg_studio.svg', bg_hall: 'bg_stage.svg' }`, `{ bg_wood: 'bg_studio.svg' }`, 2, '배경 별칭');
one('// 자체 배경(인물 사진 대신)', '// 나무 벽 배경만 자체 그림, bg_talk·bg_hall 은 자체 제작 사진(R5)', '별칭 주석');
const c = s.indexOf('put("frames/bg_stage.svg"'); if (c < 0) throw new Error('bg_stage 줄'); s = s.slice(0, c) + s.slice(s.indexOf('\n', c) + 1);
one('// 자체 제작 배경 2장(BUYLIFE, 사람 없음). bg_stage 화면 자리는 F 틀 모서리 [784,176]–[1586,658]에 맞춤', '// 자체 제작 배경(BUYLIFE, 사람 없음): 나무 벽 bg_wood 대신 bg_studio.svg', '배경 주석');
one('  // 방송 틀 상품 사진: 사람 얼굴이 없는 5장만(가방 ph_bag·강사 bg_talk·강연장 bg_hall·*_person.webp 는 인물 사진이라 포함 범위 확정 전 제외)', '  // 방송 틀 상품 사진: 원본 중 사람이 없는 5장(사람이 나오는 ph_bag·bg_talk·bg_hall·*_person.webp 는 아래 R5 자체 제작본으로 대체·제외)', '사진 목록 주석');
const d = s.indexOf('console.log(`완료:'); if (d < 0) throw new Error('완료 줄');
s = s.slice(0, d) + `// R5(2026-12-17 주인님 「새로 생성해서 넣어」, 무료 자체 제작): 사람 없는 장면 그림 3장·자막 영상 2개. 만든 방법·원천: docs/MEDIA-R5.md
{
  const MEDIA = process.env.R5_MEDIA || "D:/PDS/_tmp/claude-class/R5-MEDIA";
  for (const [from, to] of [["bg_talk.jpg", "frames/bg_talk.jpg"], ["bg_hall.jpg", "frames/bg_hall.jpg"], ["ph_bag.jpg", "frames/ph_bag.jpg"],
    ["intro.mp4", "media/motion-intro.mp4"], ["intro-poster.jpg", "media/motion-intro-poster.jpg"], ["setup.mp4", "media/install-guide.mp4"], ["setup-poster.jpg", "media/install-guide-poster.jpg"]]) {
    const pth = join(MEDIA, from);
    if (!existsSync(pth)) { console.error("[멈춤] 없는 자체 제작 파일:", pth); process.exit(4); }
    put(to, readFileSync(pth));
  }
}
` + s.slice(d);
fs.writeFileSync(P, s); console.log('ok');
