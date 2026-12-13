import re, json, html, os, shutil, collections
src = r"C:\Users\Илья\Desktop\РМРП Фаилы\Законка_Прокуратура.ahk"
zipl = r"..\sk_src\laws"
out = r"C:\Users\Илья\Desktop\РМРП Фаилы\Академия_СК_Тверской\laws"
os.makedirs(out, exist_ok=True)
raw = open(src, encoding='utf-8-sig').read().split('\n')
lines = []
for l in raw:
    m = re.match(r'\s*html \.= "(.*)`r`n"\s*$', l)
    if m: lines.append(m.group(1).replace('""', '"'))
txt = '\n'.join(lines)
def clean(s):
    s = re.sub(r'<br\s*/?>', '\n', s); s = re.sub(r'</p>', '\n', s); s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    return re.sub(r'\n{2,}', '\n', s).strip()
tok = re.compile(r'<div class="law-chapter">(.*?)</div>|<div class="law-acc-item" id="art-([a-z0-9]+)-([^"]+)">(.*?)</div>\s*</div>', re.S)
laws = collections.OrderedDict(); chap = ''; lastcode = None
for m in tok.finditer(txt):
    if m.group(1) is not None:
        chap = clean(m.group(1)); continue
    code, num, body = m.group(2), m.group(3), m.group(4)
    if code != lastcode: chap = chap if lastcode is None and False else chap; lastcode = code
    mt = re.search(r'<span class="law-acc-title">(.*?)</span>', body, re.S)
    title = clean(mt.group(1)) if mt else ''
    mb = re.search(r'<div class="law-acc-body">(.*)', body, re.S)
    text = clean(mb.group(1)) if mb else ''
    laws.setdefault(code, []).append({'h': 'Статья %s. %s' % (num, title), 'g': chap, 't': text})
TITLES = {
 'sk': ('fzsk', 'Федеральный закон «О Следственном Комитете»'),
 'prok': ('fzprok', 'Федеральный закон «О Прокуратуре»'),
 'police': ('fzpol', 'Федеральный закон «О полиции»'),
 'uk': ('uk', 'Уголовный Кодекс Российской Федерации'),
 'upk': ('upk', 'Уголовно-Процессуальный Кодекс'),
 'pk': ('pk', 'Процессуальный Кодекс Российской Федерации'),
 'koap': ('koap', 'Кодекс об административных правонарушениях'),
 'advokat': ('advokat', 'Федеральный закон «Об адвокатуре»'),
 'gosluzhba': ('gosluzhba', 'Федеральный закон «О государственной службе»'),
 'rezhimy': ('rezhimy', 'Федеральный конституционный закон «Об особых режимах»'),
 'gostajna': ('gostajna', 'Федеральный закон «О государственной тайне»'),
 'territorii': ('territorii', 'Федеральный закон «О закрытых территориях»'),
 'oruzhie': ('oruzhie', 'Федеральный закон «Об оружии»'),
}
zi = {x['id']: x for x in json.load(open(os.path.join(zipl, 'index.json'), encoding='utf-8'))}
index = []
def put(id_, title, kind, secs):
    json.dump({'id': id_, 'title': title, 'kind': kind, 'sections': secs}, open(os.path.join(out, id_ + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    index.append({'id': id_, 'title': title, 'kind': kind, 'count': len(secs), 'chars': sum(len(s['t']) for s in secs)})
def keep(id_):
    d = json.load(open(os.path.join(zipl, id_ + '.json'), encoding='utf-8'))
    put(id_, d['title'], d['kind'], d['sections'])
order = ['konst', 'sk', 'prok', 'police', 'uk', 'upk', 'pk', 'koap', 'advokat', 'gosluzhba', 'rezhimy', 'gostajna', 'territorii', 'oruzhie']
for k in order:
    if k == 'konst': keep('konst'); continue
    nid, title = TITLES[k]; put(nid, title, 'law', laws[k])
for k in ['tk', 'gk', 'r_proj', 'r_gos', 'r_dop', 'r_lead', 'r_opg', 'r_rob', 'r_raid']: keep(k)
json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
open('laws_report.txt', 'w', encoding='utf-8').write('\n'.join('%s | %s | %d | %d' % (i['id'], i['title'], i['count'], i['chars']) for i in index))
print(len(index))
