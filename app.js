import * as store from './db.js';
import { loadQuran, loadAdhkar, verseOfDay, pickDhikrCategory, buildPages, loadMushaf } from './data.js';
import * as P from './prayer.js';

let TAFSIRS = [];
let tafsirCache = new Map();

const VERSION = '2.9.0';
const BUILD = '2026-12-09 · 18:26';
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
  city: P.CITIES[0], installDismissed: false, tasbih: 'سبحان الله وبحمده', dhikrSize: 30, tasbihTarget: 33, tasbihSound: true, tasbihVibrate: true, tajweed: false, autoScroll: 0, favReciters: [], lang: 'ar',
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
let LANG = 'ar';
let I18N = null;
const ar = (n) => (LANG === 'ar' || LANG === 'ur') ? String(n).replace(/\d/g, (d) => AR[+d]) : String(n);
const I18N_DATA = {"langs":[{"code":"ar","name":"العربية","dir":"rtl"},{"code":"en","name":"English","dir":"ltr"},{"code":"fr","name":"Français","dir":"ltr"},{"code":"es","name":"Español","dir":"ltr"},{"code":"de","name":"Deutsch","dir":"ltr"},{"code":"tr","name":"Türkçe","dir":"ltr"},{"code":"id","name":"Bahasa Indonesia","dir":"ltr"},{"code":"ur","name":"اردو","dir":"rtl"},{"code":"ru","name":"Русский","dir":"ltr"},{"code":"sq","name":"Shqip","dir":"ltr"},{"code":"hi","name":"हिन्दी","dir":"ltr"}],"keys":{"الأدوات":["Tools","Outils","Herramientas","Werkzeuge","Araçlar","Alat","اوزار","Инструменты","Mjetet","उपकरण"],"المصحف":["Quran","Coran","Corán","Koran","Kur'an","Al-Qur'an","قرآن","Коран","Kur'an","क़ुरआन"],"الدعاء":["Duas","Invocations","Súplicas","Bittgebete","Dualar","Doa","دعائیں","Дуа","Lutjet","दुआएँ"],"المكتبة":["Library","Bibliothèque","Biblioteca","Bibliothek","Kütüphane","Perpustakaan","کتب خانہ","Библиотека","Biblioteka","पुस्तकालय"],"الاستماع":["Listen","Écouter","Escuchar","Anhören","Dinle","Dengarkan","سماعت","Слушать","Dëgjim","सुनें"],"القرآن":["Quran","Coran","Corán","Koran","Kur'an","Al-Qur'an","قرآن","Коран","Kur'an","क़ुरआन"],"الذكر والعبادات":["Remembrance & Worship","Rappel et adoration","Dhikr y adoración","Gedenken & Andacht","Zikir ve İbadet","Dzikir & Ibadah","ذکر و عبادات","Зикр и поклонение","Dhikri dhe adhurimi","ज़िक्र और इबादत"],"القصص والسيرة":["Stories & Seerah","Récits et Sîra","Relatos y sira","Geschichten & Sira","Kıssalar ve Siyer","Kisah & Sirah","قصص و سیرت","Истории и сира","Tregime dhe siret","क़िस्से और सीरत"],"الصلاة والمواقيت":["Prayer & Times","Prière et horaires","Oración y horarios","Gebet & Zeiten","Namaz ve Vakitler","Shalat & Waktu","نماز و اوقات","Молитва и время","Namazi dhe oraret","नमाज़ और वक़्त"],"أدوات المسلم":["Muslim Tools","Outils du musulman","Herramientas del musulmán","Werkzeuge des Muslims","Müslümanın Araçları","Alat Muslim","مسلمان کے اوزار","Инструменты мусульманина","Mjetet e muslimanit","मुस्लिम के उपकरण"],"نسخ":["Copy","Copier","Copiar","Kopieren","Kopyala","Salin","نقل کریں","Копировать","Kopjo","कॉपी"],"مشاركة":["Share","Partager","Compartir","Teilen","Paylaş","Bagikan","شیئر کریں","Поделиться","Ndaj","साझा करें"],"رجوع":["Back","Retour","Atrás","Zurück","Geri","Kembali","واپس","Назад","Kthehu","वापस"],"إعادة المحاولة":["Retry","Réessayer","Reintentar","Erneut versuchen","Yeniden dene","Coba lagi","دوبارہ کوشش","Повторить","Provo përsëri","फिर कोशिश करें"],"التالي":["Next","Suivant","Siguiente","Weiter","Sonraki","Berikutnya","اگلا","Далее","Tjetri","अगला"],"السابق":["Previous","Précédent","Anterior","Zurück","Önceki","Sebelumnya","پچھلا","Назад","I mëparshëm","पिछला"],"بحث":["Search","Rechercher","Buscar","Suchen","Ara","Cari","تلاش","Поиск","Kërko","खोजें"],"إعدادات":["Settings","Paramètres","Ajustes","Einstellungen","Ayarlar","Pengaturan","ترتیبات","Настройки","Cilësimet","सेटिंग्स"],"عن التطبيق":["About","À propos","Acerca de","Über die App","Hakkında","Tentang","تعارف","О приложении","Rreth aplikacionit","ऐप के बारे में"],"المحفوظات":["Bookmarks","Signets","Marcadores","Lesezeichen","Yer imleri","Favorit","محفوظات","Закладки","Të ruajturat","बुकमार्क"],"الأذكار":["Adhkar","Adhkar","Adhkar","Adhkar","Zikirler","Dzikir","اذکار","Азкар","Dhikre","अज़कार"],"الحديث":["Hadith","Hadith","Hadiz","Hadith","Hadis","Hadis","حدیث","Хадис","Hadith","हदीस"],"أسماء الله الحسنى":["The 99 Names","Les 99 noms","Los 99 nombres","Die 99 Namen","Esmâ-i Hüsnâ","Asmaul Husna","اسمائے حسنیٰ","Прекрасные имена","99 emrat e Allahut","अल्लाह के 99 नाम"],"قصص الأنبياء":["Stories of the Prophets","Récits des prophètes","Historias de los profetas","Prophetengeschichten","Peygamber Kıssaları","Kisah Para Nabi","انبیاء کے قصے","Истории пророков","Tregimet e profetëve","पैग़ंबरों के क़िस्से"],"السيرة والصحابة":["Seerah & Companions","Sîra et compagnons","Sira y compañeros","Sira & Gefährten","Siyer ve Sahabe","Sirah & Sahabat","سیرت و صحابہ","Сира и сподвижники","Sireti dhe shokët","सीरत और सहाबा"],"المسبحة":["Tasbih Counter","Chapelet numérique","Contador de tasbih","Tasbih-Zähler","Tesbih","Tasbih","تسبیح","Тасбих","Numërues tesbihu","तस्बीह काउंटर"],"متابعة العبادات":["Worship Tracker","Suivi des adorations","Seguimiento de actos","Andachts-Tracker","İbadet Takibi","Pelacak Ibadah","عبادات کی پیروی","Учёт поклонения","Ndjekja e adhurimeve","इबादत ट्रैकर"],"الزكاة":["Zakat","Zakat","Zakat","Zakat","Zekât","Zakat","زکوٰۃ","Закят","Zekati","ज़कात"],"تعلّم الوضوء والصلاة":["Learn Wudu & Prayer","Ablutions et prière","Aprender el wudu","Wudu und Gebet lernen","Abdest ve Namaz","Belajar Wudhu","وضو اور نماز","Омовение и молитва","Mëso abdestin dhe namazin","वुज़ू और नमाज़ सीखें"],"مواقيت الصلاة":["Prayer Times","Horaires de prière","Horarios de oración","Gebetszeiten","Namaz Vakitleri","Waktu Shalat","نماز کے اوقات","Время намаза","Orari i namazit","नमाज़ के वक़्त"],"جدول المواقيت الشهري":["Monthly Prayer Table","Tableau mensuel","Tabla mensual","Monatstabelle","Aylık Vakit Tablosu","Jadwal Bulanan","ماہانہ جدول","Таблица на месяц","Tabela mujore e orareve","मासिक समय-सारणी"],"المناسبات الإسلامية":["Islamic Occasions","Occasions islamiques","Fechas islámicas","Islamische Anlässe","İslami Günler","Hari Besar Islam","اسلامی مواقع","Исламские даты","Datat islame","इस्लामी तिथियाँ"],"إلغاء":["Cancel","Annuler","Cancelar","Abbrechen","İptal","Batal","منسوخ کریں","Отмена","Anulo","रद्द करें"],"حذف":["Delete","Supprimer","Eliminar","Löschen","Sil","Hapus","حذف کریں","Удалить","Fshi","हटाएँ"],"تشغيل":["Play","Lire","Reproducir","Abspielen","Oynat","Putar","چلائیں","Слушать","Luaj","चलाएँ"],"تم النسخ":["Copied","Copié","Copiado","Kopiert","Kopyalandı","Tersalin","نقل ہو گیا","Скопировано","U kopjua","कॉपी हो गया"],"تعذّر النسخ":["Couldn't copy","Copie impossible","No se pudo copiar","Kopieren fehlgeschlagen","Kopyalanamadı","Gagal menyalin","نقل نہیں ہو سکا","Не удалось скопировать","Nuk mund të kopjohet","कॉपी नहीं हो सका"],"جارٍ التحميل…":["Loading…","Chargement…","Cargando…","Wird geladen…","Yükleniyor…","Memuat…","لوڈ ہو رہا ہے…","Загрузка…","Po ngarkohet…","लोड हो रहा है…"],"تحقّق من الاتصال ثم أعد المحاولة.":["Check your connection and try again.","Vérifiez votre connexion puis réessayez.","Comprueba tu conexión e inténtalo de nuevo.","Prüfe deine Verbindung und versuche es erneut.","Bağlantını kontrol edip tekrar dene.","Periksa koneksi lalu coba lagi.","اپنا کنکشن دیکھیں اور دوبارہ کوشش کریں۔","Проверьте соединение и повторите попытку.","Kontrollo lidhjen dhe provo përsëri.","कनेक्शन जाँचें और फिर कोशिश करें।"],"الإعدادات":["Settings","Paramètres","Ajustes","Einstellungen","Ayarlar","Pengaturan","ترتیبات","Настройки","Cilësimet","सेटिंग्स"],"المظهر":["Appearance","Apparence","Apariencia","Darstellung","Görünüm","Tampilan","ظاہری شکل","Оформление","Pamja","रूप"],"داكن":["Dark","Sombre","Oscuro","Dunkel","Koyu","Gelap","گہرا","Тёмная","E errët","गहरा"],"فاتح":["Light","Clair","Claro","Hell","Açık","Terang","ہلکا","Светлая","E çelët","हल्का"],"حسب النظام":["System","Système","Sistema","System","Sistem","Sistem","سسٹم","Системная","Sipas sistemit","सिस्टम"],"حجم خط الواجهة":["Interface font size","Taille du texte de l'interface","Tamaño de letra de la interfaz","Schriftgröße der Oberfläche","Arayüz yazı boyutu","Ukuran huruf antarmuka","انٹرفیس فونٹ سائز","Размер шрифта интерфейса","Madhësia e shkronjave të ndërfaqes","इंटरफ़ेस फ़ॉन्ट आकार"],"حجم خط المصحف":["Quran font size","Taille du texte du Coran","Tamaño de letra del Corán","Koran-Schriftgröße","Kur'an yazı boyutu","Ukuran huruf Al-Qur'an","قرآن فونٹ سائز","Размер шрифта Корана","Madhësia e shkronjave të Kur'anit","क़ुरआन फ़ॉन्ट आकार"],"حجم خط الأذكار":["Adhkar font size","Taille du texte des adhkar","Tamaño de letra de los adhkar","Adhkar-Schriftgröße","Zikir yazı boyutu","Ukuran huruf dzikir","اذکار فونٹ سائز","Размер шрифта азкаров","Madhësia e shkronjave të dhikreve","अज़कार फ़ॉन्ट आकार"],"طريقة الحساب":["Calculation method","Méthode de calcul","Método de cálculo","Berechnungsmethode","Hesaplama yöntemi","Metode perhitungan","حساب کا طریقہ","Метод расчёта","Metoda e llogaritjes","गणना विधि"],"مذهب العصر":["Asr method","Méthode du asr","Método del asr","Asr-Methode","İkindi yöntemi","Metode Ashar","عصر کا طریقہ","Метод асра","Metoda e ikindisë","अस्र विधि"],"المدينة":["City","Ville","Ciudad","Stadt","Şehir","Kota","شہر","Город","Qyteti","शहर"],"الصلاة القادمة":["Next prayer","Prochaine prière","Próxima oración","Nächstes Gebet","Sonraki namaz","Shalat berikutnya","اگلی نماز","Следующий намаз","Namazi i radhës","अगली नमाज़"],"القبلة والمساجد":["Qibla & Mosques","Qibla et mosquées","Qibla y mezquitas","Qibla & Moscheen","Kıble ve Camiler","Kiblat & Masjid","قبلہ اور مساجد","Кибла и мечети","Kibla dhe xhamitë","क़िबला और मस्जिदें"],"جدول المواقيت":["Prayer times table","Tableau des horaires","Tabla de horarios","Gebetszeiten-Tabelle","Vakit tablosu","Tabel waktu shalat","اوقات کا جدول","Таблица времён","Tabela e orareve","समय सारणी"],"كل الأذكار":["All adhkar","Tous les adhkar","Todos los adhkar","Alle Adhkar","Tüm zikirler","Semua dzikir","تمام اذکار","Все азкары","Të gjitha dhikret","सभी अज़कार"],"كل الأسماء":["All names","Tous les noms","Todos los nombres","Alle Namen","Tüm isimler","Semua nama","تمام نام","Все имена","Të gjithë emrat","सभी नाम"],"كل القصص":["All stories","Tous les récits","Todas las historias","Alle Geschichten","Tüm kıssalar","Semua kisah","تمام قصے","Все истории","Të gjitha tregimet","सभी क़िस्से"],"كل الأبواب":["All chapters","Tous les chapitres","Todos los capítulos","Alle Kapitel","Tüm bölümler","Semua bab","تمام ابواب","Все главы","Të gjitha kapitujt","सभी अध्याय"],"قائمة السور":["Surah list","Liste des sourates","Lista de suras","Surenliste","Sure listesi","Daftar surah","سورتوں کی فہرست","Список сур","Lista e sureve","सूरह सूची"],"ابحث باسم السورة أو رقمها":["Search by surah name or number","Cherchez par nom ou numéro de sourate","Busca por nombre o número de sura","Suche nach Name oder Nummer der Sure","Sure adı veya numarasıyla ara","Cari nama atau nomor surah","سورت کے نام یا نمبر سے تلاش کریں","Поиск по названию или номеру суры","Kërko me emrin ose numrin e sures","सूरह के नाम या नंबर से खोजें"],"كتب التفسير":["Tafsir books","Livres de tafsir","Libros de tafsir","Tafsir-Bücher","Tefsir kitapları","Kitab tafsir","تفسیر کی کتابیں","Книги тафсира","Librat e tefsirit","तफ़सीर की किताबें"],"اللغة":["Language","Langue","Idioma","Sprache","Dil","Bahasa","زبان","Язык","Gjuha","भाषा"],"لغة واجهة التطبيق":["App interface language","Langue de l'interface","Idioma de la interfaz","Sprache der Oberfläche","Arayüz dili","Bahasa antarmuka","ایپ انٹرفیس کی زبان","Язык интерфейса","Gjuha e ndërfaqes","ऐप इंटरफ़ेस की भाषा"],"فاتح أو داكن أو حسب النظام":["Light, dark or system","Clair, sombre ou système","Claro, oscuro o sistema","Hell, dunkel oder System","Açık, koyu veya sistem","Terang, gelap, atau sistem","ہلکا، گہرا یا سسٹم","Светлая, тёмная или системная","E çelët, e errët ose sistemi","हल्का, गहरा या सिस्टम"],"طريقة حساب المواقيت":["Prayer times calculation method","Méthode de calcul des horaires","Método de cálculo de horarios","Berechnungsmethode der Gebetszeiten","Vakit hesaplama yöntemi","Metode perhitungan waktu","اوقات حساب کرنے کا طریقہ","Метод расчёта времени намаза","Metoda e llogaritjes së orareve","नमाज़ समय गणना विधि"],"الحنفي":["Hanafi","Hanafite","Hanafí","Hanafitisch","Hanefi","Hanafi","حنفی","Ханафитский","Hanefi","हनफ़ी"],"الشافعي":["Shafi'i","Chaféite","Shafií","Schafiitisch","Şafii","Syafii","شافعی","Шафиитский","Shafii","शाफ़ई"],"استخدم موقعي الحالي":["Use my current location","Utiliser ma position","Usar mi ubicación actual","Meinen Standort verwenden","Konumumu kullan","Gunakan lokasi saya","میرا موجودہ مقام استعمال کریں","Использовать моё местоположение","Përdor vendndodhjen time","मेरा मौजूदा स्थान उपयोग करें"],"لتحديد المدينة تلقائيًا":["To detect the city automatically","Pour détecter la ville automatiquement","Para detectar la ciudad automáticamente","Um die Stadt automatisch zu erkennen","Şehri otomatik bulmak için","Untuk mendeteksi kota otomatis","شہر خودکار طور پر معلوم کرنے کے لیے","Чтобы определить город автоматически","Për të gjetur qytetin automatikisht","शहर स्वतः पहचानने के लिए"],"الصوت والتنبيهات":["Sound & alerts","Son et alertes","Sonido y avisos","Ton & Hinweise","Ses ve uyarılar","Suara & notifikasi","آواز اور اطلاع","Звук и уведомления","Zëri dhe njoftimet","ध्वनि और सूचनाएँ"],"صوت عدّاد التسبيح":["Tasbih counter sound","Son du compteur de tasbih","Sonido del contador de tasbih","Ton des Tasbih-Zählers","Tesbih sesi","Suara penghitung tasbih","تسبیح کاؤنٹر کی آواز","Звук счётчика тасбиха","Zëri i numëruesit të tesbihut","तस्बीह काउंटर ध्वनि"],"اهتزاز عند العدّ":["Vibrate on count","Vibration au comptage","Vibrar al contar","Bei Zählung vibrieren","Sayımda titreşim","Getar saat menghitung","گنتی پر وائبریشن","Вибрация при счёте","Dridhje gjatë numërimit","गिनती पर कंपन"],"إدارة التخزين":["Storage","Stockage","Almacenamiento","Speicher","Depolama","Penyimpanan","اسٹوریج","Хранилище","Ruajtja","स्टोरेज"],"إدارة تخزين التطبيق":["App storage","Stockage de l'application","Almacenamiento de la app","App-Speicher","Uygulama depolaması","Penyimpanan aplikasi","ایپ اسٹوریج","Хранилище приложения","Ruajtja e aplikacionit","ऐप स्टोरेज"],"المصحف والأذكار محفوظة على جهازك":["The Quran and adhkar are saved on your device","Le Coran et les adhkar sont enregistrés sur votre appareil","El Corán y los adhkar están guardados en tu dispositivo","Koran und Adhkar sind auf deinem Gerät gespeichert","Kur'an ve zikirler cihazında kayıtlı","Al-Qur'an dan dzikir tersimpan di perangkat Anda","قرآن اور اذکار آپ کے آلے پر محفوظ ہیں","Коран и азкары сохранены на вашем устройстве","Kur'ani dhe dhikret janë ruajtur në pajisjen tuaj","क़ुरआन और अज़कार आपके डिवाइस पर सुरक्षित हैं"],"مسح الملفات المؤقتة":["Clear temporary files","Vider les fichiers temporaires","Borrar archivos temporales","Temporäre Dateien löschen","Geçici dosyaları temizle","Hapus file sementara","عارضی فائلیں صاف کریں","Очистить временные файлы","Pastro skedarët e përkohshëm","अस्थायी फ़ाइलें साफ़ करें"],"لا يمسّ محفوظاتك ولا إعداداتك":["Doesn't touch your bookmarks or settings","Ne touche ni vos signets ni vos réglages","No afecta a tus marcadores ni ajustes","Berührt weder Lesezeichen noch Einstellungen","Yer imlerine ve ayarlarına dokunmaz","Tidak menyentuh favorit atau pengaturan Anda","آپ کے محفوظات یا ترتیبات کو نہیں چھیڑتا","Не затрагивает закладки и настройки","Nuk prek të ruajturat as cilësimet","बुकमार्क या सेटिंग्स को नहीं छूता"],"حل المشكلات":["Troubleshooting","Dépannage","Solución de problemas","Fehlerbehebung","Sorun giderme","Pemecahan masalah","مسائل کا حل","Устранение неполадок","Zgjidhja e problemeve","समस्या निवारण"],"إصلاح صفحات المصحف":["Repair Quran pages","Réparer les pages du Coran","Reparar páginas del Corán","Koran-Seiten reparieren","Kur'an sayfalarını onar","Perbaiki halaman Al-Qur'an","قرآن کے صفحات ٹھیک کریں","Восстановить страницы Корана","Riparo faqet e Kur'anit","क़ुरआन पृष्ठ ठीक करें"],"يعيد تنزيل بيانات المصحف من جديد":["Re-downloads the Quran data","Retélécharge les données du Coran","Vuelve a descargar los datos del Corán","Lädt die Korandaten neu herunter","Kur'an verilerini yeniden indirir","Mengunduh ulang data Al-Qur'an","قرآن کا ڈیٹا دوبارہ ڈاؤن لوڈ کرتا ہے","Заново скачивает данные Корана","Rishkarkon të dhënat e Kur'anit","क़ुरआन डेटा फिर से डाउनलोड करता है"],"إعادة تشغيل التطبيق":["Restart the app","Redémarrer l'application","Reiniciar la aplicación","App neu starten","Uygulamayı yeniden başlat","Mulai ulang aplikasi","ایپ دوبارہ چلائیں","Перезапустить приложение","Rinis aplikacionin","ऐप फिर से शुरू करें"],"إعادة ضبط التطبيق":["Reset the app","Réinitialiser l'application","Restablecer la aplicación","App zurücksetzen","Uygulamayı sıfırla","Setel ulang aplikasi","ایپ ری سیٹ کریں","Сбросить приложение","Rivendos aplikacionin","ऐप रीसेट करें"],"حذف كل البيانات والإعدادات":["Delete all data and settings","Supprimer toutes les données et réglages","Borrar todos los datos y ajustes","Alle Daten und Einstellungen löschen","Tüm verileri ve ayarları sil","Hapus semua data dan pengaturan","تمام ڈیٹا اور ترتیبات حذف کریں","Удалить все данные и настройки","Fshi të gjitha të dhënat dhe cilësimet","सारा डेटा और सेटिंग्स हटाएँ"],"أخرى":["Other","Autre","Otros","Weitere","Diğer","Lainnya","دیگر","Другое","Të tjera","अन्य"],"دليل استخدام التطبيق":["App guide","Guide d'utilisation","Guía de uso","App-Anleitung","Kullanım kılavuzu","Panduan penggunaan","ایپ گائیڈ","Руководство по приложению","Udhëzuesi i aplikacionit","ऐप गाइड"],"عن التطبيق والمصادر":["About & sources","À propos et sources","Acerca de y fuentes","Über die App & Quellen","Hakkında ve kaynaklar","Tentang & sumber","تعارف اور مصادر","О приложении и источниках","Rreth dhe burimet","ऐप और स्रोत"],"تثبيت على الشاشة الرئيسية":["Install on home screen","Installer sur l'écran d'accueil","Instalar en la pantalla de inicio","Zum Startbildschirm hinzufügen","Ana ekrana ekle","Pasang di layar utama","ہوم اسکرین پر انسٹال کریں","Установить на главный экран","Instalo në ekranin kryesor","होम स्क्रीन पर इंस्टॉल करें"],"أيام متتالية بخمس صلوات":["Days in a row with five prayers","Jours d'affilée avec les cinq prières","Días seguidos con cinco oraciones","Tage in Folge mit fünf Gebeten","Beş vakit namazla üst üste gün","Hari berturut dengan lima shalat","مسلسل دن پانچ نمازوں کے ساتھ","Дней подряд с пятью намазами","Ditë rresht me pesë namaze","लगातार पाँच नमाज़ वाले दिन"],"ورد القرآن":["Quran portion","Part de Coran","Porción del Corán","Koran-Abschnitt","Kur'an virdi","Bagian Al-Qur'an","قرآن کا ورد","Часть Корана","Pjesa e Kur'anit","क़ुरआन का हिस्सा"],"أكمل القراءة":["Continue reading","Continuer la lecture","Continuar la lectura","Weiterlesen","Okumaya devam et","Lanjut membaca","پڑھنا جاری رکھیں","Продолжить чтение","Vazhdo leximin","पढ़ना जारी रखें"],"ابدأ القراءة":["Start reading","Commencer la lecture","Empezar a leer","Lesen beginnen","Okumaya başla","Mulai membaca","پڑھنا شروع کریں","Начать чтение","Fillo leximin","पढ़ना शुरू करें"],"لم تبدأ القراءة بعد":["You haven't started reading yet","Vous n'avez pas encore commencé","Aún no has empezado a leer","Du hast noch nicht angefangen","Henüz okumaya başlamadın","Belum mulai membaca","آپ نے ابھی پڑھنا شروع نہیں کیا","Вы ещё не начали читать","Nuk keni filluar ende","आपने अभी पढ़ना शुरू नहीं किया"],"١١٤ سورة كاملة":["All 114 surahs","Les 114 sourates","Las 114 suras","Alle 114 Suren","114 surenin tamamı","114 surah lengkap","تمام ۱۱۴ سورتیں","Все 114 сур","Të 114 suret","सभी 114 सूरह"],"آيات حفظتها":["Verses you saved","Versets enregistrés","Aleyas guardadas","Gespeicherte Verse","Kaydettiğin ayetler","Ayat yang Anda simpan","آپ کی محفوظ آیات","Сохранённые аяты","Ajet që keni ruajtur","आपके सहेजे आयत"],"حصن المسلم · ١٣٢ بابًا":["Hisn al-Muslim · 132 chapters","Hisn al-Muslim · 132 chapitres","Hisn al-Muslim · 132 capítulos","Hisn al-Muslim · 132 Kapitel","Hisnü'l-Müslim · 132 bölüm","Hisnul Muslim · 132 bab","حصن المسلم · ۱۳۲ باب","Хисн аль-Муслим · 132 главы","Hisn al-Muslim · 132 kapituj","हिस्नुल मुस्लिम · 132 अध्याय"],"الأربعين النووية والصحيحان":["40 Nawawi, Bukhari & Muslim","40 Nawawi, Bukhari et Muslim","40 Nawawi, Bujari y Muslim","40 Nawawi, Bukhari & Muslim","Nevâvî 40, Buhârî & Müslim","40 Nawawi, Bukhari & Muslim","اربعین نووی، بخاری و مسلم","40 Навави, Бухари и Муслим","40 Nevevi, Buhariu dhe Muslimi","40 नववी, बुख़ारी और मुस्लिम"],"٩٩ اسمًا بمعانيها":["99 names with meanings","99 noms avec leurs sens","99 nombres con significados","99 Namen mit Bedeutung","99 isim ve anlamları","99 nama dengan makna","۹۹ نام معانی کے ساتھ","99 имён со значениями","99 emra me kuptime","99 नाम अर्थ सहित"],"من «قصص الأنبياء» لابن كثير":["From Ibn Kathir's Stories of the Prophets","D'après Les Récits des prophètes d'Ibn Kathir","De las Historias de los profetas de Ibn Kathir","Aus Ibn Kathirs Prophezeiungengeschichten","İbn Kesir'in Kısasü'l-Enbiyâ'sından","Dari Kisah Para Nabi karya Ibnu Katsir","ابن کثیر کی «قصص الانبیاء» سے","Из «Историй пророков» Ибн Касира","Nga «Tregimet e profetëve» të Ibn Kethirit","इब्न कसीर की «क़िससुल अंबिया» से"],"ابن هشام والبداية والنهاية":["Ibn Hisham & al-Bidaya","Ibn Hicham et al-Bidâya","Ibn Hisham y al-Bidaya","Ibn Hischam & al-Bidaya","İbn Hişam ve el-Bidâye","Ibnu Hisyam & al-Bidayah","ابن ہشام اور البدایہ","Ибн Хишам и «аль-Бидая»","Ibn Hisham dhe el-Bidaja","इब्न हिशाम और अल-बिदाया"],"عدّاد التسبيح":["Tasbih counter","Compteur de tasbih","Contador de tasbih","Tasbih-Zähler","Tesbih sayacı","Penghitung tasbih","تسبیح کاؤنٹر","Счётчик тасбиха","Numërues tesbihu","तस्बीह काउंटर"],"صلوات وأذكار يومية":["Daily prayers and adhkar","Prières et adhkar quotidiens","Oraciones y adhkar diarios","Tägliche Gebete und Adhkar","Günlük namaz ve zikirler","Shalat dan dzikir harian","روزانہ نمازیں اور اذکار","Ежедневные намазы и азкары","Namaze dhe dhikre të përditshme","रोज़ाना नमाज़ और अज़कार"],"احسب زكاة مالك":["Calculate your zakat","Calculez votre zakat","Calcula tu zakat","Berechne deine Zakat","Zekâtını hesapla","Hitung zakat Anda","اپنی زکوٰۃ حساب کریں","Рассчитайте закят","Llogarit zekatin tënd","अपना ज़कात निकालें"],"خطوات بنصّ الحديث":["Steps in the hadith's own words","Des étapes dans les mots du hadith","Pasos con las palabras del hadiz","Schritte mit den Worten des Hadith","Hadisin kendi lafzıyla adımlar","Langkah dengan lafal hadis","حدیث کے الفاظ میں مراحل","Шаги словами хадиса","Hapa me fjalët e hadithit","हदीस के शब्दों में चरण"],"حساب على جهازك":["Calculated on your device","Calculé sur votre appareil","Calculado en tu dispositivo","Auf deinem Gerät berechnet","Cihazında hesaplanır","Dihitung di perangkat Anda","آپ کے آلے پر حساب","Расчёт на вашем устройстве","Llogaritur në pajisjen tuaj","आपके डिवाइस पर गणना"],"الشهر كاملًا":["The whole month","Tout le mois","Todo el mes","Der ganze Monat","Tüm ay","Satu bulan penuh","پورا مہینہ","Весь месяц","I gjithë muaji","पूरा महीना"],"التقويم الهجري":["Hijri calendar","Calendrier hégirien","Calendario hijri","Hidschri-Kalender","Hicri takvim","Kalender Hijriah","ہجری کیلنڈر","Хиджранский календарь","Kalendari hixhri","हिजरी कैलेंडर"],"المصحف وما حفظته منه":["The Quran and what you saved","Le Coran et vos versets","El Corán y lo guardado","Der Koran und Gespeichertes","Kur'an ve kaydettiklerin","Al-Qur'an dan simpanan Anda","قرآن اور آپ کے محفوظات","Коран и сохранённое","Kur'ani dhe të ruajturat","क़ुरआन और आपके सहेजे आयत"],"أذكار ومسبحة ومتابعة وزكاة":["Adhkar, tasbih, tracker and zakat","Adhkar, tasbih, suivi et zakat","Adhkar, tasbih, seguimiento y zakat","Adhkar, Tasbih, Tracker und Zakat","Zikir, tesbih, takip ve zekât","Dzikir, tasbih, pelacak, zakat","اذکار، تسبیح، پیروی اور زکوٰۃ","Азкары, тасбих, учёт и закят","Dhikre, tesbih, ndjekje dhe zekat","अज़कार, तस्बीह, ट्रैकर और ज़कात"],"قصص الأنبياء من كتب معتمدة":["Prophets' stories from trusted books","Récits des prophètes d'après des livres reconnus","Historias de los profetas de libros fiables","Prophetengeschichten aus verlässlichen Büchern","Güvenilir kitaplardan peygamber kıssaları","Kisah nabi dari kitab terpercaya","معتبر کتابوں سے انبیاء کے قصے","Истории пророков из надёжных книг","Tregime profetësh nga libra të besueshëm","विश्वसनीय किताबों से पैग़ंबरों के क़िस्से"],"مواقيت وجدول ومناسبات":["Times, table and occasions","Horaires, tableau et occasions","Horarios, tabla y fechas","Zeiten, Tabelle und Anlässe","Vakitler, tablo ve günler","Waktu, jadwal, hari besar","اوقات، جدول اور مواقع","Времена, таблица и даты","Orare, tabelë dhe data","समय, सारणी और तिथियाँ"],"الفجر":["Fajr","Fajr","Fajr","Fajr","İmsak","Subuh","فجر","Фаджр","Sabahu","फ़ज्र"],"الشروق":["Sunrise","Lever du soleil","Amanecer","Sonnenaufgang","Güneş","Terbit","طلوع","Восход","Lindja","सूर्योदय"],"الظهر":["Dhuhr","Dhuhr","Dhuhr","Dhuhr","Öğle","Dzuhur","ظہر","Зухр","Dreka","ज़ुहर"],"العصر":["Asr","Asr","Asr","Asr","İkindi","Ashar","عصر","Аср","Ikindia","अस्र"],"المغرب":["Maghrib","Maghrib","Maghrib","Maghrib","Akşam","Maghrib","مغرب","Магриб","Akshami","मग़रिब"],"العشاء":["Isha","Isha","Isha","Ischa","Yatsı","Isya","عشاء","Иша","Jacia","इशा"],"مباشر":["Live","Direct","En vivo","Live","Canlı","Langsung","لائیو","Вживую","Drejtpërdrejt","लाइव"],"التفاصيل":["Details","Détails","Detalles","Details","Ayrıntılar","Detail","تفصیل","Подробности","Detajet","विवरण"],"كل الأوقات":["All times","Tous les horaires","Todos los horarios","Alle Zeiten","Tüm vakitler","Semua waktu","تمام اوقات","Все времена","Të gjitha oraret","सभी समय"],"بعد":["in","dans","en","in","kalan","lagi","بعد","через","pas","में"],"ابحث في المصحف والأذكار والأدوات":["Search the Quran, adhkar and tools","Chercher dans le Coran, les adhkar et les outils","Busca en el Corán, adhkar y herramientas","Koran, Adhkar und Werkzeuge durchsuchen","Kur'an, zikir ve araçlarda ara","Cari di Al-Qur'an, dzikir, alat","قرآن، اذکار اور اوزار میں تلاش کریں","Поиск по Корану, азкарам и инструментам","Kërko në Kur'an, dhikre dhe mjete","क़ुरआन, अज़कार और उपकरण खोजें"],"الإحصائيات":["Statistics","Statistiques","Estadísticas","Statistik","İstatistikler","Statistik","اعداد و شمار","Статистика","Statistika","आँकड़े"],"آية اليوم":["Verse of the day","Verset du jour","Aleya del día","Vers des Tages","Günün ayeti","Ayat hari ini","آج کی آیت","Аят дня","Ajeti i ditës","आज का आयत"],"الذكر الآن":["Dhikr now","Adhkar du moment","Dhikr de ahora","Dhikr jetzt","Şimdi zikir","Dzikir sekarang","ابھی ذکر","Зикр сейчас","Dhikr tani","अभी ज़िक्र"]}};
async function loadI18N() {
  if (!I18N) I18N = I18N_DATA;
  return I18N;
}
function langDir(code) {
  const l = (I18N && I18N.langs || []).find((x) => x.code === code);
  return l ? l.dir : 'rtl';
}
function applyLangAttrs() {
  const el = document.documentElement;
  el.setAttribute('lang', LANG);
  el.setAttribute('dir', langDir(LANG));
}
function translateDom(root) {
  if (LANG === 'ar' || !I18N || !I18N.keys) return;
  const map = {};
  Object.keys(I18N.keys).forEach((k) => { const row = I18N.keys[k]; const i = (I18N.langs || []).findIndex((x) => x.code === LANG); if (i >= 1 && row[i - 1]) map[k] = row[i - 1]; });
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach((n) => {
    const t0 = n.nodeValue;
    const key = t0.trim();
    if (!key || !map[key]) return;
    n.nodeValue = t0.replace(key, map[key]);
  });
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach((el) => {
    ['placeholder', 'aria-label', 'title'].forEach((a) => {
      const v = el.getAttribute(a);
      if (v && map[v.trim()]) el.setAttribute(a, map[v.trim()]);
    });
  });
}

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
  document.body.classList.add('sheet-open');
  document.body.style.overflow = 'hidden'; sheetBody.scrollTop = 0;
}
function closeSheet() {
  sheetEl.hidden = true; backdrop.hidden = true;
  document.body.classList.remove('sheet-open');
  document.body.style.overflow = '';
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

let cleanupFns = [];
function runCleanup(fn) { cleanupFns.push(fn); }
function runCleanups() { cleanupFns.forEach((f) => { try { f(); } catch (e) {} }); cleanupFns = []; }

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


/* ---------- المشغل الصوتي ---------- */
const player = (() => {
  const audio = new Audio();
  audio.preload = 'none';
  audio.crossOrigin = 'anonymous';
  let queue = [];
  let idx = -1;
  let current = null;

  const el = () => document.getElementById('mini-player');

  function paint() {
    const box = el();
    if (!box) return;
    if (!current) { box.hidden = true; box.innerHTML = ''; document.body.classList.remove('has-player'); return; }
    box.hidden = false;
    document.body.classList.add('has-player');
    const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    box.innerHTML = '<div class="mp-prog"><span style="width:' + pct + '%"></span></div>' +
      '<div class="mp-row"><button class="mp-btn" id="mp-toggle" aria-label="تشغيل">' + (audio.paused
        ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'
        : '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/></svg>') + '</button>' +
      '<div class="mp-txt"><b>' + esc(current.title) + '</b><span>' + esc(current.sub || '') + '</span></div>' +
      (queue.length > 1 ? '<button class="mp-btn" id="mp-next" aria-label="التالي"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M6 5.5v13l9-6.5z"/><rect x="16.4" y="5.5" width="2.4" height="13" rx="1"/></svg></button>' : '') +
      '<button class="mp-btn" id="mp-close" aria-label="إغلاق"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    const t = document.getElementById('mp-toggle');
    if (t) t.addEventListener('click', () => toggle());
    const n = document.getElementById('mp-next');
    if (n) n.addEventListener('click', () => next());
    const c = document.getElementById('mp-close');
    if (c) c.addEventListener('click', () => stop());
    const txt = box.querySelector('.mp-txt');
    if (txt) { txt.style.cursor = 'pointer'; txt.addEventListener('click', () => openNowPlaying()); }
  }

  function load(item) {
    current = item;
    audio.src = item.src;
    audio.play().catch(() => {});
    paint();
  }

  function play(item) {
    queue = [item]; idx = 0; load(item);
  }

  function playQueue(items, startIndex) {
    queue = items.slice(); idx = startIndex || 0;
    if (!queue.length) return;
    load(queue[idx]);
  }

  function toggle() {
    if (!current) return;
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    setTimeout(paint, 60);
  }

  function next() {
    if (!queue.length) return;
    idx = (idx + 1) % queue.length;
    load(queue[idx]);
  }

  function prev() {
    if (!queue.length) return;
    idx = (idx - 1 + queue.length) % queue.length;
    load(queue[idx]);
  }

  function stop() {
    audio.pause(); audio.removeAttribute('src'); audio.load();
    current = null; queue = []; idx = -1; paint();
  }

  audio.addEventListener('play', paint);
  audio.addEventListener('pause', paint);
  audio.addEventListener('ended', () => { if (queue.length > 1) next(); else paint(); });
  audio.addEventListener('timeupdate', () => {
    const box = el();
    if (!box) return;
    const bar = box.querySelector('.mp-prog span');
    if (bar && audio.duration) bar.style.width = (audio.currentTime / audio.duration) * 100 + '%';
    const npBar = document.querySelector('#np-bar span');
    if (npBar && audio.duration) npBar.style.width = (audio.currentTime / audio.duration) * 100 + '%';
    const npCur = document.getElementById('np-cur');
    if (npCur) { const mm = Math.floor(audio.currentTime / 60), ss = Math.floor(audio.currentTime % 60); npCur.textContent = ar((mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss); }
    const npDur = document.getElementById('np-dur');
    if (npDur && isFinite(audio.duration) && audio.duration) { const dm = Math.floor(audio.duration / 60), ds = Math.floor(audio.duration % 60); npDur.textContent = ar((dm < 10 ? '0' : '') + dm + ':' + (ds < 10 ? '0' : '') + ds); }
  });
  audio.addEventListener('error', () => { if (current) toast('تعذّر تشغيل التلاوة، تحقّق من الاتصال'); });

  return { play, playQueue, toggle, next, prev, stop, paint,
    get current() { return current; },
    get audio() { return audio; },
    get queue() { return queue; } };
})();

/* ---------- التوجيه ---------- */
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  return { name: parts[0] || 'home', param: parts[1], param2: parts[2] };
}
const TAB_OF = { page: 'quran', shelf: 'quran', tasmi: 'home', guide: 'home', tafsir: 'library', home: 'home', prayer: 'home', month: 'home', events: 'home', zakat: 'home', share: 'home', tasbih: 'home',
  quran: 'quran', surah: 'quran', adhkar: 'dua', dhikr: 'dua', dua: 'dua',
  bookmarks: 'library', library: 'library', listen: 'listen', hadith: 'home', asmaa: 'home', stories: 'home', sira: 'home', learn: 'home',
  track: 'home', settings: 'home', about: 'home' };
function setActiveTab(name) {
  const tab = TAB_OF[name] || 'home';
  tabsEl.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
}
const TITLES = { home: 'الأدوات', quran: 'المصحف', surah: 'المصحف', adhkar: 'الأذكار', dhikr: 'الأذكار', prayer: 'مواقيت الصلاة',
  month: 'جدول المواقيت', events: 'المناسبات', zakat: 'الزكاة', share: 'انشر الأجر', tasbih: 'المسبحة',
  track: 'المتابعة', tasmi: 'التسميع', guide: 'دليل الاستخدام', settings: 'الإعدادات', about: 'عن التطبيق', bookmarks: 'المحفوظات',
  library: 'المكتبة', listen: 'الاستماع', dua: 'الدعاء', hadith: 'الحديث', asmaa: 'أسماء الله الحسنى', stories: 'قصص الأنبياء', sira: 'السيرة والصحابة', learn: 'تعلّم الصلاة', page: 'المصحف', shelf: 'رف المصاحف', tafsir: 'كتب التفسير', search: 'البحث في القرآن' };

async function surahFirstPage(n) {
  const q = await loadQuran();
  const su = q.surahs.find((x) => x.n === n);
  return su && su.ayahs[0] ? su.ayahs[0].p : 1;
}

async function route() {
  const { name, param, param2 } = parseHash();
  clearInterval(tickTimer); tickTimer = null;
  runCleanups();
  closeSheet(); setActiveTab(name); window.scrollTo(0, 0);
  const SUB = ['dhikr', 'tasbih', 'tasmi', 'guide', 'page', 'surah', 'settings', 'listen', 'dua', 'shelf', 'search', 'hadith', 'asmaa', 'stories', 'sira', 'learn'];
  document.body.classList.toggle('subpage', SUB.indexOf(name) >= 0);
  try {
    if (name === 'quran') await viewQuran();
    else if (name === 'surah') await viewPage(await surahFirstPage(parseInt(param, 10)));
    else if (name === 'page') await viewPage(parseInt(param, 10));
    else if (name === 'shelf') await viewShelf();
    else if (name === 'search') await viewSearch();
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
    else if (name === 'dua') await viewDua();
    else if (name === 'hadith') await (param ? (param2 ? viewHadithChapter(param, parseInt(param2, 10)) : viewHadithBook(param)) : viewHadithBooks());
    else if (name === 'asmaa') await (param ? viewAsmaDetail(parseInt(param, 10)) : viewAsmaa());
    else if (name === 'stories') await (param ? viewStory(parseInt(param, 10)) : viewStories());
    else if (name === 'sira') await (param ? viewSiraItem(parseInt(param, 10)) : viewSira());
    else if (name === 'learn') await viewLearn();
    else if (name === 'tasmi') await viewTasmi(param ? parseInt(param, 10) : 0);
    else if (name === 'guide') await viewGuide();
    else if (name === 'tafsir') await (param ? (param2 ? viewTafsirSurah(param, parseInt(param2, 10)) : viewTafsirSurahs(param)) : viewTafsirBooks());
    else await viewHome();
  } catch (err) {
    view.innerHTML = '<div class="card" style="text-align:start"><h3>تعذّر عرض الصفحة</h3><p>' + esc(err && err.message ? err.message : err) + '</p><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/home">الرئيسية</a></div></div>';
  }
  applyLangAttrs();
  translateDom(view);
  translateDom(tabsEl);
  let tt = TITLES[name] || 'الحليم';
  if (LANG !== 'ar' && I18N && I18N.keys && I18N.keys[tt]) { const i = (I18N.langs || []).findIndex((x) => x.code === LANG); if (i >= 1 && I18N.keys[tt][i - 1]) tt = I18N.keys[tt][i - 1]; }
  document.title = tt + ' — الحليم';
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
  { t: 'المصحف', d: '١١٤ سورة كاملة', href: '#/quran', ic: 'green', i: 'book', g: 'quran', words: 'القرآن المصحف سورة قراءة' },
  { t: 'المحفوظات', d: 'آيات حفظتها', href: '#/bookmarks', ic: 'yellow', i: 'bookmark', g: 'quran', words: 'محفوظات علامات' },
  { t: 'الأذكار', d: 'حصن المسلم · ١٣٢ بابًا', href: '#/adhkar', ic: 'blue', i: 'beads', g: 'worship', words: 'ذكر أذكار دعاء صباح مساء' },
  { t: 'الحديث', d: 'الأربعين النووية والصحيحان', href: '#/hadith', ic: 'orange', i: 'book', g: 'worship', words: 'حديث أحاديث بخاري مسلم نووية سنة' },
  { t: 'أسماء الله الحسنى', d: '٩٩ اسمًا بمعانيها', href: '#/asmaa', ic: 'purple', i: 'beads', g: 'worship', words: 'أسماء الله الحسنى تسعة وتسعين' },
  { t: 'قصص الأنبياء', d: 'من «قصص الأنبياء» لابن كثير', href: '#/stories', ic: 'green', i: 'book', g: 'stories', words: 'قصص أنبياء سيرة ابن كثير' },
  { t: 'السيرة والصحابة', d: 'ابن هشام والبداية والنهاية', href: '#/sira', ic: 'orange', i: 'book', g: 'stories', words: 'سيرة صحابة غزوات خلفاء ابن هشام' },
  { t: 'المسبحة', d: 'عدّاد التسبيح', href: '#/tasbih', ic: 'purple', i: 'beads', g: 'worship', words: 'سبحة تسبيح عدّاد' },
  { t: 'متابعة العبادات', d: 'صلوات وأذكار يومية', href: '#/track', ic: 'pink', i: 'check', g: 'worship', words: 'متابعة صلوات ورد' },
  { t: 'الزكاة', d: 'احسب زكاة مالك', href: '#/zakat', ic: 'green', i: 'coin', g: 'worship', words: 'زكاة مال حساب' },
  { t: 'تعلّم الوضوء والصلاة', d: 'خطوات بنصّ الحديث', href: '#/learn', ic: 'blue', i: 'check', g: 'salah', words: 'وضوء صلاة تعلم خطوات كيفية' },
  { t: 'مواقيت الصلاة', d: 'حساب على جهازك', href: '#/prayer', ic: 'orange', i: 'clock', g: 'salah', words: 'صلاة وقت مواقيت أذان' },
  { t: 'جدول المواقيت الشهري', d: 'الشهر كاملًا', href: '#/month', ic: 'yellow', i: 'calendar', g: 'salah', words: 'جدول شهر تقويم' },
  { t: 'المناسبات الإسلامية', d: 'التقويم الهجري', href: '#/events', ic: 'green', i: 'star', g: 'salah', words: 'مناسبات هجري رمضان عيد' },
];

const SECT_GROUPS = [
  { id: 'quran', t: 'القرآن', d: 'المصحف وما حفظته منه' },
  { id: 'worship', t: 'الذكر والعبادات', d: 'أذكار ومسبحة ومتابعة وزكاة' },
  { id: 'stories', t: 'القصص والسيرة', d: 'قصص الأنبياء من كتب معتمدة' },
  { id: 'salah', t: 'الصلاة والمواقيت', d: 'مواقيت وجدول ومناسبات' },
];

function qiblaBearing(lat, lon) {
  const K = { lat: 21.4225, lon: 39.8262 };
  const toRad = (d) => (d * Math.PI) / 180;
  const p1 = toRad(lat), p2 = toRad(K.lat), dl = toRad(K.lon - lon);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000, toRad = (d) => (d * Math.PI) / 180;
  const d1 = toRad(lat2 - lat1), d2 = toRad(lon2 - lon1);
  const a = Math.sin(d1 / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(d2 / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function fetchMosques(lat, lon) {
  const q = '[out:json][timeout:20];(node["amenity"="place_of_worship"]["religion"="muslim"](around:4000,' + lat + ',' + lon + ');way["amenity"="place_of_worship"]["religion"="muslim"](around:4000,' + lat + ',' + lon + '););out center 40;';
  const hosts = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  let lastErr = null;
  for (const host of hosts) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 9000);
      let res;
      try { res = await fetch(host + '?data=' + encodeURIComponent(q), { signal: ctl.signal }); }
      finally { clearTimeout(timer); }
      if (!res.ok) throw new Error('overpass ' + res.status);
      const data = await res.json();
      const list = (data.elements || []).map((e) => {
        const c = e.center || { lat: e.lat, lon: e.lon };
        if (!c || !c.lat || !c.lon) return null;
        return {
          name: (e.tags && (e.tags.name || e.tags['name:ar'])) || 'مسجد',
          lat: c.lat, lon: c.lon,
          dist: haversine(lat, lon, c.lat, c.lon),
        };
      }).filter(Boolean).sort((a, b) => a.dist - b.dist);
      if (list.length) return list;
      lastErr = new Error('empty');
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('overpass failed');
}

function qiblaCardHTML() {
  return '<div class="qibla-card"><div class="qb-head"><b>القبلة والمساجد</b>' +
    '<span class="qb-live"><i></i> مباشر</span>' +
    '<button class="qb-link" id="qb-open">التفاصيل ‹</button></div>' +
    '<div class="qb-map" id="qb-map"></div>' +
    '<div class="qb-chips"><span class="qb-chip" id="qb-bearing">—</span>' +
    '<span class="qb-chip" id="qb-near">جارٍ تحديد المساجد…</span></div></div>';
}

async function initQibla() {
  const mapEl = document.getElementById('qb-map');
  if (!mapEl) return;
  const city = settings.city || P.CITIES[0];
  const bearing = qiblaBearing(city.lat, city.lon);
  const bEl = document.getElementById('qb-bearing');
  if (bEl) bEl.innerHTML = Math.round(bearing) + '° <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20V5"/><path d="M6 11l6-6 6 6"/></svg>';

  let map = null;
  if (window.L) {
    try {
      map = L.map(mapEl, { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, keyboard: false }).setView([city.lat, city.lon], 14);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);
      L.circleMarker([city.lat, city.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#8A6A2F', fillOpacity: 1 }).addTo(map);
      const rad = (bearing - 90) * Math.PI / 180;
      const end = [city.lat + Math.cos(rad) * 0.012, city.lon + Math.sin(rad) * 0.012];
      L.polyline([[city.lat, city.lon], end], { color: '#D9A73A', weight: 4 }).addTo(map);
      setTimeout(() => { try { map.invalidateSize(); } catch (e) {} }, 300);
    } catch (e) { map = null; }
  }
  if (!map) {
    mapEl.innerHTML = '<div class="qb-fallback"><svg viewBox="0 0 100 100" width="120" height="120">' +
      '<circle cx="50" cy="50" r="46" fill="none" stroke="var(--line)" stroke-width="2"/>' +
      '<g transform="rotate(' + bearing + ' 50 50)"><path d="M50 12 L56 44 L50 38 L44 44 Z" fill="var(--gold)"/></g>' +
      '<circle cx="50" cy="50" r="5" fill="var(--gold)"/></svg>' +
      '<div class="note">اتجاه القبلة من ' + esc(city.name) + ': ' + Math.round(bearing) + '° من الشمال</div></div>';
  }

  let mosques = [];
  try {
    mosques = await fetchMosques(city.lat, city.lon);
    const near = document.getElementById('qb-near');
    if (near) near.textContent = mosques.length
      ? (mosques[0].dist < 1000 ? Math.round(mosques[0].dist) + ' م · ' + mosques[0].name : (mosques[0].dist / 1000).toFixed(1) + ' كم · ' + mosques[0].name)
      : 'لا مساجد مسجّلة قريبة';
  } catch (e) {
    const near = document.getElementById('qb-near');
    if (near) near.textContent = 'تعذّر جلب المساجد — تحقّق من الاتصال';
  }
  if (map && mosques.length) {
    mosques.slice(0, 12).forEach((m) => L.circleMarker([m.lat, m.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#2E7D5B', fillOpacity: 1 }).addTo(map));
  }
}

async function viewHome() {
  const [q, a] = await Promise.all([loadQuran(), loadAdhkar()]);
  const now = new Date();
  const next = P.nextPrayer(settings, now);
  const times = P.timesFor(now, settings);
  const vod = verseOfDay(q, now);
  const cat = pickDhikrCategory(a, now);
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
      : prayerCardHTML(next, times) + qiblaCardHTML() + statsHTML() +
        '<div class="section-head"><h2>أدوات المسلم</h2><p>كل ما تحتاجه في مكان واحد</p></div>' +
        SECT_GROUPS.map((g) => {
          const items = SECTIONS.filter((s) => s.g === g.id);
          if (!items.length) return '';
          return '<div class="section-head grp"><h2>' + g.t + '</h2><p>' + g.d + '</p></div>' +
            '<div class="grid2">' + items.map(cardHTML).join('') + '</div>';
        }).join('') +
        shareCardHTML() +
        '<div class="section-head"><h2>آية اليوم</h2><p>' + esc(surahTitle(vod.surah)) + ' · الآية ' + ar(vod.ayah.n) + '</p></div>' +
        '<div class="reader-card"><div class="verse">' + esc(vod.ayah.t) + '</div>' +
        '<div class="bar" style="margin:10px 0 0"><a class="btn primary" href="#/surah/' + vod.surah.n + '">افتح السورة</a><button class="btn" id="verse-copy">نسخ</button><button class="btn" id="verse-share">مشاركة</button></div></div>' +
        '<div class="section-head"><h2>الذكر الآن</h2><p>' + esc(cat.title) + '</p></div>' +
        '<div class="reader-card"><div class="dhikr-text" style="font-size:1rem">' + esc(cat.items[0].text.length > 220 ? cat.items[0].text.slice(0, 220) + '…' : cat.items[0].text) + '</div>' +
        '<div class="bar" style="margin:0"><a class="btn primary" href="#/dhikr/' + cat.id + '">ابدأ الذكر</a><a class="btn" href="#/adhkar">كل الأذكار</a></div></div>');

  wireInstallBar();
  loadLeaflet().then(() => initQibla());
  const qb = document.getElementById('qb-open');
  if (qb) qb.addEventListener('click', () => openQiblaSheet());

  const input = document.getElementById('q');
  if (input) {
    let t = null;
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { searchTerm = input.value; route(); setTimeout(() => { const el = document.getElementById('q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 30); }, 350);
    });
  }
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

let leafletLoading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
    setTimeout(resolve, 6000);
  });
  return leafletLoading;
}

async function openQiblaSheet() {
  const city = settings.city || P.CITIES[0];
  const bearing = Math.round(qiblaBearing(city.lat, city.lon));
  openSheet('القبلة والمساجد', '<div class="note">من ' + esc(city.name) + ' — اتجاه القبلة ' + bearing + '° من الشمال.</div>' +
    '<div class="note" id="qb-list-note" style="margin-top:10px">جارٍ تحديد المساجد القريبة…</div>' +
    '<div class="list" id="qb-list" style="margin-top:10px"></div>' +
    '<div class="bar" style="margin-top:12px"><a class="btn primary" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + city.lat + ',' + city.lon + '">افتح الخريطة</a></div>');
  try {
    const mosques = await fetchMosques(city.lat, city.lon);
    const note = document.getElementById('qb-list-note');
    const list = document.getElementById('qb-list');
    if (!mosques.length) { if (note) note.textContent = 'لا توجد مساجد مسجّلة في دائرة ٤ كم حول موقعك.'; return; }
    if (note) note.textContent = 'أقرب ' + Math.min(mosques.length, 12) + ' مسجدًا خلال ٤ كم:';
    if (list) list.innerHTML = mosques.slice(0, 12).map((m) =>
      '<a class="item" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + m.lat + ',' + m.lon + '">' +
      '<span style="flex:1"><b style="display:block">' + esc(m.name) + '</b><span class="meta">' +
      (m.dist < 1000 ? Math.round(m.dist) + ' متر' : (m.dist / 1000).toFixed(1) + ' كم') + '</span></span>' +
      '<span style="color:var(--gold)">↗</span></a>').join('');
  } catch (e) {
    const note = document.getElementById('qb-list-note');
    if (note) note.textContent = 'تعذّر جلب بيانات المساجد الآن. تحقّق من الاتصال ثم أعد المحاولة.';
  }
}

function prayerCardHTML(next, times) {
  const now = new Date();
  const h = P.hijriToday(now).split(' ');
  return '<div class="prayer-card">' +
    '<div class="pc-top">' +
      '<div class="pc-side"><div class="pc-lbl">الصلاة القادمة</div><div class="pc-name">' + esc(P.label(next.key)) + (next.tomorrow ? ' غدًا' : '') + '</div>' +
        '<div class="pc-time">' + esc(P.fmtTime(next.at)) + '</div></div>' +
      '<div class="pc-mid"><div class="pc-day">' + ar(h[0] || '') + '</div><div class="pc-mon">' + esc(h.slice(1).join(' ')) + '</div></div>' +
      '<div class="pc-side pc-left"><div class="pc-lbl">بعد</div><div class="countdown" id="cd">—</div></div>' +
    '</div>' +
    '<div class="pc-progress"><span></span><i></i></div>' +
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
    const key = P.todayKey(d);
    const pages = (state.readLog || {})[key] || 0;
    days.push({ pages, lbl: new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' }).format(d) });
  }
  const totalPages = days.reduce((s, d) => s + d.pages, 0);
  const max = Math.max(1, ...days.map((d) => d.pages));
  return '<div class="section-head"><h2>الإحصائيات</h2><p>قراءتك يومًا بيوم</p></div>' +
    '<div class="stats"><div class="stats-top"><div><div class="stats-num">' + ar(totalPages) + '</div><div class="note">صفحة في آخر سبعة أيام</div></div>' +
    '<a href="#/track" class="note" style="color:var(--gold);text-decoration:none;font-weight:700">التفاصيل ‹</a></div>' +
    '<div class="chart">' + days.map((d) => '<div class="col"><div class="bar' + (d.pages > 0 ? ' on' : '') + '" style="height:' + Math.max(4, (d.pages / max) * 100) + '%"></div><span class="lbl">' + esc(d.lbl) + '</span></div>').join('') + '</div></div>';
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


function editNote(key, current) {
  openSheet('ملاحظتك على الآية', '<div class="field"><label>الملاحظة</label>' +
    '<textarea id="note-text" rows="5" style="width:100%;border:1px solid var(--line);border-radius:14px;padding:12px;font-family:inherit;font-size:1rem;background:var(--card);color:var(--ink)">' + esc(current) + '</textarea></div>' +
    '<div class="bar" style="margin-top:12px"><button class="btn primary" id="note-save">حفظ</button>' +
    (current ? '<button class="btn" id="note-del">حذف</button>' : '') + '</div>');
  const ta = document.getElementById('note-text');
  document.getElementById('note-save').addEventListener('click', async () => {
    state.notes = state.notes || {};
    const v = ta.value.trim();
    if (v) state.notes[key] = v; else delete state.notes[key];
    await saveState(); closeSheet(); toast(v ? 'حُفظت الملاحظة' : 'حُذفت الملاحظة');
  });
  const del = document.getElementById('note-del');
  if (del) del.addEventListener('click', async () => {
    state.notes = state.notes || {}; delete state.notes[key];
    await saveState(); closeSheet(); toast('حُذفت الملاحظة');
  });
}

async function globalAyahNo(surah, ayah) {
  const q = await loadQuran();
  let n = ayah.n;
  for (let i = 0; i < surah.n - 1; i++) n += q.surahs[i].ayahs.length;
  return n;
}

async function playAyahAudio(surah, ayah) {
  const rec = settings.reciter || 'ar.alafasy';
  const g = await globalAyahNo(surah, ayah);
  const url = 'https://cdn.islamic.network/quran/audio/128/' + rec + '/' + g + '.mp3';
  player.play({ src: url, title: 'الآية ' + ar(ayah.n), sub: surahTitle(surah), kind: 'ayah' });
  toast('يُشغّل الآن: ' + surahTitle(surah) + ' · الآية ' + ar(ayah.n));
}

async function shareAyahImage(surah, ayah) {
  const W = 1080, H = 1080;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#F7F3EA'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#D9C79A'; x.lineWidth = 6; x.strokeRect(40, 40, W - 80, H - 80);
  x.fillStyle = '#8A6A2F'; x.font = '600 34px serif'; x.textAlign = 'center';
  x.fillText('الحليم', W / 2, 120);
  x.fillStyle = '#262626';
  x.font = '44px "Amiri Quran", serif';
  const words = String(ayah.t).split(/\s+/);
  let line = '', lines = [];
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (x.measureText(test).width > W - 180) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  const startY = H / 2 - (lines.length * 66) / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, startY + i * 66));
  x.fillStyle = '#8C8C8C'; x.font = '32px serif';
  x.fillText(surahTitle(surah) + ' · الآية ' + ayah.n, W / 2, H - 120);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  if (!blob) { toast('تعذّر إنشاء الصورة'); return; }
  const file = new File([blob], 'ayah-' + surah.n + '-' + ayah.n + '.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: surahTitle(surah) + ': ' + ayah.n }); return; } catch (e) {}
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  toast('حُفظت الصورة في التنزيلات');
}

function ayahSheet(surah, ayah) {
  const ref = surahTitle(surah) + ': ' + ayah.n;
  const saved = state.bookmarks.some((b) => b.surah === surah.n && b.ayah === ayah.n);
  state.notes = state.notes || {};
  const noteKey = surah.n + ':' + ayah.n;
  const noteText = state.notes[noteKey] || '';
  openSheet('الآية ' + ar(ayah.n),
    '<div class="verse">' + esc(ayah.t) + '</div><div class="note">' + esc(surahTitle(surah)) + ' · الجزء ' + ar(ayah.j) + ' · الصفحة ' + ar(ayah.p) + '</div>' +
    '<div class="list" style="margin-top:14px">' +
    '<button class="item" data-act="copy">نسخ الآية</button>' +
    '<button class="item" data-act="copy-ref">نسخ مع المرجع</button>' +
    '<button class="item" data-act="share">مشاركة</button>' +
    '<button class="item" data-act="image">مشاركة كصورة</button>' +
    '<button class="item" data-act="tafsir">تفسير هذه الآية</button>' +
    '<button class="item" data-act="listen">استماع للآية</button>' +
    '<button class="item" data-act="note">' + (noteText ? 'تعديل الملاحظة' : 'إضافة ملاحظة') + '</button>' +
    '<button class="item" data-act="mark">تعيين موضع القراءة هنا</button>' +
    '<button class="item" data-act="bookmark">' + (saved ? 'إزالة من المحفوظات' : 'إضافة إلى المحفوظات') + '</button></div>' +
    (noteText ? '<div class="note" style="margin-top:10px">ملاحظتك: ' + esc(noteText) + '</div>' : ''));
  sheetBody.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', async () => {
    const act = btn.dataset.act;
    if (act === 'copy') await copyText(ayah.t);
    else if (act === 'copy-ref') await copyText(ayah.t + ' ﴿' + ref + '﴾');
    else if (act === 'share') await shareText(ayah.t + ' ﴿' + ref + '﴾');
    else if (act === 'mark') { state.lastRead = { surah: surah.n, ayah: ayah.n, at: Date.now() }; await saveState(); toast('تم تعيين موضع القراءة'); }
    else if (act === 'tafsir') { ayahTafsirSheet(surah, ayah); return; }
    else if (act === 'listen') { playAyahAudio(surah, ayah); closeSheet(); return; }
    else if (act === 'image') { await shareAyahImage(surah, ayah); closeSheet(); return; }
    else if (act === 'note') { editNote(noteKey, noteText); return; }
    else if (act === 'bookmark') {
      const i = state.bookmarks.findIndex((b) => b.surah === surah.n && b.ayah === ayah.n);
      if (i >= 0) { state.bookmarks.splice(i, 1); toast('أُزيلت من المحفوظات'); }
      else { state.bookmarks.unshift({ surah: surah.n, ayah: ayah.n, at: Date.now() }); toast('أُضيفت إلى المحفوظات'); }
      await saveState();
    }
    closeSheet();
  }));
}

async function ayahTafsirSheet(surah, ayah) {
  const books = await loadTafsirs();
  const list = books.slice(0, 8);
  let slug = (state.tafsirBook && list.some((b) => b.slug === state.tafsirBook)) ? state.tafsirBook : list[0].slug;
  openSheet('تفسير الآية ' + ar(ayah.n),
    '<div class="tf-chips" id="tf-chips">' + list.map((b) =>
      '<button class="tf-chip' + (b.slug === slug ? ' on' : '') + '" data-slug="' + b.slug + '">' + esc(b.name) + '</button>').join('') + '</div>' +
    '<div class="reader-card" style="margin:10px 0 0"><div class="quran-ayah">' + esc(ayah.t) + ' <span class="rosette">' + ar(ayah.n) + '</span></div>' +
      '<div class="note">' + esc(surahTitle(surah)) + ' · الصفحة ' + ar(ayah.p) + '</div></div>' +
    '<div id="tf-out" class="note center" style="padding:18px">جارٍ تحميل التفسير…</div>');

  const out = document.getElementById('tf-out');
  const load = async (s) => {
    out.className = 'note center';
    out.innerHTML = 'جارٍ تحميل التفسير…';
    try {
      const key = s + '/' + surah.n;
      let arr = tafsirCache.get(key);
      if (!arr) {
        const res = await fetch('https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/' + s + '/' + surah.n + '.json');
        if (!res.ok) throw new Error('http ' + res.status);
        arr = await res.json();
        tafsirCache.set(key, arr);
      }
      const entry = arr[ayah.n - 1];
      const txt = entry && entry.text ? entry.text : '';
      const book = list.find((b) => b.slug === s) || books.find((b) => b.slug === s);
      out.className = '';
      out.innerHTML = (txt ? '<div class="tafsir-text" style="margin-top:12px">' + esc(txt) + '</div>' : '<div class="note center" style="padding:18px">لا يوجد نص تفسير لهذه الآية في هذا الكتاب.</div>') +
        '<div class="note" style="margin-top:10px">المصدر: ' + esc(book ? book.name : s) + '</div>' +
        '<div class="bar" style="margin-top:10px"><a class="btn" href="#/tafsir/' + s + '/' + surah.n + '">اقرأ السورة كاملة في هذا التفسير</a></div>';
    } catch (e) {
      out.className = 'note center';
      out.innerHTML = 'تعذّر تحميل التفسير — تحقق من الاتصال.';
    }
  };

  const chips = [...document.querySelectorAll('#tf-chips .tf-chip')];
  chips.forEach((chip) => chip.addEventListener('click', async () => {
    slug = chip.dataset.slug;
    state.tafsirBook = slug; await saveState();
    chips.forEach((c) => c.classList.toggle('on', c === chip));
    load(slug);
  }));
  load(slug);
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

/* ---------- شاشة الذكر ---------- */
const DHIKR_SIZES = [20, 24, 28, 32, 38];

function speakArabic(text, onend) {
  if (!('speechSynthesis' in window)) { toast('جهازك لا يدعم القراءة الصوتية'); return false; }
  const clean = String(text).replace(/[﴿﴾«»۞]/g, ' ').replace(/\s+/g, ' ').trim();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'ar-SA'; u.rate = 0.82;
  const voices = speechSynthesis.getVoices ? speechSynthesis.getVoices() : [];
  const v = voices.find((x) => /^ar/i.test(x.lang));
  if (v) u.voice = v;
  if (onend) u.onend = onend;
  try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { toast('تعذّر التشغيل الصوتي'); return false; }
  return true;
}

async function viewDhikr(catId) {
  const a = await loadAdhkar();
  const cat = a.find((c) => c.id === catId);
  if (!cat) { view.innerHTML = '<div class="card"><h3>الباب غير موجود</h3><a class="btn primary" href="#/adhkar">كل الأذكار</a></div>'; return; }
  const progress = adhkarProgress();
  const saved = progress[cat.id] || { index: 0, counts: {} };
  const index = Math.min(saved.index || 0, cat.items.length - 1);
  const item = cat.items[index];
  const target = item.repeat || 1;
  const done = Math.min(saved.counts[item.id] || 0, target);
  const quranic = /[﴿﴾]/.test(item.text);
  const size = settings.dhikrSize || 24;
  const names = String(item.src || '').match(/البخاري|مسلم|أبو داود|الترمذي|النسائي|ابن ماجه|أحمد|الحاكم|مالك|البيهقي|الطبراني|ابن السني|ابن حبان|الدارمي|عبد الرزاق/g) || [];
  const uniq = [...new Set(names)].slice(0, 2);
  const srcChip = uniq.length ? 'رواه ' + uniq.join(' و') : '';

  const segs = cat.items.map((it, i) => {
    const finished = i < index || (i === index && done >= (it.repeat || 1));
    return '<span class="dk-seg' + (finished ? ' on' : '') + (i === index ? ' cur' : '') + '"></span>';
  }).join('');

  const beadCount = Math.min(Math.max(target, 1), 24);
  let beadSvg = '';
  for (let i = 0; i < beadCount; i++) {
    beadSvg += '<circle class="dk-bead" r="' + (beadCount > 16 ? 4.5 : 6.5) + '" cx="0" cy="0"></circle>';
  }

  const mascot =
    '<svg class="dk-mascot" viewBox="0 0 120 120" aria-hidden="true">' +
      '<path d="M52 30c-6-10-16-12-22-9 1 9 9 15 19 14z" fill="#5FA84B"/>' +
      '<path d="M68 30c6-10 16-12 22-9-1 9-9 15-19 14z" fill="#7BC25E"/>' +
      '<path d="M60 28c0-8 2-14 4-18 3 5 4 11 3 18z" fill="#4E9A3D"/>' +
      '<ellipse cx="60" cy="72" rx="40" ry="36" fill="#7FC96A"/>' +
      '<ellipse cx="60" cy="82" rx="30" ry="24" fill="#EAF7DF"/>' +
      '<path d="M40 56c4-4 9-4 12 0" stroke="#2F5D24" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M68 56c4-4 9-4 12 0" stroke="#2F5D24" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M50 74c6 7 14 7 20 0" stroke="#2F5D24" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="36" cy="70" r="6" fill="#F7B9C0" opacity=".85"/>' +
      '<circle cx="84" cy="70" r="6" fill="#F7B9C0" opacity=".85"/>' +
      '<path d="M52 44l4 6 6-6 6 6 4-6" stroke="#F2C14E" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '</svg>';

  view.innerHTML =
    '<div class="dk-screen">' +
      '<div class="dk-top">' +
        '<div class="dk-bar">' +
          '<a class="dk-back" href="#/adhkar" aria-label="رجوع">' +
            '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13"/><path d="M12 5l7 7-7 7"/></svg>' +
          '</a>' +
          '<h1 class="dk-title">' + esc(cat.title) + '</h1>' +
          '<button class="dk-aa" id="dh-font" aria-label="حجم الخط">Aa</button>' +
        '</div>' +
        '<div class="dk-segs">' + segs + '</div>' +
      '</div>' +
      '<div class="dk-body">' +
        '<div class="dk-card">' +
          '<span class="dk-corner c-tl"></span><span class="dk-corner c-tr"></span>' +
          '<span class="dk-corner c-bl"></span><span class="dk-corner c-br"></span>' +
          '<div class="dk-text' + (quranic ? ' quranic' : '') + '" id="dh-text" style="font-size:' + size + 'px">' + esc(item.text) + '</div>' +
          '<div class="dk-chips">' +
            '<span class="dk-chip mint">' + (target > 1 ? ar(target) + ' مرات' : 'مرة واحدة') + '</span>' +
            (srcChip ? '<span class="dk-chip src">' + esc(srcChip) + '</span>' : '') +
            '<span class="dk-chip">حصن المسلم · باب ' + ar(cat.id) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="dk-stage">' +
          '<div class="dk-count"><span class="dk-num" id="dh-num">' + ar(done) + '</span><span class="dk-of">من ' + ar(target) + '</span></div>' +
          '<svg class="dk-arc" viewBox="0 0 300 132" preserveAspectRatio="none" aria-hidden="true">' +
            '<path id="dk-path" d="M10,16 Q150,150 290,16" fill="none" stroke="#E0C579" stroke-width="2.2" stroke-linecap="round"/>' +
            beadSvg +
          '</svg>' +
          mascot +
          '<button class="dk-tapzone" id="dh-tap" aria-label="عدّ الذكر"></button>' +
        '</div>' +
        '<div class="dk-actions">' +
          '<button class="dk-act" id="dh-listen" aria-label="استماع">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" id="dh-playicon"><path d="M8 5.5v13l11-6.5z"/></svg>' +
          '</button>' +
          '<button class="dk-act" id="dh-share" aria-label="مشاركة">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M8 8l4-4 4 4"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/></svg>' +
          '</button>' +
          '<button class="dk-act" id="dh-info" aria-label="معلومات">i</button>' +
          '<button class="dk-act" id="dh-restart" aria-label="من البداية">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4h-4"/></svg>' +
          '</button>' +
          '<button class="dk-act wide" id="dh-skip">تخطي</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  const pathEl = document.getElementById('dk-path');
  if (pathEl && pathEl.getTotalLength) {
    const L = pathEl.getTotalLength();
    const beads = [...document.querySelectorAll('.dk-bead')];
    beads.forEach((b, i) => {
      const t = beads.length === 1 ? 0.5 : i / (beads.length - 1);
      const pt = pathEl.getPointAtLength(L * t);
      b.setAttribute('cx', pt.x.toFixed(1));
      b.setAttribute('cy', pt.y.toFixed(1));
      if ((i + 1) * target / beads.length <= done) b.classList.add('on');
    });
  }

  const paint = (n) => {
    document.getElementById('dh-num').textContent = ar(n);
    const beads = [...document.querySelectorAll('.dk-bead')];
    beads.forEach((b, i) => {
      if ((i + 1) * target / beads.length <= n) b.classList.add('on');
      else b.classList.remove('on');
    });
  };

  const goTo = async (i) => {
    const p = adhkarProgress();
    p[cat.id] = Object.assign({ counts: {} }, p[cat.id] || {}, { index: i });
    await saveState(); route();
  };

  document.getElementById('dh-tap').addEventListener('click', async () => {
    const p = adhkarProgress();
    const cur = p[cat.id] || { index, counts: {} };
    const n = Math.min((cur.counts[item.id] || 0) + 1, target);
    cur.counts[item.id] = n; cur.index = index; p[cat.id] = cur;
    await saveState();
    paint(n);
    if (navigator.vibrate) navigator.vibrate(16);
    if (n >= target) {
      const seg = document.querySelectorAll('.dk-seg')[index];
      if (seg) seg.classList.add('on');
      if (index < cat.items.length - 1) setTimeout(() => goTo(index + 1), 700);
      else toast('أتممت ' + cat.title + ' بحمد الله');
    }
  });
  document.getElementById('dh-skip').addEventListener('click', () => {
    if (index < cat.items.length - 1) goTo(index + 1);
    else { toast('هذا آخر ذكر في الباب'); location.hash = '#/adhkar'; }
  });
  document.getElementById('dh-restart').addEventListener('click', async () => {
    const p = adhkarProgress(); p[cat.id] = { index: 0, counts: {} };
    await saveState(); toast('بدأت الباب من جديد'); route();
  });
  document.getElementById('dh-font').addEventListener('click', async () => {
    const i = DHIKR_SIZES.indexOf(settings.dhikrSize || 26);
    settings.dhikrSize = DHIKR_SIZES[(i + 1) % DHIKR_SIZES.length];
    await saveSettings();
    document.getElementById('dh-text').style.fontSize = settings.dhikrSize + 'px';
    toast('حجم النص: ' + ar(settings.dhikrSize));
  });
  document.getElementById('dh-share').addEventListener('click', () => shareText(item.text + '\n\n— ' + cat.title + ' · الحليم'));
  document.getElementById('dh-info').addEventListener('click', () => {
    const counts = (saved.counts || {});
    const finished = cat.items.filter((it) => (counts[it.id] || 0) >= (it.repeat || 1)).length;
    openSheet('عن هذا الباب', '<div class="sheet-note">' + esc(cat.title) + '</div>' +
      '<div class="list" style="margin-top:10px">' +
      '<div class="item"><span style="flex:1"><b>عدد الأذكار</b><span class="meta">' + ar(cat.items.length) + ' ذكرًا في الباب</span></span></div>' +
      '<div class="item"><span style="flex:1"><b>ما أتممته اليوم</b><span class="meta">' + ar(finished) + ' من ' + ar(cat.items.length) + '</span></span></div>' +
      '<div class="item"><span style="flex:1"><b>التكرار</b><span class="meta">' + (target > 1 ? 'يُقال ' + ar(target) + ' مرات' : 'مرة واحدة') + '</span></span></div>' +
      '<div class="item"><span style="flex:1"><b>المصدر</b><span class="meta">حصن المسلم — باب ' + ar(cat.id) + '</span></span></div>' +
      (item.src ? '<div class="item"><span style="flex:1"><b>التخريج</b><span class="meta" style="line-height:1.9">' + esc(item.src) + '</span></span></div>' : '') +
      '</div><div class="note" style="margin-top:10px">يُحفظ تقدمك لليوم، ويبدأ من جديد مع يوم جديد.</div>');
  });
  let speaking = false;
  const listenBtn = document.getElementById('dh-listen');
  const playIcon = document.getElementById('dh-playicon');
  const setIcon = (on) => { playIcon.innerHTML = on
    ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'; };
  listenBtn.addEventListener('click', () => {
    if (speaking) { try { speechSynthesis.cancel(); } catch (e) {} speaking = false; setIcon(false); return; }
    speaking = true; setIcon(true);
    const started = speakArabic(item.text, () => { speaking = false; setIcon(false); });
    if (!started) { speaking = false; setIcon(false); }
  });
  runCleanup(() => { try { if (speaking) speechSynthesis.cancel(); } catch (e) {} });
}

/* ---------- البحث في نص القرآن ---------- */
let qSearchTerm = '';
let qIndexCache = null;

async function qIndex(q) {
  if (qIndexCache) return qIndexCache;
  let simple = null;
  try { const r = await fetch('quran-search.json'); simple = await r.json(); } catch (e) { simple = null; }
  qIndexCache = [];
  for (const s of q.surahs) {
    const plain = simple && simple.surahs[s.n - 1] ? simple.surahs[s.n - 1].a : null;
    for (const a of s.ayahs) {
      const text = plain && plain[a.n - 1] ? plain[a.n - 1] : a.t;
      qIndexCache.push({ s: s.n, name: s.name, n: a.n, t: text, nt: norm(text), p: a.p });
    }
  }
  return qIndexCache;
}

function hlWords(text, term) {
  const parts = String(term).split(' ').filter((w) => w.length > 2);
  return String(text).split(/(\s+)/).map((w) => {
    if (!w.trim()) return w;
    const nw = norm(w);
    return parts.some((p) => nw.indexOf(p) >= 0) ? '<mark>' + esc(w) + '</mark>' : esc(w);
  }).join('');
}

async function viewSearch() {
  const q = await loadQuran();
  view.innerHTML =
    '<div class="qs-head">' +
      '<a class="qs-back" href="#/quran" aria-label="رجوع">' +
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13"/><path d="M12 5l7 7-7 7"/></svg>' +
      '</a>' +
      '<div class="search" style="flex:1;margin:0">' +
        '<input id="qs" type="search" placeholder="ابحث في نص القرآن" autocomplete="off" value="' + esc(qSearchTerm) + '">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>' +
      '</div>' +
    '</div>' +
    '<div id="qs-body"></div>';

  const input = document.getElementById('qs');
  const body = document.getElementById('qs-body');
  const idx = await qIndex(q);

  const render = () => {
    const raw = input.value.trim();
    qSearchTerm = raw;
    const term = norm(raw);
    if (term.length < 2) {
      body.innerHTML = '<div class="note center" style="padding:28px">اكتب حرفين على الأقل للبحث في نص القرآن.</div>';
      return;
    }
    const hits = [];
    for (let i = 0; i < idx.length; i++) {
      if (idx[i].nt.indexOf(term) >= 0) { hits.push(idx[i]); if (hits.length >= 80) break; }
    }
    if (!hits.length) {
      body.innerHTML = '<div class="note center" style="padding:28px">لا توجد آية فيها «' + esc(raw) + '». جرّب كلمة أخرى.</div>';
      return;
    }
    const surahs = new Set(hits.map((h) => h.s)).size;
    body.innerHTML = '<div class="qs-meta">' + (hits.length >= 80 ? 'أول ' + ar(80) + ' نتيجة' : ar(hits.length) + ' نتيجة') + ' في ' + ar(surahs) + ' سورة' +
      (hits.length >= 80 ? ' — اكتب كلمة أدق لتضييق البحث' : '') + '</div>' +
      '<div class="list">' + hits.map((h) =>
        '<a class="item qs-hit" href="#/page/' + h.p + '">' +
          '<span style="flex:1"><b style="display:block">' + esc(h.name) + ' · آية ' + ar(h.n) + '</b>' +
          '<span class="qs-t">' + hlWords(h.t, term) + '</span></span>' +
        '</a>').join('') + '</div>';
  };

  let t = null;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 180); });
  render();
  if (!qSearchTerm) setTimeout(() => input.focus(), 120);
  runCleanup(() => clearTimeout(t));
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
/* ---------- المسبحة ---------- */
const TASBIH_LIST = ['سبحان الله وبحمده', 'سبحان الله العظيم', 'سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'لا حول ولا قوة إلا بالله'];
const TASBIH_SUBS = {
  'سبحان الله وبحمده': 'سبحان الله العظيم',
  'سبحان الله العظيم': 'تسبيح وتعظيم',
  'سبحان الله': 'تنزيه الله عن كل نقص',
  'الحمد لله': 'الشكر لله وحده',
  'الله أكبر': 'تعظيم الله جل جلاله',
  'لا إله إلا الله': 'كلمة التوحيد',
  'أستغفر الله': 'طلب المغفرة',
  'لا حول ولا قوة إلا بالله': 'كنز من كنوز الجنة',
};
const TASBIH_TARGETS = [33, 100, 1000];

let tasbihTimer = null;
let tasbihAudio = null;

function tasbihState() {
  const key = P.todayKey();
  if (!state.tasbih[key]) state.tasbih[key] = {};
  return state.tasbih[key];
}
function tasbihSum(rec) {
  return rec ? Object.keys(rec).reduce((s, k) => s + (rec[k] || 0), 0) : 0;
}
function tasbihTotal() { return tasbihSum(tasbihState()); }
function tasbihStreak() {
  let n = 0;
  for (let i = 0; i < 366; i++) {
    const d = new Date(Date.now() - i * 86400000);
    const sum = tasbihSum(state.tasbih[P.todayKey(d)]);
    if (sum > 0) n++;
    else if (i === 0) continue;
    else break;
  }
  return n;
}
function tasbihTick() {
  if (!settings.tasbihSound) return;
  try {
    tasbihAudio = tasbihAudio || new (window.AudioContext || window.webkitAudioContext)();
    const t = tasbihAudio.currentTime;
    const o = tasbihAudio.createOscillator();
    const g = tasbihAudio.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(920, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g); g.connect(tasbihAudio.destination);
    o.start(t); o.stop(t + 0.15);
  } catch (e) {}
}
function beadRing(count, target) {
  const N = 33, r = 130, cx = 150, cy = 150;
  const filled = target > 0 ? Math.round(((count % target) / target) * N) : 0;
  let s = '<circle cx="150" cy="150" r="104" class="ring-bg"/>';
  for (let i = 0; i < N; i++) {
    const ang = (-90 + i * (360 / N)) * Math.PI / 180;
    const x = (cx + r * Math.cos(ang)).toFixed(1);
    const y = (cy + r * Math.sin(ang)).toFixed(1);
    const on = i < filled;
    s += '<circle cx="' + x + '" cy="' + y + '" r="' + (on ? 6.4 : 5.4) + '" class="bead' + (on ? ' on' : '') + '"/>';
  }
  return '<svg class="tring" viewBox="0 0 300 300" aria-hidden="true">' + s + '</svg>';
}

async function viewTasbih() {
  const today = tasbihState();
  const cur = settings.tasbih || TASBIH_LIST[0];
  const target = settings.tasbihTarget || 33;
  const count = today[cur] || 0;
  const rounds = Math.floor(count / target);
  const total = tasbihTotal();
  const streak = tasbihStreak();
  const goal = 100;
  const auto = !!tasbihTimer;

  view.innerHTML =
    '<div class="tb-head"><a class="dh-back" href="#/home" aria-label="رجوع">→</a>' +
      '<h1 class="tb-title">المسبحة</h1>' +
      '<span class="tb-hactions"><a class="dh-ico" href="#/settings" aria-label="الإعدادات">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.3 15.1a1.6 1.6 0 0 0 .32 1.76l.05.05a2 2 0 1 1-2.82 2.82l-.05-.05a1.6 1.6 0 0 0-1.76-.32 1.6 1.6 0 0 0-.95 1.47V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1.04-1.47 1.6 1.6 0 0 0-1.76.32l-.05.05a2 2 0 1 1-2.82-2.82l.05-.05a1.6 1.6 0 0 0 .32-1.76 1.6 1.6 0 0 0-1.47-.95H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.47-1.04 1.6 1.6 0 0 0-.32-1.76l-.05-.05a2 2 0 1 1 2.82-2.82l.05.05a1.6 1.6 0 0 0 1.76.32H9a1.6 1.6 0 0 0 .95-1.47V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 .95 1.47 1.6 1.6 0 0 0 1.76-.32l.05-.05a2 2 0 1 1 2.82 2.82l-.05.05a1.6 1.6 0 0 0-.32 1.76V9a1.6 1.6 0 0 0 1.47.95H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.6 1.15z"/></svg></a>' +
      '<button class="dh-ico" id="tb-menu" aria-label="خيارات">☰</button></span></div>' +
    '<div class="tb-dhikr">' + esc(cur) + '</div>' +
    '<div class="tb-sub">' + esc(TASBIH_SUBS[cur] || '') + '</div>' +
    '<div class="tb-stats"><div><span>عدد الدورات</span><b id="tb-rounds">' + rounds + '</b></div>' +
      '<div><span>العدد الكلي</span><b id="tb-total">' + total + '</b></div></div>' +
    '<div class="tb-chips"><span class="tb-chip">' + Math.min(count, goal) + ' / ' + goal +
      ' <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5.5H4.5V7A3.5 3.5 0 0 0 8 10.5M17 5.5h2.5V7A3.5 3.5 0 0 1 16 10.5"/><path d="M12 14v3M9 20h6"/></svg></span>' +
      '<span class="tb-chip">' + streak +
      ' <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c3.5 4 5.5 6.4 5.5 9.2A5.5 5.5 0 0 1 12 17.7a5.5 5.5 0 0 1-5.5-5.5C6.5 9.4 8.5 7 12 3z"/></svg></span></div>' +
    '<div class="tb-tools">' +
      '<button class="tb-tool' + (auto ? ' on' : '') + '" id="tb-auto"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg><span>تلقائي</span></button>' +
      '<button class="tb-tool' + (settings.tasbihSound ? ' on' : '') + '" id="tb-sound"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5.5 6.5 9H3.5v6h3L11 18.5z"/><path d="M15 9.2a4 4 0 0 1 0 5.6"/><path d="M17.6 6.6a7.6 7.6 0 0 1 0 10.8"/></svg><span>صوت</span></button>' +
      '<button class="tb-tool' + (settings.tasbihVibrate ? ' on' : '') + '" id="tb-vibe"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="8.5" y="4" width="7" height="16" rx="2"/><path d="M4.5 9v6M2.5 11v2M19.5 9v6M21.5 11v2"/></svg><span>اهتزاز</span></button>' +
      '<button class="tb-tool" id="tb-reset"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4h-4"/></svg><span>إعادة</span></button>' +
    '</div>' +
    '<div class="chips tb-list">' + TASBIH_LIST.map((t) => '<button class="chip' + (t === cur ? ' on' : '') + '" data-dhikr="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
    '<div class="tb-ringwrap"><div id="tb-ring">' + beadRing(count, target) + '</div>' +
      '<button class="tb-center" id="tb-tap"><span class="tb-num" id="tb-num">' + (count % target === 0 && count > 0 ? target : count % target) + '</span>' +
      '<span class="tb-of">من ' + target + '</span></button></div>' +
    '<div class="tb-hint">اضغط على الدائرة للتسبيح</div>';

  const numEl = () => document.getElementById('tb-num');
  const paint = () => {
    const c = tasbihState()[settings.tasbih || TASBIH_LIST[0]] || 0;
    const t = settings.tasbihTarget || 33;
    document.getElementById('tb-ring').innerHTML = beadRing(c, t);
    numEl().textContent = (c % t === 0 && c > 0 ? t : c % t);
    document.getElementById('tb-rounds').textContent = Math.floor(c / t);
    document.getElementById('tb-total').textContent = tasbihTotal();
  };
  const bump = async () => {
    const k = P.todayKey();
    if (!state.tasbih[k]) state.tasbih[k] = {};
    const name = settings.tasbih || TASBIH_LIST[0];
    const before = state.tasbih[k][name] || 0;
    state.tasbih[k][name] = before + 1;
    const t = settings.tasbihTarget || 33;
    if ((before + 1) % t === 0) {
      if (navigator.vibrate) navigator.vibrate([25, 40, 25]);
      toast('أتممت دورة كاملة (' + ar(t) + ')');
    } else if (settings.tasbihVibrate && navigator.vibrate) navigator.vibrate(14);
    tasbihTick();
    paint();
    if (state.tasbih[k][name] % 5 === 0) await saveState();
  };
  document.getElementById('tb-tap').addEventListener('click', bump);
  document.getElementById('tb-reset').addEventListener('click', async () => {
    const k = P.todayKey();
    state.tasbih[k][settings.tasbih || TASBIH_LIST[0]] = 0;
    await saveState(); paint(); toast('أُعيد العدّاد');
  });
  document.getElementById('tb-sound').addEventListener('click', async () => {
    settings.tasbihSound = !settings.tasbihSound; await saveSettings();
    document.getElementById('tb-sound').classList.toggle('on', settings.tasbihSound);
    if (settings.tasbihSound) tasbihTick();
  });
  document.getElementById('tb-vibe').addEventListener('click', async () => {
    settings.tasbihVibrate = !settings.tasbihVibrate; await saveSettings();
    document.getElementById('tb-vibe').classList.toggle('on', settings.tasbihVibrate);
    if (settings.tasbihVibrate && navigator.vibrate) navigator.vibrate(20);
  });
  document.getElementById('tb-auto').addEventListener('click', () => {
    if (tasbihTimer) { clearInterval(tasbihTimer); tasbihTimer = null; document.getElementById('tb-auto').classList.remove('on'); return; }
    document.getElementById('tb-auto').classList.add('on');
    tasbihTimer = setInterval(bump, 1600);
    toast('العدّ التلقائي كل ١.٦ ثانية');
  });
  view.querySelectorAll('[data-dhikr]').forEach((b) => b.addEventListener('click', async () => {
    settings.tasbih = b.dataset.dhikr; await saveSettings(); route();
  }));
  document.getElementById('tb-menu').addEventListener('click', () => {
    openSheet('خيارات المسبحة', '<div class="field"><label>عدد التسبيح في الدورة</label><div class="chips" style="padding-bottom:0">' +
      TASBIH_TARGETS.map((t) => '<button class="chip' + (t === (settings.tasbihTarget || 33) ? ' on' : '') + '" data-target="' + t + '">' + ar(t) + '</button>').join('') +
      '</div></div>' +
      '<div class="note" style="margin-top:14px">العدد الكلي اليوم: <b>' + ar(tasbihTotal()) + '</b> — الدورات: <b>' + ar(Math.floor((tasbihState()[cur] || 0) / (settings.tasbihTarget || 33))) + '</b></div>' +
      '<div class="note">أيام متتابعة فيها تسبيح: <b>' + ar(tasbihStreak()) + '</b></div>' +
      '<div class="bar" style="margin-top:14px"><button class="btn" id="tb-clear">تصفير كل تسبيح اليوم</button></div>');
    sheetBody.querySelectorAll('[data-target]').forEach((b) => b.addEventListener('click', async () => {
      settings.tasbihTarget = +b.dataset.target; await saveSettings(); closeSheet(); route();
    }));
    const clear = document.getElementById('tb-clear');
    if (clear) clear.addEventListener('click', async () => {
      state.tasbih[P.todayKey()] = {}; await saveState(); closeSheet(); toast('صُفِّر تسبيح اليوم'); route();
    });
  });
  runCleanup(() => { if (tasbihTimer) { clearInterval(tasbihTimer); tasbihTimer = null; } });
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
  const row = (o) => '<button class="set-row" data-set="' + o.id + '">' +
    '<span class="set-ic">' + icon(o.i || 'book') + '</span>' +
    '<span class="set-lb"><b>' + o.t + '</b>' + (o.d ? '<span>' + o.d + '</span>' : '') + '</span>' +
    (o.v ? '<span class="set-val">' + o.v + '</span>' : '') + '<span class="set-chev">‹</span></button>';

  const themeName = { system: 'حسب النظام', light: 'فاتح', dark: 'داكن' }[settings.theme] || 'حسب النظام';
  const methodLabel = (P.METHODS.find((m) => m.id === settings.method) || {}).label || settings.method;

  view.innerHTML =
    '<a class="back" href="#/home">→ الأدوات</a>' +
    '<div class="section-head"><h2>إعدادات</h2></div>' +
    '<div class="set-card">' +
      row({ id: 'lang', t: 'اللغة', d: 'لغة واجهة التطبيق', v: (I18N && I18N.langs ? ((I18N.langs.find((x) => x.code === LANG) || {}).name || 'العربية') : 'العربية'), i: 'star' }) +
      row({ id: 'theme', t: 'المظهر', d: 'فاتح أو داكن أو حسب النظام', v: themeName, i: 'moon' }) +
      row({ id: 'fs', t: 'حجم خط الواجهة', v: ar(settings.fontSize), i: 'book' }) +
      row({ id: 'qfs', t: 'حجم خط المصحف', v: ar(settings.quranSize), i: 'quran' }) +
      row({ id: 'dhsize', t: 'حجم خط الأذكار', v: ar(settings.dhikrSize), i: 'beads' }) +
    '</div>' +
    '<div class="section-head grp"><h2>الصلاة والمواقيت</h2></div>' +
    '<div class="set-card">' +
      row({ id: 'city', t: 'المدينة', v: esc(settings.city.name), i: 'mosque' }) +
      row({ id: 'method', t: 'طريقة حساب المواقيت', v: esc(methodLabel), i: 'clock' }) +
      row({ id: 'madhhab', t: 'مذهب العصر', v: settings.madhhab === 'hanafi' ? 'الحنفي' : 'الشافعي', i: 'calendar' }) +
      row({ id: 'locate', t: 'استخدم موقعي الحالي', d: 'لتحديد المدينة تلقائيًا', i: 'star' }) +
    '</div>' +
    '<div class="section-head grp"><h2>الصوت والتنبيهات</h2></div>' +
    '<div class="set-card">' +
      row({ id: 'tasbihSound', t: 'صوت عدّاد التسبيح', v: settings.tasbihSound ? 'مُفعّل' : 'متوقف', i: 'beads' }) +
      row({ id: 'tasbihVibrate', t: 'اهتزاز عند العدّ', v: settings.tasbihVibrate ? 'مُفعّل' : 'متوقف', i: 'check' }) +
    '</div>' +
    '<div class="section-head grp"><h2>إدارة التخزين</h2></div>' +
    '<div class="set-card">' +
      row({ id: 'storage', t: 'إدارة تخزين التطبيق', d: 'المصحف والأذكار محفوظة على جهازك', i: 'coin' }) +
      row({ id: 'clearTemp', t: 'مسح الملفات المؤقتة', d: 'لا يمسّ محفوظاتك ولا إعداداتك', i: 'bookmark' }) +
    '</div>' +
    '<div class="section-head grp"><h2>حل المشكلات</h2></div>' +
    '<div class="set-card">' +
      row({ id: 'fixPages', t: 'إصلاح صفحات المصحف', d: 'يعيد تنزيل بيانات المصحف من جديد', i: 'quran' }) +
      row({ id: 'restart', t: 'إعادة تشغيل التطبيق', i: 'share' }) +
      row({ id: 'reset', t: 'إعادة ضبط التطبيق', d: 'حذف كل البيانات والإعدادات', i: 'star' }) +
    '</div>' +
    '<div class="section-head grp"><h2>أخرى</h2></div>' +
    '<div class="set-card">' +
      row({ id: 'guide', t: 'دليل استخدام التطبيق', i: 'book' }) +
      row({ id: 'about', t: 'عن التطبيق والمصادر', v: 'النسخة ' + VERSION, i: 'beads' }) +
      row({ id: 'install', t: 'تثبيت على الشاشة الرئيسية', i: 'star' }) +
    '</div>' +
    '<div class="note center" style="margin:18px 0 8px">الحليم ' + VERSION + ' · ' + BUILD + '</div>';

  const pick = (title, options, current, onPick) => {
    openSheet(title, '<div class="list">' + options.map((o) => '<button class="item" data-pick="' + o.id + '">' +
      '<span class="t"><b>' + esc(o.label) + '</b>' + (o.d ? '<span class="meta">' + esc(o.d) + '</span>' : '') + '</span>' +
      (String(current) === String(o.id) ? '<span class="set-val">✓</span>' : '') + '</button>').join('') + '</div>');
    sheetBody.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
      await onPick(b.dataset.pick);
      closeSheet();
    }));
  };

  const slider = (title, key, min, max, step, unit) => {
    openSheet(title, '<div class="reader-card"><div class="verse" style="font-size:' + settings[key] + 'px">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' +
      '<label class="field" style="margin-top:12px"><span>الحجم: <b id="sl-val">' + ar(settings[key]) + '</b>' + (unit || '') + '</span>' +
      '<input type="range" id="sl" min="' + min + '" max="' + max + '" step="' + step + '" value="' + settings[key] + '"></label></div>');
    const sl = document.getElementById('sl');
    sl.addEventListener('input', () => { settings[key] = +sl.value; document.getElementById('sl-val').textContent = ar(sl.value); applySettings(); });
    sl.addEventListener('change', async () => { await saveSettings(); });
  };

  view.querySelectorAll('[data-set]').forEach((btn) => btn.addEventListener('click', async () => {
    const id = btn.dataset.set;
    if (id === 'lang') {
      const list = (I18N && I18N.langs && I18N.langs.length) ? I18N.langs : [{ code: 'ar', name: 'العربية' }];
      pick('اللغة', list.map((l) => ({ id: l.code, label: l.name, d: l.code === 'ar' ? '' : (l.dir === 'rtl' ? 'RTL' : 'LTR') })), LANG, async (v) => {
        settings.lang = v; LANG = v; await saveSettings(); applyLangAttrs(); route();
      });
    } else if (id === 'theme') {
      pick('المظهر', [{ id: 'system', label: 'حسب النظام' }, { id: 'light', label: 'فاتح' }, { id: 'dark', label: 'داكن' }], settings.theme, async (v) => {
        settings.theme = v; await saveSettings(); applySettings(); route();
      });
    } else if (id === 'fs') slider('حجم خط الواجهة', 'fontSize', 14, 22, 1, 'px');
    else if (id === 'qfs') slider('حجم خط المصحف', 'quranSize', 18, 44, 2, 'px');
    else if (id === 'dhsize') slider('حجم خط الأذكار', 'dhikrSize', 20, 40, 2, 'px');
    else if (id === 'city') {
      pick('المدينة', P.CITIES.map((c, i) => ({ id: i, label: c.name, d: c.country })), P.CITIES.findIndex((c) => c.name === settings.city.name), async (v) => {
        settings.city = P.CITIES[+v]; await saveSettings(); route(); toast('تم اختيار ' + settings.city.name);
      });
    } else if (id === 'method') {
      pick('طريقة الحساب', P.METHODS.map((m) => ({ id: m.id, label: m.label })), settings.method, async (v) => {
        settings.method = v; await saveSettings(); route(); toast('تم تغيير طريقة الحساب');
      });
    } else if (id === 'madhhab') {
      pick('مذهب العصر', [{ id: 'shafi', label: 'الشافعي' }, { id: 'hanafi', label: 'الحنفي' }], settings.madhhab, async (v) => {
        settings.madhhab = v; await saveSettings(); route(); toast('تم تغيير مذهب العصر');
      });
    } else if (id === 'locate') { locate(); }
    else if (id === 'tasbihSound') { settings.tasbihSound = !settings.tasbihSound; await saveSettings(); route(); }
    else if (id === 'tasbihVibrate') { settings.tasbihVibrate = !settings.tasbihVibrate; await saveSettings(); route(); }
    else if (id === 'storage') {
      let usage = '—', quota = '—';
      try {
        const est = await navigator.storage.estimate();
        usage = (est.usage / 1048576).toFixed(1); quota = (est.quota / 1048576).toFixed(0);
      } catch (e) {}
      openSheet('إدارة تخزين التطبيق',
        '<div class="reader-card"><b>المستخدم على جهازك</b><div class="note">' + ar(usage) + ' ميجابايت من أصل ' + ar(quota) + ' ميجابايت متاحة للمتصفح.</div>' +
        '<div class="note" style="margin-top:8px">يشمل بيانات المصحف والأذكار وملفات التطبيق المحفوظة للعمل دون إنترنت.</div>' +
        '<div class="bar" style="margin-top:12px"><button class="btn" id="st-clear">مسح الملفات المؤقتة</button></div></div>');
      document.getElementById('st-clear').addEventListener('click', async () => {
        await clearTempFiles();
        closeSheet();
      });
    } else if (id === 'clearTemp') { await clearTempFiles(); }
    else if (id === 'fixPages') {
      openSheet('إصلاح صفحات المصحف', '<p>سيُعاد تنزيل بيانات المصحف من جديد عند فتحه. محفوظاتك وموضع قراءتك لن تتأثر.</p>' +
        '<div class="bar" style="margin-top:12px"><button class="btn" id="fx-no">إلغاء</button><button class="btn primary" id="fx-yes">أصلح الآن</button></div>');
      document.getElementById('fx-no').addEventListener('click', closeSheet);
      document.getElementById('fx-yes').addEventListener('click', async () => {
        try {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
          if (window.indexedDB && indexedDB.databases) {
            const dbs = await indexedDB.databases();
            await Promise.all(dbs.filter((d) => d.name).map((d) => new Promise((res) => {
              const rq = indexedDB.deleteDatabase(d.name); rq.onsuccess = rq.onerror = rq.onblocked = () => res();
            })));
          }
        } catch (e) {}
        toast('تم الإصلاح، سيُعاد التحميل');
        setTimeout(() => location.reload(), 900);
      });
    } else if (id === 'restart') {
      toast('جارٍ إعادة التشغيل');
      setTimeout(() => location.reload(), 400);
    } else if (id === 'reset') {
      openSheet('إعادة ضبط التطبيق', '<p>سيُحذف موضع القراءة والمحفوظات وسجل الصلوات وعدّاد الأذكار والإعدادات. لا يمكن التراجع.</p>' +
        '<div class="bar" style="margin-top:12px"><button class="btn" id="wipe-no">إلغاء</button><button class="btn primary" id="wipe-yes" style="background:#B3261E;border-color:#B3261E">امسح الكل</button></div>');
      document.getElementById('wipe-no').addEventListener('click', closeSheet);
      document.getElementById('wipe-yes').addEventListener('click', async () => { await store.clearAll(); location.hash = '#/home'; location.reload(); });
    } else if (id === 'guide') {
      openSheet('دليل استخدام التطبيق',
        '<div class="list">' +
        '<div class="reader-card"><b>المصحف</b><div class="note">افتح «المصحف» واختر السورة، أو تنقّل بين الصفحات بالسحب. اضغط على أي آية للاستماع أو التفسير أو الحفظ.</div></div>' +
        '<div class="reader-card"><b>رف المصاحف</b><div class="note">من داخل المصحف اختر الرواية: حفص، ورش، قالون، السوسي.</div></div>' +
        '<div class="reader-card"><b>الأذكار</b><div class="note">اختر الباب ثم اضغط على الذكر ليعدّ لك التكرار تلقائيًا.</div></div>' +
        '<div class="reader-card"><b>الاستماع</b><div class="note">اختر القارئ ثم السورة. المشغّل يعمل أثناء تنقلك داخل التطبيق.</div></div>' +
        '<div class="reader-card"><b>بدون إنترنت</b><div class="note">بعد أول فتح يعمل التطبيق دون اتصال. استخدم «إصلاح صفحات المصحف» لو ظهرت صفحة ناقصة.</div></div>' +
        '</div>');
    } else if (id === 'about') { location.hash = '#/about'; }
    else if (id === 'install') {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (e) {}
        deferredPrompt = null;
      } else {
        openSheet('تثبيت التطبيق', '<p>من قائمة المتصفح ⋮ اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</p><p class="note">إن لم يظهر الخيار، افتح التطبيق في Chrome ثم أعد المحاولة.</p>');
      }
    }
  }));
}

async function clearTempFiles() {
  try {
    const keys = await caches.keys();
    const keep = [];
    await Promise.all(keys.map((k) => (k.indexOf('alhaleem') === 0 ? keep.push(k) : caches.delete(k))));
  } catch (e) {}
  toast('تم مسح الملفات المؤقتة');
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

const RIWAYAT = [
  { id: 'hafs', name: 'حفص عن عاصم', sub: 'مصحف المدينة النبوية' },
  { id: 'warsh', name: 'ورش عن نافع', sub: 'رواية المغرب' },
  { id: 'qaloon', name: 'قالون عن نافع', sub: 'رواية ليبيا وتونس' },
  { id: 'soosi', name: 'السوسي عن أبي عمرو', sub: 'رواية السودان وشرق أفريقيا' },
];

function ayahRosette(num) {
  return '<span class="rosette">' + num + '</span>';
}

function mushafLineHTML(lineRecs) {
  let html = '';
  for (const rec of lineRecs) {
    const text = rec.t;
    const m = text.match(/\s*([٠-٩]+)\s*$/);
    let body = text, num = '';
    if (m) { num = m[1]; body = text.slice(0, m.index); }
    const safe = esc(body);
    const cut = safe.lastIndexOf(' ');
    const head = num && cut > 0 ? safe.slice(0, cut + 1) : safe;
    const tail = num && cut > 0 ? safe.slice(cut + 1) : '';
    html += '<span class="ayah-seg" data-s="' + rec.s + '" data-a="' + rec.a + '">' + head +
      (num ? '<span class="nw">' + tail + ayahRosette(num) + '</span>' : tail) + '</span> ';
  }
  return html;
}

async function viewPage(pageNo) {
  const riwaya = settings.riwaya || 'hafs';
  const m = await loadMushaf(riwaya);
  const keys = Object.keys(m.pages).map(Number).sort((a, b) => a - b);
  const total = keys[keys.length - 1];
  const p = Math.min(Math.max(1, pageNo || 1), total);
  const recs = (m.pages[p] || []).map((r) => ({ s: r[0], a: r[1], ls: r[2], le: r[3], t: r[4] }));
  if (!recs.length) { view.innerHTML = '<div class="card"><h3>الصفحة غير موجودة</h3><a class="btn primary" href="#/quran">قائمة السور</a></div>'; return; }

  const quran = await loadQuran();
  const firstRec = recs[0];

  state.readLog = state.readLog || {};
  const rk = P.todayKey();
  if (!state.readLog[rk]) state.readLog[rk] = 0;
  if (!state.lastRead || state.lastRead.page !== p) {
    state.lastRead = { page: p, surah: firstRec.s, ayah: firstRec.a, at: Date.now(), riwaya };
    state.readLog[rk] = (state.readLog[rk] || 0) + 1;
    await saveState();
  }

  let body = '';
  let prevSurah = null;
  for (const rec of recs) {
    if (rec.s !== prevSurah) {
      if (prevSurah !== null) body += '</div>';
      const su = quran.surahs[rec.s - 1];
      body += '<div class="m-surah">' + surahHeaderHTML('سُورَةُ ' + su.name) + '</div>';
      if (rec.s !== 1 && rec.s !== 9) body += '<div class="m-basmala">بِسْمِ ٱللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>';
      body += '<div class="mp-text">';
      prevSurah = rec.s;
    }
    body += mushafLineHTML([rec]);
  }
  if (prevSurah !== null) body += '</div>';

  view.innerHTML =
    '<div class="mushaf-bar">' +
      '<button class="icon-btn" id="mk" aria-label="علامة مرجعية"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.2L5.5 20V5a1 1 0 0 1 1-1z"/></svg></button>' +
      '<a class="pill-ctrl" href="#/shelf" style="text-decoration:none">' + esc((RIWAYAT.find((r) => r.id === riwaya) || RIWAYAT[0]).name) + '</a>' +
      '<a class="icon-btn" href="#/quran" aria-label="قائمة السور"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg></a>' +
      '<button class="icon-btn" id="find" aria-label="بحث"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></button>' +
      '<span class="pill-ctrl"><button class="mini" id="prev-p">‹</button>' + ar(p) + '<button class="mini" id="next-p">›</button></span>' +
    '</div>' +
    '<div class="mushaf-page" id="mushaf">' +
      '<div class="mp-lines">' + body + '</div>' +
      '<div class="mp-frame-bottom"><span>صفحة ' + ar(p) + '</span></div>' +
    '</div>' +
    '<div class="mushaf-foot"><button class="mini" id="prev-pp">‹</button><span>' + ar(total) + ' صفحة</span><button class="mini" id="next-pp">›</button></div>';

  const go = (n) => { location.hash = '#/page/' + n; };
  document.getElementById('prev-p').addEventListener('click', () => go(p - 1));
  document.getElementById('next-p').addEventListener('click', () => go(p + 1));
  document.getElementById('prev-pp').addEventListener('click', () => go(p - 1));
  document.getElementById('next-pp').addEventListener('click', () => go(p + 1));
  document.getElementById('find').addEventListener('click', () => { location.hash = '#/search'; });
  document.getElementById('mk').addEventListener('click', async () => {
    const exists = state.bookmarks.some((b) => b.page === p);
    if (exists) state.bookmarks = state.bookmarks.filter((b) => b.page !== p);
    else state.bookmarks.push({ page: p, surah: firstRec.s, ayah: firstRec.a, at: Date.now() });
    await saveState(); toast(exists ? 'أُزيلت العلامة' : 'تم وضع علامة على الصفحة ' + ar(p));
  });

  document.getElementById('mushaf').addEventListener('click', (ev) => {
    const el = ev.target.closest('.ayah-seg');
    if (!el) { document.body.classList.toggle('zen'); return; }
    const surah = quran.surahs[+el.dataset.s - 1];
    const ayah = surah && surah.ayahs.find((x) => x.n === +el.dataset.a);
    if (ayah) ayahSheet(surah, ayah);
  });

  let sx = 0, sy = 0;
  const mEl = document.getElementById('mushaf');
  mEl.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  mEl.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx > 0 ? p - 1 : p + 1);
  }, { passive: true });
}

function fitMushafLines() {
  const box = document.querySelector('.mp-lines');
  if (!box) return;
  const lines = [...box.querySelectorAll('.mline')];
  let size = 24;
  box.style.fontSize = size + 'px';
  const fits = () => lines.every((l) => l.scrollWidth <= l.clientWidth + 2);
  let guard = 0;
  while (!fits() && size > 11 && guard < 40) { size -= 0.5; box.style.fontSize = size + 'px'; guard++; }
  if (!fits()) box.style.fontSize = '11px';
}

async function viewShelf() {
  const cur = settings.riwaya || 'hafs';
  view.innerHTML =
    '<div class="dh-head"><a class="dh-back" href="#/quran" aria-label="رجوع">→</a><h1 class="dh-title">رف المصاحف</h1><span class="dh-ab" aria-hidden="true">أب</span></div>' +
    '<div class="shelf">' + RIWAYAT.map((r) =>
      '<button class="book' + (r.id === cur ? ' on' : '') + '" data-r="' + r.id + '">' +
        '<span class="book-cover"><span class="book-title">' + esc(r.name) + '</span></span>' +
        '<span class="book-name">' + esc(r.name) + '</span><span class="book-sub">' + esc(r.sub) + '</span>' +
      '</button>').join('') + '</div>' +
    '<div class="note" style="margin-top:14px">النص والرسم من بيانات مجمع الملك فهد لطباعة المصحف الشريف، والصفحات بأسطرها كما في المصحف المطبوع.</div>';
  view.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', async () => {
    settings.riwaya = b.dataset.r; await saveSettings();
    toast('تم اختيار ' + (RIWAYAT.find((r) => r.id === settings.riwaya) || {}).name);
    location.hash = '#/page/1';
  }));
}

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
let recitersData = null;
let quranCache = null;

async function loadReciters() {
  if (recitersData) return recitersData;
  try { const r = await fetch('reciters.json?v=1'); recitersData = await r.json(); }
  catch (e) { recitersData = { reciters: [] }; }
  return recitersData;
}

const pad3 = (n) => String(n).padStart(3, '0');
const favRecs = () => settings.favReciters || [];

function surahName(n) {
  const s = quranCache && quranCache.surahs[n - 1];
  return s ? 'سورة ' + s.name : 'سورة ' + ar(n);
}

function recSurahs(r) {
  return r.s && r.s.length ? r.s : Array.from({ length: 114 }, (_, i) => i + 1);
}

function playReciter(r, startSurah) {
  const nums = recSurahs(r);
  const items = nums.map((n) => ({
    title: surahName(n), sub: r.n, src: r.srv + pad3(n) + '.mp3', rec: r.i, surah: n,
  }));
  let idx = startSurah ? nums.indexOf(startSurah) : 0;
  if (idx < 0) idx = 0;
  player.playQueue(items, idx);
}

function openReciterSheet(r) {
  const nums = recSurahs(r);
  openSheet(r.n,
    '<div class="note" style="margin-bottom:10px">' + esc(r.m) + ' · ' + ar(nums.length) + ' سورة</div>' +
    '<div class="list">' + nums.map((n) => {
      const s = quranCache && quranCache.surahs[n - 1];
      return '<button class="item" data-play="' + n + '"><span class="num">' + ar(n) + '</span>' +
        '<span class="t"><b>' + esc(s ? s.name : 'سورة ' + ar(n)) + '</b>' +
        '<span class="meta">' + (s ? ar(s.ayahs.length) + ' آية' : '') + '</span></span></button>';
    }).join('') + '</div>');
  sheetBody.querySelectorAll('[data-play]').forEach((btn) => btn.addEventListener('click', () => {
    playReciter(r, +btn.dataset.play);
    closeSheet();
    toast('جارٍ تشغيل ' + surahName(+btn.dataset.play));
  }));
}

function openNowPlaying() {
  const cur = player.current;
  if (!cur) return;
  const a = player.audio;
  const fmt = (t) => {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return ar((m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s);
  };
  openSheet('الآن يُشغّل',
    '<div class="np">' +
      '<div class="np-art"><span>' + esc(String(cur.sub || '').trim().charAt(0)) + '</span></div>' +
      '<div class="np-t"><b>' + esc(cur.title) + '</b><span>' + esc(cur.sub || '') + '</span></div>' +
      '<div class="np-bar" id="np-bar"><span style="width:' + (a.duration ? (a.currentTime / a.duration) * 100 : 0) + '%"></span></div>' +
      '<div class="np-time"><span id="np-cur">' + fmt(a.currentTime) + '</span><span id="np-dur">' + fmt(a.duration) + '</span></div>' +
      '<div class="np-ctrl">' +
        '<button class="np-btn" id="np-prev" aria-label="السابق">' + '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M6 5.5v13l9-6.5z"/><rect x="16.4" y="5.5" width="2.4" height="13" rx="1"/></svg>' + '</button>' +
        '<button class="np-btn big" id="np-toggle" aria-label="تشغيل">' + (a.paused
          ? '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'
          : '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/></svg>') + '</button>' +
        '<button class="np-btn" id="np-next" aria-label="التالي">' + '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M18 5.5v13l-9-6.5z"/><rect x="5.2" y="5.5" width="2.4" height="13" rx="1"/></svg>' + '</button>' +
      '</div>' +
      '<div class="list" style="margin-top:14px">' +
        (cur.surah ? '<button class="item" id="np-open">فتح السورة في المصحف</button>' : '') +
        '<button class="item" id="np-stop">إيقاف وإغلاق المشغّل</button>' +
      '</div>' +
    '</div>');
  document.getElementById('np-toggle').addEventListener('click', () => { player.toggle(); setTimeout(openNowPlaying, 90); });
  document.getElementById('np-prev').addEventListener('click', () => { player.prev(); setTimeout(openNowPlaying, 120); });
  document.getElementById('np-next').addEventListener('click', () => { player.next(); setTimeout(openNowPlaying, 120); });
  const op = document.getElementById('np-open');
  if (op) op.addEventListener('click', () => { closeSheet(); location.hash = '#/surah/' + cur.surah; });
  document.getElementById('np-stop').addEventListener('click', () => { player.stop(); closeSheet(); });
  const bar = document.getElementById('np-bar');
  if (bar) bar.addEventListener('click', (ev) => {
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (rect.right - ev.clientX) / rect.width));
    if (isFinite(a.duration) && a.duration) a.currentTime = ratio * a.duration;
    openNowPlaying();
  });
}

async function viewListen() {
  if (!quranCache) quranCache = await loadQuran();
  const data = await loadReciters();
  const all = data.reciters || [];
  let filter = '';

  const recRow = (r, on) => {
    const fav = favRecs().indexOf(r.i) >= 0;
    return '<div class="rec' + (on ? ' on' : '') + '">' +
      '<button class="rec-main" data-rec="' + r.i + '">' +
        '<span class="rec-av">' + esc(String(r.n || '?').trim().charAt(0)) + '</span>' +
        '<span class="rec-tx"><b>' + esc(r.n) + '</b><span>' + esc(r.m) + '</span></span>' +
      '</button>' +
      '<button class="rec-star' + (fav ? ' on' : '') + '" data-fav="' + r.i + '" aria-label="' + (fav ? 'إزالة من المفضّلين' : 'إضافة إلى المفضّلين') + '">' + icon('star') + '</button>' +
    '</div>';
  };

  const paint = () => {
    const q = norm(filter);
    const favs = favRecs();
    const favList = all.filter((r) => favs.indexOf(r.i) >= 0);
    const shown = all.filter((r) => !q || norm(r.n).indexOf(q) >= 0 || norm(r.m).indexOf(q) >= 0);
    const cur = player.current;
    view.innerHTML = '<div id="lw">' +
      '<div class="section-head"><h2>الاستماع للمصحف</h2><p>' + (all.length
        ? ar(all.length) + ' قارئًا · تلاوة كاملة لكل سورة'
        : 'جارٍ تحميل قائمة القرّاء…') + '</p></div>' +
      '<div class="search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>' +
        '<input id="rec-q" type="search" placeholder="ابحث باسم القارئ أو الرواية" value="' + esc(filter) + '"></div>' +
      (favList.length ? '<div class="chips">' + favList.map((r) => '<button class="chip" data-rec="' + r.i + '">' + esc(r.n) + '</button>').join('') + '</div>' : '') +
      (cur ? '<button class="rec-now" id="rec-now"><span class="rn-dot"></span><span>يُشغّل الآن: ' + esc(cur.title) + ' — ' + esc(cur.sub || '') + '</span></button>' : '') +
      '<div class="rec-list">' + shown.map((r) => recRow(r, cur && cur.rec === r.i)).join('') + '</div>' +
      (shown.length ? '' : '<div class="note" style="margin-top:16px">لا يوجد قارئ بهذا الاسم. جرّب اسمًا آخر.</div>') +
      '<div class="note" style="margin-top:14px">التلاوات من mp3quran.net وتحتاج اتصالًا بالإنترنت. أضف قرّاءك إلى المفضّلين للوصول السريع.</div>' +
      '</div>';
    const w = document.getElementById('lw');
    const input = document.getElementById('rec-q');
    input.addEventListener('input', (e) => {
      filter = e.target.value;
      paint();
      const i2 = document.getElementById('rec-q');
      i2.focus(); i2.setSelectionRange(filter.length, filter.length);
    });
    w.addEventListener('click', async (e) => {
      const star = e.target.closest('[data-fav]');
      if (star) {
        const id = +star.dataset.fav;
        const favs2 = favRecs().slice();
        const at = favs2.indexOf(id);
        if (at >= 0) favs2.splice(at, 1); else favs2.push(id);
        settings.favReciters = favs2;
        await saveSettings();
        toast(at >= 0 ? 'أُزيل من المفضّلين' : 'أُضيف إلى المفضّلين');
        paint();
        return;
      }
      if (e.target.closest('#rec-now')) { openNowPlaying(); return; }
      const rec = e.target.closest('[data-rec]');
      if (rec) {
        const r = all.find((x) => x.i === +rec.dataset.rec);
        if (r) openReciterSheet(r);
      }
    });
  };
  paint();
}

/* ---------- دعاء المجتمع ---------- */
const DUA_API = 'https://sydpyocetjvtjthtxacv.supabase.co';
const DUA_KEY = 'sb_publishable_Qwfw2xos41H0JAw_DyVQPQ_Vm9FrKnd';

function duaDeviceId() {
  try {
    let id = localStorage.getItem('alhaleem-device');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : 'dev-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem('alhaleem-device', id);
    }
    return id;
  } catch (e) { return 'dev-fallback-0001'; }
}

function duaHeaders(extra) {
  return Object.assign({
    apikey: DUA_KEY,
    Authorization: 'Bearer ' + DUA_KEY,
    'Content-Type': 'application/json',
  }, extra || {});
}

async function duaList() {
  const url = DUA_API + '/rest/v1/duas?select=id,body,display_name,created_at,ameen_count&hidden=eq.false&order=created_at.desc&limit=60';
  const res = await fetch(url, { headers: duaHeaders() });
  if (!res.ok) throw new Error('http ' + res.status);
  return res.json();
}

function timeAgo(iso) {
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return '';
  const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'قبل لحظات';
  const m = Math.floor(s / 60);
  if (m < 60) return 'قبل ' + ar(m) + ' دقيقة';
  const h = Math.floor(m / 60);
  if (h < 24) return 'قبل ' + ar(h) + ' ساعة';
  const d = Math.floor(h / 24);
  if (d < 30) return 'قبل ' + ar(d) + ' يوم';
  const mo = Math.floor(d / 30);
  return 'قبل ' + ar(mo) + ' شهر';
}

function ameenMine() {
  try { return JSON.parse(localStorage.getItem('alhaleem-ameen') || '[]'); } catch (e) { return []; }
}
function setAmeenMine(list) {
  try { localStorage.setItem('alhaleem-ameen', JSON.stringify(list.slice(0, 400))); } catch (e) {}
}

const CURATED_DUAS = [{"t": "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ", "s": "البخاري 7/158 كان رسول الله صلى الله عليه وسلم يكثر من هذا الدعاء."}, {"t": "لاَ إِلَهَ إِلاَّ اللَّهُ الْعَظِيمُ الْحَلِيمُ، لاَ إِلَهَ إِلاَّ اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لاَ إِلَهَ إِلاَّ اللَّهُ رَبُّ السَّمَوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ", "s": "البخاري 7/154ومسلم 4/ 2092"}, {"t": "اللَّهُمَّ رَحْمَتَكَ أَرْجُو، فَلاَ تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ، وَأَصْلِحْ لِي شَأْنِي كُلَّهُ، لاَ إِلَهَ إِلاَّ أَنْتَ", "s": "أبو داود 4/324 وأحمد 5/42 وحسنه الألباني في صحيح أبو داود 3/ 959"}, {"t": "اللَّهُمَّ اكْفِنِي بِحَلاَلِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكِ عَمَّنْ سِوَاكَ", "s": "الترمذي 5/560 وانظر صحيح الترمذي3/ 180"}, {"t": "اللَّهُمَّ لاَ سَهْلَ إِلاَّ مَا جَعَلْتَهُ سَهْلاً، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلاً", "s": "رواة ابن حبان في صحيحه برقم 2427 (موارد) وابن السني برقم 351 وقال الحافظ هذا حديث صحيح وصححه عبد القادر الأرناؤوط في تخريج الأذكار للنووي ص106"}, {"t": "إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ، اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي، وَأَخْلِفْ لِي خَيْرَاً مِنْهَا", "s": "مسلم 2/632"}, {"t": "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ أَنْ أُشْرِكَ بِكَ وَأَنَا أَعْلَمُ، وَأَسْتَغْفِرُكَ لِمَا لاَ أَعْلَمُ", "s": "أحمد 4/403 وغيره وانظر صحيح الجامع 3/333 وصحيح الترغيب والترهيب للألباني"}, {"t": "اللَّهُمَّ لاَ طَيْرَ إِلاَّ طَيْرُكَ، وَلاَ خَيْرَ إِلاَّ خَيْرُكَ، وَلاَ إِلَهَ غَيْرُكَ", "s": "أحمد 2/220 وابن السني برقم 292 وصححه الألباني في الأحاديث الصحيحة 3/54 رقم 1065 ، أما الفأل فكان يعجب النبي صلى الله عليه وسلم ؛ ولهذا سمع من رجل كلمة"}];

async function viewDua() {
  const dev = duaDeviceId();
  let duas = [];
  let offline = false;
  try { duas = await duaList(); } catch (e) { offline = true; }

  const render = () => {
    const mine = ameenMine();
    view.innerHTML =
      '<div class="section-head"><h2>دعاء المجتمع</h2><p>ادعُ لأخيك، وقُل آمين لدعاء غيره</p></div>' +
      '<button class="dua-new" id="dua-new"><span class="dn-ic">' + icon('hands') + '</span><span><b>اكتب دعاءك</b><span>اسمك اختياري، ويظهر دعاؤك للجميع</span></span></button>' +
      '<div class="dua-sub">مختارة من حصن المسلم</div>' +
      '<div class="dua-list">' + CURATED_DUAS.map((d) =>
        '<div class="dua-card dua-cur">' +
          '<span class="dua-badge">مختارة</span>' +
          '<div class="dua-body">' + esc(d.t) + '</div>' +
          '<div class="dua-src">' + esc(d.s) + '</div>' +
        '</div>').join('') + '</div>' +
      '<div class="dua-sub">دعوات المشاركين</div>' +
      (offline ? '<div class="note" style="margin:12px 0">تعذّر الاتصال بالشبكة الآن. جرّب التحديث بعد قليل.</div>' : '') +
      (duas.length ? '<div class="dua-list">' + duas.map((d) => {
        const on = mine.indexOf(d.id) >= 0;
        const cnt = d.ameen_count || 0;
        return '<div class="dua-card" data-dua="' + d.id + '">' +
          '<div class="dua-body">' + esc(d.body) + '</div>' +
          '<div class="dua-meta"><span>' + esc(d.display_name || 'زائر') + '</span><span>·</span><span>' + timeAgo(d.created_at) + '</span></div>' +
          '<div class="dua-acts">' +
            '<button class="dua-ameen' + (on ? ' on' : '') + '" data-ameen="' + d.id + '">آمين' + (cnt ? ' · ' + ar(cnt) : '') + '</button>' +
            '<button class="dua-flag" data-flag="' + d.id + '" aria-label="إبلاغ">إبلاغ</button>' +
          '</div></div>';
      }).join('') + '</div>'
        : (offline ? '' : '<div class="reader-card center" style="margin-top:14px"><b>لا توجد دعوات من المشاركين بعد</b><div class="note" style="margin-top:6px">كن أول من يكتب دعاءً.</div></div>')) +
      '<div class="note" style="margin:16px 0 8px">الأدعية المكتوب عليها «مختارة» منقولة نصًّا من حصن المسلم، وما عداها يكتبه المستخدمون ولا يكتبه التطبيق. لا تكتب بياناتك الشخصية. الإبلاغ يحجب الدعاء المخالف بعد المراجعة.</div>';

    const nb = document.getElementById('dua-new');
    if (nb) nb.addEventListener('click', duaCompose);
    view.querySelectorAll('[data-ameen]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.dataset.ameen;
      const list = ameenMine();
      const at = list.indexOf(id);
      const on = at >= 0;
      b.disabled = true;
      try {
        const res = await fetch(DUA_API + '/rest/v1/rpc/' + (on ? 'unameen_dua' : 'ameen_dua'), {
          method: 'POST', headers: duaHeaders(),
          body: JSON.stringify({ p_dua_id: id, p_device_id: dev }),
        });
        if (!res.ok) throw new Error('http ' + res.status);
        const count = await res.json();
        if (on) list.splice(at, 1); else list.push(id);
        setAmeenMine(list);
        const d = duas.find((x) => x.id === id);
        if (d) d.ameen_count = count;
        render();
        toast(on ? 'أُزيلت آمين' : 'تقبّل الله دعاءك');
      } catch (e) {
        b.disabled = false;
        toast('تعذّر إرسال آمين، تحقّق من الاتصال');
      }
    }));
    view.querySelectorAll('[data-flag]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.flag;
      openSheet('إبلاغ عن دعاء', '<p>سيُرسل بلاغ لمراجعة هذا الدعاء. لا يُحذف تلقائيًا.</p>' +
        '<div class="bar" style="margin-top:12px"><button class="btn" id="fl-no">إلغاء</button><button class="btn primary" id="fl-yes">أبلغ</button></div>');
      document.getElementById('fl-no').addEventListener('click', closeSheet);
      document.getElementById('fl-yes').addEventListener('click', async () => {
        try {
          await fetch(DUA_API + '/rest/v1/rpc/report_dua', {
            method: 'POST', headers: duaHeaders(),
            body: JSON.stringify({ p_dua_id: id, p_device_id: dev }),
          });
          closeSheet(); toast('تم إرسال البلاغ، شكرًا لك');
        } catch (e) { closeSheet(); toast('تعذّر إرسال البلاغ'); }
      });
    }));
  };

  const duaCompose = () => {
    openSheet('اكتب دعاءك',
      '<label class="field"><span>الدعاء</span><textarea id="dua-txt" rows="5" maxlength="280" placeholder="اللهم ..."></textarea></label>' +
      '<label class="field"><span>اسمك (اختياري)</span><input id="dua-name" type="text" maxlength="24" placeholder="زائر"></label>' +
      '<div class="note">لا تكتب رقم هاتفك أو عنوانك. الدعاء يظهر لكل المستخدمين.</div>' +
      '<div class="bar" style="margin-top:12px"><button class="btn" id="dua-cancel">إلغاء</button><button class="btn primary" id="dua-send">انشر</button></div>');
    document.getElementById('dua-cancel').addEventListener('click', closeSheet);
    document.getElementById('dua-send').addEventListener('click', async () => {
      const body = (document.getElementById('dua-txt').value || '').trim();
      const name = (document.getElementById('dua-name').value || '').trim();
      if (body.length < 3) { toast('اكتب دعاءً أولًا'); return; }
      const btn = document.getElementById('dua-send');
      btn.disabled = true;
      try {
        const res = await fetch(DUA_API + '/rest/v1/duas', {
          method: 'POST', headers: duaHeaders({ Prefer: 'return=representation' }),
          body: JSON.stringify({ body: body, display_name: name || null, device_id: dev }),
        });
        if (!res.ok) {
          let msg = '';
          try { msg = ((await res.json()) || {}).message || ''; } catch (e2) {}
          throw new Error(msg === 'rate_limited' ? 'rate' : 'http ' + res.status);
        }
        const row = (await res.json())[0];
        if (row) duas.unshift(row);
        closeSheet();
        render();
        toast('نُشر دعاؤك، تقبّل الله');
      } catch (e) {
        btn.disabled = false;
        toast(e && e.message === 'rate'
          ? 'نشرت أدعية كثيرة الآن، جرّب بعد قليل'
          : 'تعذّر النشر، تحقّق من الاتصال');
      }
    });
  };

  render();
}





/* ---------- السيرة والصحابة ---------- */
let siraCache = null;
async function loadSira() {
  if (siraCache) return siraCache;
  const res = await fetch('sira.json');
  if (!res.ok) throw new Error('http ' + res.status);
  siraCache = await res.json();
  return siraCache;
}
async function viewSira() {
  if (!siraCache) {
    view.innerHTML = '<div class="section-head"><h2>السيرة والصحابة</h2><p>من «سيرة ابن هشام» و«البداية والنهاية»</p></div>' +
      '<div class="reader-card center"><b>جارٍ التحميل…</b><div class="note" style="margin-top:6px">أول مرة فقط، وبعدها يبقى على جهازك.</div></div>';
    try { await loadSira(); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل السيرة</h3><p>تحقّق من الاتصال ثم أعد المحاولة.</p><div class="bar" style="margin-top:12px"><button class="btn primary" id="sr-retry">إعادة المحاولة</button><a class="btn" href="#/home">رجوع</a></div></div>';
      const r = document.getElementById('sr-retry');
      if (r) r.addEventListener('click', () => viewSira());
      return;
    }
  }
  const d = siraCache;
  const groups = (d.books || []).map((b) => ({ b: b, items: d.items.filter((x) => x.book === b.title) })).filter((g) => g.items.length);
  view.innerHTML =
    '<div class="section-head"><h2>السيرة والصحابة</h2><p>' + ar(d.items.length) + ' بابًا في ' + (groups.length === 2 ? 'كتابين' : ar(groups.length) + ' كتب') + '</p></div>' +
    '<div class="note" style="margin:0 0 12px">' + esc(d.note || '') + '</div>' +
    groups.map((g) =>
      '<div class="dua-sub">' + esc(g.b.title) + ' · ' + ar(g.items.length) + ' بابًا</div>' +
      '<div class="list">' + g.items.map((it) =>
        '<a class="item" href="#/sira/' + it.id + '"><span class="hd-cnt">' + ar(it.id) + '</span>' +
        '<span style="flex:1"><b style="display:block;font-size:.9rem">' + esc(it.title) + '</b>' +
        '<span class="meta">' + ar(it.paras.length) + ' فقرة · ' + esc(it.vol || '') + '</span></span></a>').join('') + '</div>').join('') +
    '<div class="note" style="margin:16px 0 8px">المصدران في الملكية العامة، والنص منقول كما هو عن ويكي مصدر. الفقرة المعلَّمة بإطار متقطّع فيها ذكر ضعف أو إسرائيلية بكلام المصدر نفسه.</div>';
}
async function viewSiraItem(id) {
  if (!siraCache) {
    view.innerHTML = '<div class="reader-card center"><b>جارٍ التحميل…</b></div>';
    try { await loadSira(); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل السيرة</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/sira">رجوع</a></div></div>';
      return;
    }
  }
  const d = siraCache;
  const same = d.items.filter((x) => x.book === d.items.find((y) => y.id === id)?.book);
  const i = same.findIndex((x) => x.id === id);
  if (i < 0) { view.innerHTML = '<div class="card"><h3>الباب غير موجود</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/sira">كل الأبواب</a></div></div>'; return; }
  const it = same[i];
  const prev = same[i - 1], next = same[i + 1];
  view.innerHTML =
    '<div class="section-head"><h2>' + esc(it.title) + '</h2><p>' + esc(it.book) + ' · ' + esc(it.vol || '') + '</p></div>' +
    '<div class="reader-card">' + it.paras.map((p) =>
      '<div class="story-p' + (p.w ? ' story-warn' : '') + '">' + esc(p.t) + '</div>').join('') + '</div>' +
    '<div class="bar" style="margin-top:12px">' +
      (prev ? '<a class="btn" href="#/sira/' + prev.id + '">السابق</a>' : '') +
      '<a class="btn" href="#/sira">كل الأبواب</a>' +
      (next ? '<a class="btn" href="#/sira/' + next.id + '">التالي</a>' : '') +
    '</div>' +
    '<div class="note" style="margin:16px 0 8px">النص منقول كما هو من «' + esc(it.book) + '» عن ويكي مصدر. الفقرة المعلَّمة فيها تنبيه من المصدر نفسه على ضعف أو إسرائيلية، فخُذها بحذر.</div>';
}

/* ---------- قصص الأنبياء ---------- */
let storiesCache = null;
async function loadStories() {
  if (storiesCache) return storiesCache;
  const res = await fetch('stories.json');
  if (!res.ok) throw new Error('http ' + res.status);
  storiesCache = await res.json();
  return storiesCache;
}
async function viewStories() {
  if (!storiesCache) {
    view.innerHTML = '<div class="section-head"><h2>قصص الأنبياء</h2><p>من كتاب «قصص الأنبياء» لابن كثير</p></div>' +
      '<div class="reader-card center"><b>جارٍ التحميل…</b><div class="note" style="margin-top:6px">أول مرة فقط، وبعدها يبقى على جهازك.</div></div>';
    try { await loadStories(); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل القصص</h3><p>تحقّق من الاتصال ثم أعد المحاولة.</p><div class="bar" style="margin-top:12px"><button class="btn primary" id="st-retry">إعادة المحاولة</button><a class="btn" href="#/home">رجوع</a></div></div>';
      const r = document.getElementById('st-retry');
      if (r) r.addEventListener('click', () => viewStories());
      return;
    }
  }
  const d = storiesCache;
  view.innerHTML =
    '<div class="section-head"><h2>قصص الأنبياء</h2><p>' + esc(d.book) + ' · ' + ar(d.stories.length) + ' بابًا</p></div>' +
    '<div class="note" style="margin:0 0 12px">' + esc(d.note) + '</div>' +
    '<div class="list">' + d.stories.map((s) =>
      '<a class="item" href="#/stories/' + s.id + '"><span class="hd-cnt">' + ar(s.id) + '</span>' +
      '<span style="flex:1"><b style="display:block;font-size:.9rem">' + esc(s.title) + '</b><span class="meta">' + ar(s.paras.length) + ' فقرة · الجزء ' + ar(s.vol) + '</span></span></a>').join('') + '</div>' +
    '<div class="note" style="margin:16px 0 8px">المصدر: «قصص الأنبياء» لابن كثير (الملكية العامة) عن ويكي مصدر. النص منقول كما هو، وكل فقرة عليها تنبيه معناها أن المصدر نفسه ذكر فيها ضعفًا أو إسرائيلية.</div>';
}
async function viewStory(id) {
  if (!storiesCache) {
    view.innerHTML = '<div class="reader-card center"><b>جارٍ التحميل…</b></div>';
    try { await loadStories(); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل القصص</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/stories">رجوع</a></div></div>';
      return;
    }
  }
  const d = storiesCache;
  const i = d.stories.findIndex((x) => x.id === id);
  if (i < 0) { view.innerHTML = '<div class="card"><h3>الباب غير موجود</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/stories">كل القصص</a></div></div>'; return; }
  const s = d.stories[i];
  const prev = d.stories[i - 1], next = d.stories[i + 1];
  view.innerHTML =
    '<div class="section-head"><h2>' + esc(s.title) + '</h2><p>' + esc(d.book) + ' · الجزء ' + ar(s.vol) + '</p></div>' +
    '<div class="reader-card">' + s.paras.map((p) =>
      '<div class="story-p' + (p.w ? ' story-warn' : '') + '">' + esc(p.t) + '</div>').join('') + '</div>' +
    '<div class="bar" style="margin-top:12px">' +
      (prev ? '<a class="btn" href="#/stories/' + prev.id + '">السابق</a>' : '') +
      '<a class="btn" href="#/stories">كل القصص</a>' +
      (next ? '<a class="btn" href="#/stories/' + next.id + '">التالي</a>' : '') +
    '</div>' +
    '<div class="note" style="margin:16px 0 8px">النص منقول كما هو من «قصص الأنبياء» لابن كثير عن ويكي مصدر. الفقرة المعلَّمة بإطار متقطّع فيها ذكر ضعف أو إسرائيلية بكلام المصدر نفسه، فخُذها بحذر ولا تنسبها إلى النبي ﷺ.</div>';
}

/* ---------- أسماء الله الحسنى ---------- */
let asmaaCache = null;
async function loadAsmaa() {
  if (asmaaCache) return asmaaCache;
  const res = await fetch('asmaa.json');
  if (!res.ok) throw new Error('http ' + res.status);
  asmaaCache = await res.json();
  return asmaaCache;
}
async function viewAsmaa() {
  if (!asmaaCache) {
    view.innerHTML = '<div class="section-head"><h2>أسماء الله الحسنى</h2><p>٩٩ اسمًا بمعانيها</p></div>' +
      '<div class="reader-card center"><b>جارٍ التحميل…</b><div class="note" style="margin-top:6px">أول مرة فقط.</div></div>';
    try { await loadAsmaa(); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل الأسماء</h3><p>تحقّق من الاتصال ثم أعد المحاولة.</p><div class="bar" style="margin-top:12px"><button class="btn primary" id="asm-retry">إعادة المحاولة</button></div></div>';
      const r = document.getElementById('asm-retry');
      if (r) r.addEventListener('click', () => viewAsmaa());
      return;
    }
  }
  const d = asmaaCache;
  view.innerHTML =
    '<div class="section-head"><h2>أسماء الله الحسنى</h2><p>' + ar(d.names.length) + ' اسمًا · اضغط الاسم لمعناه وشرحه</p></div>' +
    '<div class="list">' + d.names.map((x) =>
      '<a class="item" href="#/asmaa/' + x.n + '"><span class="hd-cnt">' + ar(x.n) + '</span>' +
      '<span style="flex:1"><b class="asm-name">' + esc(x.name) + '</b><span class="meta">' + esc(x.m.length > 60 ? x.m.slice(0, 60) + '…' : x.m) + '</span></span></a>').join('') + '</div>' +
    '<div class="note" style="margin:16px 0 8px">الأسماء ومعانيها وشرحها منقولة كما هي من مصدر مفتوح (رخصة MIT)، دون تأليف من التطبيق.</div>';
}
async function viewAsmaDetail(n) {
  if (!asmaaCache) {
    view.innerHTML = '<div class="reader-card center"><b>جارٍ التحميل…</b></div>';
    try { await loadAsmaa(); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل الأسماء</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/asmaa">رجوع</a></div></div>';
      return;
    }
  }
  const d = asmaaCache;
  const i = d.names.findIndex((x) => x.n === n);
  if (i < 0) { view.innerHTML = '<div class="card"><h3>الاسم غير موجود</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/asmaa">كل الأسماء</a></div></div>'; return; }
  const x = d.names[i];
  const prev = d.names[i - 1], next = d.names[i + 1];
  view.innerHTML =
    '<div class="section-head"><h2>' + esc(x.name) + '</h2><p>الاسم ' + ar(x.n) + ' من ' + ar(d.names.length) + '</p></div>' +
    '<div class="reader-card"><div class="asm-big">' + esc(x.name) + '</div>' +
      '<div class="asm-meaning">' + esc(x.m) + '</div>' +
      '<div class="asm-expl">' + esc(x.e) + '</div>' +
      '<div class="bar" style="margin:12px 0 0"><button class="btn" id="asm-copy">نسخ</button><button class="btn" id="asm-share">مشاركة</button></div>' +
    '</div>' +
    '<div class="bar" style="margin-top:12px">' +
      (prev ? '<a class="btn" href="#/asmaa/' + prev.n + '">السابق</a>' : '') +
      '<a class="btn" href="#/asmaa">كل الأسماء</a>' +
      (next ? '<a class="btn" href="#/asmaa/' + next.n + '">التالي</a>' : '') +
    '</div>';
  const txt = () => x.name + '\n' + x.m + '\n\n' + x.e;
  const cb = document.getElementById('asm-copy');
  if (cb) cb.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(txt()); toast('نُسخ الاسم وشرحه'); } catch (e) { toast('تعذّر النسخ'); }
  });
  const sb = document.getElementById('asm-share');
  if (sb) sb.addEventListener('click', async () => {
    if (navigator.share) { try { await navigator.share({ text: txt() + '\n— الحليم' }); return; } catch (e) {} }
    try { await navigator.clipboard.writeText(txt() + '\n— الحليم'); toast('نُسخ للمشاركة'); } catch (e) { toast('تعذّر النسخ'); }
  });
}

/* ---------- الحديث ---------- */
const HADITH_BOOKS = {
  nawawi: { t: 'الأربعين النووية', d: '٤٢ حديثًا · نصّها كامل مع تخريج الإمام', f: 'hadith-nawawi.json',
    src: 'النص منقول كما هو من «الأربعين النووية» للإمام يحيى بن شرف النووي، وتخريج الإمام مذكور داخل نص الحديث.' },
  bukhari: { t: 'صحيح البخاري', d: 'أبواب مختارة · ١٨ بابًا', f: 'hadith-bukhari.json',
    src: 'النص منقول كما هو من صحيح البخاري، ورقم الحديث هو رقم المصدر. الكتاب صحيح كله، فلا تُذكر درجة لكل حديث.' },
  muslim: { t: 'صحيح مسلم', d: 'أبواب مختارة · ١١ بابًا', f: 'hadith-muslim.json',
    src: 'النص منقول كما هو من صحيح مسلم، ورقم الحديث هو رقم المصدر. الكتاب صحيح كله، فلا تُذكر درجة لكل حديث.' },
};
const hadithCache = {};
async function loadHadith(key) {
  if (hadithCache[key]) return hadithCache[key];
  const res = await fetch(HADITH_BOOKS[key].f);
  if (!res.ok) throw new Error('http ' + res.status);
  hadithCache[key] = await res.json();
  return hadithCache[key];
}
function hadithLoading(b) {
  return '<div class="section-head"><h2>' + esc(b.t) + '</h2><p>' + esc(b.d) + '</p></div>' +
    '<div class="reader-card center"><b>جارٍ تحميل الكتاب…</b><div class="note" style="margin-top:6px">أول مرة فقط، وبعدها يبقى على جهازك.</div></div>';
}
async function viewHadithBooks() {
  view.innerHTML =
    '<div class="section-head"><h2>الحديث</h2><p>نص الحديث كاملًا مع رقمه واسم بابه</p></div>' +
    '<div class="list">' + Object.keys(HADITH_BOOKS).map((k) => {
      const b = HADITH_BOOKS[k];
      return '<a class="item" href="#/hadith/' + k + '"><span class="icon-circle ic-orange" style="width:40px;height:40px;margin:0">' + icon('book') + '</span>' +
        '<span style="flex:1"><b style="display:block;font-size:.9rem">' + esc(b.t) + '</b><span class="meta">' + esc(b.d) + '</span></span></a>';
    }).join('') + '</div>' +
    '<div class="note" style="margin:16px 0 8px">النصوص منقولة كما هي من مصدر مفتوح، بدون تعديل ولا اختصار، وكل حديث يظهر برقمه في المصدر واسم بابه. لا يكتب التطبيق نصًّا دينيًا من عنده.</div>';
}
async function viewHadithBook(key) {
  const b = HADITH_BOOKS[key];
  if (!b) { view.innerHTML = '<div class="card"><h3>كتاب غير معروف</h3><div class="bar" style="margin-top:12px"><a class="btn primary" href="#/hadith">كل الكتب</a></div></div>'; return; }
  if (!hadithCache[key]) {
    view.innerHTML = hadithLoading(b);
    try { await loadHadith(key); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل الكتاب</h3><p>تحقّق من الاتصال ثم أعد المحاولة.</p><div class="bar" style="margin-top:12px"><button class="btn primary" id="hd-retry">إعادة المحاولة</button><a class="btn" href="#/hadith">رجوع</a></div></div>';
      const r = document.getElementById('hd-retry');
      if (r) r.addEventListener('click', () => viewHadithBook(key));
      return;
    }
  }
  const d = hadithCache[key];
  if (d.sections.length === 1) { await viewHadithChapter(key, d.sections[0].n); return; }
  view.innerHTML =
    '<div class="section-head"><h2>' + esc(b.t) + '</h2><p>' + ar(d.hadiths.length) + ' حديثًا في ' + ar(d.sections.length) + ' بابًا</p></div>' +
    '<div class="list">' + d.sections.map((s) =>
      '<a class="item" href="#/hadith/' + key + '/' + s.n + '"><span class="hd-cnt">' + ar(s.c) + '</span>' +
      '<span style="flex:1"><b style="display:block;font-size:.9rem">' + esc(s.ar) + '</b><span class="meta">' + ar(s.c) + ' حديثًا</span></span></a>').join('') + '</div>' +
    '<div class="note" style="margin:16px 0 8px">' + esc(b.src) + '</div>';
}
async function viewHadithChapter(key, n) {
  const b = HADITH_BOOKS[key];
  if (!b) { view.innerHTML = '<div class="card"><h3>كتاب غير معروف</h3></div>'; return; }
  if (!hadithCache[key]) {
    view.innerHTML = hadithLoading(b);
    try { await loadHadith(key); } catch (e) {
      view.innerHTML = '<div class="card"><h3>تعذّر تحميل الكتاب</h3><div class="bar" style="margin-top:12px"><button class="btn primary" id="hd-retry2">إعادة المحاولة</button><a class="btn" href="#/hadith">رجوع</a></div></div>';
      const r = document.getElementById('hd-retry2');
      if (r) r.addEventListener('click', () => viewHadithChapter(key, n));
      return;
    }
  }
  const d = hadithCache[key];
  const sec = d.sections.find((x) => x.n === n) || { ar: 'باب', c: 0 };
  const items = d.hadiths.filter((h) => (h.b === undefined ? n === d.sections[0].n : h.b === n));
  const PER = 12;
  let shown = 0;
  const cardOf = (h) =>
    '<div class="reader-card hd-card" data-n="' + h.n + '"><div class="hd-num">حديث ' + ar(h.n) + '</div>' +
    '<div class="dhikr-text hd-text">' + esc(h.t) + '</div>' +
    '<div class="bar" style="margin:10px 0 0"><button class="btn" data-copy="' + h.n + '">نسخ</button><button class="btn" data-share="' + h.n + '">مشاركة</button></div></div>';

  view.innerHTML =
    '<div class="section-head"><h2>' + esc(sec.ar) + '</h2><p>' + esc(b.t) + ' · ' + ar(items.length) + ' حديثًا</p></div>' +
    (items.length ? '<div id="hd-list"></div><div id="hd-more-wrap" class="bar" style="justify-content:center"></div>'
      : '<div class="reader-card center"><b>لا أحاديث في هذا الباب</b></div>') +
    '<div class="note" style="margin:16px 0 8px">' + esc(b.src) + '</div>';

  const listEl = document.getElementById('hd-list');
  const moreWrap = document.getElementById('hd-more-wrap');
  const showMore = () => {
    const next = items.slice(shown, shown + PER);
    shown += next.length;
    listEl.insertAdjacentHTML('beforeend', next.map(cardOf).join(''));
    moreWrap.innerHTML = shown < items.length
      ? '<button class="btn" id="hd-more">عرض المزيد (' + ar(items.length - shown) + ')</button>' : '';
    const mb = document.getElementById('hd-more');
    if (mb) mb.addEventListener('click', showMore);
  };
  if (items.length) showMore();

  listEl.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-copy], [data-share]');
    if (!btn) return;
    const id = parseInt(btn.dataset.copy || btn.dataset.share, 10);
    const h = items.find((x) => x.n === id);
    if (!h) return;
    const txt = h.t + '\n\n' + b.t + ' · حديث ' + h.n;
    if (btn.dataset.share && navigator.share) {
      try { await navigator.share({ text: txt + '\n— الحليم' }); return; } catch (e) {}
    }
    try { await navigator.clipboard.writeText(txt); toast(btn.dataset.share ? 'نُسخ الحديث للمشاركة' : 'نُسخ الحديث'); }
    catch (e) { toast('تعذّر النسخ'); }
  });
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

/* ---------- التسميع ---------- */
let tasmi = null;
let tasmiRec = null;
let tasmiRestart = false;

const TM_SR = () => (window.SpeechRecognition || window.webkitSpeechRecognition || null);

function tmWords(t) { return String(t).split(/\s+/).filter(Boolean); }

function tmAlign(expected, spoken) {
  const marks = new Array(expected.length).fill(0);
  let i = 0;
  for (const w of spoken) {
    if (i >= expected.length) break;
    const nw = norm(w);
    if (!nw) continue;
    if (nw === norm(expected[i])) { marks[i] = 1; i++; continue; }
    if (i + 1 < expected.length && nw === norm(expected[i + 1])) { marks[i] = 2; i += 2; continue; }
    if (i + 2 < expected.length && nw === norm(expected[i + 2])) { marks[i] = 2; marks[i + 1] = 2; i += 3; continue; }
  }
  return marks;
}

function tmPaint() {
  if (!tasmi) return;
  const ayah = tasmi.surah.ayahs[tasmi.ayah];
  const words = tmWords(ayah.t);
  const box = document.getElementById('tm-words');
  if (!box) return;
  let cur = -1;
  for (let i = 0; i < words.length; i++) if (tasmi.marks[i] !== 1) { cur = i; break; }
  box.innerHTML = words.map((w, i) => {
    const m = tasmi.marks[i];
    const cls = m === 1 ? ' ok' : m === 2 ? ' bad' : (i === cur ? ' cur' : '');
    return '<span class="tw' + cls + '">' + esc(w) + '</span>';
  }).join(' ');
  const ok = tasmi.marks.filter((m) => m === 1).length;
  const bad = tasmi.marks.filter((m) => m === 2).length;
  const pct = words.length ? Math.round((ok / words.length) * 100) : 0;
  const bar = document.getElementById('tm-bar');
  if (bar) bar.style.width = pct + '%';
  const stat = document.getElementById('tm-stat');
  if (stat) stat.textContent = ar(ok) + ' / ' + ar(words.length) + (bad ? ' · ' + ar(bad) + ' خطأ' : '');
  const pos = document.getElementById('tm-pos');
  if (pos) pos.textContent = 'آية ' + ar(tasmi.ayah + 1) + ' من ' + ar(tasmi.surah.ayahs.length) + ' · الصفحة ' + ar(ayah.p || 1);
  if (ok === words.length && words.length > 0) {
    if (tasmi.ayah < tasmi.surah.ayahs.length - 1) {
      setTimeout(() => { if (!tasmi) return; tasmi.ayah++; tasmi.marks = []; tmPaint(); }, 700);
    } else if (!tasmi.done) {
      tasmi.done = true;
      toast('أتممت السورة، تقبّل الله');
    }
  }
}

function tmApply(text) {
  if (!tasmi) return;
  const words = tmWords(tasmi.surah.ayahs[tasmi.ayah].t);
  tasmi.marks = tmAlign(words, norm(text).split(' ').filter(Boolean));
  tmPaint();
}

function tmStopRec() {
  if (tasmiRec) { tasmiRestart = false; try { tasmiRec.stop(); } catch (e) {} tasmiRec = null; }
}

function tmStartRec() {
  const SR = TM_SR();
  if (!SR) return false;
  tmStopRec();
  tasmiRec = new SR();
  tasmiRec.lang = 'ar-SA';
  tasmiRec.continuous = true;
  tasmiRec.interimResults = true;
  tasmiRec.maxAlternatives = 1;
  let buffer = '';
  tasmiRec.onresult = (ev) => {
    let txt = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) txt += ev.results[i][0].transcript + ' ';
    if (txt.trim()) buffer = txt;
    tmApply(buffer);
  };
  tasmiRec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      tasmiRestart = false;
      toast('لم يُسمح باستخدام الميكروفون');
      const btn = document.getElementById('tm-mic');
      if (btn) btn.classList.remove('on');
    } else if (e.error === 'no-speech') {
      // نتجاهل الصمت ونكمل
    } else if (e.error === 'network') {
      toast('تعذّر الاتصال بخدمة التعرف على الصوت');
    }
  };
  tasmiRec.onend = () => {
    if (tasmiRestart && tasmi && tasmi.listening) { try { tasmiRec.start(); } catch (e) {} }
  };
  try { tasmiRec.start(); } catch (e) { return false; }
  tasmiRestart = true;
  tasmi.listening = true;
  return true;
}

async function viewTasmi(n) {
  const q = await loadQuran();
  if (!n) {
    view.innerHTML =
      '<div class="dh-head"><a class="dh-back" href="#/home" aria-label="رجوع">→</a><h1 class="dh-title">التسميع</h1><span class="dh-ab" aria-hidden="true">أب</span></div>' +
      '<div class="reader-card" style="margin-bottom:14px"><div class="tm-intro">سمّع حفظك من أي سورة، ويتابع التطبيق تلاوتك بالصوت ويشير إلى موضع الخطأ.</div>' +
      '<div class="note" style="margin-top:8px">' + (TM_SR() ? 'الميكروفون مدعوم على جهازك — اسمح بالوصول عند البدء.' : 'متصفحك لا يدعم التعرف على الصوت؛ يمكنك استخدام وضع المتابعة اليدوي داخل الجلسة.') + '</div></div>' +
      '<div class="section-head"><h2>اختر السورة</h2><p>' + ar(114) + ' سورة</p></div>' +
      '<div class="list">' + q.surahs.map((s) => '<a class="item" href="#/tasmi/' + s.n + '"><span class="num">' + ar(s.n) + '</span><span style="flex:1"><b style="display:block">' + esc(s.name) + '</b><span class="meta">' + ar(s.count) + ' آية</span></span><span style="color:var(--ink-2)">‹</span></a>').join('') + '</div>';
    return;
  }
  const surah = q.surahs.find((s) => s.n === Number(n));
  if (!surah) { view.innerHTML = '<div class="card"><h3>السورة غير موجودة</h3><a class="btn primary" href="#/tasmi">اختر سورة</a></div>'; return; }
  tasmi = { surah, ayah: 0, marks: [], listening: false, done: false, manual: false };
  const ayah = surah.ayahs[0];
  view.innerHTML =
    '<div class="dh-head"><a class="dh-back" href="#/tasmi" aria-label="رجوع">→</a>' +
      '<div style="flex:1;text-align:center"><h1 class="dh-title" style="font-size:1.35rem">' + esc(surah.name) + '</h1>' +
      '<div class="tm-pos" id="tm-pos">آية ١ من ' + ar(surah.ayahs.length) + ' · الصفحة ' + ar(ayah.p || 1) + '</div></div>' +
      '<span class="dh-ab" aria-hidden="true">أب</span></div>' +
    '<div class="tm-progress"><span id="tm-bar" style="width:0%"></span></div>' +
    '<div class="tm-hear">نسمعك <span id="tm-stat">٠ / ٠</span></div>' +
    '<div class="tm-frame"><span class="tm-frame-name">سُورَةُ ' + esc(surah.name) + '</span></div>' +
    (surah.n !== 1 && surah.n !== 9 ? '<div class="tm-basmala">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</div>' : '') +
    '<div class="tm-words" id="tm-words"></div>' +
    '<div class="tm-bottom">' +
      '<button class="tm-eye" id="tm-eye" aria-label="إخفاء النص"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/></svg></button>' +
      '<button class="tm-mic" id="tm-mic"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg></button>' +
      '<button class="tm-end" id="tm-end">إنهاء</button></div>';

  tmPaint();
  const mic = document.getElementById('tm-mic');
  mic.addEventListener('click', () => {
    if (tasmi.listening) {
      tasmi.listening = false; tasmiRestart = false; tmStopRec(); mic.classList.remove('on');
      toast('توقف الاستماع');
      return;
    }
    if (!TM_SR()) {
      tasmi.manual = true;
      openSheet('وضع المتابعة اليدوي', '<div class="note">متصفحك لا يدعم التعرف على الصوت. اقرأ الآية بنفسك ثم اضغط «أتممت» للانتقال إلى الآية التالية.</div>' +
        '<div class="bar" style="margin-top:14px"><button class="btn primary" id="tm-next-manual">أتممت — الآية التالية</button></div>');
      const b = document.getElementById('tm-next-manual');
      if (b) b.addEventListener('click', () => { closeSheet(); tmManualNext(); });
      return;
    }
    const started = tmStartRec();
    mic.classList.toggle('on', started);
    if (!started) toast('تعذّر بدء الاستماع');
  });
  document.getElementById('tm-eye').addEventListener('click', () => {
    const box = document.getElementById('tm-words');
    box.classList.toggle('hidden-words');
    document.getElementById('tm-eye').classList.toggle('on', box.classList.contains('hidden-words'));
  });
  document.getElementById('tm-end').addEventListener('click', () => {
    tasmi.listening = false; tasmiRestart = false; tmStopRec();
    const ayahNo = tasmi.ayah + 1;
    openSheet('نتيجة التسميع', '<div class="sheet-note">' + esc(surah.name) + ' — توقفت عند الآية ' + ar(ayahNo) + ' من ' + ar(surah.ayahs.length) + '</div>' +
      '<div class="bar" style="margin-top:14px"><a class="btn primary" href="#/tasmi">سورة أخرى</a><a class="btn" href="#/surah/' + surah.n + '">اقرأ السورة</a></div>');
  });
  runCleanup(() => { tasmi = null; tasmiRestart = false; tmStopRec(); });
}

function tmManualNext() {
  if (!tasmi) return;
  if (tasmi.ayah < tasmi.surah.ayahs.length - 1) { tasmi.ayah++; tasmi.marks = []; tmPaint(); }
  else toast('أتممت السورة');
}

/* ---------- دليل الاستخدام ---------- */
const GUIDE_ITEMS = [
  { id: 'read', title: 'القراءة والتنقل', desc: 'تقليب الصفحات، إخفاء الأدوات، وحفظ موضعك دائمًا.',
    ic: 'book',
    steps: ['اسحب يمينًا أو يسارًا لتقليب الصفحات، ويتم حفظ آخر صفحة قرأتها تلقائيًا.',
            'اضغط على منتصف الصفحة (خارج الآيات) لإخفاء شريط الأدوات والتبويبات، وكرّر الضغط لإظهارها.',
            'استخدم شريط أعلى الصفحة للتنقل بين الأجزاء والسور أو فتح فهرس السور.',
            'أيقونة العلامة في الشريط تحفظ الصفحة في المحفوظات، وتفتحها لاحقًا من المكتبة.'] },
  { id: 'ayah', title: 'خيارات الآية', desc: 'علامة مرجعية، ملاحظة، مشاركة كصورة، أو الاستماع من أي آية.',
    ic: 'bookmark',
    steps: ['اضغط على أي آية داخل صفحة المصحف لتفتح خياراتها.',
            'اختر «إضافة إلى المحفوظات» لحفظ الآية، أو «تعيين موضع القراءة» للعودة إليها.',
            'اضغط «ملاحظة» لتكتب ملاحظتك على الآية، وستُحفظ معها وتظهر عند فتحها.',
            'شارك الآية كصورة جاهزة، أو اضغط «استماع للآية» لتسمعها من موضعها مباشرة.'] },
  { id: 'index', title: 'الفهرس والانتقال', desc: 'انتقل إلى أي سورة أو جزء أو صفحة أو علامة بضغطتين.',
    ic: 'list',
    steps: ['من أعلى صفحة المصحف افتح الفهرس.', 'اختر السورة أو الجزء أو رقم الصفحة.', 'ارجع إلى علامتك المرجعية بضغطة واحدة.'] },
  { id: 'search', title: 'البحث', desc: 'ابحث عن أي كلمة أو عبارة في القرآن وانتقل إليها.',
    ic: 'search',
    steps: ['اضغط على شريط البحث في الرئيسية أو في المصحف.', 'اكتب كلمة أو جزءًا من آية.', 'اضغط على النتيجة لتفتح الصفحة عند الآية مباشرة.'] },
  { id: 'listen', title: 'الاستماع وقوائم التشغيل', desc: 'تلاوات قرّائك المفضلين، وتعمل في الخلفية.',
    ic: 'headphones',
    steps: ['افتح «الاستماع» من شريط التبويبات.', 'اختر القارئ والسورة، أو أضف سورًا إلى قائمة التشغيل.', 'المشغل المصغّر يظل ظاهرًا أثناء تنقلك، ويستمر الصوت في الخلفية.'] },
  { id: 'tafsir', title: 'التفسير والكتب', desc: 'حمّل التفاسير والترجمات وكتب الحديث.',
    ic: 'books',
    steps: ['من «المكتبة» افتح «كتب التفسير».', 'اختر الكتاب ثم السورة.', 'يُحمَّل التفسير مرة واحدة ثم يُقرأ دون إنترنت.'] },
  { id: 'tools', title: 'أدوات المسلم', desc: 'أوقات الصلاة، القبلة، الأذكار، المسبحة، الزكاة، المساجد والمزيد.',
    ic: 'grid',
    steps: ['من شريط التبويبات اضغط «الأدوات».', 'اختر الأداة من مجموعاتها: القرآن، الحديث، العبادات والذكر، الصلاة والحج.', 'كل أداة تحفظ إعداداتها وتعمل دون إنترنت.'] },
  { id: 'khatma', title: 'الختمات', desc: 'أنهِ القرآن وفق خطة تناسبك.',
    ic: 'quran',
    steps: ['افتح «الختمة» من الأدوات.', 'اختر المدة (٣٠ أو ٦٠ يومًا) فيُحسب لك وردك اليومي بالصفحات.', 'علّم وردك كل يوم وتابع نسبة الإنجاز.'] },
  { id: 'tasmi', title: 'التسميع', desc: 'اقرأ بصوت مسموع وشاهد أخطاءك على الصفحة.',
    ic: 'mic',
    steps: ['افتح «التسميع» واختر السورة.', 'اسمح بالوصول إلى الميكروفون ثم ابدأ التلاوة.', 'تتحول الكلمات الصحيحة إلى الأخضر وتُعلَّم مواضع الخطأ.'] },
  { id: 'settings', title: 'الإعدادات والمظهر', desc: 'السمة، حجم الخط، اللغة، النسخ الاحتياطي والمزامنة.',
    ic: 'gear',
    steps: ['اضغط أيقونة الإعدادات في الأعلى.', 'غيّر السمة أو حجم الخط أو اللون، وتُحفظ فورًا.', 'استخدم النسخ الاحتياطي والاستعادة لنقل بياناتك.'] },
];

const GUIDE_ICONS = {
  book: '<path d="M12 6.6C10.3 5.2 8.4 4.6 5.4 4.6v13.2c3 0 4.9.6 6.6 2 1.7-1.4 3.6-2 6.6-2V4.6c-3 0-4.9.6-6.6 2z"/><path d="M12 6.6v13.2"/>',
  bookmark: '<path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.2L5.5 20V5a1 1 0 0 1 1-1z"/>',
  list: '<path d="M4 6.5h16M4 12h16M4 17.5h10"/><circle cx="2.6" cy="6.5" r=".8" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  headphones: '<path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3"/><rect x="2.8" y="14" width="4" height="6" rx="2"/><rect x="17.2" y="14" width="4" height="6" rx="2"/>',
  books: '<path d="M4 5.2A1.7 1.7 0 0 1 5.7 3.5H9v16H5.7A1.7 1.7 0 0 1 4 17.8z"/><path d="M11 3.5h3.3A1.7 1.7 0 0 1 16 5.2v12.6a1.7 1.7 0 0 1-1.7 1.7H11z"/><path d="M18 5.6l2.4.6-2.2 11.4"/>',
  grid: '<rect x="3.6" y="3.6" width="7" height="7" rx="2"/><rect x="13.4" y="3.6" width="7" height="7" rx="2"/><rect x="3.6" y="13.4" width="7" height="7" rx="2"/><rect x="13.4" y="13.4" width="7" height="7" rx="2"/>',
  quran: '<path d="M5 4.5h6v15H5z"/><path d="M13 4.5h6v15h-6z"/><path d="M11 7.5h2M11 11h2M11 14.5h2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.3 15.1a1.6 1.6 0 0 0 .32 1.76l.05.05a2 2 0 1 1-2.82 2.82l-.05-.05a1.6 1.6 0 0 0-1.76-.32 1.6 1.6 0 0 0-.95 1.47V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1.04-1.47 1.6 1.6 0 0 0-1.76.32l-.05.05a2 2 0 1 1-2.82-2.82l.05-.05a1.6 1.6 0 0 0 .32-1.76 1.6 1.6 0 0 0-1.47-.95H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.47-1.04 1.6 1.6 0 0 0-.32-1.76l-.05-.05a2 2 0 1 1 2.82-2.82l.05.05a1.6 1.6 0 0 0 1.76.32H9a1.6 1.6 0 0 0 .95-1.47V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 .95 1.47 1.6 1.6 0 0 0 1.76-.32l.05-.05a2 2 0 1 1 2.82 2.82l-.05.05a1.6 1.6 0 0 0-.32 1.76V9a1.6 1.6 0 0 0 1.47.95H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.6 1.15z"/>',
};

function guideMock(id) {
  if (id === 'read') {
    return '<div class="gmock"><div class="gmock-bar"><span>☰</span><span class="gmock-search">بحث</span><span>⚙</span></div>' +
      '<div class="gmock-lines"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="gmock-arrows"><span>›</span><span>‹</span></div></div>';
  }
  if (id === 'ayah') {
    return '<div class="gmock"><div class="gmock-verse">﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾</div>' +
      '<div class="gmock-actions"><span>علامة</span><span>ملاحظة</span><span>صورة</span><span>استماع</span></div></div>';
  }
  if (id === 'tools') {
    return '<div class="gmock gmock-grid"><i></i><i></i><i></i><i></i><i></i><i></i></div>';
  }
  return '<div class="gmock"><div class="gmock-lines"><i></i><i></i><i></i></div></div>';
}

function guideHTML() {
  return '<div class="dh-head"><a class="dh-back" href="#/settings" aria-label="رجوع">→</a>' +
    '<h1 class="dh-title">دليل استخدام المصحف</h1><span class="dh-ab" aria-hidden="true">أب</span></div>' +
    '<div class="gd-hero"><div class="gd-hero-logo"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.6C10.3 5.2 8.4 4.6 5.4 4.6v13.2c3 0 4.9.6 6.6 2 1.7-1.4 3.6-2 6.6-2V4.6c-3 0-4.9.6-6.6 2z"/><path d="M12 6.6v13.2"/></svg></div>' +
      '<div class="gd-hero-t">الجولة التفاعلية</div>' +
      '<div class="gd-hero-d">دعنا نأخذك في جولة سريعة داخل التطبيق. سنبرز لك كل ميزة ونوضح لك بالضبط أين تضغط.</div>' +
      '<button class="gd-hero-btn" id="gd-tour"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg> ابدأ الدليل التفاعلي</button></div>' +
    '<div class="section-head"><h2>تعرّف على كل الميزات</h2><p>اضغط على أي بطاقة لترى شرحها مع معاينة للشاشة الحقيقية.</p></div>' +
    '<div class="gd-list">' + GUIDE_ITEMS.map((g) =>
      '<div class="gd-card" data-guide="' + g.id + '"><button class="gd-head" aria-expanded="false">' +
        '<span class="gd-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (GUIDE_ICONS[g.ic] || '') + '</svg></span>' +
        '<span class="gd-txt"><b>' + esc(g.title) + '</b><span>' + esc(g.desc) + '</span></span>' +
        '<span class="gd-arrow">‹</span></button>' +
        '<div class="gd-body" hidden>' + guideMock(g.id) +
          '<ol class="gd-steps">' + g.steps.map((s) => '<li><span>' + esc(s) + '</span></li>').join('') + '</ol></div></div>').join('') + '</div>' +
    '<div class="gd-foot">ما زال لديك سؤال؟ تواصل معنا من الإعدادات ← اتصل بنا وسنساعدك.</div>';
}

async function viewGuide() {
  view.innerHTML = guideHTML();
  view.querySelectorAll('.gd-card').forEach((card) => {
    const head = card.querySelector('.gd-head');
    head.addEventListener('click', () => {
      const body = card.querySelector('.gd-body');
      const open = !body.hidden;
      body.hidden = open;
      head.setAttribute('aria-expanded', String(!open));
      card.classList.toggle('open', !open);
    });
  });
  document.getElementById('gd-tour').addEventListener('click', () => startTour());
}

/* جولة تفاعلية: تنتقل بين الشاشات وتبز العنصر المقصود */
const TOUR = [
  { route: '#/home', target: '.search', text: 'هذا شريط البحث: ابحث في المصحف والأذكار والأدوات من مكان واحد.' },
  { route: '#/home', target: '.prayer-card', text: 'بطاقة الصلاة القادمة: الوقت المتبقي، التاريخ الهجري، ومواقيت اليوم كاملة.' },
  { route: '#/home', target: '.grid2', text: 'من هنا تصل إلى كل الأدوات: المصحف، الأذكار، المواقيت، المسبحة، الزكاة والمزيد.' },
  { route: '#/quran', target: '.list', text: 'فهرس السور: اضغط أي سورة لتفتح صفحتها في المصحف.' },
  { route: '#/page/1', target: '.mushaf-top', text: 'شريط أدوات المصحف: العلامة، الجزء، الفهرس، البحث، واسم السورة.' },
  { route: '#/adhkar', target: '.list', text: 'أبواب الأذكار: حصن المسلم كاملًا مع عدّاد لكل ذكر.' },
  { route: '#/tasbih', target: '.tb-ringwrap', text: 'المسبحة: اضغط الدائرة للتسبيح، ويُحفظ عدّك لكل يوم.' },
  { route: '#/listen', target: '.view', text: 'الاستماع: تلاوات القراء، وتعمل في الخلفية أثناء تنقلك.' },
  { route: '#/settings', target: '.view', text: 'الإعدادات: المظهر وحجم الخط والصلاة والنسخ الاحتياطي.' },
];

let tourIndex = 0;

async function startTour() {
  tourIndex = 0;
  document.body.classList.add('tour-on');
  await tourStep();
}
async function tourStep() {
  const step = TOUR[tourIndex];
  const box = document.getElementById('tour-box');
  const hole = document.getElementById('tour-hole');
  if (!box || !hole) return;
  if (step.route !== location.hash) {
    location.hash = step.route;
    await new Promise((r) => setTimeout(r, 550));
  }
  await new Promise((r) => setTimeout(r, 250));
  const el = document.querySelector(step.target);
  box.hidden = false;
  box.innerHTML = '<div class="tour-count">' + ar(tourIndex + 1) + ' / ' + ar(TOUR.length) + '</div>' +
    '<div class="tour-text">' + esc(step.text) + '</div>' +
    '<div class="tour-bar"><button class="btn" id="tour-end">إنهاء</button>' +
    (tourIndex > 0 ? '<button class="btn" id="tour-prev">السابق</button>' : '') +
    '<button class="btn primary" id="tour-next">' + (tourIndex === TOUR.length - 1 ? 'تم' : 'التالي') + '</button></div>';
  if (el) {
    el.scrollIntoView({ block: 'center', behavior: 'instant' in el ? 'instant' : 'auto' });
    const r = el.getBoundingClientRect();
    hole.style.display = 'block';
    hole.style.top = (r.top - 8) + 'px';
    hole.style.left = (r.left - 8) + 'px';
    hole.style.width = (r.width + 16) + 'px';
    hole.style.height = (r.height + 16) + 'px';
  } else {
    hole.style.display = 'none';
  }
  document.getElementById('tour-end').addEventListener('click', endTour);
  const prev = document.getElementById('tour-prev');
  if (prev) prev.addEventListener('click', () => { tourIndex--; tourStep(); });
  document.getElementById('tour-next').addEventListener('click', () => {
    if (tourIndex === TOUR.length - 1) return endTour();
    tourIndex++; tourStep();
  });
}
function endTour() {
  document.body.classList.remove('tour-on');
  const box = document.getElementById('tour-box'); if (box) box.hidden = true;
  const hole = document.getElementById('tour-hole'); if (hole) hole.style.display = 'none';
  location.hash = '#/guide';
}

/* ---------- التشغيل ---------- */
async function init() {
  const savedSettings = await store.get('settings', null);
  const savedState = await store.get('state', null);
  settings = Object.assign({}, DEFAULT_SETTINGS, savedSettings || {});
  state = Object.assign({}, DEFAULT_STATE, savedState || {});
  LANG = settings.lang || 'ar';
  await loadI18N();
  applyLangAttrs();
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

/* ---------- تعلّم الوضوء والصلاة ---------- */
const LEARN = {
  wudu: {
    t: 'الوضوء',
    d: 'صفة وضوء النبي ﷺ كما وصفها عبد الله بن زيد رضي الله عنه',
    src: 'صحيح البخاري · كتاب الوضوء · حديث ١٨٦',
    book: 'bukhari', sec: 4,
    steps: [
      { h: 'غسل الكفين ثلاثًا', q: 'فَأَكْفَأَ عَلَى يَدِهِ مِنَ التَّوْرِ، فَغَسَلَ يَدَيْهِ ثَلاَثًا' },
      { h: 'المضمضة والاستنشاق والاستنثار', q: 'ثُمَّ أَدْخَلَ يَدَهُ فِي التَّوْرِ، فَمَضْمَضَ وَاسْتَنْشَقَ وَاسْتَنْثَرَ ثَلاَثَ غَرَفَاتٍ' },
      { h: 'غسل الوجه', q: 'ثُمَّ أَدْخَلَ يَدَهُ فَغَسَلَ وَجْهَهُ ثَلاَثًا' },
      { h: 'غسل اليدين إلى المرفقين', q: 'ثُمَّ أَدْخَلَ يَدَهُ فَغَسَلَ يَدَيْهِ مَرَّتَيْنِ إِلَى الْمِرْفَقَيْنِ مَرَّتَيْنِ' },
      { h: 'مسح الرأس', q: 'ثُمَّ أَدْخَلَ يَدَهُ فَمَسَحَ رَأْسَهُ، فَأَقْبَلَ بِهِمَا وَأَدْبَرَ مَرَّةً وَاحِدَةً' },
      { h: 'غسل الرجلين إلى الكعبين', q: 'ثُمَّ غَسَلَ رِجْلَيْهِ إِلَى الْكَعْبَيْنِ' },
    ],
  },
  salah: {
    t: 'الصلاة',
    d: 'ألفاظ الحديث في النية والتكبير والركوع والسجود والتشهد',
    src: 'صحيح البخاري · كتاب بدء الوحي ١، كتاب الصلاة ٣٧٨، كتاب الدعوات ٦٣٢٨',
    book: 'bukhari', sec: 8,
    steps: [
      { h: 'النية', q: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى', src: 'صحيح البخاري · كتاب بدء الوحي · حديث ١' },
      { h: 'التكبير', q: 'إِنَّمَا جُعِلَ الإِمَامُ لِيُؤْتَمَّ بِهِ، فَإِذَا كَبَّرَ فَكَبِّرُوا', src: 'صحيح البخاري · كتاب الصلاة · حديث ٣٧٨' },
      { h: 'الركوع', q: 'وَإِذَا رَكَعَ فَارْكَعُوا', src: 'صحيح البخاري · كتاب الصلاة · حديث ٣٧٨' },
      { h: 'السجود', q: 'وَإِذَا سَجَدَ فَاسْجُدُوا', src: 'صحيح البخاري · كتاب الصلاة · حديث ٣٧٨' },
      { h: 'القيام مع الإمام', q: 'وَإِنْ صَلَّى قَائِمًا فَصَلُّوا قِيَامًا', src: 'صحيح البخاري · كتاب الصلاة · حديث ٣٧٨' },
      { h: 'التشهد في الجلوس', q: 'فَإِذَا قَعَدَ أَحَدُكُمْ فِي الصَّلاَةِ فَلْيَقُلِ التَّحِيَّاتُ لِلَّهِ إِلَى قَوْلِهِ الصَّالِحِينَ', src: 'صحيح البخاري · كتاب الدعوات · حديث ٦٣٢٨', short: true },
    ],
  },
};

function learnSection(key) {
  const s = LEARN[key];
  return '<div class="card">' +
    '<div class="lrn-secttl">' + esc(s.t) + '</div>' +
    '<p class="lrn-note" style="margin-bottom:8px">' + esc(s.d) + '</p>' +
    '<span class="lrn-src">' + esc(s.src) + '</span>' +
    s.steps.map((st, i) => '<div class="lrn-step">' +
      '<div class="lrn-n">' + ar(i + 1) + '</div>' +
      '<div class="lrn-body"><div class="lrn-h">' + esc(st.h) + '</div>' +
      '<div class="lrn-q">«' + esc(st.q) + '»</div>' +
      (st.src ? '<span class="lrn-src">' + esc(st.src) + '</span>' : '') +
      (st.short ? '<div class="lrn-note" style="margin-top:8px">هكذا ورد النص مختصرًا في المصدر عند هذا الموضع، وتَمام لفظ التحيات في الحديث نفسه.</div>' : '') +
      '</div></div>').join('') +
    '<div class="bar" style="margin-top:14px"><a class="btn" href="#/hadith/' + s.book + '/' + s.sec + '">الباب كاملًا في صحيح البخاري</a></div>' +
    '</div>';
}

async function viewLearn() {
  view.innerHTML = '<div class="section-head"><h2>تعلّم الوضوء والصلاة</h2><p>كل خطوة بنصّها من الحديث، ومرتّبة على ترتيب ألفاظه</p></div>' +
    '<div class="card"><p class="lrn-note">هذه الشاشة تجمع ألفاظ الأحاديث نفسها في خطوات مرقّمة، ولا تزيد عليها. ' +
    'النص الكامل لكل حديث في بابه داخل قسم الحديث، والرقم المذكور هو رقم الحديث في الطبعة المشحونة مع التطبيق.</p></div>' +
    learnSection('wudu') + learnSection('salah') +
    '<div class="card"><p class="lrn-note">هذا عرضٌ لألفاظ الروايات لا فتوى؛ وما اختلف فيه الفقهاء من التفاصيل فمرجعه إلى أهل العلم.</p></div>';
  }
