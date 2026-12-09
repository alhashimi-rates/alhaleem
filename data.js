// تحميل بيانات المحتوى المحفوظة مع التطبيق
let quranPromise = null;
let adhkarPromise = null;

async function fetchJSON(url) {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) throw new Error('fetch ' + url + ' ' + res.status);
    return res.json();
}

export const QURAN_PARTS = 7;

async function fetchParts(opts) {
    const parts = [];
    for (let i = 1; i <= QURAN_PARTS; i++) {
        const res = await fetch('q' + i + '.txt', opts);
        if (!res.ok) throw new Error('q' + i + '.txt ' + res.status);
        parts.push(new TextDecoder('utf-8').decode(await res.arrayBuffer()));
    }
    // بعض المحررات تضيف أسطرًا جديدة داخل الملف؛ النص الأصلي بلا أسطر
    return parts.join('').replace(/[\r\n]+/g, '');
}

async function loadQuranParts() {
    let text;
    try {
        text = await fetchParts({ cache: 'force-cache' });
    } catch (e) {
        text = await fetchParts({ cache: 'no-store' });
    }
    try {
        return JSON.parse(text);
    } catch (e) {
        // نسخة مخبأة ناقصة عند أول فتح؛ نعيد الجلب كاملًا من الشبكة
        return JSON.parse(await fetchParts({ cache: 'no-store' }));
    }
}

export function loadQuran() {
    if (!quranPromise) quranPromise = loadQuranParts();
    return quranPromise;
}

export function loadAdhkar() {
    if (!adhkarPromise) adhkarPromise = fetchJSON('adhkar.json');
    return adhkarPromise;
}

// آية اليوم: اختيار ثابت في اليوم نفسه لكل المستخدمين
export function verseOfDay(quran, date = new Date()) {
    const start = new Date(date.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((date - start) / 86400000);
    const total = quran.surahs.reduce((n, s) => n + s.ayahs.length, 0);
    let index = (dayOfYear * 137 + 19) % total;
    for (const surah of quran.surahs) {
        if (index < surah.ayahs.length) {
            return { surah, ayah: surah.ayahs[index] };
        }
        index -= surah.ayahs.length;
    }
    return { surah: quran.surahs[0], ayah: quran.surahs[0].ayahs[0] };
}

export function pickDhikrCategory(adhkar, date = new Date()) {
    const morning = adhkar.find((c) => c.title.includes('الصباح'));
    const evening = adhkar.find((c) => c.title.includes('المساء'));
    const hour = date.getHours();
    if (hour < 15 && morning) return morning;
    if (evening) return evening;
    return adhkar[0];
}
