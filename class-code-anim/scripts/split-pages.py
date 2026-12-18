# © BUYLIFE. 한 장짜리 content/index.html(v1.05, port-original.mjs 결과)을 왼쪽 메뉴 1개 = 페이지 1개로 나눈다.
# 결과: content/shell.html(틀) + content/pages/<주소>.html 9개. 글자 수가 어긋나면 멈춘다.
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[1]; src = root/'content/index.html'
if not src.exists(): sys.exit('content/index.html 이 없음(이미 나눔)')
s = src.read_bytes().decode('utf-8')
def die(m): sys.exit('중단: ' + m)
def one(a, b, t):
    if t.count(a) != 1: die(f'{t.count(a)}곳 {a[:50]}')
    return t.replace(a, b)
ids = ['diff', 'extreme', 'clock', 'layers', 'all', 'cards', 'recipes', 'start', 'tools']
pos = [re.search(rf'  <section [^>]*\bid="{i}"', s).start() for i in ids]
notes = s.index('  <section class="box notes"'); end = s.index('</div>\n<div class="toast"')
if pos != sorted(pos): die('순서')
cut = pos + [notes, end]
sec = {i: s[cut[k]:cut[k+1]].strip('\n') for k, i in enumerate(ids)}; sec['notes'] = s[notes:end].strip('\n')
wrap = s.index('<div class="wrap">') + len('<div class="wrap">'); hero = s[s.index('  <header class="hero">'):pos[0]].strip('\n')
pause = '  <div class="ctl pg-ctl"><button type="button" id="pause" aria-pressed="false">⏸ 멈추기</button></div>\n'
hero = re.sub(r'\n    <nav class="toc".*?</nav>', '', hero, flags=re.S); hero = one('\n    <div class="ctl"><button type="button" id="pause" aria-pressed="false">⏸ 멈추기</button></div>', '', hero)
hero = one('아래 카드에서', '왼쪽 메뉴 「카드 56가지」에서', hero)
url = {i: '/' if i == 'diff' else '/' + i for i in ids}
data = re.search(r'<script type="application/json" id="caData">.*?</script>', sec['cards'], re.S).group(0)
cards = set(re.findall(r'<article class="ccard" id="(\w+)"', sec['cards']))
if len(cards) != 56: die('카드 수')
lay = re.findall(r'<article class="layer" id="layer-(\w+)".*?(<p class="order-txt">.*?</p>)', sec['layers'], re.S)
if len(lay) != 7: die('겹 수')
def links(i, t):
    def r(m):
        h = m.group(1)
        if h in url: return f'href="{url[h]}"'
        if h in cards: return m.group(0) if i == 'cards' else f'href="/cards#{h}"'
        if f'id="{h}"' in t: return m.group(0)
        die(f'{i} 안의 #{h} 갈 곳 없음')
    return re.sub(r'href="#([^"]+)"', r, t)
def title(i, t):  # 페이지마다 큰 제목은 h1 하나
    if i == 'diff': return t
    t, n = re.subn(rf'<h2 id="h-{i}">(.*?)</h2>', rf'<h1 class="pg-h1" id="h-{i}">\1</h1>', t)
    if n != 1: die(f'{i} 제목')
    return t
sec['start'] = one('위에서 고른 카드의 문장', '<a href="#cards">「카드 56가지」</a>에서 고른 카드의 문장', sec['start'])
js = {'extreme': ['extreme.js'], 'clock': ['layers.js'], 'layers': ['layers.js'], 'all': ['layers.js'], 'cards': ['layers.js', 'cards.js'], 'recipes': ['cards.js']}
menu = dict(re.findall(r'data-aim-sec="(\w+)"><span>(.*?)</span>', s))
(root/'content/pages').mkdir(exist_ok=True)
for k, i in enumerate(ids):
    t = sec[i]
    if i == 'diff': t = hero + '\n\n' + t
    if i == 'cards': t += '\n\n' + sec['notes']
    if i == 'recipes': t += '\n' + data
    if i == 'all': t += '\n  <div hidden>' + ''.join(f'<div class="layer" data-k="{a}">{b}</div>' for a, b in lay) + '</div>'
    if i in ('layers', 'all', 'cards'): t = pause + t
    t = links(i, title(i, t))
    pv = f'<a href="{url[ids[k-1]]}"><small>← 이전</small>{menu[ids[k-1]]}</a>' if k else '<span></span>'
    nx = f'<a class="nx" href="{url[ids[k+1]]}"><small>다음 →</small>{menu[ids[k+1]]}</a>' if k < 8 else '<span></span>'
    t += f'\n  <nav class="pg-nav" aria-label="이전·다음 페이지">{pv}{nx}</nav>'
    t += ''.join(f'\n<script {"defer" if j == "extreme.js" else chr(116)+"ype=" + chr(34) + "module" + chr(34)} src="/{j}"></script>' for j in js.get(i, []))
    (root/f'content/pages/{"index" if i == "diff" else i}.html').write_bytes((t + '\n').encode('utf-8'))
sh = s[:wrap] + '\n{{page}}\n' + s[end:]
for j in ['<script type="module" src="layers.js"></script>\n', '<script type="module" src="cards.js"></script>\n', '<script src="extreme.js" defer></script>\n']: sh = one(j, '', sh)
for i in ids: sh = re.sub(rf'class="aim-sb-catbtn(?: is-active)?" href="#{i}" data-aim-sec="{i}"', f'class="aim-sb-catbtn" href="{url[i]}" data-aim-sec="{i}"', sh)
if 'href="#' in sh: die('틀에 앵커가 남음')
sh = one('<title>🎬 바이브코딩 애니메이션 바이블 | AIMaster AI Class</title>', '<title>{{title}} | AIMaster AI Class</title>', sh)
sh = one('<link rel="canonical" href="https://class-code-anim.buylife.xyz/" />', '<link rel="canonical" href="https://class-code-anim.buylife.xyz{{path}}" />', sh)
sh = one('<style id="aim-shell-css">', '''<style id="aim-page-css">
.pg-h1{font-size:clamp(22px,3vw,30px);margin:0 0 6px}.xdemos>.pg-h1{margin:0}.pg-ctl{margin:0 0 12px;display:flex;justify-content:flex-end}
.wrap>.box:first-child,.wrap>.pg-ctl+.box,.wrap>.xdemos:first-child,.wrap>section:first-child,.wrap>.pg-ctl+section{margin-top:0!important}
.pg-nav{display:flex;justify-content:space-between;gap:12px;margin:34px 0 10px}.pg-nav a{flex:0 1 auto;min-width:min(46%,220px);padding:12px 16px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink);font-weight:800;font-size:15px;text-decoration:none}.pg-nav a:hover{border-color:var(--warm-line)}.pg-nav small{display:block;font-size:12.5px;font-weight:700;color:var(--dim)}.pg-nav .nx{text-align:right}
</style>
<style id="aim-shell-css">''', sh)
(root/'content/shell.html').write_bytes(sh.encode('utf-8')); src.unlink(); print('페이지', len(ids), '틀', len(sh))
