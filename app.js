import * as store from './db.js';
import { loadQuran, loadAdhkar, verseOfDay, pickDhikrCategory } from './data.js';
import * as P from './prayer.js';

const VERSION = '1.0.0';
const STAGE = 'المرحلة الأولى';

const view = document.getElementById('view');
const datesEl = document.getElementById('dates');
const sheetEl = document.getElementById('sheet');
const sheetTitle = document.getElementById('sheet-title');
const sheetBody = document.getElementById('sheet-body');
const backdrop = document.getElementById('backdrop');
const toastEl = document.getElementById('toast');
const tabsEl = document.getElementById('tabs');

const DEFAULT_SETTINGS = {
    theme: 'system',
    fontSize: 16,
    quranSize: 26,
    method: 'Egyptian',
    madhhab: 'shafi',
    city: P.CITIES[0],
    installDismissed: false,
};

const DEFAULT_STATE = {
    lastRead: null,
    bookmarks: [],
    prayers: {},
    adhkar: {},
    favorites: [],
};

let settings = { ...DEFAULT_SETTINGS };
let state = { ...DEFAULT_STATE };
let tickTimer = null;
let deferredPrompt = null;

/* ---------- أدوات ---------- */

const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[+d]);

function norm(s) {
    return String(s || '')
        .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim();
}

function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => (toastEl.hidden = true), 2400);
}

function openSheet(title, html) {
    sheetTitle.textContent = title;
    sheetBody.innerHTML = html;
    sheetEl.hidden = false;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    sheetBody.scrollTop = 0;
}

function closeSheet() {
    sheetEl.hidden = true;
    backdrop.hidden = true;
    document.body.style.overflow = '';
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        toast('تم النسخ');
    } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand('copy');
            toast('تم النسخ');
        } catch (e2) {
            toast('تعذّر النسخ');
        }
        ta.remove();
    }
}

async function shareText(text) {
    if (navigator.share) {
        try {
            await navigator.share({ text });
            return;
        } catch (e) {
            if (e && e.name === 'AbortError') return;
        }
    }
    await copyText(text);
}

async function saveSettings() {
    await store.set('settings', settings);
    applySettings();
}

async function saveState() {
    await store.set('state', state);
}

function applySettings() {
    const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.setProperty('--fs', settings.fontSize + 'px');
    document.documentElement.style.setProperty('--quran-fs', settings.quranSize + 'px');
}

const typeAr = (t) => (t === 'Medinan' ? 'مدنية' : 'مكية');
const surahTitle = (s) => 'سورة ' + s.name;

/* ---------- التوجيه ---------- */

function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean);
    return { name: parts[0] || 'home', param: parts[1] };
}

const TAB_OF = { home: 'home', prayer: 'home', quran: 'quran', surah: 'quran', bookmarks: 'quran', adhkar: 'adhkar', dhikr: 'adhkar', track: 'track', settings: 'settings', about: 'settings' };

function setActiveTab(name) {
    const tab = TAB_OF[name] || 'home';
    tabsEl.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
}

async function route() {
    const { name, param } = parseHash();
    clearInterval(tickTimer);
    tickTimer = null;
    closeSheet();
    setActiveTab(name);
    window.scrollTo(0, 0);
    try {
        if (name === 'quran') await viewQuran();
        else if (name === 'surah') await viewSurah(parseInt(param, 10));
        else if (name === 'adhkar') await viewAdhkar();
        else if (name === 'dhikr') await viewDhikr(parseInt(param, 10));
        else if (name === 'prayer') await viewPrayer();
        else if (name === 'track') await viewTrack();
        else if (name === 'settings') await viewSettings();
        else if (name === 'about') await viewAbout();
        else if (name === 'bookmarks') await viewBookmarks();
        else await viewHome();
    } catch (err) {
        view.innerHTML =
            '<div class="card"><h2>تعذّر عرض الصفحة</h2><p>' +
            esc(err && err.message ? err.message : err) +
            '</p><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/home">الرئيسية</a></div></div>';
    }
    document.title = titleFor(name) + ' — الحليم';
}

function titleFor(name) {
    return {
        home: 'الرئيسية',
        quran: 'القرآن الكريم',
        surah: 'المصحف',
        adhkar: 'الأذكار',
        dhikr: 'الذكر',
        prayer: 'مواقيت الصلاة',
        track: 'المتابعة',
        settings: 'الإعدادات',
        about: 'عن التطبيق',
        bookmarks: 'المحفوظات',
    }[name] || 'الحليم';
}

/* ---------- شريط التاريخ ---------- */

function renderDates() {
    const now = new Date();
    datesEl.innerHTML = '<div>' + esc(P.hijriToday(now)) + '</div><div>' + esc(P.gregorianToday(now)) + '</div>';
}

/* ---------- شريط التثبيت ---------- */

function installBarHTML() {
    if (!deferredPrompt || settings.installDismissed) return '';
    return (
        '<div class="install-bar"><span>ثبّت «الحليم» على شاشتك ليفتح بضغطة ويعمل دون إنترنت</span>' +
        '<span style="display:flex;gap:6px"><button id="install-yes">تثبيت</button>' +
        '<button id="install-no" style="background:transparent;color:inherit;border:1px solid rgba(0,0,0,.2)">لاحقًا</button></span></div>'
    );
}

function wireInstallBar() {
    const yes = document.getElementById('install-yes');
    const no = document.getElementById('install-no');
    if (yes)
        yes.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            try {
                await deferredPrompt.userChoice;
            } catch (e) {}
            deferredPrompt = null;
            route();
        });
    if (no)
        no.addEventListener('click', async () => {
            settings.installDismissed = true;
            await saveSettings();
            route();
        });
}

/* ---------- الرئيسية ---------- */

async function viewHome() {
    view.innerHTML = '<div class="loading">جارٍ التحميل…</div>';
    const [q, a] = await Promise.all([loadQuran(), loadAdhkar()]);
    const now = new Date();
    const next = P.nextPrayer(settings, now);
    const vod = verseOfDay(q, now);
    const cat = pickDhikrCategory(a, now);
    const firstDhikr = cat.items[0];
    const lr = state.lastRead;

    const continueCard = lr
        ? '<div class="card tap" id="continue-card"><h2>متابعة القراءة</h2><p>' +
          esc('سورة ' + (q.surahs[lr.surah - 1] ? q.surahs[lr.surah - 1].name : '')) +
          ' · الآية ' +
          ar(lr.ayah) +
          '</p></div>'
        : '';

    view.innerHTML =
        installBarHTML() +
        '<div class="card prayer-card">' +
        '<div class="row"><h2>الصلاة القادمة</h2><span class="muted">' +
        esc(settings.city.name) +
        '</span></div>' +
        '<div class="next-name">' +
        esc(P.label(next.key)) +
        (next.tomorrow ? ' <span style="font-size:.85rem;opacity:.85">غدًا</span>' : '') +
        '</div>' +
        '<div class="row"><span class="countdown" id="cd">—</span><span class="muted">' +
        esc(P.fmtTime(next.at)) +
        '</span></div>' +
        '<div class="bar" style="margin:12px 0 0"><a class="btn ghost" style="color:#fff;border-color:rgba(255,255,255,.4);text-decoration:none" href="#/prayer">كل المواقيت</a></div>' +
        '</div>' +
        continueCard +
        '<div class="card">' +
        '<div class="row" style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">آية اليوم</h2><span class="verse-ref">' +
        esc(vod.surah.name) +
        '</span></div>' +
        '<div class="verse">' +
        esc(vod.ayah.t) +
        '</div>' +
        '<div class="note">' +
        esc(surahTitle(vod.surah)) +
        ' · الآية ' +
        ar(vod.ayah.n) +
        ' · الجزء ' +
        ar(vod.ayah.j) +
        '</div>' +
        '<div class="bar" style="margin:12px 0 0">' +
        '<a class="btn primary" style="text-decoration:none" href="#/surah/' +
        vod.surah.n +
        '">افتح السورة</a>' +
        '<button class="btn" id="verse-copy">نسخ</button>' +
        '<button class="btn" id="verse-share">مشاركة</button>' +
        '</div>' +
        '</div>' +
        '<div class="card">' +
        '<h2>' +
        esc(cat.title) +
        '</h2>' +
        '<div class="dhikr-text" style="font-size:1rem">' +
        esc(firstDhikr.text.length > 220 ? firstDhikr.text.slice(0, 220) + '…' : firstDhikr.text) +
        '</div>' +
        '<div class="bar" style="margin:0">' +
        '<a class="btn primary" style="text-decoration:none" href="#/dhikr/' +
        cat.id +
        '">ابدأ الذكر</a>' +
        '<a class="btn" style="text-decoration:none" href="#/adhkar">كل الأذكار</a>' +
        '</div>' +
        '</div>' +
        '<div class="grid3">' +
        tile('#/quran', '📖', 'القرآن', '١١٤ سورة') +
        tile('#/adhkar', '📿', 'الأذكار', ar(a.length) + ' بابًا') +
        tile('#/prayer', '🕌', 'المواقيت', 'حساب محلي') +
        tile('#/track', '🗓️', 'المتابعة', 'صلواتك') +
        tile('#/bookmarks', '🔖', 'المحفوظات', ar(state.bookmarks.length) + ' آية') +
        tile('#/about', 'ℹ️', 'عن التطبيق', 'المصادر') +
        '</div>';

    wireInstallBar();

    const cdEl = document.getElementById('cd');
    const tick = () => {
        const n2 = P.nextPrayer(settings, new Date());
        if (cdEl) cdEl.textContent = P.countdown(n2.at);
    };
    tick();
    tickTimer = setInterval(tick, 1000);

    const cc = document.getElementById('continue-card');
    if (cc) cc.addEventListener('click', () => (location.hash = '#/surah/' + lr.surah));

    const verseText = vod.ayah.t + ' ﴿' + surahTitle(vod.surah) + ': ' + vod.ayah.n + '﴾';
    document.getElementById('verse-copy').addEventListener('click', () => copyText(verseText));
    document.getElementById('verse-share').addEventListener('click', () => shareText(verseText));
}

function tile(href, emoji, title, desc) {
    return (
        '<a class="section-tile" href="' +
        href +
        '"><span class="emoji">' +
        emoji +
        '</span><span class="t">' +
        esc(title) +
        '</span><span class="d">' +
        esc(desc) +
        '</span></a>'
    );
}

/* ---------- القرآن ---------- */

async function viewQuran() {
    view.innerHTML = '<div class="loading">جارٍ تحميل المصحف…</div>';
    const q = await loadQuran();
    const lr = state.lastRead;

    view.innerHTML =
        '<div class="bar" style="margin-bottom:10px"><h2 style="margin:0;font-size:1.1rem">القرآن الكريم</h2>' +
        '<span class="note" style="margin-inline-start:auto">' +
        ar(114) +
        ' سورة · ' +
        ar(6236) +
        ' آية</span></div>' +
        (lr
            ? '<div class="card tap" id="resume"><h2>متابعة: ' +
              esc(q.surahs[lr.surah - 1].name) +
              '</h2><p>الآية ' +
              ar(lr.ayah) +
              ' · اضغط للمتابعة</p></div>'
            : '') +
        '<label class="field"><span>ابحث باسم السورة أو رقمها</span>' +
        '<input type="search" id="surah-search" placeholder="مثال: الكهف، أو 18" autocomplete="off"></label>' +
        '<div class="list" id="surah-list">' +
        q.surahs.map(surahItem).join('') +
        '</div>' +
        '<div class="note center" id="search-empty" hidden>لا توجد سورة بهذا الاسم</div>';

    const resume = document.getElementById('resume');
    if (resume) resume.addEventListener('click', () => (location.hash = '#/surah/' + lr.surah));

    const input = document.getElementById('surah-search');
    const list = document.getElementById('surah-list');
    const empty = document.getElementById('search-empty');
    input.addEventListener('input', () => {
        const term = input.value.trim();
        const nterm = norm(term);
        let shown = 0;
        list.querySelectorAll('a').forEach((a) => {
            const idx = +a.dataset.n - 1;
            const s = q.surahs[idx];
            const hit = !term || norm(s.name).includes(nterm) || String(s.n) === term || ar(s.n) === term;
            a.hidden = !hit;
            if (hit) shown++;
        });
        empty.hidden = shown > 0;
    });
}

function surahItem(s) {
    return (
        '<a class="item" href="#/surah/' +
        s.n +
        '" data-n="' +
        s.n +
        '"><span class="num">' +
        ar(s.n) +
        '</span><span style="flex:1"><span style="display:block;font-weight:600">' +
        esc(s.name) +
        '</span><span class="meta">' +
        typeAr(s.type) +
        ' · ' +
        ar(s.count) +
        ' آية</span></span><span style="color:var(--ink-2)">‹</span></a>'
    );
}

async function viewSurah(n) {
    const q = await loadQuran();
    const surah = q.surahs.find((s) => s.n === n);
    if (!surah) {
        view.innerHTML = '<div class="card"><h2>السورة غير موجودة</h2><a class="btn primary" href="#/quran">قائمة السور</a></div>';
        return;
    }
    if (!state.lastRead || state.lastRead.surah !== n) {
        state.lastRead = { surah: n, ayah: 1, at: Date.now() };
        await saveState();
    }

    view.innerHTML =
        '<a class="back" href="#/quran">→ قائمة السور</a>' +
        '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<h2 style="margin:0">' +
        esc(surahTitle(surah)) +
        '</h2><span class="note">' +
        typeAr(surah.type) +
        ' · ' +
        ar(surah.count) +
        ' آية</span></div>' +
        '<div class="bar" style="margin:12px 0 0">' +
        '<button class="btn" id="fs-minus" aria-label="تصغير الخط">أ−</button>' +
        '<button class="btn" id="fs-plus" aria-label="تكبير الخط">أ+</button>' +
        '<a class="btn" style="text-decoration:none" href="#/surah/' +
        (n > 1 ? n - 1 : 1) +
        '">السابقة</a>' +
        '<a class="btn" style="text-decoration:none" href="#/surah/' +
        (n < 114 ? n + 1 : 114) +
        '">التالية</a>' +
        '</div></div>' +
        '<div class="card" id="ayat">' +
        surah.ayahs.map((a) => '<div class="ayah" data-ayah="' + a.n + '"><span class="txt">' + esc(a.t) + '</span> <span class="n">' + ar(a.n) + '</span></div>').join('') +
        '</div>' +
        '<div class="bar center" style="justify-content:center">' +
        '<a class="btn" style="text-decoration:none" href="#/surah/' +
        (n > 1 ? n - 1 : 1) +
        '">السورة السابقة</a>' +
        '<a class="btn primary" style="text-decoration:none" href="#/surah/' +
        (n < 114 ? n + 1 : 114) +
        '">السورة التالية</a>' +
        '</div>';

    document.getElementById('fs-minus').addEventListener('click', async () => {
        settings.quranSize = Math.max(18, settings.quranSize - 2);
        await saveSettings();
        toast('حجم خط المصحف: ' + ar(settings.quranSize));
    });
    document.getElementById('fs-plus').addEventListener('click', async () => {
        settings.quranSize = Math.min(44, settings.quranSize + 2);
        await saveSettings();
        toast('حجم خط المصحف: ' + ar(settings.quranSize));
    });

    document.getElementById('ayat').addEventListener('click', (ev) => {
        const row = ev.target.closest('.ayah');
        if (!row) return;
        const ayah = surah.ayahs.find((a) => a.n === +row.dataset.ayah);
        if (ayah) ayahSheet(surah, ayah);
    });
}

function ayahSheet(surah, ayah) {
    const ref = surahTitle(surah) + ': ' + ayah.n;
    const isSaved = state.bookmarks.some((b) => b.surah === surah.n && b.ayah === ayah.n);
    openSheet(
        'الآية ' + ar(ayah.n),
        '<div class="verse">' +
            esc(ayah.t) +
            '</div>' +
            '<div class="note">' +
            esc(surahTitle(surah)) +
            ' · الجزء ' +
            ar(ayah.j) +
            ' · الصفحة ' +
            ar(ayah.p) +
            '</div>' +
            '<div class="list" style="margin-top:14px">' +
            '<button class="btn" data-act="copy">نسخ الآية</button>' +
            '<button class="btn" data-act="copy-ref">نسخ مع المرجع</button>' +
            '<button class="btn" data-act="share">مشاركة</button>' +
            '<button class="btn" data-act="mark">تعيين موضع القراءة هنا</button>' +
            '<button class="btn" data-act="bookmark">' +
            (isSaved ? 'إزالة من المحفوظات' : 'إضافة إلى المحفوظات') +
            '</button>' +
            '</div>'
    );

    sheetBody.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const act = btn.dataset.act;
            if (act === 'copy') await copyText(ayah.t);
            else if (act === 'copy-ref') await copyText(ayah.t + ' ﴿' + ref + '﴾');
            else if (act === 'share') await shareText(ayah.t + ' ﴿' + ref + '﴾');
            else if (act === 'mark') {
                state.lastRead = { surah: surah.n, ayah: ayah.n, at: Date.now() };
                await saveState();
                toast('تم تعيين موضع القراءة');
            } else if (act === 'bookmark') {
                const i = state.bookmarks.findIndex((b) => b.surah === surah.n && b.ayah === ayah.n);
                if (i >= 0) {
                    state.bookmarks.splice(i, 1);
                    toast('أُزيلت من المحفوظات');
                } else {
                    state.bookmarks.unshift({ surah: surah.n, ayah: ayah.n, at: Date.now() });
                    toast('أُضيفت إلى المحفوظات');
                }
                await saveState();
            }
            closeSheet();
        });
    });
}

async function viewBookmarks() {
    const q = await loadQuran();
    if (!state.bookmarks.length) {
        view.innerHTML =
            '<h2 style="font-size:1.1rem">المحفوظات</h2><div class="card center"><p>لا توجد آيات محفوظة بعد.</p><p class="note">اضغط على أي آية في المصحف ثم «إضافة إلى المحفوظات».</p><a class="btn primary" style="text-decoration:none;display:inline-block;margin-top:8px" href="#/quran">فتح المصحف</a></div>';
        return;
    }
    view.innerHTML =
        '<div class="bar" style="margin-bottom:10px"><h2 style="margin:0;font-size:1.1rem">المحفوظات</h2><span class="note" style="margin-inline-start:auto">' +
        ar(state.bookmarks.length) +
        ' آية</span></div>' +
        '<div class="list">' +
        state.bookmarks
            .map((b, i) => {
                const s = q.surahs[b.surah - 1];
                const a = s.ayahs[b.ayah - 1];
                return (
                    '<div class="item" style="flex-direction:column;align-items:stretch;gap:6px">' +
                    '<div style="display:flex;justify-content:space-between"><span class="verse-ref">' +
                    esc(surahTitle(s)) +
                    ' · ' +
                    ar(b.ayah) +
                    '</span><button class="icon-btn" data-del="' +
                    i +
                    '" aria-label="حذف">🗑️</button></div>' +
                    '<div style="font-size:1.02rem;line-height:1.9">' +
                    esc(a.t) +
                    '</div>' +
                    '<div class="bar" style="margin:0"><a class="btn" style="text-decoration:none" href="#/surah/' +
                    b.surah +
                    '">فتح السورة</a></div></div>'
                );
            })
            .join('') +
        '</div>';

    view.querySelectorAll('[data-del]').forEach((btn) =>
        btn.addEventListener('click', async () => {
            state.bookmarks.splice(+btn.dataset.del, 1);
            await saveState();
            toast('تم الحذف');
            route();
        })
    );
}

/* ---------- الأذكار ---------- */

async function viewAdhkar() {
    view.innerHTML = '<div class="loading">جارٍ تحميل الأذكار…</div>';
    const a = await loadAdhkar();
    const favs = a.filter((c) => state.favorites.includes(c.id));

    view.innerHTML =
        '<div class="bar" style="margin-bottom:10px"><h2 style="margin:0;font-size:1.1rem">الأذكار</h2>' +
        '<span class="note" style="margin-inline-start:auto">' +
        ar(a.length) +
        ' بابًا</span></div>' +
        '<label class="field"><span>ابحث في الأذكار</span><input type="search" id="adhkar-search" placeholder="مثال: النوم، السفر، الوضوء" autocomplete="off"></label>' +
        (favs.length
            ? '<h3 style="font-size:.95rem;margin:6px 0 8px">المفضلة</h3><div class="list" style="margin-bottom:16px">' +
              favs.map((c) => catItem(c, true)).join('') +
              '</div>'
            : '') +
        '<h3 style="font-size:.95rem;margin:6px 0 8px">كل الأبواب</h3>' +
        '<div class="list" id="cat-list">' +
        a.map((c) => catItem(c, false)).join('') +
        '</div>' +
        '<div class="note center" id="adhkar-empty" hidden>لا يوجد ذكر بهذا الاسم</div>';

    const input = document.getElementById('adhkar-search');
    input.addEventListener('input', () => {
        const term = norm(input.value.trim());
        let shown = 0;
        document.querySelectorAll('#cat-list .item').forEach((el) => {
            const id = +el.dataset.id;
            const cat = a.find((c) => c.id === id);
            const hit = !term || norm(cat.title).includes(term) || cat.items.some((it) => norm(it.text).includes(term));
            el.hidden = !hit;
            if (hit) shown++;
        });
        document.getElementById('adhkar-empty').hidden = shown > 0;
    });

    view.querySelectorAll('[data-fav]').forEach((btn) =>
        btn.addEventListener('click', async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const id = +btn.dataset.fav;
            const i = state.favorites.indexOf(id);
            if (i >= 0) state.favorites.splice(i, 1);
            else state.favorites.push(id);
            await saveState();
            toast(i >= 0 ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة');
            route();
        })
    );
}

function catItem(c, compact) {
    const fav = state.favorites.includes(c.id);
    return (
        '<a class="item" href="#/dhikr/' +
        c.id +
        '" data-id="' +
        c.id +
        '"><span style="flex:1"><span style="display:block;font-weight:600">' +
        esc(c.title) +
        '</span><span class="meta">' +
        ar(c.items.length) +
        ' ذكرًا</span></span>' +
        '<button class="icon-btn" data-fav="' +
        c.id +
        '" aria-label="مفضلة">' +
        (fav ? '★' : '☆') +
        '</button></a>'
    );
}

function adhkarProgress() {
    const key = P.todayKey();
    if (!state.adhkar[key]) state.adhkar[key] = {};
    return state.adhkar[key];
}

async function viewDhikr(catId) {
    const a = await loadAdhkar();
    const cat = a.find((c) => c.id === catId);
    if (!cat) {
        view.innerHTML = '<div class="card"><h2>الباب غير موجود</h2><a class="btn primary" href="#/adhkar">كل الأذكار</a></div>';
        return;
    }
    const progress = adhkarProgress();
    const saved = progress[cat.id] || { index: 0, counts: {} };
    const index = Math.min(saved.index || 0, cat.items.length - 1);
    const item = cat.items[index];
    const done = saved.counts[item.id] || 0;

    view.innerHTML =
        '<a class="back" href="#/adhkar">→ كل الأذكار</a>' +
        '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
        '<h2 style="margin:0;font-size:1rem">' +
        esc(cat.title) +
        '</h2><span class="note">' +
        ar(index + 1) +
        ' من ' +
        ar(cat.items.length) +
        '</span></div>' +
        '<div class="dhikr-text quranic" id="dhikr-text">' +
        esc(item.text) +
        '</div>' +
        (item.repeat > 1 ? '<div class="note">يُقال ' + ar(item.repeat) + ' مرات</div>' : '') +
        '</div>' +
        '<div class="card counter">' +
        '<div class="big" id="cnt">' +
        ar(done) +
        '</div>' +
        '<div class="hint">' +
        (item.repeat > 1 ? 'من ' + ar(item.repeat) + ' مرات' : 'مرة واحدة') +
        ' · اضغط الزر بعد كل مرة</div>' +
        '<button class="tap-counter' +
        (done >= item.repeat ? ' done' : '') +
        '" id="tap">' +
        (done >= item.repeat ? 'تم بحمد الله ✓' : 'سبّح') +
        '</button>' +
        '<div class="bar" style="margin:14px 0 0;justify-content:center">' +
        '<button class="btn" id="prev"' +
        (index === 0 ? ' disabled' : '') +
        '>السابق</button>' +
        '<button class="btn" id="reset">تصفير</button>' +
        '<button class="btn primary" id="next">' +
        (index === cat.items.length - 1 ? 'إنهاء الباب' : 'التالي') +
        '</button>' +
        '</div></div>';

    const tap = document.getElementById('tap');
    const cnt = document.getElementById('cnt');

    tap.addEventListener('click', async () => {
        const p = adhkarProgress();
        const cur = p[cat.id] || { index, counts: {} };
        const n = (cur.counts[item.id] || 0) + 1;
        cur.counts[item.id] = n;
        cur.index = index;
        p[cat.id] = cur;
        await saveState();
        cnt.textContent = ar(Math.min(n, item.repeat));
        if (n >= item.repeat) {
            tap.classList.add('done');
            tap.textContent = 'تم بحمد الله ✓';
            if (navigator.vibrate) navigator.vibrate(30);
            toast('تم الذكر');
        }
    });

    document.getElementById('prev').addEventListener('click', async () => {
        const p = adhkarProgress();
        p[cat.id] = { ...(p[cat.id] || { counts: {} }), index: Math.max(0, index - 1) };
        await saveState();
        route();
    });

    document.getElementById('reset').addEventListener('click', async () => {
        const p = adhkarProgress();
        p[cat.id] = { index, counts: {} };
        await saveState();
        route();
    });

    document.getElementById('next').addEventListener('click', async () => {
        const p = adhkarProgress();
        if (index >= cat.items.length - 1) {
            toast('أتممت ' + cat.title + ' بحمد الله');
            location.hash = '#/adhkar';
            return;
        }
        p[cat.id] = { ...(p[cat.id] || { counts: {} }), index: index + 1 };
        await saveState();
        route();
    });
}

/* ---------- المواقيت ---------- */

async function viewPrayer() {
    const now = new Date();
    const times = P.timesFor(now, settings);
    const next = P.nextPrayer(settings, now);
    const methodLabel = (P.METHODS.find((m) => m.id === settings.method) || P.METHODS[0]).label;

    view.innerHTML =
        '<h2 style="font-size:1.1rem;margin:0 0 10px">مواقيت الصلاة</h2>' +
        '<div class="card prayer-card">' +
        '<div class="row"><h2>' +
        esc(settings.city.name) +
        '</h2><span class="muted">' +
        esc(P.hijriToday(now)) +
        '</span></div>' +
        '<div class="next-name">' +
        esc(P.label(next.key)) +
        (next.tomorrow ? ' غدًا' : '') +
        '</div>' +
        '<div class="row"><span class="countdown" id="cd">—</span><span class="muted">' +
        esc(P.fmtTime(next.at)) +
        '</span></div>' +
        '</div>' +
        '<div class="card">' +
        P.PRAYER_ORDER.map(
            (k) =>
                '<div class="prayer-row' +
                (k === next.key && !next.tomorrow ? ' now' : '') +
                '"><span class="name">' +
                esc(P.label(k)) +
                '</span><span class="time">' +
                esc(P.fmtTime(times[k])) +
                '</span></div>'
        ).join('') +
        '</div>' +
        '<div class="bar">' +
        '<button class="btn" id="locate">تحديث الموقع</button>' +
        '<button class="btn" id="choose-city">تغيير المدينة</button>' +
        '<button class="btn" id="choose-method">طريقة الحساب</button>' +
        '</div>' +
        '<div class="note">' +
        esc(settings.city.name) +
        ' · ' +
        esc(methodLabel) +
        ' · مذهب ' +
        (settings.madhhab === 'hanafi' ? 'الحنفي' : 'الشافعي') +
        '. تُحسب المواقيت على جهازك دون إنترنت، وقد تختلف دقائق عن مسجدك.</div>';

    const cdEl = document.getElementById('cd');
    tickTimer = setInterval(() => {
        const n2 = P.nextPrayer(settings, new Date());
        if (cdEl) cdEl.textContent = P.countdown(n2.at);
    }, 1000);
    cdEl.textContent = P.countdown(next.at);

    document.getElementById('locate').addEventListener('click', locate);

    document.getElementById('choose-city').addEventListener('click', () => {
        const countries = [...new Set(P.CITIES.map((c) => c.country))];
        openSheet(
            'اختر المدينة',
            countries
                .map(
                    (country) =>
                        '<h3 style="font-size:.85rem;color:var(--ink-2);margin:12px 0 6px">' +
                        esc(country) +
                        '</h3><div class="list">' +
                        P.CITIES.filter((c) => c.country === country)
                            .map(
                                (c, i) =>
                                    '<button class="item" style="width:100%;text-align:start;font:inherit" data-city="' +
                                    P.CITIES.indexOf(c) +
                                    '"><span>' +
                                    esc(c.name) +
                                    '</span>' +
                                    (settings.city.name === c.name ? '<span style="color:var(--brass)">✓</span>' : '') +
                                    '</button>'
                            )
                            .join('') +
                        '</div>'
                )
                .join(''),
            () => {}
        );
        sheetBody.querySelectorAll('[data-city]').forEach((btn) =>
            btn.addEventListener('click', async () => {
                settings.city = P.CITIES[+btn.dataset.city];
                await saveSettings();
                closeSheet();
                toast('تم اختيار ' + settings.city.name);
                route();
            })
        );
    });

    document.getElementById('choose-method').addEventListener('click', () => {
        openSheet(
            'طريقة الحساب',
            '<div class="list">' +
                P.METHODS.map(
                    (m) =>
                        '<button class="item" style="width:100%;text-align:start;font:inherit" data-method="' +
                        m.id +
                        '"><span>' +
                        esc(m.label) +
                        '</span>' +
                        (settings.method === m.id ? '<span style="color:var(--brass)">✓</span>' : '') +
                        '</button>'
                ).join('') +
                '</div><div class="note" style="margin-top:12px">الطريقة الافتراضية لمصر وليبيا: الهيئة المصرية العامة للمساحة.</div>'
        );
        sheetBody.querySelectorAll('[data-method]').forEach((btn) =>
            btn.addEventListener('click', async () => {
                settings.method = btn.dataset.method;
                await saveSettings();
                closeSheet();
                toast('تم تغيير طريقة الحساب');
                route();
            })
        );
    });
}

function locate() {
    if (!navigator.geolocation) {
        toast('جهازك لا يدعم تحديد الموقع');
        return;
    }
    toast('جارٍ تحديد موقعك…');
    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            settings.city = {
                name: 'موقعي الحالي',
                country: '',
                lat: +pos.coords.latitude.toFixed(4),
                lon: +pos.coords.longitude.toFixed(4),
            };
            await saveSettings();
            toast('تم تحديث الموقع');
            route();
        },
        () => toast('تعذّر تحديد الموقع، اختر المدينة يدويًا'),
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }
    );
}

/* ---------- المتابعة ---------- */

async function viewTrack() {
    const now = new Date();
    const key = P.todayKey(now);
    const today = state.prayers[key] || {};
    const doneCount = P.FARD_ORDER.filter((k) => today[k]).length;

    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const k = P.todayKey(d);
        const rec = state.prayers[k] || {};
        const n = P.FARD_ORDER.filter((p) => rec[p]).length;
        days.push({ k, n, label: new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' }).format(d) });
    }

    let streak = 0;
    for (let i = 0; i < 400; i++) {
        const d = new Date(now.getTime() - i * 86400000);
        const rec = state.prayers[P.todayKey(d)] || {};
        const n = P.FARD_ORDER.filter((p) => rec[p]).length;
        if (n === 5) streak++;
        else if (i === 0) continue;
        else break;
    }

    view.innerHTML =
        '<h2 style="font-size:1.1rem;margin:0 0 10px">المتابعة</h2>' +
        '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="margin:0">صلوات اليوم</h2><span class="note">' +
        ar(doneCount) +
        ' من ' +
        ar(5) +
        '</span></div>' +
        '<div style="margin-top:10px">' +
        P.FARD_ORDER.map((k) => {
            const on = !!today[k];
            return (
                '<div class="prayer-row"><span class="name">' +
                esc(P.label(k)) +
                '</span><button class="btn' +
                (on ? ' primary' : '') +
                '" data-prayer="' +
                k +
                '">' +
                (on ? '✓ صلّيت' : 'تسجيل') +
                '</button></div>'
            );
        }).join('') +
        '</div></div>' +
        '<div class="card">' +
        '<h2>آخر سبعة أيام</h2>' +
        '<div class="week">' +
        days
            .map(
                (d) =>
                    '<div class="day"><div class="dot ' +
                    (d.n === 5 ? 'on' : d.n > 0 ? 'part' : '') +
                    '"></div>' +
                    esc(d.label) +
                    '</div>'
            )
            .join('') +
        '</div>' +
        '<div class="note" style="margin-top:10px">' +
        (streak > 0 ? 'سلسلة كاملة: ' + ar(streak) + ' يومًا' : 'سجّل صلواتك الخمس لتظهر السلسلة') +
        '</div></div>' +
        '<div class="card"><h2>ورد القرآن</h2><p>' +
        (state.lastRead
            ? 'آخر موضع: سورة ' + esc((await loadQuran()).surahs[state.lastRead.surah - 1].name) + ' · الآية ' + ar(state.lastRead.ayah)
            : 'لم تبدأ القراءة بعد') +
        '</p><div class="bar" style="margin:10px 0 0"><a class="btn primary" style="text-decoration:none" href="' +
        (state.lastRead ? '#/surah/' + state.lastRead.surah : '#/quran') +
        '">' +
        (state.lastRead ? 'متابعة القراءة' : 'ابدأ القراءة') +
        '</a></div></div>';

    view.querySelectorAll('[data-prayer]').forEach((btn) =>
        btn.addEventListener('click', async () => {
            const k = btn.dataset.prayer;
            const day = state.prayers[P.todayKey()] || {};
            if (day[k]) delete day[k];
            else day[k] = true;
            state.prayers[P.todayKey()] = day;
            await saveState();
            route();
        })
    );
}

/* ---------- الإعدادات ---------- */

async function viewSettings() {
    const methodLabel = (P.METHODS.find((m) => m.id === settings.method) || P.METHODS[0]).label;
    const themeBtn = (id, label) =>
        '<button class="btn' + (settings.theme === id ? ' primary' : '') + '" data-theme="' + id + '">' + label + '</button>';

    view.innerHTML =
        '<h2 style="font-size:1.1rem;margin:0 0 10px">الإعدادات</h2>' +
        '<div class="card"><h2>المظهر</h2><div class="bar" style="margin:10px 0 0">' +
        themeBtn('system', 'حسب النظام') +
        themeBtn('light', 'فاتح') +
        themeBtn('dark', 'داكن') +
        '</div></div>' +
        '<div class="card"><h2>حجم الخط</h2>' +
        '<label class="field" style="margin-top:10px"><span>خط الواجهة: <b id="fs-val">' +
        ar(settings.fontSize) +
        '</b></span><input type="range" id="fs" min="14" max="22" step="1" value="' +
        settings.fontSize +
        '"></label>' +
        '<label class="field" style="margin-bottom:0"><span>خط المصحف: <b id="qfs-val">' +
        ar(settings.quranSize) +
        '</b></span><input type="range" id="qfs" min="18" max="44" step="2" value="' +
        settings.quranSize +
        '"></label>' +
        '<div class="verse" style="margin-top:8px">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div></div>' +
        '<div class="card"><h2>الصلاة</h2>' +
        '<label class="field" style="margin-top:10px"><span>المدينة</span><select id="city">' +
        P.CITIES.map(
            (c, i) => '<option value="' + i + '"' + (settings.city.name === c.name ? ' selected' : '') + '>' + esc(c.name) + ' — ' + esc(c.country) + '</option>'
        ).join('') +
        '</select></label>' +
        '<label class="field"><span>طريقة الحساب</span><select id="method">' +
        P.METHODS.map((m) => '<option value="' + m.id + '"' + (settings.method === m.id ? ' selected' : '') + '>' + esc(m.label) + '</option>').join('') +
        '</select></label>' +
        '<label class="field"><span>مذهب العصر</span><select id="madhhab">' +
        '<option value="shafi"' +
        (settings.madhhab === 'shafi' ? ' selected' : '') +
        '>الشافعي (الافتراضي)</option><option value="hanafi"' +
        (settings.madhhab === 'hanafi' ? ' selected' : '') +
        '>الحنفي</option></select></label>' +
        '<div class="bar" style="margin:0"><button class="btn" id="locate2">استخدم موقعي الحالي</button></div>' +
        '</div>' +
        '<div class="card"><h2>التطبيق</h2>' +
        '<div class="list" style="margin-top:10px">' +
        '<a class="item" href="#/bookmarks"><span>المحفوظات</span><span class="meta">' +
        ar(state.bookmarks.length) +
        '</span></a>' +
        '<a class="item" href="#/about"><span>عن التطبيق والمصادر</span><span>‹</span></a>' +
        '<button class="item" id="install-btn" style="width:100%;text-align:start;font:inherit"><span>تثبيت على الشاشة الرئيسية</span><span>↓</span></button>' +
        '</div>' +
        '<div class="hr"></div>' +
        '<button class="btn" id="wipe" style="color:#B3261E">مسح كل البيانات</button>' +
        '<div class="note" style="margin-top:10px">الحليم ' +
        VERSION +
        ' · ' +
        STAGE +
        ' · يعمل دون إنترنت بعد أول فتح</div>' +
        '</div>';

    view.querySelectorAll('[data-theme]').forEach((btn) =>
        btn.addEventListener('click', async () => {
            settings.theme = btn.dataset.theme;
            await saveSettings();
            route();
        })
    );

    const fs = document.getElementById('fs');
    fs.addEventListener('input', () => {
        document.getElementById('fs-val').textContent = ar(fs.value);
        settings.fontSize = +fs.value;
        applySettings();
    });
    fs.addEventListener('change', saveSettings);

    const qfs = document.getElementById('qfs');
    qfs.addEventListener('input', () => {
        document.getElementById('qfs-val').textContent = ar(qfs.value);
        settings.quranSize = +qfs.value;
        applySettings();
    });
    qfs.addEventListener('change', saveSettings);

    document.getElementById('city').addEventListener('change', async (ev) => {
        settings.city = P.CITIES[+ev.target.value];
        await saveSettings();
        toast('تم اختيار ' + settings.city.name);
    });

    document.getElementById('method').addEventListener('change', async (ev) => {
        settings.method = ev.target.value;
        await saveSettings();
        toast('تم تغيير طريقة الحساب');
    });

    document.getElementById('madhhab').addEventListener('change', async (ev) => {
        settings.madhhab = ev.target.value;
        await saveSettings();
        toast('تم تغيير مذهب العصر');
    });

    document.getElementById('locate2').addEventListener('click', locate);

    document.getElementById('install-btn').addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            try {
                await deferredPrompt.userChoice;
            } catch (e) {}
            deferredPrompt = null;
        } else {
            openSheet(
                'تثبيت التطبيق',
                '<p>من قائمة المتصفح ⋮ اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</p>' +
                    '<p class="note">إن لم يظهر الخيار، افتح التطبيق في Chrome ثم أعد المحاولة.</p>'
            );
        }
    });

    document.getElementById('wipe').addEventListener('click', () => {
        openSheet(
            'مسح كل البيانات',
            '<p>سيُحذف موضع القراءة والمحفوظات وسجل الصلوات وعدّاد الأذكار والإعدادات. لا يمكن التراجع.</p>' +
                '<div class="bar" style="margin-top:12px"><button class="btn" id="wipe-no">إلغاء</button>' +
                '<button class="btn primary" id="wipe-yes" style="background:#B3261E;border-color:#B3261E">امسح</button></div>'
        );
        document.getElementById('wipe-no').addEventListener('click', closeSheet);
        document.getElementById('wipe-yes').addEventListener('click', async () => {
            await store.clearAll();
            location.hash = '#/home';
            location.reload();
        });
    });
}

/* ---------- عن التطبيق ---------- */

async function viewAbout() {
    view.innerHTML =
        '<a class="back" href="#/settings">→ الإعدادات</a>' +
        '<div class="card center"><div class="brand" style="color:var(--green);font-size:1.4rem">♛『الـحـلـيـم』♛</div>' +
        '<p class="note">موسوعة إسلامية — الإصدار ' +
        VERSION +
        ' · ' +
        STAGE +
        '</p></div>' +
        '<div class="card"><h2>ما في هذا الإصدار</h2><ul style="margin:8px 0 0;padding-inline-start:20px;font-size:.9rem;line-height:2">' +
        '<li>المصحف كاملًا: ' +
        ar(114) +
        ' سورة و' +
        ar(6236) +
        ' آية، بخط عثماني</li>' +
        '<li>الأذكار: ' +
        ar(132) +
        ' بابًا و' +
        ar(267) +
        ' ذكرًا مع العدّاد</li>' +
        '<li>مواقيت الصلاة محسوبة على الجهاز</li>' +
        '<li>التقويم الهجري، المحفوظات، متابعة الصلوات</li>' +
        '<li>يعمل دون إنترنت بعد أول فتح</li></ul></div>' +
        '<div class="card"><h2>المصادر</h2><div class="list" style="margin-top:8px">' +
        '<div class="item" style="flex-direction:column;align-items:stretch;gap:2px"><b>نص المصحف</b><span class="meta">api.alquran.cloud — رواية حفص عن عاصم، الخط العثماني</span></div>' +
        '<div class="item" style="flex-direction:column;align-items:stretch;gap:2px"><b>الأذكار</b><span class="meta">hisnmuslim.com — حصن المسلم</span></div>' +
        '<div class="item" style="flex-direction:column;align-items:stretch;gap:2px"><b>حساب المواقيت</b><span class="meta">مكتبة adhan مفتوحة المصدر (MIT)</span></div>' +
        '</div><p class="note" style="margin-top:12px">لا يحتوي التطبيق على نص ديني مكتوب من عندنا: كل الآيات والأذكار منقولة من مصادرها المذكورة.</p></div>' +
        '<div class="card"><h2>خصوصية</h2><p>لا حسابات ولا تسجيل دخول ولا إعلانات. بياناتك (القراءة، المحفوظات، الصلوات، العدّاد) محفوظة على جهازك فقط.</p></div>';
}

/* ---------- التشغيل ---------- */

async function init() {
    const savedSettings = await store.get('settings', null);
    const savedState = await store.get('state', null);
    settings = Object.assign({}, DEFAULT_SETTINGS, savedSettings || {});
    state = Object.assign({}, DEFAULT_STATE, savedState || {});
    if (!settings.city || typeof settings.city.lat !== 'number') settings.city = P.CITIES[0];
    applySettings();
    renderDates();
    setInterval(renderDates, 60000);

    document.getElementById('sheet-close').addEventListener('click', closeSheet);
    backdrop.addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSheet();
    });

    window.addEventListener('hashchange', route);

    if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        if (mq.addEventListener) mq.addEventListener('change', () => settings.theme === 'system' && applySettings());
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        if (parseHash().name === 'home') route();
    });

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    if (!location.hash) location.hash = '#/home';
    await route();
}

init();
