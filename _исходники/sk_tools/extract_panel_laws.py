import re, json, html, sys, collections
src = r"C:\Users\Илья\Desktop\РМРП Фаилы\Законка_Прокуратура.ahk"
raw = open(src, encoding='utf-8-sig').read().split('\n')
lines = []
for l in raw:
    m = re.match(r'\s*html \.= "(.*)`r`n"\s*$', l)
    if m:
        lines.append(m.group(1).replace('""', '"'))
txt = '\n'.join(lines)
# accordion items
items = re.findall(r'<div class="law-acc-item" id="art-([a-z0-9]+)-([^"]+)">(.*?)</div>\s*</div>', txt, flags=re.S)
def clean(s):
    s = re.sub(r'<br\s*/?>', '\n', s)
    s = re.sub(r'</p>', '\n', s)
    s = re.sub(r'<[^>]+>', '', s)
    return html.unescape(s).strip()
laws = collections.OrderedDict()
for code, num, body in items:
    mh = re.search(r'data-label="([^"]*)"', body)
    label = html.unescape(mh.group(1)) if mh else ''
    mt = re.search(r'<span class="law-acc-title">(.*?)</span>', body, flags=re.S)
    title = clean(mt.group(1)) if mt else ''
    mb = re.search(r'<div class="law-acc-body">(.*)', body, flags=re.S)
    text = clean(mb.group(1)) if mb else ''
    laws.setdefault(code, []).append({'num': num, 'title': title, 'text': text, 'label': label})
json.dump(laws, open('panel_laws.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for k, v in laws.items():
    print(k, len(v), v[0]['label'][:60], '|', sum(len(x['text']) for x in v))
