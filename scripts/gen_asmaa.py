"""توليد ملف أسماء الله الحسنى من مصدر مفتوح (رخصة MIT).

المصدر: https://github.com/rn0x/Names_Of_Allah_Json
الملف: data/asma_allah_alhusna_names.csv
النص العربي (الاسم والمعنى والشرح) يُنقل كما هو بدون تعديل.

المخرج: asmaa.json بصيغة {"names": [{"n": رقم, "name": الاسم, "m": المعنى, "e": الشرح}]}
"""

import csv
import io
import json
import urllib.request

SRC = 'https://cdn.jsdelivr.net/gh/rn0x/Names_Of_Allah_Json@1.0.0/data/asma_allah_alhusna_names.csv'
OUT = 'asmaa.json'


def main():
    req = urllib.request.Request(SRC, headers={'User-Agent': 'alhaleem-build'})
    raw = urllib.request.urlopen(req, timeout=300).read().decode('utf-8-sig')
    rows = list(csv.DictReader(io.StringIO(raw)))
    names = []
    for r in rows:
        name = (r.get('name_arabic') or '').strip()
        if not name:
            continue
        names.append({
            'n': int(r['id']),
            'name': name,
            'm': (r.get('meaning') or '').strip(),
            'e': (r.get('explanation') or '').strip(),
        })
    names.sort(key=lambda x: x['n'])
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'names': names}, f, ensure_ascii=False, separators=(',', ':'))
    print(OUT, len(names), 'names')


if __name__ == '__main__':
    main()
