# -*- coding: utf-8 -*-
# Собирает index.html «Академия СК, Тверской ФО» из исходного сайта (sk_src/index.html) + academy.js/css
import re, sys, io
HERE = __import__('os').path.dirname(__import__('os').path.abspath(__file__))
SRC = HERE + r'\..\sk_src\index.html'
OUT = r'C:\Users\Илья\Desktop\РМРП Фаилы\Академия_СК_Тверской\index.html'
s = open(SRC, encoding='utf-8').read()
fails = []
def rep(old, new, cnt=1, label=''):
    global s
    n = s.count(old)
    if (cnt == 'any' and n == 0) or (cnt != 'any' and n != cnt):
        fails.append('%s: ожидалось %s, найдено %d: %r' % (label or old[:40], cnt, n, old[:70]))
        return
    s = s.replace(old, new)
def rrep(pat, new, cnt=1, flags=0, label=''):
    global s
    r = re.compile(pat, flags)
    n = len(r.findall(s))
    if n != cnt:
        fails.append('%s: regex ожидалось %d, найдено %d' % (label or pat[:40], cnt, n)); return
    s = r.sub(lambda m: new, s)

# --- 1. бэкенд: демо-режим без Firebase
rep("if (!firebaseConfig || !firebaseConfig.apiKey || /ВСТАВЬТЕ/.test(firebaseConfig.apiKey)) { window.__skResolve({ error: 'nocfg' }); return; }",
    "if (/[?&]demo=1/.test(location.search) || !firebaseConfig || !firebaseConfig.apiKey || /ВСТАВЬТЕ/.test(firebaseConfig.apiKey) || /ВСТАВЬТЕ/.test(firebaseConfig.projectId || '')) { try { const L = await import('./local-backend.js'); window.__skResolve(L.createLocalBackend()); } catch (e) { console.error(e); window.__skResolve({ error: 'nocfg' }); } return; }",
    1, 'nocfg')
rep("const SYN = 'sk-gsu.example.com';", "const SYN = 'sk-academy.example.com';", 1, 'syn')
rep(r"@sk-gsu\.example\.com$", r"@sk-academy\.example\.com$", 1, 'syn2')

# --- 2. бренд и Тверской округ
rep('<small>ГСУ СК России по Республике Татарстан</small>', '<small>Тверской федеральный округ</small>', 1, 'logo')
rep('<h1>Система документооборота</h1><p class="sub">Главное следственное управление СК России по Республике Татарстан</p>',
    '<h1>Академия СК</h1><p class="sub">Тверской федеральный округ · подготовка к экзамену</p>', 1, 'login')
rep('СК Документы', 'Академия СК', 'any', 'brand')
rep('г. Казань, ул. Крестьянская Застава, дом 1', 'г. Москва, пл. Крестьянская Застава, д. 1', 2, 'addr')
rep("city:'г. Казань'", "city:'г. Москва'", 1, 'city')
rep('ilyhakakyxa@sledcom-kzn.ru', 'sk@rmrp.ru', 1, 'email')
rep('по Республике Татарстан', 'по Тверскому федеральному округу', 'any', 'tat')
rep('Общение сотрудников ГСУ', 'Общение курсантов и преподавателей', 'any', 'seedtxt')

# --- 2b. ссылки на статьи в бланках: нумерация законов Тверского ФО (из панели)
FZ = 'Федерального закона «О Следственном комитете Российской Федерации»'
rep('соответствии со статьями 10, 12 и 13 ' + FZ, 'соответствии со статьями 12 и 18 ' + FZ, 1, 't01')
rep('соответствии со статьёй 10 ' + FZ + ' и Трудовым', 'соответствии со статьёй 8 ' + FZ + ' и Трудовым', 1, 't02')
rep('в соответствии со статьёй 10 ' + FZ + '<\\/p>', 'в соответствии со статьёй 23 ' + FZ + '<\\/p>', 1, 't04')
rep('статьями 5.1 и 5.4 Уголовно-процессуального', 'статьями 22 и 25 Уголовно-процессуального', 1, 't05')
rep('статьями 5.2 и 5.3 Уголовно-процессуального', 'статьями 22-1 и 25 Уголовно-процессуального', 1, 't06')
rep('статьями 6.1 и 6.2 Уголовно-процессуального кодекса', 'статьями 7 и 10 Процессуального кодекса', 1, 't07')
rep('(ст. 8 ' + FZ + ')', '(ст. 13 ' + FZ + ')', 2, 't09')
rep('статьями 8.1 и 8.2 Уголовно-процессуального', 'статьёй 39 Уголовно-процессуального', 1, 't10')
rep('статьёй 8.5 Уголовно-процессуального', 'статьёй 38 Уголовно-процессуального', 1, 't11a')
rep('Обыск в жилище производить на основании судебного решения, за исключением случаев, не терпящих отлагательства (ст. 8.7 УПК РФ).',
    'До начала обыска предложить добровольно выдать подлежащие изъятию предметы, документы и ценности (ст. 38 УПК РФ).', 1, 't11b')
rep('статьями 9.1 и 9.2 Уголовно-процессуального', 'статьёй 30 Уголовно-процессуального', 1, 't12')
rep('статьёй 10.3 Уголовно-процессуального', 'статьёй 22-1 Уголовно-процессуального', 1, 't13')
rep('(ст. 10.5 УПК РФ)', '(ст. 30-2 УПК РФ)', 1, 't14')
rep('На основании статей 14 и 21 ' + FZ, 'На основании статей 64 и 65-5 Уголовно-процессуального кодекса Российской Федерации', 1, 't15')
rep('на основании пункта «в» статьи 14 и части 2 статьи 19 ' + FZ, 'на основании пункта 3 части 1 статьи 7 и части 1 статьи 13 ' + FZ, 1, 't16')
rep('в соответствии со статьёй 30 ' + FZ, 'в соответствии со статьёй 14 ' + FZ, 1, 't17')
rep('Подтверждаю, что соответствую требованиям статьи 13 ' + FZ + ': являюсь гражданином Российской Федерации, не имею гражданства иностранного государства, достиг(ла) возраста 21 года, имею высшее юридическое образование, не имею неснятой или непогашенной судимости, не состою в политических партиях и даю согласие на оформление допуска к сведениям, составляющим государственную тайну.',
    'Подтверждаю достоверность указанных сведений и готовность пройти проверку знаний законодательства Российской Федерации.', 1, 't19')
# сроки: в законах Твери есть только 24 ч на копию постановления о возбуждении (ст. 25.4 УПК)
rep("var DUE={'05':{h:24,l:'Направить копию постановления прокурору (ст. 5.4 УПК)'},'06':{h:24,l:'Направить копию постановления об отказе (ч. 3 ст. 5.3 УПК)'},'07':{h:12,l:'Письменно уведомить прокурора о задержании (ч. 3 ст. 6.2 УПК)'},'12':{h:72,l:'Предъявить обвинение (ч. 2 ст. 9.2 УПК)'}};",
    "var DUE={'05':{h:24,l:'Направить копию постановления прокурору (ч. 4 ст. 25 УПК)'}};", 1, 'due')

# --- 3. роли
rep("var ROLES={admin:'Руководитель',lead:'Старший состав',staff:'Сотрудник',intern:'Стажёр'};",
    "var ROLES={admin:'Начальник академии',lead:'Преподаватель',staff:'Следователь',intern:'Курсант'};", 1, 'roles')
rep("не добавлена в ГСУ. Обратитесь к руководителю.", "не добавлена в академию. Обратитесь к начальнику академии.", 1)
rep("отключена руководителем.", "отключена начальником академии.", 1)
rep("создайте учётную запись руководителя.", "создайте учётную запись начальника академии.", 1)
rep('placeholder="Руководитель ГСУ"', 'placeholder="Начальник академии"', 1)
rep('>Создать руководителя<', '>Создать начальника академии<', 1)
rep('Недоступно стажёру', 'Недоступно курсанту', 2)
rep('Вы стажёр: номер присваивает и документ подписывает старший состав.', 'Вы курсант: номер присваивает и документ подписывает преподаватель.', 1)
rep('Автор и старший состав', 'Автор и преподаватели', 1)
rep('Этот бланк стажёру недоступен', 'Этот бланк курсанту недоступен', 2)
rep("'+(s.role==='intern'?' selected':'')+'>Стажёр</option>", "'+(s.role==='intern'?' selected':'')+'>Курсант</option>", 1, 'sel1')
rep(">Старший состав</option>", ">Преподаватель</option>", 1, 'sel2')
rep(">Руководитель</option></select>", ">Начальник академии</option></select>", 1, 'sel3')
rep('Учётная запись руководителя создана', 'Учётная запись начальника академии создана', 1)
rep('Они создаются автоматически при первом входе руководителя.', 'Они создаются автоматически при первом входе начальника академии.', 1)
rep('Каналы создаёт старший состав.', 'Каналы создают преподаватели.', 1)
rep('Писать в этот канал может только старший состав.', 'Писать в этот канал могут только преподаватели.', 1)
rep("'Сотрудники и выше (без стажёров)'", "'Следователи и выше (без курсантов)'", 1)
rep("'Старший состав и выше'", "'Преподаватели и выше'", 1)
rep("'Только руководитель'", "'Только начальник академии'", 2)
rep("'Только старший состав'", "'Только преподаватели'", 1)
rep('Закрепляет старший состав.', 'Закрепляют преподаватели.', 1)
rep('Шаблоны ГСУ от старшего состава', 'Шаблоны академии от преподавателей', 1)
rep('(стажёрам номер присваивает старший состав)', '(курсантам номер присваивает преподаватель)', 1)
rep('Шапку бланка и счётчики меняет руководитель.', 'Шапку бланка и счётчики меняет начальник академии.', 1)
rep('Вы стажёр:', 'Вы курсант:', 1)
rep('Номер присваивает и подписывает старший состав.', 'Номер присваивает и подписывает преподаватель.', 1)
# теги ролей в чате
rrep(r"rb=st\.role==='admin'\?'<span class=\"rtag gold\">Руководитель</span>':st\.role==='lead'\?'<span class=\"rtag blue\">Ст\. состав</span>':st\.role==='intern'\?'<span class=\"rtag grey\">Стажёр</span>':'';",
     "rb=roleTag(st.role);", 1, 0, 'rtag')

# --- 4. законы
rrep(r"^var LAWABB=.*$",
     "var LAWABB={konst:'Конституции РФ',fzsk:'ФЗ «О Следственном комитете»',fzprok:'ФЗ «О Прокуратуре»',fzpol:'ФЗ «О полиции»',uk:'УК РФ',upk:'УПК РФ',pk:'ПК РФ',koap:'КоАП',advokat:'ФЗ «Об адвокатуре»',gosluzhba:'ФЗ «О государственной службе»',tk:'ТК РФ',gk:'ГК РФ'};",
     1, re.M, 'lawabb')

# --- 5. каналы: сид, голосовые каналы
SEED = ("var SEED=[{name:'общий',topic:'Общение курсантов и преподавателей',cat:'Основное',minRank:1,writeRank:1,type:'text'},"
 "{name:'объявления',topic:'Расписание, экзамены, важные сообщения. Пишут преподаватели.',cat:'Основное',minRank:1,writeRank:3,type:'text'},"
 "{name:'вопросы-по-закону',topic:'Спрашивайте про УПК, ПК, УК, ФЗ о СК и правила проекта',cat:'Подготовка',minRank:1,writeRank:1,type:'text'},"
 "{name:'разбор-экзамена',topic:'Разбираем ошибки после пробных экзаменов',cat:'Подготовка',minRank:1,writeRank:1,type:'text'},"
 "{name:'практика-бланков',topic:'Постановления, протоколы, рапорты: выкладывайте черновики на проверку',cat:'Подготовка',minRank:1,writeRank:1,type:'text'},"
 "{name:'преподаватели',topic:'Только для преподавателей',cat:'Преподаватели',minRank:3,writeRank:1,type:'text'},"
 "{name:'лекторий',topic:'Лекции: говорят преподаватели, остальные слушают',cat:'Голосовые каналы',minRank:1,writeRank:3,type:'voice'},"
 "{name:'практика-1',topic:'Разбор бланков и ситуаций голосом',cat:'Голосовые каналы',minRank:1,writeRank:1,type:'voice'},"
 "{name:'практика-2',topic:'Вторая комната для групповой работы',cat:'Голосовые каналы',minRank:1,writeRank:1,type:'voice'},"
 "{name:'экзаменационная',topic:'Устный экзамен: курсант и преподаватели',cat:'Голосовые каналы',minRank:1,writeRank:1,type:'voice'},"
 "{name:'комната-отдыха',topic:'Неформальное общение',cat:'Голосовые каналы',minRank:1,writeRank:1,type:'voice'}];")
rrep(r"^var SEED=.*$", SEED, 1, re.M, 'seed')
rep("Object.assign({},c,{type:'text',order:i+1,", "Object.assign({},c,{type:c.type||'text',order:i+1,", 1, 'seedtype')
rep("cats[k].forEach(function(c){var un=unread(c);h+='<a class=\"chan'", "cats[k].forEach(function(c){if(c.type==='voice'){h+=vChanHTML(c);return;}var un=unread(c);h+='<a class=\"chan'", 1, 'chanlist')
rep(" if(chs.length)openChannel(chs[0].id);", " chs=chs.filter(function(c){return c.type!=='voice';});if(chs.length)openChannel(chs[0].id);", 1, 'autoopen')
rep("return '#'+c.name;}", "return (c.type==='voice'?'🔊 ':'#')+c.name;}", 1, 'chantitle')
rep("</div><div id=\"msgs\" class=\"msgs\"></div><div id=\"cmpbar\"></div>'", "</div>'+(c.type==='voice'?'<div id=\"vpanel\" class=\"vpanel\"></div>':'')+'<div id=\"msgs\" class=\"msgs\"></div><div id=\"cmpbar\"></div>'", 1, 'vpanelhtml')
rep(" paintBar();paintMsgs();\n}\nfunction chatSoft", " paintBar();paintMsgs();vPanel();\n}\nfunction chatSoft", 1, 'vpanelcall')
rep('<div class="field"><label>Описание</label><input class="inp" id="ch_topic"',
    '<div class="field"><label>Тип канала</label><select class="inp" id="ch_type"\'+(id?\' disabled\':\'\')+\'><option value="text">Текстовый (#)</option><option value="voice"\'+((c.type===\'voice\')?\' selected\':\'\')+\'>Голосовой</option></select></div><div class="field"><label>Описание</label><input class="inp" id="ch_topic"', 1, 'chtype')
rep("<label>Кто может писать</label>", "<label>Кто может писать (в голосовом: говорить)</label>", 1, 'chwr')
rep("Object.assign(rec,{type:'text',order:maxo+1,", "Object.assign(rec,{type:($('#ch_type')?$('#ch_type').value:'text'),order:maxo+1,", 1, 'chsave')

# --- 6. экзамен вместо викторины
rep("it('quiz','','check','Викторина')", "it('exam','','cap','Экзамен')", 1, 'navexam')
rep("a('nav','data-view=\"quiz\" data-filter=\"\"','check','Викторина')", "a('nav','data-view=\"exam\" data-filter=\"\"','cap','Подготовка к экзамену')", 1, 'moreexam')
rep("['check','Викторина','nav',{view:'quiz',filter:''}]", "['cap','Подготовка к экзамену','nav',{view:'exam',filter:''}]", 1, 'palexam')
rep("&&S.view!=='quiz')renderMain();", "&&S.view!=='quiz'&&S.view!=='exam')renderMain();", 1, 'soft')
rep(" if(S.view==='quiz')return renderQuiz();", " if(S.view==='quiz')return renderQuiz();\n if(S.view==='exam')return renderExam();", 1, 'dispatch')

# --- 7. жизненный цикл: голос и экзамен стартуют/останавливаются вместе с данными
rep("function startData(){\n", "function startData(){\n vStart();\n", 1, 'startdata')
rep("clearInterval(presT);if(S.chat.unsub)", "clearInterval(presT);vStop();if(X.sub){X.sub();X.sub=null;}X.mine=null;X.list=null;X.stage='home';if(S.chat.unsub)", 1, 'stopdata')
rep("S.SKB=SKB;S.db=SKB.db;SKB.onAuth(onAuth);", "S.SKB=SKB;S.db=SKB.db;if(SKB.demo)showDemo();SKB.onAuth(onAuth);", 1, 'boot')

# --- 8. вставка CSS и JS
css = open(HERE + r'\academy.css', encoding='utf-8').read()
js = open(HERE + r'\academy.js', encoding='utf-8').read()
js += """
function showDemo(){
 var b=document.createElement('div');b.id='demobar';
 b.innerHTML='Демо-режим: данные хранятся только в этом браузере. Две вкладки = два пользователя. <a data-act="demoreset">Сбросить демо</a>';
 document.body.appendChild(b);
}
ACT.demoreset=function(){if(confirm('Удалить все демо-данные в этом браузере?'))S.SKB.reset();};
"""
rep("</style>", css + "</style>", 1, 'css')   # первый </style>
rep("\nboot();\n})();\n</script>", "\n" + js + "\nboot();\n})();\n</script>", 1, 'js')

if fails:
    io.open(HERE + r'\build_fails.txt', 'w', encoding='utf-8').write('\n'.join(fails))
    print('FAILS', len(fails)); sys.exit(1)
open(OUT, 'w', encoding='utf-8', newline='\n').write(s)
print('OK', len(s))
