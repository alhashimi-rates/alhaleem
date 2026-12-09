"""توليد ملفات صفحات المصحف من بيانات مجمع الملك فهد لطباعة المصحف الشريف.

المصدر: https://github.com/thetruetruth/quran-data-kfgqpc
النص يُنقل كما هو من المصدر بدون أي تعديل، ويُبنى منه ملف مضغوط لكل رواية
بصيغة: {"e": "<الرواية>", "pages": {"<رقم الصفحة>": [[سورة, آية, سطر_البداية, سطر_النهاية, النص], ...]}}

الآية التي تمتد على صفحتين (مثل "85-86") تُوضع في الصفحتين حتى لا يسقط نص.
"""

import json
import re
import urllib.request

BASE = 'https://raw.githubusercontent.com/thetruetruth/quran-data-kfgqpc/main/'

SRC = {
    'hafs': 'hafs/data/hafsData_v18.json',
    'warsh': 'warsh/data/warshData_v10.json',
    'qaloon': 'qaloon/data/QaloonData_v10.json',
    'soosi': 'soosi/data/SoosiData09.json',
}


def build(name, path):
    req = urllib.request.Request(BASE + path, headers={'User-Agent': 'alhaleem-build'})
    raw = json.loads(urllib.request.urlopen(req, timeout=180).read().decode('utf-8-sig'))

    pages = {}
    for row in raw:
        surah = row.get('sora') or row.get('sura_no')
        entry = [surah, row['aya_no'], row['line_start'], row['line_end'], row['aya_text']]
        for pg in re.findall(r'\d+', str(row['page'])):
            pages.setdefault(str(int(pg)), []).append(entry)

    pages = {k: pages[k] for k in sorted(pages, key=int)}
    out = {'e': name, 'pages': pages}
    with open('quran-%s.json' % name, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print(name, 'pages', len(pages), 'ayahs', sum(len(v) for v in pages.values()))


for name, path in SRC.items():
    build(name, path)
