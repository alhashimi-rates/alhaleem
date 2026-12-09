// مواقيت الصلاة تُحسب على الجهاز بمكتبة adhan (MIT)، بلا إنترنت وبلا خدمة خارجية
export const METHODS = [
    { id: 'Egyptian', label: 'الهيئة المصرية العامة للمساحة' },
    { id: 'UmmAlQura', label: 'أم القرى (مكة المكرمة)' },
    { id: 'MuslimWorldLeague', label: 'رابطة العالم الإسلامي' },
    { id: 'Karachi', label: 'جامعة العلوم الإسلامية بكراتشي' },
    { id: 'Dubai', label: 'دبي' },
    { id: 'Kuwait', label: 'الكويت' },
    { id: 'Qatar', label: 'قطر' },
    { id: 'Turkey', label: 'تركيا (ديانت)' },
    { id: 'Singapore', label: 'سنغافورة' },
    { id: 'NorthAmerica', label: 'أمريكا الشمالية (ISNA)' },
];

export const CITIES = [
    { name: 'الجيزة', country: 'مصر', lat: 30.0131, lon: 31.2089 },
    { name: 'القاهرة', country: 'مصر', lat: 30.0444, lon: 31.2357 },
    { name: 'الإسكندرية', country: 'مصر', lat: 31.2001, lon: 29.9187 },
    { name: 'المنصورة', country: 'مصر', lat: 31.0409, lon: 31.3785 },
    { name: 'أسيوط', country: 'مصر', lat: 27.1809, lon: 31.1837 },
    { name: 'أسوان', country: 'مصر', lat: 24.0889, lon: 32.8998 },
    { name: 'بورسعيد', country: 'مصر', lat: 31.2653, lon: 32.3019 },
    { name: 'بنغازي', country: 'ليبيا', lat: 32.1167, lon: 20.0667 },
    { name: 'طرابلس', country: 'ليبيا', lat: 32.8872, lon: 13.1913 },
    { name: 'مصراتة', country: 'ليبيا', lat: 32.3754, lon: 15.0925 },
    { name: 'البيضاء', country: 'ليبيا', lat: 32.7628, lon: 21.7550 },
    { name: 'سبها', country: 'ليبيا', lat: 27.0377, lon: 14.4283 },
    { name: 'مكة المكرمة', country: 'السعودية', lat: 21.3891, lon: 39.8579 },
    { name: 'المدينة المنورة', country: 'السعودية', lat: 24.5247, lon: 39.5692 },
];

const PRAYER_LABELS = {
    fajr: 'الفجر',
    sunrise: 'الشروق',
    dhuhr: 'الظهر',
    asr: 'العصر',
    maghrib: 'المغرب',
    isha: 'العشاء',
};

export const PRAYER_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const FARD_ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const label = (key) => PRAYER_LABELS[key] || key;

function params(method) {
    const factory = window.adhan.CalculationMethod[method] || window.adhan.CalculationMethod.Egyptian;
    return factory();
}

export function timesFor(date, settings) {
    const city = settings.city || CITIES[0];
    const coordinates = new window.adhan.Coordinates(city.lat, city.lon);
    const p = params(settings.method);
    p.madhab = settings.madhab === 'hanafi' ? window.adhan.Madhab.Hanafi : window.adhan.Madhab.Shafi;
    const pt = new window.adhan.PrayerTimes(coordinates, date, p);
    const out = {};
    PRAYER_ORDER.forEach((key) => {
        out[key] = pt[key];
    });
    return out;
}

export function nextPrayer(settings, now = new Date()) {
    const today = timesFor(now, settings);
    for (const key of PRAYER_ORDER) {
        if (today[key] && today[key] > now) return { key, at: today[key], tomorrow: false };
    }
    const tomorrowDate = new Date(now.getTime() + 86400000);
    const tomorrow = timesFor(tomorrowDate, settings);
    return { key: 'fajr', at: tomorrow.fajr, tomorrow: true };
}

export function fmtTime(date) {
    if (!date) return '—';
    return new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: true }).format(date);
}

export function countdown(target, now = new Date()) {
    let diff = Math.max(0, Math.floor((target - now) / 1000));
    const h = Math.floor(diff / 3600);
    diff -= h * 3600;
    const m = Math.floor(diff / 60);
    const s = diff - m * 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (h > 0) return pad(h) + ':' + pad(m) + ':' + pad(s);
    return pad(m) + ':' + pad(s);
}

export function hijriToday(date = new Date()) {
    try {
        return new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(date);
    } catch (e) {
        return '';
    }
}

export function gregorianToday(date = new Date()) {
    return new Intl.DateTimeFormat('ar-EG', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

export function todayKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
}
