import * as store from './db.js';
import { loadQuran, loadAdhkar, verseOfDay, pickDhikrCategory, buildPages } from './data.js';
import * as P from './prayer.js';

const VERSION = '2.1.2';
const BUILD = '2026-12-09 · 16:49';
const STAGE = 'المرحلة الأولى';

const view = document.getElementById('view');
const sheetEl = document.getElementById('sheet');
const sheetTitle = document.getElementById('sheet-title');
const sheetBody = document.getElementById('sheet-body');
const backdrop = document.getElementById('backdrop');
const toastEl = document.getElementById('toast');
const tabsEl = document.getElementById('tabs');

const DEFAULT_SETTINGS = {
  theme: 'system', fontSize: 16, quranSize: 26, method: 'Egyptian', madhhab: 'shafi',
  city: P.CITIES[0], installDismissed: false, tasbih: 'سبحان الله',
};
const DEFAULT_STATE = {
  lastRead: null, bookmarks: [], prayers: {}, adhkar: {}, favorites: [],
  tasbih: {}, khatma: null, qada: {}, habits: {},
};

let settings = { ...DEFAULT_SETTINGS };
let state = { ...DEFAULT_STATE };
let tickTimer = null;
let deferredPrompt = null;
let homeFilter = 'all';
let searchTerm = '';

/* ---------- أدوات ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => AR[+d]);

function norm(s) {
  return String(s || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
}

function toast(msg) {
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (toastEl.hidden = true), 2400);
}
function openSheet(title, html) {
  sheetTitle.textContent = title; sheetBody.innerHTML = html;
  sheetEl.hidden = false; backdrop.hidden = false;
  document.body.style.overflow = 'hidden'; sheetBody.scrollTop = 0;
}
function closeSheet() {
  sheetEl.hidden = true; backdrop.hidden = true; document.body.style.overflow = '';
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('تم النسخ'); }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('تم النسخ'); } catch (e2) { toast('تعذّر النسخ'); }
    ta.remove();
  }
}
async function shareText(text) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  await copyText(text);
}
async function saveSettings() { await store.set('settings', settings); applySettings(); }
async function saveState() { await store.set('state', state); }

function applySettings() {
  const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && sysDark);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--fs', settings.fontSize + 'px');
  document.documentElement.style.setProperty('--quran-fs', settings.quranSize + 'px');
}

const typeAr = (t) => (t === 'Medinan' ? 'مدنية' : 'مكية');
const surahTitle = (s) => 'سورة ' + s.name;

/* ---------- أيقونات ---------- */
const ICONS = {
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5"/><path d="M11 7h4M11 10h4"/>',
  beads: '<circle cx="12" cy="6" r="2"/><circle cx="17.4" cy="9.4" r="2"/><circle cx="17.4" cy="14.8" r="2"/><circle cx="12" cy="18.2" r="2"/><circle cx="6.6" cy="14.8" r="2"/><circle cx="6.6" cy="9.4" r="2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  bookmark: '<path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.2L5.5 20V5a1 1 0 0 1 1-1z"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>',
  coin: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  share: '<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="6.5" r="2.6"/><circle cx="17.5" cy="17.5" r="2.6"/><path d="M8.4 10.8l6.8-3.4M8.4 13.2l6.8 3.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 10.5 4a6.6 6.6 0 0 0 9.5 10.5z"/>',
  hands: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-1.5V5a1.5 1.5 0 0 1 3 0v5.5m0-1V6a1.5 1.5 0 0 1 3 0v8.5c0 3.3-2.2 5.5-5.5 5.5S8 17.8 8 14.5"/>',
  kaaba: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M5 9.5h14"/><path d="M9 9.5V19"/>',
  mosque: '<path d="M12 3.5c2 2 3 3.6 3 5.2H9c0-1.6 1-3.2 3-5.2z"/><path d="M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7"/><path d="M3 21h18"/>',
};
const icon = (name, cls) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.book}</svg>`;

/* ---------- التوجيه ---------- */
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  return { name: parts[0] || 'home', param: parts[1], param2: parts[2] };
}
const TAB_OF = { page: 'quran', tafsir: 'library', home: 'home', prayer: 'home', month: 'home', events: 'home', zakat: 'home', share: 'home', tasbih: 'home',
  quran: 'quran', surah: 'quran', adhkar: 'dua', dhikr: 'dua', dua: 'dua',
  bookmarks: 'library', library: 'library', listen: 'listen',
  track: 'home', settings: 'home', about: 'home' };
function setActiveTab(name) {
  const tab = TAB_OF[name] || 'home';
  tabsEl.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
}
const TITLES = { home: 'الأدوات', quran: 'المصحف', surah: 'المصحف', adhkar: 'الأذكار', dhikr: 'الأذكار', prayer: 'مواقيت الصلاة',
  month: 'جدول المواقيت', events: 'المناسبات', zakat: 'الزكاة', share: 'انشر الأجر', tasbih: 'المسبحة',
  track: 'المتابعة', settings: 'الإعدادات', about: 'عن التطبيق', bookmarks: 'المحفوظات',
  library: 'المكتبة', listen: 'الاستماع', dua: 'الدعاء', page: 'المصحف', tafsir: 'كتب التفسير' };

async function surahFirstPage(n) {
  const q = await loadQuran();
  const su = q.surahs.find((x) => x.n === n);
  return su && su.ayahs[0] ? su.ayahs[0].p : 1;
}

async function route() {
  const { name, param, param2 } = parseHash();
  clearInterval(tickTimer); tickTimer = null;
  closeSheet(); setActiveTab(name); window.scrollTo(0, 0);
  try {
    if (name === 'quran') await viewQuran();
    else if (name === 'surah') await viewPage(await surahFirstPage(parseInt(param, 10)));
    else if (name === 'page') await viewPage(parseInt(param, 10));
    else if (name === 'adhkar') await viewAdhkar();
    else if (name === 'dhikr') await viewDhikr(parseInt(param, 10));
    else if (name === 'prayer') await viewPrayer();
    else if (name === 'month') await viewMonth();
    else if (name === 'events') await viewEvents();
    else if (name === 'zakat') await viewZakat();
    else if (name === 'share') await viewShare();
    else if (name === 'tasbih') await viewTasbih();
    else if (name === 'track') await viewTrack();
    else if (name === 'settings') await viewSettings();
    else if (name === 'about') await viewAbout();
    else if (name === 'bookmarks') await viewBookmarks();
    else if (name === 'library') await viewLibrary();
    else if (name === 'listen') await viewListen();
    else if (name === 'dua') await viewAdhkar();
    else if (name === 'tafsir') await (param ? (param2 ? viewTafsirSurah(param, parseInt(param2, 10)) : viewTafsirSurahs(param)) : viewTafsirBooks());
    else await viewHome();
  } catch (err) {
    view.innerHTML = '<div class="card" style="text-align:start"><h3>تعذّر عرض الصفحة</h3><p>' + esc(err && err.message ? err.message : err) + '</p><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/home">الرئيسية</a></div></div>';
  }
  document.title = (TITLES[name] || 'الحليم') + ' — الحليم';
}

/* ---------- شريط التثبيت ---------- */
function installBarHTML() {
  if (!deferredPrompt || settings.installDismissed) return '';
  return '<div class="install-bar"><span>ثبّت «الحليم» على شاشتك ليفتح بضغطة ويعمل دون إنترنت</span>' +
    '<span style="display:flex;gap:6px"><button id="install-yes">تثبيت</button><button id="install-no" style="background:transparent;color:inherit;border:1px solid var(--line)">لاحقًا</button></span></div>';
}
function wireInstallBar() {
  const yes = document.getElementById('install-yes'); const no = document.getElementById('install-no');
  if (yes) yes.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (e) {}
    deferredPrompt = null; route();
  });
  if (no) no.addEventListener('click', async () => { settings.installDismissed = true; await saveSettings(); route(); });
}

/* ---------- الرئيسية ---------- */
const SECTIONS = [
  { t: 'المصحف', d: '١١٤ سورة كاملة', href: '#/quran', ic: 'green', i: 'book', tag: 'quran', words: 'القرآن المصحف سورة قراءة' },
  { t: 'الأذكار', d: 'حصن المسلم · ١٣٢ بابًا', href: '#/adhkar', ic: 'blue', i: 'beads', tag: 'dhikr', words: 'ذكر أذكار دعاء صباح مساء' },
  { t: 'مواقيت الصلاة', d: 'حساب على جهازك', href: '#/prayer', ic: 'orange', i: 'clock', tag: 'prayer', words: 'صلاة وقت مواقيت أذان' },
  { t: 'جدول المواقيت الشهري', d: 'الشهر كاملًا', href: '#/month', ic: 'yellow', i: 'calendar', tag: 'prayer', words: 'جدول شهر تقويم' },
  { t: 'المسبحة', d: 'عدّاد التسبيح', href: '#/tasbih', ic: 'purple', i: 'beads', tag: 'dhikr', words: 'سبحة تسبيح عدّاد' },
  { t: 'متابعة العبادات', d: 'صلوات وأذكار يومية', href: '#/track', ic: 'pink', i: 'check', tag: 'track', words: 'متابعة صلوات ورد' },
  { t: 'المحفوظات', d: 'آيات حفظتها', href: '#/bookmarks', ic: 'yellow', i: 'bookmark', tag: 'quran', words: 'محفوظات علامات' },
  { t: 'المناسبات الإسلامية', d: 'التقويم الهجري', href: '#/events', ic: 'green', i: 'star', tag: 'prayer', words: 'مناسبات هجري رمضان عيد' },
  { t: 'الزكاة', d: 'احسب زكاة مالك', href: '#/zakat', ic: 'green', i: 'coin', tag: 'prayer', words: 'زكاة مال حساب' },
  { t: 'انشر الأجر', d: 'شارك التطبيق', href: '#/share', ic: 'orange', i: 'share', tag: 'track', words: 'مشاركة نشر أجر' },
];
const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'prayer', label: 'الصلاة والوقت' },
  { id: 'quran', label: 'القرآن' },
  { id: 'dhikr', label: 'الذكر والدعاء' },
  { id: 'track', label: 'المتابعة' },
];

async function viewHome() {
  const [q, a] = await Promise.all([loadQuran(), loadAdhkar()]);
  const now = new Date();
  const next = P.nextPrayer(settings, now);
  const times = P.timesFor(now, settings);
  const vod = verseOfDay(q, now);
  const cat = pickDhikrCategory(a, now);
  const cards = SECTIONS.filter((s) => homeFilter === 'all' || s.tag === homeFilter);
  const term = norm(searchTerm);

  const results = term
    ? [
        ...q.surahs.filter((s) => norm(s.name).includes(term)).slice(0, 6).map((s) => ({ t: 'سورة ' + s.name, d: 'القرآن · ' + ar(s.count) + ' آية', href: '#/surah/' + s.n, i: 'book', ic: 'green' })),
        ...a.filter((c) => norm(c.title).includes(term) || c.items.some((it) => norm(it.text).includes(term))).slice(0, 6).map((c) => ({ t: c.title, d: 'أذكار · ' + ar(c.items.length) + ' ذكرًا', href: '#/dhikr/' + c.id, i: 'beads', ic: 'blue' })),
        ...SECTIONS.filter((s) => norm(s.t + ' ' + s.words).includes(term)).map((s) => ({ t: s.t, d: s.d, href: s.href, i: s.i, ic: s.ic })),
      ]
    : [];

  view.innerHTML =
    installBarHTML() +
    '<div class="search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>' +
    '<input id="q" type="search" placeholder="ابحث في المصحف والأذكار والأدوات" autocomplete="off" value="' + esc(searchTerm) + '"></div>' +
    (term
      ? '<div class="section-head"><h2>نتائج البحث</h2><p>' + (results.length ? ar(results.length) + ' نتيجة' : 'لا نتائج') + '</p></div>' +
        '<div class="list">' + results.map((r) => '<a class="item" href="' + r.href + '"><span class="icon-circle ' + (r.ic ? 'ic-' + r.ic : 'ic-green') + '" style="width:40px;height:40px;margin:0"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[r.i] || ICONS.book) + '</svg></span><span style="flex:1"><b style="display:block;font-size:.9rem">' + esc(r.t) + '</b><span class="meta">' + esc(r.d) + '</span></span></a>').join('') + '</div>'
      : chipsHTML() + prayerCardHTML(next, times) + bannersHTML() +
        '<div class="section-head"><h2>الأدوات</h2><p>كل ما تحتاجه في مكان واحد</p></div>' +
        '<div class="grid2">' + cards.map(cardHTML).join('') + '</div>' +
        statsHTML() + shareCardHTML() +
        '<div class="section-head"><h2>آية اليوم</h2><p>' + esc(surahTitle(vod.surah)) + ' · الآية ' + ar(vod.ayah.n) + '</p></div>' +
        '<div class="reader-card"><div class="verse">' + esc(vod.ayah.t) + '</div>' +
        '<div class="bar" style="margin:10px 0 0"><a class="btn primary" href="#/surah/' + vod.surah.n + '">افتح السورة</a><button class="btn" id="verse-copy">نسخ</button><button class="btn" id="verse-share">مشاركة</button></div></div>' +
        '<div class="section-head"><h2>الذكر الآن</h2><p>' + esc(cat.title) + '</p></div>' +
        '<div class="reader-card"><div class="dhikr-text" style="font-size:1rem">' + esc(cat.items[0].text.length > 220 ? cat.items[0].text.slice(0, 220) + '…' : cat.items[0].text) + '</div>' +
        '<div class="bar" style="margin:0"><a class="btn primary" href="#/dhikr/' + cat.id + '">ابدأ الذكر</a><a class="btn" href="#/adhkar">كل الأذكار</a></div></div>');

  wireInstallBar();

  const input = document.getElementById('q');
  if (input) {
    let t = null;
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { searchTerm = input.value; route(); setTimeout(() => { const el = document.getElementById('q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 30); }, 350);
    });
  }
  view.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => { homeFilter = b.dataset.filter; route(); }));

  const cdEl = document.getElementById('cd');
  if (cdEl) {
    const tick = () => { const n2 = P.nextPrayer(settings, new Date()); if (cdEl) cdEl.textContent = P.countdown(n2.at); };
    tick(); tickTimer = setInterval(tick, 1000);
  }
  const vc = document.getElementById('verse-copy');
  if (vc) {
    const verseText = vod.ayah.t + ' ﴿' + surahTitle(vod.surah) + ': ' + vod.ayah.n + '﴾';
    vc.addEventListener('click', () => copyText(verseText));
    document.getElementById('verse-share').addEventListener('click', () => shareText(verseText));
  }
}

function chipsHTML() {
  return '<div class="chips">' + FILTERS.map((f) => '<button class="chip' + (homeFilter === f.id ? ' on' : '') + '" data-filter="' + f.id + '">' + f.label + '</button>').join('') + '</div>';
}
function prayerCardHTML(next, times) {
  const now = new Date();
  const h = P.hijriToday(now).split(' ');
  return '<div class="prayer-card">' +
    '<div class="prayer-top">' +
      '<div><div class="prayer-label">الصلاة القادمة</div><div class="prayer-name">' + esc(P.label(next.key)) + (next.tomorrow ? ' غدًا' : '') + '</div>' +
      '<div class="prayer-time">' + esc(P.fmtTime(next.at)) + '</div></div>' +
      '<div class="prayer-mid"><div class="countdown" id="cd">—</div><div class="h-day">' + ar(h[0] || '') + '</div><div class="h-mon">' + esc(h.slice(1).join(' ')) + '</div></div>' +
    '</div>' +
    '<div class="pills">' + P.PRAYER_ORDER.map((k) => '<div class="pill' + (k === next.key && !next.tomorrow ? ' next' : '') + '"><span class="p-name">' + esc(P.label(k)) + '</span><span class="p-time">' + esc(P.fmtTime(times[k]).replace(' م', '').replace(' ص', '')) + '</span></div>').join('') + '</div>' +
    '<div class="prayer-loc"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>' + esc(settings.city.name) +
    '<a href="#/prayer" style="margin-inline-start:auto;color:var(--gold);text-decoration:none;font-weight:700">كل الأوقات ‹</a></div>' +
  '</div>';
}
function bannersHTML() {
  return '<div class="banner b-green"><span class="blob b1"></span><span class="blob b2"></span>' +
    '<span class="tag">مميز</span><h3>أذكار الصباح والمساء</h3><p>حصن المسلم كاملًا مع عدّاد لكل ذكر.</p>' +
    '<a class="btn-pill" href="#/adhkar">افتح</a></div>' +
    '<div class="banner b-purple"><span class="blob b1"></span><span class="blob b2"></span>' +
    '<span class="tag">مميز</span><h3>المسبحة</h3><p>عدّاد تسبيح بلمسة، ويحفظ لك العدد.</p>' +
    '<a class="btn-pill" href="#/tasbih">جرّبها</a></div>';
}
function cardHTML(s) {
  return '<a class="card" href="' + s.href + '"><span class="icon-circle ic-' + s.ic + '">' + icon(s.i) + '</span>' +
    '<h3>' + esc(s.t) + '</h3><p>' + esc(s.d) + '</p></a>';
}
function statsHTML() {
  const now = new Date();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const rec = state.prayers[P.todayKey(d)] || {};
    const n = P.FARD_ORDER.filter((k) => rec[k]).length;
    days.push({ n, lbl: new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' }).format(d) });
  }
  const total = days.reduce((s, d) => s + d.n, 0);
  return '<div class="section-head"><h2>إحصائياتك</h2><p>صلواتك في آخر سبعة أيام</p></div>' +
    '<div class="stats"><div class="stats-top"><div><div class="stats-num">' + ar(total) + '</div><div class="note">من ' + ar(35) + ' صلاة</div></div>' +
    '<a href="#/track" class="note" style="color:var(--gold);text-decoration:none;font-weight:700">التفاصيل ‹</a></div>' +
    '<div class="chart">' + days.map((d) => '<div class="col"><div class="bar' + (d.n > 0 ? ' on' : '') + '" style="height:' + Math.max(4, (d.n / 5) * 100) + '%"></div><span class="lbl">' + esc(d.lbl) + '</span></div>').join('') + '</div></div>';
}
function shareCardHTML() {
  return '<div class="banner b-maroon" style="margin-top:16px"><span class="blob b1"></span><span class="blob b2"></span>' +
    '<span class="tag">انشر الأجر</span><h3>شارك التطبيق</h3><p>كل آية يقرأها من تدعوه إلى التطبيق، لك مثل أجرها.</p>' +
    '<a class="btn-pill" href="#/share">مشاركة</a></div>';
}

/* ---------- المصحف ---------- */
async function viewQuran() {
  const q = await loadQuran();
  const lr = state.lastRead;
  view.innerHTML =
    '<div class="search"><input id="surah-search" type="search" placeholder="ابحث باسم السورة أو رقمها" autocomplete="off"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></div>' +
    (lr ? '<a class="banner b-green" style="display:block" href="#/surah/' + lr.surah + '"><span class="blob b1"></span><span class="tag">متابعة القراءة</span><h3>' + esc(surahTitle(q.surahs[lr.surah - 1])) + '</h3><p>الآية ' + ar(lr.ayah) + '</p><span class="btn-pill">أكمل</span></a>' : '') +
    '<div class="section-head"><h2>السور</h2><p>' + ar(114) + ' سورة · ' + ar(6236) + ' آية</p></div>' +
    '<div class="list" id="surah-list">' + q.surahs.map(surahItem).join('') + '</div>' +
    '<div class="note center" id="search-empty" hidden style="padding:20px">لا توجد سورة بهذا الاسم</div>';

  const input = document.getElementById('surah-search');
  const list = document.getElementById('surah-list');
  input.addEventListener('input', () => {
    const term = input.value.trim(); const nterm = norm(term);
    let shown = 0;
    list.querySelectorAll('a').forEach((el) => {
      const s = q.surahs[+el.dataset.n - 1];
      const hit = !term || norm(s.name).includes(nterm) || String(s.n) === term || ar(s.n) === term;
      el.hidden = !hit; if (hit) shown++;
    });
    document.getElementById('search-empty').hidden = shown > 0;
  });
}
function surahItem(s) {
  return '<a class="item" href="#/surah/' + s.n + '" data-n="' + s.n + '"><span class="num">' + ar(s.n) + '</span>' +
    '<span style="flex:1"><b style="display:block">' + esc(s.name) + '</b><span class="meta">' + typeAr(s.type) + ' · ' + ar(s.count) + ' آية</span></span>' +
    '<span style="color:var(--ink-2)">‹</span></a>';
}

async function viewSurah(n) {
  const q = await loadQuran();
  const surah = q.surahs.find((s) => s.n === n);
  if (!surah) { view.innerHTML = '<div class="card"><h3>السورة غير موجودة</h3><a class="btn primary" href="#/quran">قائمة السور</a></div>'; return; }
  if (!state.lastRead || state.lastRead.surah !== n) { state.lastRead = { surah: n, ayah: 1, at: Date.now() }; await saveState(); }

  view.innerHTML =
    '<a class="back" href="#/quran">→ قائمة السور</a>' +
    '<div class="reader-card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
    '<h3 style="font-size:1.1rem">' + esc(surahTitle(surah)) + '</h3><span class="note">' + typeAr(surah.type) + ' · ' + ar(surah.count) + ' آية</span></div>' +
    '<div class="bar" style="margin:12px 0 0"><button class="btn" id="fs-minus">أ−</button><button class="btn" id="fs-plus">أ+</button>' +
    '<a class="btn" href="#/surah/' + (n > 1 ? n - 1 : 1) + '">السابقة</a><a class="btn" href="#/surah/' + (n < 114 ? n + 1 : 114) + '">التالية</a></div></div>' +
    '<div class="reader-card" id="ayat">' + surah.ayahs.map((a) => '<div class="ayah" data-ayah="' + a.n + '"><span class="txt">' + esc(a.t) + '</span> <span class="n">' + ar(a.n) + '</span></div>').join('') + '</div>' +
    '<div class="bar center" style="justify-content:center;margin-top:14px"><a class="btn" href="#/surah/' + (n > 1 ? n - 1 : 1) + '">السورة السابقة</a><a class="btn primary" href="#/surah/' + (n < 114 ? n + 1 : 114) + '">السورة التالية</a></div>';

  document.getElementById('fs-minus').addEventListener('click', async () => { settings.quranSize = Math.max(18, settings.quranSize - 2); await saveSettings(); toast('حجم الخط: ' + ar(settings.quranSize)); });
  document.getElementById('fs-plus').addEventListener('click', async () => { settings.quranSize = Math.min(44, settings.quranSize + 2); await saveSettings(); toast('حجم الخط: ' + ar(settings.quranSize)); });
  document.getElementById('ayat').addEventListener('click', (ev) => {
    const row = ev.target.closest('.ayah'); if (!row) return;
    const ayah = surah.ayahs.find((a) => a.n === +row.dataset.ayah);
    if (ayah) ayahSheet(surah, ayah);
  });
}

function ayahSheet(surah, ayah) {
  const ref = surahTitle(surah) + ': ' + ayah.n;
  const saved = state.bookmarks.some((b) => b.surah === surah.n && b.ayah === ayah.n);
  openSheet('الآية ' + ar(ayah.n),
    '<div class="verse">' + esc(ayah.t) + '</div><div class="note">' + esc(surahTitle(surah)) + ' · الجزء ' + ar(ayah.j) + ' · الصفحة ' + ar(ayah.p) + '</div>' +
    '<div class="list" style="margin-top:14px">' +
    '<button class="item" data-act="copy">نسخ الآية</button>' +
    '<button class="item" data-act="copy-ref">نسخ مع المرجع</button>' +
    '<button class="item" data-act="share">مشاركة</button>' +
    '<button class="item" data-act="mark">تعيين موضع القراءة هنا</button>' +
    '<button class="item" data-act="bookmark">' + (saved ? 'إزالة من المحفوظات' : 'إضافة إلى المحفوظات') + '</button></div>');
  sheetBody.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', async () => {
    const act = btn.dataset.act;
    if (act === 'copy') await copyText(ayah.t);
    else if (act === 'copy-ref') await copyText(ayah.t + ' ﴿' + ref + '﴾');
    else if (act === 'share') await shareText(ayah.t + ' ﴿' + ref + '﴾');
    else if (act === 'mark') { state.lastRead = { surah: surah.n, ayah: ayah.n, at: Date.now() }; await saveState(); toast('تم تعيين موضع القراءة'); }
    else if (act === 'bookmark') {
      const i = state.bookmarks.findIndex((b) => b.surah === surah.n && b.ayah === ayah.n);
      if (i >= 0) { state.bookmarks.splice(i, 1); toast('أُزيلت من المحفوظات'); }
      else { state.bookmarks.unshift({ surah: surah.n, ayah: ayah.n, at: Date.now() }); toast('أُضيفت إلى المحفوظات'); }
      await saveState();
    }
    closeSheet();
  }));
}

async function viewBookmarks() {
  const q = await loadQuran();
  if (!state.bookmarks.length) {
    view.innerHTML = '<div class="section-head"><h2>المحفوظات</h2><p>آيات حفظتها من المصحف</p></div>' +
      '<div class="card" style="padding:28px 16px"><p>لا توجد آيات محفوظة بعد. اضغط على أي آية في المصحف ثم «إضافة إلى المحفوظات».</p>' +
      '<a class="btn primary" style="margin-top:10px" href="#/quran">فتح المصحف</a></div>';
    return;
  }
  view.innerHTML = '<div class="section-head"><h2>المحفوظات</h2><p>' + ar(state.bookmarks.length) + ' آية</p></div>' +
    '<div class="list">' + state.bookmarks.map((b, i) => {
      const s = q.surahs[b.surah - 1]; const a = s.ayahs[b.ayah - 1];
      return '<div class="reader-card"><div style="display:flex;justify-content:space-between;align-items:center"><span class="verse-ref">' + esc(surahTitle(s)) + ' · ' + ar(b.ayah) + '</span>' +
        '<button class="icon-btn" data-del="' + i + '" aria-label="حذف">🗑️</button></div><div style="font-size:1.02rem;line-height:1.9">' + esc(a.t) + '</div>' +
        '<div class="bar" style="margin:8px 0 0"><a class="btn" href="#/surah/' + b.surah + '">فتح السورة</a></div></div>';
    }).join('') + '</div>';
  view.querySelectorAll('[data-del]').forEach((btn) => btn.addEventListener('click', async () => {
    state.bookmarks.splice(+btn.dataset.del, 1); await saveState(); toast('تم الحذف'); route();
  }));
}

/* ---------- الأذكار ---------- */
async function viewAdhkar() {
  const a = await loadAdhkar();
  const favs = a.filter((c) => state.favorites.includes(c.id));
  view.innerHTML =
    '<div class="search"><input id="adhkar-search" type="search" placeholder="ابحث في الأذكار" autocomplete="off"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></div>' +
    (favs.length ? '<div class="section-head"><h2>المفضلة</h2></div><div class="list" style="margin-bottom:14px">' + favs.map((c) => catItem(c)).join('') + '</div>' : '') +
    '<div class="section-head"><h2>كل الأبواب</h2><p>' + ar(a.length) + ' بابًا</p></div>' +
    '<div class="list" id="cat-list">' + a.map((c) => catItem(c)).join('') + '</div>' +
    '<div class="note center" id="adhkar-empty" hidden style="padding:20px">لا يوجد ذكر بهذا الاسم</div>';

  document.getElementById('adhkar-search').addEventListener('input', (ev) => {
    const term = norm(ev.target.value.trim()); let shown = 0;
    document.querySelectorAll('#cat-list .item').forEach((el) => {
      const cat = a.find((c) => c.id === +el.dataset.id);
      const hit = !term || norm(cat.title).includes(term) || cat.items.some((it) => norm(it.text).includes(term));
      el.hidden = !hit; if (hit) shown++;
    });
    document.getElementById('adhkar-empty').hidden = shown > 0;
  });
  view.querySelectorAll('[data-fav]').forEach((btn) => btn.addEventListener('click', async (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const id = +btn.dataset.fav; const i = state.favorites.indexOf(id);
    if (i >= 0) state.favorites.splice(i, 1); else state.favorites.push(id);
    await saveState(); toast(i >= 0 ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة'); route();
  }));
}
function catItem(c) {
  const fav = state.favorites.includes(c.id);
  return '<a class="item" href="#/dhikr/' + c.id + '" data-id="' + c.id + '"><span style="flex:1"><b style="display:block">' + esc(c.title) + '</b>' +
    '<span class="meta">' + ar(c.items.length) + ' ذكرًا</span></span><button class="icon-btn" data-fav="' + c.id + '" aria-label="مفضلة">' + (fav ? '★' : '☆') + '</button></a>';
}
function adhkarProgress() {
  const key = P.todayKey();
  if (!state.adhkar[key]) state.adhkar[key] = {};
  return state.adhkar[key];
}

async function viewDhikr(catId) {
  const a = await loadAdhkar();
  const cat = a.find((c) => c.id === catId);
  if (!cat) { view.innerHTML = '<div class="card"><h3>الباب غير موجود</h3><a class="btn primary" href="#/adhkar">كل الأذكار</a></div>'; return; }
  const progress = adhkarProgress();
  const saved = progress[cat.id] || { index: 0, counts: {} };
  const index = Math.min(saved.index || 0, cat.items.length - 1);
  const item = cat.items[index];
  const done = saved.counts[item.id] || 0;

  view.innerHTML = '<a class="back" href="#/adhkar">→ كل الأذكار</a>' +
    '<div class="reader-card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
    '<h3 style="font-size:1rem">' + esc(cat.title) + '</h3><span class="note">' + ar(index + 1) + ' من ' + ar(cat.items.length) + '</span></div>' +
    '<div class="dhikr-text quranic" id="dhikr-text">' + esc(item.text) + '</div>' +
    (item.repeat > 1 ? '<div class="note">يُقال ' + ar(item.repeat) + ' مرات</div>' : '') + '</div>' +
    '<div class="reader-card counter" style="margin-top:12px"><div class="big" id="cnt">' + ar(done) + '</div>' +
    '<div class="hint">' + (item.repeat > 1 ? 'من ' + ar(item.repeat) + ' مرات' : 'مرة واحدة') + ' · اضغط الزر بعد كل مرة</div>' +
    '<button class="tap-counter' + (done >= item.repeat ? ' done' : '') + '" id="tap">' + (done >= item.repeat ? 'تم بحمد الله ✓' : 'سبّح') + '</button>' +
    '<div class="bar" style="margin:14px 0 0;justify-content:center"><button class="btn" id="prev"' + (index === 0 ? ' disabled' : '') + '>السابق</button>' +
    '<button class="btn" id="reset">تصفير</button><button class="btn primary" id="next">' + (index === cat.items.length - 1 ? 'إنهاء الباب' : 'التالي') + '</button></div></div>';

  const tap = document.getElementById('tap'); const cnt = document.getElementById('cnt');
  tap.addEventListener('click', async () => {
    const p = adhkarProgress(); const cur = p[cat.id] || { index, counts: {} };
    const n = (cur.counts[item.id] || 0) + 1;
    cur.counts[item.id] = n; cur.index = index; p[cat.id] = cur;
    await saveState();
    cnt.textContent = ar(Math.min(n, item.repeat));
    if (n >= item.repeat) {
      tap.classList.add('done'); tap.textContent = 'تم بحمد الله ✓';
      if (navigator.vibrate) navigator.vibrate(30);
      toast('تم الذكر');
    }
  });
  document.getElementById('prev').addEventListener('click', async () => {
    const p = adhkarProgress(); p[cat.id] = { ...(p[cat.id] || { counts: {} }), index: Math.max(0, index - 1) };
    await saveState(); route();
  });
  document.getElementById('reset').addEventListener('click', async () => {
    const p = adhkarProgress(); p[cat.id] = { index, counts: {} }; await saveState(); route();
  });
  document.getElementById('next').addEventListener('click', async () => {
    const p = adhkarProgress();
    if (index >= cat.items.length - 1) { toast('أتممت ' + cat.title + ' بحمد الله'); location.hash = '#/adhkar'; return; }
    p[cat.id] = { ...(p[cat.id] || { counts: {} }), index: index + 1 }; await saveState(); route();
  });
}

/* ---------- المواقيت ---------- */
async function viewPrayer() {
  const now = new Date();
  const times = P.timesFor(now, settings);
  const next = P.nextPrayer(settings, now);
  const methodLabel = (P.METHODS.find((m) => m.id === settings.method) || P.METHODS[0]).label;
  const h = P.hijriToday(now);

  view.innerHTML = '<div class="prayer-card">' +
    '<div class="prayer-top"><div><div class="prayer-label">الصلاة القادمة</div><div class="prayer-name">' + esc(P.label(next.key)) + (next.tomorrow ? ' غدًا' : '') + '</div>' +
    '<div class="prayer-time">' + esc(P.fmtTime(next.at)) + '</div></div>' +
    '<div class="prayer-mid"><div class="countdown" id="cd">—</div><div class="h-mon">' + esc(h) + '</div></div></div>' +
    '<div class="pills">' + P.PRAYER_ORDER.map((k) => '<div class="pill' + (k === next.key && !next.tomorrow ? ' next' : '') + '"><span class="p-name">' + esc(P.label(k)) + '</span><span class="p-time">' + esc(P.fmtTime(times[k]).replace(' م', '').replace(' ص', '')) + '</span></div>').join('') + '</div>' +
    '<div class="prayer-loc">' + esc(settings.city.name) + ' · ' + esc(methodLabel) + ' · مذهب ' + (settings.madhhab === 'hanafi' ? 'الحنفي' : 'الشافعي') + '</div></div>' +
    '<div class="section-head"><h2>مواقيت اليوم</h2><p>' + esc(P.gregorianToday(now)) + '</p></div>' +
    '<div class="reader-card">' + P.PRAYER_ORDER.map((k) => '<div class="prayer-row' + (k === next.key && !next.tomorrow ? ' now' : '') + '"><span class="name">' + esc(P.label(k)) + '</span><span class="time">' + esc(P.fmtTime(times[k])) + '</span></div>').join('') + '</div>' +
    '<div class="bar" style="margin-top:14px"><button class="btn" id="locate">تحديث الموقع</button><button class="btn" id="choose-city">تغيير المدينة</button><button class="btn" id="choose-method">طريقة الحساب</button><a class="btn" href="#/month">الجدول الشهري</a></div>' +
    '<div class="note">تُحسب المواقيت على جهازك دون إنترنت، وقد تختلف دقائق عن مسجدك.</div>';

  const cdEl = document.getElementById('cd');
  cdEl.textContent = P.countdown(next.at);
  tickTimer = setInterval(() => { const n2 = P.nextPrayer(settings, new Date()); if (cdEl) cdEl.textContent = P.countdown(n2.at); }, 1000);

  document.getElementById('locate').addEventListener('click', locate);
  document.getElementById('choose-city').addEventListener('click', () => {
    const countries = [...new Set(P.CITIES.map((c) => c.country))];
    openSheet('اختر المدينة', countries.map((country) =>
      '<h3 style="font-size:.85rem;color:var(--ink-2);margin:12px 0 6px">' + esc(country) + '</h3><div class="list">' +
      P.CITIES.filter((c) => c.country === country).map((c) =>
        '<button class="item" data-city="' + P.CITIES.indexOf(c) + '"><span>' + esc(c.name) + '</span>' + (settings.city.name === c.name ? '<span style="color:var(--gold)">✓</span>' : '') + '</button>').join('') + '</div>').join(''));
    sheetBody.querySelectorAll('[data-city]').forEach((btn) => btn.addEventListener('click', async () => {
      settings.city = P.CITIES[+btn.dataset.city]; await saveSettings(); closeSheet(); toast('تم اختيار ' + settings.city.name); route();
    }));
  });
  document.getElementById('choose-method').addEventListener('click', () => {
    openSheet('طريقة الحساب', '<div class="list">' + P.METHODS.map((m) =>
      '<button class="item" data-method="' + m.id + '"><span>' + esc(m.label) + '</span>' + (settings.method === m.id ? '<span style="color:var(--gold)">✓</span>' : '') + '</button>').join('') + '</div>');
    sheetBody.querySelectorAll('[data-method]').forEach((btn) => btn.addEventListener('click', async () => {
      settings.method = btn.dataset.method; await saveSettings(); closeSheet(); toast('تم تغيير طريقة الحساب'); route();
    }));
  });
}

function locate() {
  if (!navigator.geolocation) { toast('جهازك لا يدعم تحديد الموقع'); return; }
  toast('جارٍ تحديد موقعك…');
  navigator.geolocation.getCurrentPosition(async (pos) => {
    settings.city = { name: 'موقعي الحالي', country: '', lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) };
    await saveSettings(); toast('تم تحديث الموقع'); route();
  }, () => toast('تعذّر تحديد الموقع، اختر المدينة يدويًا'), { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
}

/* ---------- الجدول الشهري ---------- */
async function viewMonth() {
  const now = new Date();
  const y = now.getFullYear(); const m = now.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const rows = [];
  for (let d = 1; d <= days; d++) {
    const date = new Date(y, m, d, 12, 0, 0);
    const t = P.timesFor(date, settings);
    const isToday = d === now.getDate();
    rows.push('<tr' + (isToday ? ' class="today"' : '') + '><td>' + ar(d) + '</td>' + P.PRAYER_ORDER.map((k) => '<td>' + esc(P.fmtTime(t[k]).replace(' م', '').replace(' ص', '')) + '</td>').join('') + '</tr>');
  }
  view.innerHTML = '<div class="section-head"><h2>جدول المواقيت</h2><p>' + esc(new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(now)) + ' · ' + esc(settings.city.name) + '</p></div>' +
    '<div class="reader-card" style="padding:8px 6px;overflow-x:auto"><table class="month"><thead><tr><th>اليوم</th>' + P.PRAYER_ORDER.map((k) => '<th>' + esc(P.label(k)) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' +
    '<div class="note" style="margin-top:10px">الأوقات محسوبة على جهازك بطريقة ' + esc((P.METHODS.find((x) => x.id === settings.method) || P.METHODS[0]).label) + '.</div>';
}

/* ---------- المناسبات ---------- */
const EVENTS = [
  { m: 1, d: 1, name: 'رأس السنة الهجرية' },
  { m: 1, d: 10, name: 'يوم عاشوراء' },
  { m: 3, d: 12, name: 'المولد النبوي' },
  { m: 7, d: 27, name: 'الإسراء والمعراج' },
  { m: 8, d: 15, name: 'ليلة النصف من شعبان' },
  { m: 9, d: 1, name: 'بداية رمضان' },
  { m: 9, d: 27, name: 'ليلة القدر (المرجّحة)' },
  { m: 10, d: 1, name: 'عيد الفطر' },
  { m: 12, d: 9, name: 'يوم عرفة' },
  { m: 12, d: 10, name: 'عيد الأضحى' },
];
function hijriParts(date) {
  const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(date);
  const get = (t) => parseInt((parts.find((p) => p.type === t) || {}).value, 10);
  return { d: get('day'), m: get('month'), y: get('year') };
}
function nextOccurrence(m, d) {
  const today = new Date();
  for (let i = 0; i < 400; i++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, 12, 0, 0);
    const hp = hijriParts(date);
    if (hp.m === m && hp.d === d) return { date, days: i, hijriYear: hp.y };
  }
  return null;
}
async function viewEvents() {
  const list = EVENTS.map((e) => ({ ...e, occ: nextOccurrence(e.m, e.d) })).filter((e) => e.occ).sort((a, b) => a.occ.days - b.occ.days);
  const fmt = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  view.innerHTML = '<div class="section-head"><h2>المناسبات الإسلامية</h2><p>التواريخ الهجرية القادمة بتقويم أم القرى</p></div>' +
    '<div class="list">' + list.map((e) =>
      '<div class="item" style="align-items:flex-start"><span class="num">' + ar(e.m) + '/' + ar(e.d) + '</span>' +
      '<span style="flex:1"><b style="display:block">' + esc(e.name) + '</b><span class="meta">' + esc(fmt.format(e.occ.date)) + '</span></span>' +
      '<span class="meta" style="color:var(--gold);font-weight:700">' + (e.occ.days === 0 ? 'اليوم' : 'بعد ' + ar(e.occ.days) + ' يومًا') + '</span></div>').join('') + '</div>' +
    '<div class="note" style="margin-top:12px">التواريخ محسوبة بتقويم أم القرى وقد تختلف يومًا عن الرؤية المحلية.</div>';
}

/* ---------- الزكاة ---------- */
async function viewZakat() {
  view.innerHTML = '<div class="section-head"><h2>حساب الزكاة</h2><p>٢٫٥٪ من المال إذا بلغ النصاب وحال عليه الحول</p></div>' +
    '<div class="reader-card">' +
    '<label class="field"><span>المال الزكوي (نقد وذهب وعروض)</span><input id="z-money" type="number" inputmode="decimal" placeholder="0"></label>' +
    '<label class="field"><span>قيمة النصاب عندك (٨٥ جرام ذهب أو ٥٩٥ جرام فضة بسعر يومك)</span><input id="z-nisab" type="number" inputmode="decimal" placeholder="0"></label>' +
    '<button class="btn primary" id="z-calc" style="width:100%">احسب الزكاة</button>' +
    '<div id="z-out" style="margin-top:14px"></div></div>' +
    '<div class="note" style="margin-top:12px">لا يجلب التطبيق أسعار الذهب تلقائيًا حتى لا يعطيك رقمًا غير موثوق؛ أدخل قيمة النصاب بسعر يومك، أو اسأل أهل العلم في حالتك.</div>';

  document.getElementById('z-calc').addEventListener('click', () => {
    const money = parseFloat(document.getElementById('z-money').value || '0');
    const nisab = parseFloat(document.getElementById('z-nisab').value || '0');
    const out = document.getElementById('z-out');
    if (!(money > 0)) { out.innerHTML = '<div class="note">أدخل المال أولًا.</div>'; return; }
    if (!(nisab > 0)) { out.innerHTML = '<div class="note">أدخل قيمة النصاب لحساب الزكاة.</div>'; return; }
    if (money < nisab) {
      out.innerHTML = '<div class="reader-card" style="background:var(--pill-2);box-shadow:none"><b>مالك أقل من النصاب</b><div class="note">النصاب ' + ar(nisab) + '، والزكاة تجب إذا بلغ المال النصاب وحال عليه الحول.</div></div>';
      return;
    }
    const zakat = money * 0.025;
    out.innerHTML = '<div class="reader-card" style="background:var(--pill-2);box-shadow:none"><div class="note">الزكاة الواجبة</div>' +
      '<div class="stats-num">' + ar(zakat.toFixed(2)) + '</div><div class="note">٢٫٥٪ من ' + ar(money.toFixed(2)) + '</div></div>';
  });
}

/* ---------- المسبحة ---------- */
const TASBIH_LIST = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'لا حول ولا قوة إلا بالله'];
async function viewTasbih() {
  const key = P.todayKey();
  if (!state.tasbih[key]) state.tasbih[key] = {};
  const today = state.tasbih[key];
  const cur = settings.tasbih;
  const count = today[cur] || 0;
  const target = 33;

  view.innerHTML = '<div class="section-head"><h2>المسبحة</h2><p>عدّاد التسبيح — يُحفظ لك اليوم كله</p></div>' +
    '<div class="chips">' + TASBIH_LIST.map((t) => '<button class="chip' + (t === cur ? ' on' : '') + '" data-dhikr="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
    '<div class="reader-card counter"><div class="dhikr-text" style="margin:0 0 6px">' + esc(cur) + '</div>' +
    '<div class="big" id="t-count">' + ar(count) + '</div>' +
    '<div class="hint" id="t-hint">' + (count >= target ? 'أتممت ' + ar(target) + ' ✓' : 'من ' + ar(target)) + '</div>' +
    '<button class="tap-counter" id="t-tap">سبّح</button>' +
    '<div class="bar" style="margin:14px 0 0;justify-content:center"><button class="btn" id="t-reset">تصفير</button><a class="btn" href="#/adhkar">الأذكار</a></div></div>';

  const tap = document.getElementById('t-tap');
  tap.addEventListener('click', async () => {
    const k = P.todayKey();
    if (!state.tasbih[k]) state.tasbih[k] = {};
    state.tasbih[k][cur] = (state.tasbih[k][cur] || 0) + 1;
    await saveState();
    const c = state.tasbih[k][cur];
    document.getElementById('t-count').textContent = ar(c);
    document.getElementById('t-hint').textContent = c >= target ? 'أتممت ' + ar(target) + ' ✓' : 'من ' + ar(target);
    if (navigator.vibrate) navigator.vibrate(12);
  });
  document.getElementById('t-reset').addEventListener('click', async () => {
    const k = P.todayKey(); state.tasbih[k][cur] = 0; await saveState(); route();
  });
  view.querySelectorAll('[data-dhikr]').forEach((b) => b.addEventListener('click', async () => {
    settings.tasbih = b.dataset.dhikr; await saveSettings(); route();
  }));
}

/* ---------- انشر الأجر ---------- */
async function viewShare() {
  const url = location.origin + location.pathname;
  const text = 'تطبيق «الحليم» — المصحف كاملًا والأذكار ومواقيت الصلاة، يعمل دون إنترنت:\n' + url;
  view.innerHTML = '<div class="banner b-maroon"><span class="blob b1"></span><span class="blob b2"></span>' +
    '<span class="tag">انشر الأجر</span><h3>شارك التطبيق</h3><p>كل آية يقرأها من تدعوه إلى التطبيق، لك مثل أجرها.</p>' +
    '<button class="btn-pill" id="share-now">مشاركة</button></div>' +
    '<div class="list"><button class="item" id="copy-link"><span>نسخ الرابط</span><span class="meta">' + esc(url.replace(/^https?:\/\//, '')) + '</span></button>' +
    '<a class="item" href="https://wa.me/?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener"><span>مشاركة على واتساب</span><span class="meta">‹</span></a>' +
    '<button class="item" id="share-more"><span>تطبيقات أخرى</span><span class="meta">‹</span></button></div>' +
    '<div class="note" style="margin-top:12px">الرابط يعمل في أي متصفح، ويمكن تثبيت التطبيق من Chrome.</div>';
  document.getElementById('share-now').addEventListener('click', () => shareText(text));
  document.getElementById('share-more').addEventListener('click', () => shareText(text));
  document.getElementById('copy-link').addEventListener('click', () => copyText(text));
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
    const rec = state.prayers[P.todayKey(d)] || {};
    const n = P.FARD_ORDER.filter((p) => rec[p]).length;
    days.push({ n, label: new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' }).format(d) });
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
  const q = await loadQuran();

  view.innerHTML = '<div class="section-head"><h2>صلوات اليوم</h2><p>' + esc(P.gregorianToday(now)) + '</p></div>' +
    '<div class="reader-card">' + P.FARD_ORDER.map((k) => {
      const on = !!today[k];
      return '<div class="prayer-row"><span class="name">' + esc(P.label(k)) + '</span><button class="btn' + (on ? ' primary' : '') + '" data-prayer="' + k + '">' + (on ? '✓ صلّيت' : 'تسجيل') + '</button></div>';
    }).join('') + '</div>' +
    '<div class="stats" style="margin-top:14px"><div class="stats-top"><div><div class="stats-num">' + ar(streak) + '</div><div class="note">أيام متتالية بخمس صلوات</div></div>' +
    '<div class="note">' + ar(doneCount) + ' من ' + ar(5) + ' اليوم</div></div>' +
    '<div class="week">' + days.map((d) => '<div class="day"><div class="dot ' + (d.n === 5 ? 'on' : d.n > 0 ? 'part' : '') + '"></div>' + esc(d.label) + '</div>').join('') + '</div></div>' +
    '<div class="section-head"><h2>ورد القرآن</h2><p>' + (state.lastRead ? 'آخر موضع: ' + esc(surahTitle(q.surahs[state.lastRead.surah - 1])) + ' · الآية ' + ar(state.lastRead.ayah) : 'لم تبدأ القراءة بعد') + '</p></div>' +
    '<a class="banner b-green" style="display:block" href="' + (state.lastRead ? '#/surah/' + state.lastRead.surah : '#/quran') + '"><span class="blob b1"></span><h3>' + (state.lastRead ? 'أكمل القراءة' : 'ابدأ القراءة') + '</h3><p>المصحف كاملًا في جيبك.</p><span class="btn-pill">افتح</span></a>';

  view.querySelectorAll('[data-prayer]').forEach((btn) => btn.addEventListener('click', async () => {
    const k = btn.dataset.prayer;
    const day = state.prayers[P.todayKey()] || {};
    if (day[k]) delete day[k]; else day[k] = true;
    state.prayers[P.todayKey()] = day;
    await saveState(); route();
  }));
}

/* ---------- الإعدادات ---------- */
async function viewSettings() {
  const themeBtn = (id, label) => '<button class="btn' + (settings.theme === id ? ' primary' : '') + '" data-theme="' + id + '">' + label + '</button>';
  view.innerHTML = '<div class="section-head"><h2>الإعدادات</h2></div>' +
    '<div class="note center" id="app-version" style="margin:0 0 10px">النسخة ' + VERSION + ' · ' + BUILD + '</div>' +
    '<div class="reader-card"><h3 style="font-size:.95rem">المظهر</h3><div class="bar" style="margin:10px 0 0">' + themeBtn('system', 'حسب النظام') + themeBtn('light', 'فاتح') + themeBtn('dark', 'داكن') + '</div></div>' +
    '<div class="reader-card" style="margin-top:12px"><h3 style="font-size:.95rem">حجم الخط</h3>' +
    '<label class="field" style="margin-top:10px"><span>خط الواجهة: <b id="fs-val">' + ar(settings.fontSize) + '</b></span><input type="range" id="fs" min="14" max="22" step="1" value="' + settings.fontSize + '"></label>' +
    '<label class="field" style="margin-bottom:0"><span>خط المصحف: <b id="qfs-val">' + ar(settings.quranSize) + '</b></span><input type="range" id="qfs" min="18" max="44" step="2" value="' + settings.quranSize + '"></label>' +
    '<div class="verse" style="margin-top:8px">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div></div>' +
    '<div class="reader-card" style="margin-top:12px"><h3 style="font-size:.95rem">الصلاة</h3>' +
    '<label class="field" style="margin-top:10px"><span>المدينة</span><select id="city">' + P.CITIES.map((c, i) => '<option value="' + i + '"' + (settings.city.name === c.name ? ' selected' : '') + '>' + esc(c.name) + ' — ' + esc(c.country) + '</option>').join('') + '</select></label>' +
    '<label class="field"><span>طريقة الحساب</span><select id="method">' + P.METHODS.map((m) => '<option value="' + m.id + '"' + (settings.method === m.id ? ' selected' : '') + '>' + esc(m.label) + '</option>').join('') + '</select></label>' +
    '<label class="field"><span>مذهب العصر</span><select id="madhhab"><option value="shafi"' + (settings.madhhab === 'shafi' ? ' selected' : '') + '>الشافعي</option><option value="hanafi"' + (settings.madhhab === 'hanafi' ? ' selected' : '') + '>الحنفي</option></select></label>' +
    '<div class="bar" style="margin:0"><button class="btn" id="locate2">استخدم موقعي الحالي</button></div></div>' +
    '<div class="reader-card" style="margin-top:12px"><h3 style="font-size:.95rem">التطبيق</h3><div class="list" style="margin-top:10px">' +
    '<a class="item" href="#/bookmarks"><span>المحفوظات</span><span class="meta">' + ar(state.bookmarks.length) + '</span></a>' +
    '<a class="item" href="#/about"><span>عن التطبيق والمصادر</span><span>‹</span></a>' +
    '<button class="item" id="install-btn"><span>تثبيت على الشاشة الرئيسية</span><span>↓</span></button></div>' +
    '<div class="hr"></div><button class="btn" id="wipe" style="color:#B3261E">مسح كل البيانات</button>' +
    '<div class="note" style="margin-top:10px">الحليم ' + VERSION + ' · ' + STAGE + ' · يعمل دون إنترنت بعد أول فتح</div></div>';

  view.querySelectorAll('[data-theme]').forEach((btn) => btn.addEventListener('click', async () => { settings.theme = btn.dataset.theme; await saveSettings(); route(); }));
  const fs = document.getElementById('fs');
  fs.addEventListener('input', () => { document.getElementById('fs-val').textContent = ar(fs.value); settings.fontSize = +fs.value; applySettings(); });
  fs.addEventListener('change', saveSettings);
  const qfs = document.getElementById('qfs');
  qfs.addEventListener('input', () => { document.getElementById('qfs-val').textContent = ar(qfs.value); settings.quranSize = +qfs.value; applySettings(); });
  qfs.addEventListener('change', saveSettings);
  document.getElementById('city').addEventListener('change', async (ev) => { settings.city = P.CITIES[+ev.target.value]; await saveSettings(); toast('تم اختيار ' + settings.city.name); });
  document.getElementById('method').addEventListener('change', async (ev) => { settings.method = ev.target.value; await saveSettings(); toast('تم تغيير طريقة الحساب'); });
  document.getElementById('madhhab').addEventListener('change', async (ev) => { settings.madhhab = ev.target.value; await saveSettings(); toast('تم تغيير مذهب العصر'); });
  document.getElementById('locate2').addEventListener('click', locate);
  document.getElementById('install-btn').addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null;
    } else {
      openSheet('تثبيت التطبيق', '<p>من قائمة المتصفح ⋮ اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</p><p class="note">إن لم يظهر الخيار، افتح التطبيق في Chrome ثم أعد المحاولة.</p>');
    }
  });
  document.getElementById('wipe').addEventListener('click', () => {
    openSheet('مسح كل البيانات', '<p>سيُحذف موضع القراءة والمحفوظات وسجل الصلوات وعدّاد الأذكار والإعدادات. لا يمكن التراجع.</p>' +
      '<div class="bar" style="margin-top:12px"><button class="btn" id="wipe-no">إلغاء</button><button class="btn primary" id="wipe-yes" style="background:#B3261E;border-color:#B3261E">امسح</button></div>');
    document.getElementById('wipe-no').addEventListener('click', closeSheet);
    document.getElementById('wipe-yes').addEventListener('click', async () => { await store.clearAll(); location.hash = '#/home'; location.reload(); });
  });
}

/* ---------- عن التطبيق ---------- */
async function viewAbout() {
  view.innerHTML = '<a class="back" href="#/settings">→ الإعدادات</a>' +
    '<div class="reader-card center"><div class="brand" style="font-size:1.4rem">الحليم</div>' +
    '<div class="note" style="margin-top:6px">موسوعة إسلامية — الإصدار ' + VERSION + ' · ' + STAGE + '</div></div>' +
    '<div class="section-head"><h2>ما في التطبيق</h2></div><div class="reader-card"><ul style="margin:0;padding-inline-start:20px;font-size:.9rem;line-height:2">' +
    '<li>المصحف كاملًا: ' + ar(114) + ' سورة و' + ar(6236) + ' آية، بخط عثماني</li>' +
    '<li>الأذكار: ' + ar(132) + ' بابًا و' + ar(267) + ' ذكرًا مع العدّاد</li>' +
    '<li>مواقيت الصلاة والجدول الشهري محسوبان على جهازك</li>' +
    '<li>التقويم الهجري والمناسبات، المحفوظات، متابعة الصلوات، المسبحة، حساب الزكاة</li>' +
    '<li>يعمل دون إنترنت بعد أول فتح</li></ul></div>' +
    '<div class="section-head"><h2>المصادر</h2></div><div class="list">' +
    '<div class="reader-card"><b>نص المصحف</b><div class="meta">api.alquran.cloud — رواية حفص عن عاصم، الخط العثماني</div></div>' +
    '<div class="reader-card"><b>الأذكار</b><div class="meta">hisnmuslim.com — حصن المسلم</div></div>' +
    '<div class="reader-card"><b>حساب المواقيت</b><div class="meta">مكتبة adhan مفتوحة المصدر (MIT)</div></div></div>' +
    '<div class="note" style="margin-top:12px">لا يحتوي التطبيق على نص ديني مكتوب من عندنا: كل الآيات والأذكار منقولة من مصادرها المذكورة.</div>' +
    '<div class="section-head"><h2>خصوصية</h2></div><div class="reader-card"><p class="note" style="margin:0">لا حسابات ولا تسجيل دخول ولا إعلانات. بياناتك محفوظة على جهازك فقط.</p></div>';
}



/* ---------- صفحة المصحف ---------- */
function rosette(num) {
  return '<span class="rosette">' + ar(num) + '</span>';
}
function ayahHTML(a) {
  const parts = a.t.split(' ');
  const last = parts.pop();
  return '<span class="ay" data-s="' + a.s + '" data-a="' + a.n + '">' + esc(parts.join(' ')) + ' </span>' +
    '<span class="end"><span class="ay" data-s="' + a.s + '" data-a="' + a.n + '">' + esc(last) + '</span>' + rosette(a.n) + '</span> ';
}
function surahHeaderHTML(name) {
  return '<div class="surah-frame"><span class="orn"></span><b>' + esc(name) + '</b><span class="orn"></span></div>';
}
function basmalaHTML() {
  return '<div class="basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
}

async function viewPage(pageNo) {
  const q = await loadQuran();
  const pages = buildPages(q);
  const keys = [...pages.keys()].sort((a, b) => a - b);
  const total = keys[keys.length - 1];
  const p = Math.min(Math.max(1, pageNo || 1), total);
  const ayahs = pages.get(p);
  if (!ayahs) { view.innerHTML = '<div class="card"><h3>الصفحة غير موجودة</h3><a class="btn primary" href="#/quran">قائمة السور</a></div>'; return; }
  const head = ayahs[0];
  const juz = head.j, hizb = head.h;
  if (!state.lastRead || state.lastRead.page !== p) { state.lastRead = { page: p, surah: head.s, ayah: head.n, at: Date.now() }; await saveState(); }

  let body = '';
  for (const a of ayahs) {
    if (a.n === 1) {
      body += surahHeaderHTML('سُورَةُ ' + a.name);
      if (a.s !== 9) body += basmalaHTML();
    }
    body += ayahHTML(a);
  }

  view.innerHTML =
    '<div class="mushaf-bar">' +
      '<button class="icon-btn" id="mk" aria-label="علامة مرجعية"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.2L5.5 20V5a1 1 0 0 1 1-1z"/></svg></button>' +
      '<span class="pill-ctrl"><button class="mini" id="prev-j">‹</button>الجزء ' + ar(juz) + '<button class="mini" id="next-j">›</button></span>' +
      '<a class="icon-btn" href="#/quran" aria-label="قائمة السور"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg></a>' +
      '<button class="icon-btn" id="find" aria-label="بحث"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></button>' +
      '<span class="pill-ctrl"><button class="mini" id="prev-s">‹</button>' + esc(head.name) + '<button class="mini" id="next-s">›</button></span>' +
    '</div>' +
    '<div class="mushaf" id="mushaf">' + body + '</div>' +
    '<div class="mushaf-foot"><button class="mini" id="prev-p">‹</button><span>الجزء ' + ar(juz) + ' · الحزب ' + ar(hizb) + ' · صفحة ' + ar(p) + '</span><button class="mini" id="next-p">›</button></div>';

  const go = (n) => { location.hash = '#/page/' + n; };
  const juzPage = (target) => { for (const k of keys) { if (pages.get(k)[0].j === target) return k; } return null; };
  document.getElementById('prev-p').addEventListener('click', () => go(p - 1));
  document.getElementById('next-p').addEventListener('click', () => go(p + 1));
  document.getElementById('prev-j').addEventListener('click', () => { const t = juzPage(juz - 1); if (t) go(t); });
  document.getElementById('next-j').addEventListener('click', () => { const t = juzPage(juz + 1); if (t) go(t); });
  document.getElementById('prev-s').addEventListener('click', async () => { if (head.s > 1) go(await surahFirstPage(head.s - 1)); });
  document.getElementById('next-s').addEventListener('click', async () => { if (head.s < 114) go(await surahFirstPage(head.s + 1)); });
  document.getElementById('find').addEventListener('click', () => { location.hash = '#/quran'; });
  document.getElementById('mk').addEventListener('click', async () => {
    const exists = state.bookmarks.some((b) => b.page === p);
    if (exists) state.bookmarks = state.bookmarks.filter((b) => b.page !== p);
    else state.bookmarks.push({ page: p, surah: head.s, ayah: head.n, at: Date.now() });
    await saveState(); toast(exists ? 'أُزيلت العلامة' : 'تم وضع علامة على الصفحة ' + ar(p));
  });

  document.getElementById('mushaf').addEventListener('click', (ev) => {
    const el = ev.target.closest('.ay'); if (!el) return;
    const surah = q.surahs.find((x) => x.n === +el.dataset.s);
    const ayah = surah && surah.ayahs.find((x) => x.n === +el.dataset.a);
    if (ayah) ayahSheet(surah, ayah);
  });

  let sx = 0, sy = 0;
  const m = document.getElementById('mushaf');
  m.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  m.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx > 0 ? p - 1 : p + 1);
  }, { passive: true });
}


/* ---------- التفسير ---------- */
let TAFSIRS = [];
const tafsirCache = new Map();

async function loadTafsirs() {
  if (TAFSIRS.length) return TAFSIRS;
  const res = await fetch('tafsirs.json?v=9');
  TAFSIRS = await res.json();
  return TAFSIRS;
}

async function viewTafsirBooks() {
  const books = await loadTafsirs();
  view.innerHTML =
    '<a class="back" href="#/library">→ المكتبة</a>' +
    '<div class="section-head"><h2>كتب التفسير</h2><p>' + ar(books.length) + ' كتابًا — تُفتح وتُقرأ كاملة</p></div>' +
    '<div class="list">' + books.map((b) =>
      '<a class="item" href="#/tafsir/' + b.slug + '"><span class="icon-circle ic-green"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5"/></svg></span>' +
      '<span style="flex:1"><b style="display:block">' + esc(b.name) + '</b><span class="meta">' + esc(b.author) + '</span></span><span class="chev">‹</span></a>').join('') + '</div>';
}

async function viewTafsirSurahs(slug) {
  const books = await loadTafsirs();
  const book = books.find((b) => b.slug === slug);
  const q = await loadQuran();
  if (!book) { view.innerHTML = '<div class="card"><h3>الكتاب غير موجود</h3><a class="btn primary" href="#/tafsir">كتب التفسير</a></div>'; return; }
  view.innerHTML =
    '<a class="back" href="#/tafsir">→ كتب التفسير</a>' +
    '<div class="section-head"><h2>' + esc(book.name) + '</h2><p>' + esc(book.author) + '</p></div>' +
    '<div class="search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input id="tf-q" type="search" placeholder="ابحث باسم السورة أو رقمها" autocomplete="off"></div>' +
    '<div class="list" id="tf-surahs">' + q.surahs.map((s) =>
      '<a class="item" href="#/tafsir/' + slug + '/' + s.n + '" data-name="' + esc(s.name) + '" data-n="' + s.n + '"><span class="num-badge">' + ar(s.n) + '</span><span style="flex:1"><b style="display:block">' + esc(s.name) + '</b><span class="meta">' + typeAr(s.type) + ' · ' + ar(s.count) + ' آية</span></span><span class="chev">‹</span></a>').join('') + '</div>';
  const input = document.getElementById('tf-q');
  input.addEventListener('input', () => {
    const t = norm(input.value);
    document.querySelectorAll('#tf-surahs .item').forEach((el) => {
      el.hidden = !!t && !(norm(el.dataset.name).includes(t) || el.dataset.n === t);
    });
  });
}

async function viewTafsirSurah(slug, n) {
  const books = await loadTafsirs();
  const book = books.find((b) => b.slug === slug);
  const q = await loadQuran();
  const surah = q.surahs.find((s) => s.n === n);
  if (!book || !surah) { view.innerHTML = '<div class="card"><h3>غير موجود</h3><a class="btn primary" href="#/tafsir">كتب التفسير</a></div>'; return; }
  view.innerHTML =
    '<a class="back" href="#/tafsir/' + slug + '">→ ' + esc(book.name) + '</a>' +
    '<div class="section-head"><h2>' + esc(surah.name) + '</h2><p>' + esc(book.name) + '</p></div>' +
    '<div class="note center" id="tf-note" style="padding:18px">جارٍ تحميل التفسير…</div><div id="tf-body"></div>';
  const key = slug + '/' + n;
  let arr = tafsirCache.get(key);
  try {
    if (!arr) {
      const res = await fetch('https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/' + slug + '/' + n + '.json');
      if (!res.ok) throw new Error('http ' + res.status);
      arr = await res.json();
      tafsirCache.set(key, arr);
    }
  } catch (e) {
    document.getElementById('tf-note').innerHTML = 'تعذّر تحميل التفسير — تحقق من الاتصال ثم <button class="btn" id="tf-retry">أعد المحاولة</button>';
    const r = document.getElementById('tf-retry');
    if (r) r.addEventListener('click', () => route());
    return;
  }
  document.getElementById('tf-note').remove();
  document.getElementById('tf-body').innerHTML = surah.ayahs.map((a, i) => {
    const t = arr[i] && arr[i].text ? arr[i].text : '';
    return '<div class="reader-card" style="margin-bottom:12px"><div class="quran-ayah">' + esc(a.t) + ' <span class="rosette">' + ar(a.n) + '</span></div>' +
      (t ? '<div class="tafsir-text">' + esc(t) + '</div>' : '') + '</div>';
  }).join('');
  state.lastRead = { tafsir: slug, surah: n, at: Date.now() };
  await saveState();
}

/* ---------- الاستماع ---------- */
const RECITERS = [
  { id: 'ar.alafasy', name: 'مشاري العفاسي' },
  { id: 'ar.abdulbasitmurattal', name: 'عبد الباسط عبد الصمد (مرتل)' },
  { id: 'ar.husary', name: 'محمود خليل الحصري' },
  { id: 'ar.minshawi', name: 'محمد صديق المنشاوي' },
];

async function viewListen() {
  const quran = await loadQuran();
  const list = quran.surahs;
  view.innerHTML =
    '<div class="section-head"><h2>الاستماع للمصحف</h2><p>تلاوات كاملة بصوت أشهر القراء</p></div>' +
    '<div class="reader-card">' +
      '<div class="field"><label>السورة</label><select id="l-surah">' +
      list.map((s, i) => '<option value="' + (i + 1) + '">' + ar(i + 1) + ' · ' + esc(s.name) + '</option>').join('') +
      '</select></div>' +
      '<div class="field"><label>القارئ</label><select id="l-reciter">' +
      RECITERS.map((r) => '<option value="' + r.id + '">' + esc(r.name) + '</option>').join('') +
      '</select></div>' +
      '<audio id="l-audio" controls preload="none" style="width:100%;margin-top:14px"></audio>' +
      '<div class="note" id="l-note" style="margin-top:10px"></div>' +
    '</div>' +
    '<div class="note" style="margin-top:12px">التلاوات تُبث من شبكة islamic.network وتحتاج اتصالًا بالإنترنت.</div>';
  const audio = document.getElementById('l-audio');
  const note = document.getElementById('l-note');
  const pick = () => {
    const n = +document.getElementById('l-surah').value;
    const rec = document.getElementById('l-reciter').value;
    const surah = list[n - 1];
    audio.src = 'https://cdn.islamic.network/quran/audio-surah/128/' + rec + '/' + n + '.mp3';
    note.textContent = 'سورة ' + surah.name + ' — ' + ar(surah.ayahs.length) + ' آية';
  };
  document.getElementById('l-surah').addEventListener('change', pick);
  document.getElementById('l-reciter').addEventListener('change', pick);
  pick();
}

async function viewLibrary() {
  view.innerHTML =
    '<div class="section-head"><h2>المكتبة</h2><p>ما حفظته من المصحف والأذكار</p></div>' +
    '<div class="grid2">' +
      '<a class="card" href="#/bookmarks"><span class="icon-circle ic-orange">' + icon('bookmark') + '</span><b>المحفوظات</b><span class="cta">آيات حفظتها من المصحف</span></a>' +
      '<a class="card" href="#/adhkar"><span class="icon-circle ic-blue">' + icon('beads') + '</span><b>الأذكار</b><span class="cta">حصن المسلم كاملًا</span></a>' +
      '<a class="card" href="#/listen"><span class="icon-circle ic-green">' + icon('book') + '</span><b>الاستماع</b><span class="cta">تلاوات القراء</span></a>' +
      '<a class="card" href="#/quran"><span class="icon-circle ic-pink">' + icon('quran') + '</span><b>المصحف</b><span class="cta">١١٤ سورة كاملة</span></a>' +
      '<a class="card" href="#/tafsir"><span class="icon-circle ic-green">' + icon('book') + '</span><b>كتب التفسير</b><span class="cta">١٠ كتب تُقرأ كاملة</span></a>' +
      '<a class="card" href="#/bookmarks"><span class="icon-circle ic-purple">' + icon('star') + '</span><b>المحفوظات</b><span class="cta">آيات وصفحات</span></a>' +
    '</div>';
}

/* ---------- التشغيل ---------- */
async function init() {
  const savedSettings = await store.get('settings', null);
  const savedState = await store.get('state', null);
  settings = Object.assign({}, DEFAULT_SETTINGS, savedSettings || {});
  state = Object.assign({}, DEFAULT_STATE, savedState || {});
  if (!settings.city || typeof settings.city.lat !== 'number') settings.city = P.CITIES[0];
  applySettings();
  document.getElementById('sheet-close').addEventListener('click', closeSheet);
  backdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('hashchange', route);
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', () => settings.theme === 'system' && applySettings());
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; if (parseHash().name === 'home') route(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  if (!location.hash) location.hash = '#/home';
  await route();
}
init();
