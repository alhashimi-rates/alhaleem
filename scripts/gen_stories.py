"""توليد ملف قصص الأنبياء من «قصص الأنبياء» لابن كثير.

المصدر: ويكي مصدر العربي (ar.wikisource.org)، والمؤلَّف نفسه في الملكية العامة
(ابن كثير ت ٧٧٤هـ). النص يُنقل كما هو من المصدر بعد إزالة ترميز الويكي فقط،
بدون تعديل في الكلام ولا اختصار.

المخرج: stories.json بصيغة
{"book": "قصص الأنبياء لابن كثير", "stories": [{"id", "title", "paras": [{"t": نص, "w": 1 إن كان فيها تنبيه}]}]}

الفقرة التي يذكر المصدر نفسه فيها ضعفًا أو إسرائيلية أو نكارة تُعلَّم بـ w=1
ليظهر عليها تنبيه في التطبيق.
"""

import json
import re
import urllib.parse
import urllib.request

API = 'https://ar.wikisource.org/w/api.php'
PAGES = [
    'قصص الأنبياء لابن كثير/الجزء الأول',
    'قصص الأنبياء لابن كثير/الجزء الثاني',
]
OUT = 'stories.json'

TEMPLATES = {
    'صل': 'صلى الله عليه وسلم',
    'صلى الله عليه وسلم': 'صلى الله عليه وسلم',
    'عليه السلام': 'عليه السلام',
    'عليهما السلام': 'عليهما السلام',
    'عليهما الصلاة والسلام': 'عليهما الصلاة والسلام',
    'ع': 'عليه السلام',
    'رضي الله عنه': 'رضي الله عنه',
    'رضي الله عنها': 'رضي الله عنها',
    'رضي الله عنهم': 'رضي الله عنهم',
    'تعالى': 'تعالى',
    'عز وجل': 'عز وجل',
}

# كلمات تدل على أن المصدر نفسه نبّه على ضعف الرواية أو كونها إسرائيلية
WARN_WORDS = [
    'إسرائيل', 'الإسرائيليات', 'ضعيف', 'لا يصح', 'لا يثبت', 'منكر', 'موضوع',
    'باطل', 'لا أصل له', 'كذب', 'مرسل', 'منقطع', 'في إسناده', 'لا يعرف',
]


def wikitext(page):
    q = urllib.parse.urlencode({
        'action': 'parse', 'page': page, 'format': 'json',
        'prop': 'wikitext', 'formatversion': '2',
    })
    req = urllib.request.Request(API + '?' + q, headers={'User-Agent': 'alhaleem-build'})
    return json.loads(urllib.request.urlopen(req, timeout=120).read().decode('utf-8'))['parse']['wikitext']


def clean(text):
    text = re.sub(r'<ref[^>]*/>', '', text)
    text = re.sub(r'<ref[^>]*>.*?</ref>', '', text, flags=re.S)
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)

    def tpl(m):
        inner = m.group(1).strip()
        key = re.sub(r'\|.*$', '', inner).strip()
        return TEMPLATES.get(key, '')

    text = re.sub(r'\{\{([^{}]*)\}\}', tpl, text)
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
        p = clean(raw)
        p = re.sub(r'\s*\n\s*', ' ', p).strip()
        if len(p) < 40:
            continue
        warn = 1 if any(w in p for w in WARN_WORDS) else 0
        out.append({'t': p, 'w': warn})
    return out


def main():
    stories = []
    sid = 0
    for vol, page in enumerate(PAGES, start=1):
        text = wikitext(page)
        parts = re.split(r'^===\s*(.+?)\s*===\s*$', text, flags=re.M)
        # parts: [pre, title1, body1, title2, body2, ...]
        for i in range(1, len(parts) - 1, 2):
            title = clean(parts[i])
            body = parts[i + 1]
            paras = paragraphs(body)
            if not paras or sum(len(p['t']) for p in paras) < 400:
                continue
            sid += 1
            stories.append({
                'id': sid,
                'title': title,
                'vol': vol,
                'paras': paras,
            })
    payload = {
        'book': 'قصص الأنبياء لابن كثير',
        'note': 'النص منقول كما هو من ويكي مصدر. الفقرات المعلَّمة تنبيه فيها ذكر ضعف أو إسرائيلية بكلام المصدر نفسه.',
        'stories': stories,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
    print(OUT, len(stories), 'stories', sum(len(s['paras']) for s in stories), 'paragraphs')


if __name__ == '__main__':
    main()
