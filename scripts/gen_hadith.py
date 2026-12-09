"""توليد ملفات الحديث من مصدر مفتوح فيه نص الحديث ورقمه.

المصدر: https://github.com/fawazahmed0/hadith-api (إصدارات ara-*)
النص العربي يُنقل كما هو بدون أي تعديل أو اختصار. الأرقام هي أرقام المصدر.
أسماء الكتب (الأبواب) بالعربية مكتوبة هنا كعناوين تنقّل فقط.

المخرجات:
  hadith-nawawi.json   الأربعين النووية كاملة (٤٢ حديثًا)
  hadith-bukhari.json  أبواب مختارة من صحيح البخاري
  hadith-muslim.json   أبواب مختارة من صحيح مسلم

الصيغة: {"sections": [{"n": رقم_الباب, "ar": الاسم, "c": العدد}], "hadiths": [{"n": رقم_الحديث, "b": رقم_الباب, "t": النص}]}
"""

import json
import urllib.request

CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-%s.json'

# أبواب البخاري المختارة (رقم الباب في المصدر -> الاسم العربي)
BUKHARI = {
    1: 'بدء الوحي',
    2: 'الإيمان',
    3: 'العلم',
    4: 'الوضوء',
    8: 'الصلاة',
    9: 'مواقيت الصلاة',
    11: 'الجمعة',
    13: 'العيدين',
    24: 'الزكاة',
    30: 'الصوم',
    70: 'الأطعمة',
    74: 'الأشربة',
    75: 'المرضى',
    76: 'الطب',
    78: 'الأدب',
    80: 'الدعوات',
    81: 'الرقاق',
    97: 'التوحيد',
}

# أبواب صحيح مسلم المختارة
MUSLIM = {
    1: 'الإيمان',
    2: 'الطهارة',
    4: 'الصلاة',
    7: 'الجمعة',
    12: 'الزكاة',
    13: 'الصيام',
    38: 'الآداب',
    45: 'البر والصلة والآداب',
    48: 'الذكر والدعاء والتوبة والاستغفار',
    49: 'الرقائق',
    55: 'الزهد والرقائق',
}


def fetch(edition):
    req = urllib.request.Request(CDN % edition, headers={'User-Agent': 'alhaleem-build'})
    return json.loads(urllib.request.urlopen(req, timeout=300).read().decode('utf-8'))


def build(out_path, edition, chapters):
    data = fetch(edition)
    out = []
    for h in data['hadiths']:
        book = (h.get('reference') or {}).get('book')
        if book not in chapters:
            continue
        text = (h.get('text') or '').strip()
        if not text:
            continue
        out.append({'n': h['hadithnumber'], 'b': book, 't': text})
    sections = [
        {'n': b, 'ar': chapters[b], 'c': sum(1 for x in out if x['b'] == b)}
        for b in chapters
    ]
    payload = {'sections': sections, 'hadiths': out}
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
    print(out_path, len(out), 'hadiths', len(sections), 'sections')


def build_nawawi(out_path):
    data = fetch('nawawi')
    out = [
        {'n': h['hadithnumber'], 't': (h.get('text') or '').strip()}
        for h in data['hadiths']
        if (h.get('text') or '').strip()
    ]
    payload = {'sections': [{'n': 1, 'ar': 'الأربعين النووية', 'c': len(out)}], 'hadiths': out}
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
    print(out_path, len(out), 'hadiths')


if __name__ == '__main__':
    build_nawawi('hadith-nawawi.json')
    build('hadith-bukhari.json', 'bukhari', BUKHARI)
    build('hadith-muslim.json', 'muslim', MUSLIM)
