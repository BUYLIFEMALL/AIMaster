# © BUYLIFE. 도구 분류(categories.json)를 목록·왼쪽 메뉴·상세 105개에 적용한다. 다시 실행해도 결과가 같다.
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
cats = json.loads((root/'scripts/categories/categories.json').read_text('utf-8'))
def rd(p): return p.read_bytes().decode('utf-8')
def wr(p, s): p.write_bytes(s.encode('utf-8'))
def die(m): sys.exit('중단: ' + m)
def once(pat, rep, s, why):
    s, n = re.subn(pat, lambda m: rep, s, flags=re.S)
    if n != 1: die(f'{why} {n}곳')
    return s
ip = root/'content/index.html'; s = rd(ip)
tiles = {m.group(1): m.group(0) for m in re.finditer(r'<article class="tl-tile" id="([^"]+)" data-tool=.*?</article>', s, re.S)}
want = [t for c in cats for t in c['tools']]
if len(want) != len(set(want)) or set(want) != set(tiles): die(f'도구 목록 불일치 {set(want) ^ set(tiles)}')
old = {t: re.search(r'<div class="tl-tags"><span class="sh">([^<]+)</span>', h).group(1) for t, h in tiles.items()}
new = {t: c['name'] for c in cats for t in c['tools']}
def tile(t, c):
    h = tiles[t]; o = old[t]
    h = re.sub(r'data-scene="[^"]*"', f'data-scene="{c["id"]}"', h, count=1)
    dt = re.search(r'data-text="([^"]*)"', h).group(1); i = dt.rfind(o)
    if i < 0: die(f'{t} 찾기 글에 분류 없음')
    h = h.replace(f'data-text="{dt}"', f'data-text="{dt[:i]}{c["name"]}{dt[i+len(o):]}"', 1)
    return h.replace(f'<div class="tl-tags"><span class="sh">{o}</span>', f'<div class="tl-tags"><span class="sh">{c["name"]}</span>', 1)
done = {t: tile(t, c) for c in cats for t in c['tools']}
sl = {m.group(2): m.group(0) for m in re.finditer(r'<li data-scene="[^"]*"[^>]*title="([^"]*)">([^<]*)(?:<em>[^<]*</em>)?</li>', s)}
ws = [t for c in cats for t in c['soon']]
if len(ws) != len(set(ws)) or set(ws) != set(sl) or len(sl) != s.count('<li data-scene='): die(f'곧 나올 도구 불일치 {set(ws) ^ set(sl)}')
def soon(c):
    if not c['soon']: return ''
    return '\n    <div class="tl-soon"><p class="tl-soon-k">곧 나올 도구</p><ul>' + ''.join(re.sub(r'data-scene="[^"]*"', f'data-scene="{c["id"]}"', sl[t], count=1) for t in c['soon']) + '</ul></div>'
secs = '\n\n    '.join(f'<section class="tl-sec" id="scene-{c["id"]}" data-sec="{c["id"]}" aria-labelledby="h-{c["id"]}">\n    <h2 class="tl-sh" id="h-{c["id"]}">{c["icon"]} {c["name"]} <small>{c["desc"]} · 바로 쓰기 {len(c["tools"])}개</small></h2>\n    <div class="tl-tiles">\n      ' + '\n      '.join(done[t] for t in c['tools']) + '\n    </div>' + soon(c) + '\n    </section>' for c in cats)
a = s.index('<section class="tl-sec"'); b = s.rindex('</article>'); b = s.index('</section>', b) + len('</section>')
s = s[:a] + secs + s[b:]
menu = ''.join(f'<li><button type="button" class="aim-sb-catbtn" data-aim-scene="{c["id"]}" aria-pressed="false"><span>{c["icon"]} {c["name"]}</span><em class="aim-cat-cnt">{len(c["tools"])}</em></button></li>\n' for c in cats)
s = once(r'(?:<li><button type="button" class="aim-sb-catbtn" data-aim-scene="[a-z]+"[^\n]*</li>\n)+', menu, s, '왼쪽 메뉴')
s = re.sub(r'(업무 장면|기능별 분류) \(\d+\)', f'기능별 분류 ({len(cats)})', s)
chips = '<div class="tl-chips" data-axis="scene"><button type="button" class="tl-chip" data-v="" aria-pressed="true">전체</button>' + ''.join(f'<button type="button" class="tl-chip" data-v="{c["id"]}" aria-pressed="false">{c["name"]}</button>' for c in cats) + '</div>'
s = once(r'<div class="tl-chips" data-axis="scene">.*?</div>', chips, s, '분류 칩')
s = s.replace('업무 장면별 분류', '기능별 분류').replace('메뉴 및 업무 장면', '메뉴 및 기능별 분류').replace('「업무 장면」 칩', '「기능별 분류」 칩').replace('<p class="tl-row-k">업무 장면</p>', '<p class="tl-row-k">기능별 분류</p>')
s = s.replace('data-ss-scene="excel"', 'data-ss-scene="sales"').replace('data-ss-scene="calc"', 'data-ss-scene="money"')
wr(ip, s)
for c in cats:
    for t in c['tools']:
        p = root/f'content/{t}.html'; h = rd(p); o = old[t]
        h = once(r'<p class="lb-kick">바이브코딩 업무 도구 프롬프트 · [^<]+</p>', f'<p class="lb-kick">바이브코딩 업무 도구 프롬프트 · {c["name"]}</p>', h, f'{t} 머리글')
        head, tail = h.split('<section class="tl-more"', 1)
        tag = f'<div class="tl-tags"><span class="sh">{o}</span>'
        if head.count(tag) != 1: die(f'{t} 머리 분류 {head.count(tag)}곳')
        head = head.replace(tag, f'<div class="tl-tags"><span class="sh">{c["name"]}</span>')
        k = c['tools'].index(t); more = (c['tools'][k+1:] + c['tools'][:k])[:6]
        lst = ''
        for m in more:
            x = re.sub(r'<article class="tl-tile"[^>]*>', '<article class="tl-tile">', done[m], count=1)
            x = re.sub(r'(height="560")(?: loading="lazy")?', r'\1 loading="lazy"', x, count=1)
            lst += '      ' + x + '\n'
        tail = once(r'<h2 class="tl-sh" id="h-more">.*?</h2>', f'<h2 class="tl-sh" id="h-more">같은 분류 다른 도구 <small>{c["name"]} · {len(more)}개</small></h2>', tail, f'{t} 다른 도구')
        i = tail.index('<div class="tl-tiles">') + len('<div class="tl-tiles">'); j = tail.rindex('</article>') + len('</article>')
        tail = tail[:i] + '\n' + lst.rstrip('\n') + tail[j:]
        wr(p, head + '<section class="tl-more"' + tail)
print('분류', len(cats), '도구', len(want), '옮긴 도구', sum(old[t] != new[t] for t in want))
