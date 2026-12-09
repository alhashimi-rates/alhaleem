"""توليد ملف السيرة والصحابة والغزوات من مصادر في الملكية العامة.

المصادر (ويكي مصدر العربي، مؤلفات في الملكية العامة):
  - «سيرة ابن هشام» لابن هشام (ت ٢١٣هـ) — المجلد الأول المتاح على ويكي مصدر.
  - «البداية والنهاية» لابن كثير (ت ٧٧٤هـ) — أبواب مختارة: الخلفاء الراشدون
    وأشهر الصحابة والغزوات.

النص يُنقل كما هو بعد إزالة ترميز الويكي فقط. كل فقرة يذكر فيها المصدر نفسه
ضعفًا أو إسرائيلية أو نكارة تُعلَّم بـ w=1 ليظهر عليها تنبيه في التطبيق.

المخرج: sira.json
{"books": [{"id", "title", "note", "items": [{"id", "title", "book", "paras": [{"t", "w"}]}]}]}
"""

import json
import re
import time
import urllib.parse
import urllib.request

API = 'https://ar.wikisource.org/w/api.php'
UA = 'alhaleem-app-builder/1.0 (educational app; contact: user)'
OUT = 'sira.json'
DELAY = 3.0

TEMPLATES = {
    'صل': 'صلى الله عليه وسلم',
    'صلى الله عليه وسلم': 'صلى الله عليه وسلم',
    'عليه السلام': 'عليه السلام',
    'عليهما السلام': 'عليهما السلام',
    'ع': 'عليه السلام',
    'رضي الله عنه': 'رضي الله عنه',
    'رضي الله عنها': 'رضي الله عنها',
    'رضي الله عنهم': 'رضي الله عنهم',
}

WARN_WORDS = [
    'إسرائيل', 'الإسرائيليات', 'ضعيف', 'لا يصح', 'لا يثبت', 'منكر', 'موضوع',
    'باطل', 'لا أصل له', 'كذب', 'مرسل', 'منقطع', 'في إسناده', 'لا يعرف',
]

# أبواب «البداية والنهاية» المختارة: (الجزء, عنوان الباب في ويكي مصدر)
BIDAYA = [
    ('الجزء الخامس', 'خلافة أبي بكر الصديق'),
    ('الجزء الخامس', 'خلافة عمر بن الخطاب'),
    ('الجزء السابع', 'خلافة عثمان بن عفان'),
    ('الجزء السابع', 'خلافة علي بن أبي طالب'),
    ('الجزء الثالث', 'غزوة بدر'),
    ('الجزء الرابع', 'غزوة أحد'),
    ('الجزء الرابع', 'غزوة الخندق'),
    ('الجزء الرابع', 'غزوة خيبر'),
    ('الجزء الرابع', 'فتح مكة'),
    ('الجزء الرابع', 'غزوة حنين'),
    ('الجزء الرابع', 'غزوة تبوك'),
    ('الجزء الثامن', 'بلال بن رباح'),
    ('الجزء الثامن', 'خالد بن الوليد'),
    ('الجزء الثامن', 'سعد بن أبي وقاص'),
    ('الجزء الثامن', 'الزبير بن العوام'),
    ('الجزء الثامن', 'طلحة بن عبيد الله'),
    ('الجزء الثامن', 'أبو عبيدة'),
    ('الجزء الثامن', 'سلمان الفارسي'),
    ('الجزء الثامن', 'أبو ذر'),
    ('الجزء الثامن', 'مصعب بن عمير'),
    ('الجزء الثامن', 'حمزة بن عبد المطلب'),
    ('الجزء الثامن', 'جعفر بن أبي طالب'),
    ('الجزء الثامن', 'أبو بكر الصديق'),
    ('الجزء الثامن', 'عمر بن الخطاب'),
    ('الجزء الثامن', 'عثمان بن عفان'),
    ('الجزء الثامن', 'علي بن أبي طالب'),
    ('الجزء الثامن', 'معاذ بن جبل'),
    ('الجزء الثامن', 'أبي بن كعب'),
    ('الجزء الثامن', 'زيد بن ثابت'),
    ('الجزء الثامن', 'عبد الله بن مسعود'),
    ('الجزء الثامن', 'أبو هريرة'),
    ('الجزء الثامن', 'عبد الله بن عباس'),
    ('الجزء الثامن', 'عبد الله بن عمر'),
    ('الجزء الثامن', 'أنس بن مالك'),
    ('الجزء التاسع', 'الحسن بن علي'),
    ('الجزء التاسع', 'الحسين بن علي'),
]


def api(**kw):
    kw.setdefault('format', 'json')
    kw.setdefault('formatversion', '2')
    req = urllib.request.Request(API + '?' + urllib.parse.urlencode(kw), headers={'User-Agent': UA})
    for attempt in range(6):
        try:
            return json.loads(urllib.request.urlopen(req, timeout=120).read().decode('utf-8'))
        except Exception as e:
            wait = 15 + 10 * attempt
            print('api retry', attempt + 1, 'after', wait, 's:', str(e)[:60])
            time.sleep(wait)
    raise RuntimeError('api failed: ' + str(kw))


def wikitext(title):
    """نص الصفحة الخام عبر action=raw، مع إعادة محاولة وتباعد، ولا يوقف البناء لو فشلت صفحة."""
    url = 'https://ar.wikisource.org/wiki/' + urllib.parse.quote(title.replace(' ', '_')) + '?action=raw'
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            txt = urllib.request.urlopen(req, timeout=120).read().decode('utf-8')
            time.sleep(DELAY)
            return txt
        except Exception as e:
            print('retry', attempt + 1, title, e)
            time.sleep(4 * (attempt + 1))
    print('skip page:', title)
    time.sleep(DELAY)
    return None


def allpages(prefix):
    out, cont = [], None
    while True:
        kw = dict(action='query', list='allpages', apprefix=prefix, aplimit=500)
        if cont:
            kw['apcontinue'] = cont
        try:
            d = api(**kw)
        except Exception as e:
            print('allpages stopped early at', len(out), 'pages:', str(e)[:80])
            break
        time.sleep(DELAY)
        out += [p['title'] for p in d['query']['allpages']]
        cont = d.get('continue', {}).get('apcontinue')
        if not cont:
            break
    return out


def search(q):
    d = api(action='query', list='search', srsearch=q, srlimit=3)
    time.sleep(DELAY)
    return [r['title'] for r in d['query']['search']]


def clean(text):
    text = re.sub(r'<ref[^>]*/>', '', text)
    text = re.sub(r'<ref[^>]*>.*?</ref>', '', text, flags=re.S)
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'\{\{([^{}]*)\}\}', lambda m: TEMPLATES.get(re.sub(r'\|.*$', '', m.group(1)).strip(), ''), text)
    text = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', text)
    text = re.sub(r'\[\[([^\]]*)\]\]', r'\1', text)
    text = text.replace("'''", '').replace("''", '')
    text = re.sub(r'^[*:#]+\s*', '', text, flags=re.M)
    text = re.sub(r'<[^>]+>', '', text)
    text = text.replace('&nbsp;', ' ')
    text = re.sub(r'[ \t]+', ' ', text)
    return text.strip()


def paragraphs(body):
    out = []
    for raw in re.split(r'\n\s*\n', body):
        p = re.sub(r'\s*\n\s*', ' ', clean(raw)).strip()
        if len(p) < 40:
            continue
        out.append({'t': p, 'w': 1 if any(w in p for w in WARN_WORDS) else 0})
    return out


def main():
    items = []
    nid = 0

    # ١) سيرة ابن هشام — المجلد الأول
    try:
        pages = [p for p in allpages('سيرة ابن هشام/المجلد الأول/') if p.count('/') == 2]
    except Exception as e:
        print('allpages failed, using fallback list:', e)
        pages = []
    for title in pages:
        body = wikitext(title)
        if not body:
            continue
        paras = paragraphs(body)
        if not paras:
            continue
        nid += 1
        items.append({'id': nid, 'title': title.split('/')[-1], 'book': 'سيرة ابن هشام', 'vol': 'المجلد الأول', 'paras': paras})

    # ٢) البداية والنهاية — أبواب مختارة بمطابقة العنوان بالضبط (لا بالبحث)
    wanted = [name for _, name in BIDAYA]
    index = {}
    try:
        for t in allpages('البداية والنهاية/'):
            if t.count('/') != 2:
                continue
            suffix = t.split('/')[-1].strip()
            index.setdefault(suffix, t)
    except Exception as e:
        print('bidaya index failed:', e)

    for vol, name in BIDAYA:
        target = index.get(name)
        if not target:
            def ok(suf):
                rest = suf[len(name):].strip()
                if rest.startswith(('بن ', 'بنت ', 'ابن ', 'ابنة ')):
                    return False
                return len(rest) <= 30
            cands = sorted(
                ((len(suf), t) for suf, t in index.items() if suf.startswith(name) and ok(suf)),
            )
            target = cands[0][1] if cands else None
        if not target:
            print('skip (not found):', name)
            continue
        body = wikitext(target)
        if not body:
            continue
        paras = paragraphs(body)
        if len(paras) < 3:
            print('skip (stub):', target)
            continue
        nid += 1
        items.append({'id': nid, 'title': target.split('/')[-1], 'book': 'البداية والنهاية', 'vol': target.split('/')[1], 'paras': paras})

    seen = set()
    uniq = []
    for it in items:
        key = (it['book'], it['title'])
        if key in seen:
            continue
        seen.add(key)
        uniq.append(it)
    items = uniq

    payload = {
        'books': [
            {'id': 'sira', 'title': 'سيرة ابن هشام', 'note': 'المجلد الأول المتاح على ويكي مصدر، والنص منقول كما هو.'},
            {'id': 'bidaya', 'title': 'البداية والنهاية', 'note': 'أبواب مختارة: الخلفاء والصحابة والغزوات، والنص منقول كما هو.'},
        ],
        'items': items,
        'note': 'النصوص منقولة كما هي من ويكي مصدر. الفقرة المعلَّمة فيها ذكر ضعف أو إسرائيلية بكلام المصدر نفسه.',
    }
    if len(items) < 5:
        raise SystemExit('too few items: ' + str(len(items)))
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
    print(OUT, len(items), 'items', sum(len(i['paras']) for i in items), 'paragraphs')


if __name__ == '__main__':
    main()
