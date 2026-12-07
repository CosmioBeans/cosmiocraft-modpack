// Every text a player sees, in Turkish, as en.ts has them in English.
// Address: sen, as Minecraft's own Turkish does ("Öldün!", "Dikkatli ol!"). Game terms follow Minecraft's tr_tr.json;
// UI conventions follow Microsoft's Turkish style guide (buttons as verb stems, sentence case, "%50", "12 MB").
// No case suffix ever sits on an inserted value: a noun goes between ("{path} klasöründe", "{version} sürümüne")
// or the value comes after a colon. Fixed names take the apostrophe ("GitHub'dan", "Minecraft'ı", "NeoForge'un").
// Glossary (keep later texts consistent with it):
//   pack: paket (the modpack; "paket" alone, since the app only ever means this one)
//   mod: mod, plural modlar; optional mods: isteğe bağlı modlar; extra (one optional mod): ekstra
//   launcher: başlatıcı (a launcher in general); product names stay: Minecraft Launcher, SKlauncher
//   install / installer: yükle, yükleme / yükleyici (Microsoft's words); uninstall: kaldır; reinstall: yeniden yükle
//   installation (the Minecraft Launcher's entry): kurulum, to keep it apart from the act of installing
//   profile (SKlauncher): profil; instance (Prism, MultiMC): örnek, as those launchers' Turkish has it
//   game folder: oyun klasörü; world: dünya; screenshot: ekran görüntüsü (all as tr_tr.json)
//   key: tuş; key layout: tuş düzeni; not set: Atanmamış (the game's own word for an unbound key)
//   Controls page: Kontroller (tr_tr.json "Kontroller"); Video Settings: Görüntü Ayarları (in-game name, Title Case)
//   crash: çökmek, çökme (tr_tr.json: "oyunu çökert"); crash report: çökme raporu
//   memory: bellek (Microsoft; players also say RAM); graphics: grafikler; graphics level: grafik seviyesi
//   shaders: gölgelendiriciler (tr_tr.json's word in the Fabulous tooltip)
//   server: sunucu; online/offline: çevrim içi / çevrim dışı; whoever runs the server: sunucuyu yöneten kişi
//   release (on GitHub): sürüm; version: sürüm
//   Check and repair: "Kontrol et ve onar", in quotes inside sentences; page names inside sentences are bare and
//   followed by "sayfası" ("Yardım sayfasında"), except Ana sayfa, which takes its suffix directly ("Ana sayfadan").
//   try again: Tekrar dene; sign in: giriş yap (friendlier than "oturum aç" for young players)
import type { Texts } from './en.ts';

const list = (names: string[]) => new Intl.ListFormat('tr', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

// Only used in this file's own sentences, always followed by "uygulamasını" so no suffix lands on the name.
const launcher: Texts['launcher'] = {
  official: 'Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'başlatıcın',
};

export const tr: Texts = {
  languageName: 'Türkçe',
  locale: 'tr',
  startFailed: 'CosmioCraft açılamadı. Kapatıp yeniden aç.',

  nav: {
    label: 'Sayfalar',
    home: 'Ana sayfa',
    controls: 'Kontroller',
    extras: 'Ekstralar ve grafikler',
    settings: 'Ayarlar',
    help: 'Yardım',
  },

  problems: {
    'game-running':
      "Önce Minecraft'ı kapat. Oyun kapanırken kendi ayarlarını kaydeder ve her değişikliğin üzerine yazar.",
    'launcher-running':
      'Önce başlatıcıyı kapat. Başlatıcı kapanırken kendi ayarlarını kaydeder ve her değişikliğin üzerine yazar.',
    busy: 'Süren yükleme ya da güncelleme bitene kadar bekle.',
    'not-installed': 'Paket bu oyun klasöründe yüklü değil.',
    offline: "GitHub'a ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.",
    damaged: 'Bir indirme her seferinde bozuk geldi. Daha sonra tekrar dene.',
    'read-only': 'Oyun klasörü değiştirilemiyor. Klasörün salt okunur olmadığından emin ol.',
    'disk-full': 'Disk dolu. Biraz yer açıp tekrar dene.',
    disk: 'Oyun klasöründeki bir dosya değiştirilemedi. Tekrar dene.',
    cancelled: 'Durduruldu. Hiçbir şey değişmedi.',
    'no-minecraft-folder':
      'Minecraft bu bilgisayarda henüz hiç açılmamış. Başlatıcıyı bir kez açıp giriş yap, sonra tekrar dene.',
    'launcher-not-set-up':
      'Minecraft Launcher henüz hazır değil. Bir kez aç, giriş yap ve kapat, sonra tekrar dene.',
    'launcher-file':
      'Başlatıcının kurulum listesi okunamadı ya da değiştirilemedi. Başlatıcıyı kapatıp tekrar dene.',
    'missing-requirement':
      'Seçtiğin bir ekstra, başka bir ekstrayı da gerektiriyor. İkisini de seç ya da hiçbirini seçme.',
    'not-enough-space': 'Diskte paket için yeterli yer yok. Biraz yer açıp tekrar dene.',
    'java-download':
      'NeoForge yükleyicisinin ihtiyaç duyduğu Java 21 indirilemedi. İnternet bağlantını kontrol edip tekrar dene.',
    neoforge:
      'NeoForge yükleyicisi hata verdi. Tekrar dene, sorun sürerse Yardım sayfasından bir sorun raporu oluştur.',
    'shared-folder':
      'Oyun klasöründe Minecraft\'ın kendi dosyaları da var, bu yüzden kenara alınamıyor. Bunun yerine Yardım sayfasındaki "Kontrol et ve onar" aracını kullan.',
    'reinstall-stuck':
      'Yeniden yükleme başarısız oldu ve eski oyun klasörü yerine geri konamadı. Hiçbir şey kaybolmadı: klasör aşağıda listeleniyor.',
    'reinstall-copy-back':
      'Paket sıfırdan yüklendi ama bazı dosyaların geri kopyalanamadı. Hepsi hâlâ aşağıda listelenen eski oyun klasöründe.',
    unknown:
      'Bir şeyler ters gitti. Tekrar dene, sorun sürerse Yardım sayfasından bir sorun raporu oluştur.',
  },

  sidebar: {
    packVersion: (version) => `Paket ${version}`,
    appVersion: (version) => `Uygulama ${version}`,
  },

  appUpdate: {
    ready: (version) => `Uygulamanın ${version} sürümü hazır.`,
    restart: 'Güncellemek için yeniden başlat',
    out: (version) => `Uygulamanın ${version} sürümü çıktı.`,
    download: 'İndir',
  },

  launcher,

  keyNames: {
    notSet: 'Atanmamış',
    words: {
      space: 'Boşluk',
      tab: 'Tab',
      enter: 'Enter',
      escape: 'Esc',
      backspace: 'Silme Tuşu',
      insert: 'Insert',
      delete: 'Delete',
      home: 'Home',
      end: 'End',
      'page.up': 'Page Up',
      'page.down': 'Page Down',
      up: 'Yukarı Ok',
      down: 'Aşağı Ok',
      left: 'Sol Ok',
      right: 'Sağ Ok',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause',
      menu: 'Menü',
      'left.shift': 'Sol Shift',
      'right.shift': 'Sağ Shift',
      'left.control': 'Sol Ctrl',
      'right.control': 'Sağ Ctrl',
      'left.alt': 'Sol Alt',
      'right.alt': 'Sağ Alt',
      'left.win': 'Sol Win/Cmd',
      'right.win': 'Sağ Win/Cmd',
      'world.1': 'Dünya 1',
      'world.2': 'Dünya 2',
      'keypad.add': 'Tuş Takımı +',
      'keypad.subtract': 'Tuş Takımı -',
      'keypad.multiply': 'Tuş Takımı *',
      'keypad.divide': 'Tuş Takımı /',
      'keypad.decimal': 'Tuş Takımı virgül',
      'keypad.enter': 'Tuş Takımı Enter',
      'keypad.equal': 'Tuş Takımı =',
    },
    mouse: {
      left: 'Sol tık',
      right: 'Sağ tık',
      middle: 'Orta tık',
      '4': 'Fare 4 (geri)',
      '5': 'Fare 5 (ileri)',
      '6': 'Fare 6',
      '7': 'Fare 7',
      '8': 'Fare 8',
    },
    keypad: (key) => `Tuş Takımı ${key}`,
    numbered: (n) => `Tuş ${n}`,
    mouseButton: (n) => `Fare ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  gameActions: {
    names: {
      'key.forward': 'İleri yürüme',
      'key.back': 'Geri yürüme',
      'key.left': 'Sola gitme',
      'key.right': 'Sağa gitme',
      'key.jump': 'Zıplama',
      'key.sneak': 'Eğilme',
      'key.sprint': 'Koşma',
      'key.attack': 'Saldırma/yıkma',
      'key.use': 'Eşyayı kullanma/blok koyma',
      'key.pickItem': 'Blok seçme',
      'key.inventory': 'Envanteri açma/kapama',
      'key.drop': 'Seçili eşyayı bırakma',
      'key.swapOffhand': 'Eşyayı diğer ele geçir',
      'key.chat': 'Sohbeti açma',
      'key.command': 'Komutu açma',
      'key.playerlist': 'Oyuncuları listeleme',
      'key.screenshot': 'Ekran görüntüsü alma',
      'key.togglePerspective': 'Görüş açısını değiştirme',
      'key.smoothCamera': 'Sinematik kameraya geçme',
      'key.fullscreen': 'Tam ekrana geçme',
      'key.spectatorOutlines': 'Oyuncuları vurgula (seyirciler)',
      'key.advancements': 'Gelişimler',
      'key.socialInteractions': 'Sosyal etkileşimler ekranı',
      'key.saveToolbarActivator': 'Araç çubuğu kaydetme etkinleştiricisi',
      'key.loadToolbarActivator': 'Araç çubuğu yükleme etkinleştiricisi',
    },
    hotbar: (slot) => `Araç çubuğu yuvası ${slot}`,
  },

  home: {
    checking: 'Paket kontrol ediliyor',
    failed: 'Paket kontrol edilemedi',
    failedLead: 'Oyun klasörü okunurken bir şeyler ters gitti.',
    tryAgain: 'Tekrar dene',
    title: {
      ready: 'Oynamaya hazır',
      update: 'Önce güncelle',
      'not-installed': 'Henüz yüklenmedi',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} yüklü. Oynamak için başlatıcındaki CosmioCraft örneğini başlat.`
        : `CosmioCraft ${version} yüklü. Oynamak için ${launcher[name ?? 'official']} uygulamasını aç, CosmioCraft'ı seç ve Oyna düğmesine bas.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} çıktı, sendeki sürüm ${installed}. Sunucu eski bir paketi kabul etmeyebilir.`,
    notInstalledLead:
      'Paket, zaten kullandığın başlatıcıya yüklenir. Birkaç dakika sürer, kendi dünyalarına ve ayarlarına dokunulmaz.',
    setUp: 'Kurulumu başlat',
    updateNow: 'Şimdi güncelle',
    crashed: 'Son oyunun çöktü.',
    seeWhy: 'Ne yapacağını gör',
    offline: "GitHub'a ulaşılamadı, bu yüzden daha yeni bir paket olabilir.",
    noRelease: "GitHub'da henüz bir paket sürümü yok.",
    whatsNew: (version) => `${version} sürümündeki yenilikler`,
    moreChanges: (n) => `Sürüm sayfasında ${n} değişiklik daha`,
    allReleases: 'Tüm sürümler',
  },

  controls: {
    title: 'Kontroller',
    loading: 'Tuşlar okunuyor',
    failed: 'Tuşlar okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled: 'Paket kendi tuş düzeniyle gelir. Önce Ana sayfadan paketi yükle.',
    noPackData:
      "Paketin tuş düzeni GitHub'dan alınamadı. İnternet bağlantını kontrol edip tekrar dene.",
    notPlayed: 'Oyun henüz paketle hiç açılmadı. Oyun bu tuşlarla başlar.',
    allPack: 'Bütün tuşlar paketin düzeninde.',
    yours: (n) => `${n} tuşu kendin ayarladın. Diğerleri paketin düzeninde.`,
    clashes: (n) => `${n} tuş aynı anda iki iş yapıyor.`,
    reset: 'Tüm tuşları paketin düzenine sıfırla',
    resetQuestion:
      'Değiştirdiklerin de dahil, bütün tuşlar paketin düzenine döner. Eski ayarlarının bir kopyası oyun klasöründeki yedeklere gider.',
    resetConfirm: 'Tuşları sıfırla',
    cancel: 'İptal',
    resetDone: 'Tamam. Oyun bir sonraki açılışta bütün tuşları paketin düzeniyle başlar.',
    groups: 'Tuş grupları',
    allGroups: 'Tüm tuşlar',
    find: 'Tuş bul',
    findHint: 'Bir ad ya da Alt+J gibi bir tuş',
    count: (n) => `${n} tuş`,
    noMatch: (query) =>
      `"${query}" ile eşleşen tuş yok. Adın bir kısmını dene, örneğin "map" ya da "voice".`,
    notSet: 'Atanmamış',
    packKey: (name) => `Paketin tuşu: ${name}.`,
    usePackKey: 'Paketin tuşunu kullan',
    sameKeyAs: (labels) => `Bu tuş şunlar için de kullanılıyor: ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Yapılacaklar kontrol ediliyor',
    steps: {
      'pack-data': 'Paket alınıyor',
      checking: 'Dosyalar kontrol ediliyor',
      java: 'Java 21 indiriliyor',
      neoforge: 'NeoForge yükleniyor',
      mods: 'Modlar indiriliyor',
      settings: 'Tuşlar ve ayarlar hazırlanıyor',
      profile: 'CosmioCraft başlatıcıya ekleniyor',
      moving: 'Eski dosyalar kenara alınıyor',
      removing: 'Dosyalar kaldırılıyor',
    },
    filesDone: (done, total) => `${done}/${total} dosya`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)} MB`,
    stop: 'Durdur',
    download: (files, bytes) => `İndirilecek ${files} dosya, ${mb(bytes)} MB.`,
    nothingToDownload: 'Tüm dosyalar zaten burada.',
    javaToo: 'NeoForge yükleyicisi Java 21 gerektirdiği için o da indirilir, yaklaşık 50 MB.',
    neoForgeToo: 'NeoForge da başlatıcıya yüklenir.',
    moveOld: (n) => `${n} eski paket dosyası bir yedek klasörüne taşınır.`,
    foreign: (n) =>
      n === 1
        ? 'Bu klasörde zaten 1 mod dosyası var. Oyunun yalnızca paketi yüklemesi için önce onu bir yedek klasörüne taşı.'
        : `Bu klasörde zaten ${n} mod dosyası var. Oyunun yalnızca paketi yüklemesi için önce onları bir yedek klasörüne taşı.`,
    newExtras: 'Pakette yeni isteğe bağlı modlar var. Eklemek istediğin var mı?',
    extras: 'İsteğe bağlı modlar',
    needs: (names) =>
      names.length === 1 ? `Gereken mod: ${list(names)}.` : `Gereken modlar: ${list(names)}.`,
    noLauncherFolder:
      'Minecraft bu bilgisayarda henüz hiç açılmamış. Başlatıcıyı bir kez açıp giriş yap, sonra geri gel.',
    launcherNotSetUp:
      'Minecraft Launcher henüz hazır değil. Bir kez aç, giriş yap ve kapat, sonra geri gel.',
    missing: (names) =>
      `${list(names)} başka bir isteğe bağlı modu da gerektiriyor. İkisini de seç ya da hiçbirini seçme.`,
    space: (need, free) => `Paket bu diskte ${mb(need)} MB yer istiyor, boş yer ${mb(free)} MB.`,
    start: {
      install: 'Yükle',
      update: 'Güncelle',
      repair: 'Onar',
    },
    cancel: 'İptal',
    tryAgain: 'Tekrar dene',
    installed: (version) => `CosmioCraft ${version} yüklendi.`,
    updated: (version) => `CosmioCraft ${version} sürümüne güncellendi.`,
    repaired: (n) =>
      n === 0
        ? 'Tüm paket dosyaları zaten doğruydu. Düzeltilecek bir şey yoktu.'
        : `Eksik ya da bozuk ${n} dosya yerine kondu.`,
    extrasDone: 'Kaydedildi. İsteğe bağlı modlar oyunun bir sonraki açılışında değişir.',
    theirs: (n) => `Kendi eklediğin ${n} mod yerinde bırakıldı.`,
  },

  setup: {
    steps: { launcher: 'Başlatıcın', server: 'Sunucu', install: 'Yükleme' },
    stepsLabel: 'Kurulum',
    looking: 'Başlatıcılar aranıyor',
    launcherTitle: "Minecraft'ı nerede oynuyorsun?",
    launcherLead:
      'CosmioCraft, paketi zaten kullandığın başlatıcıya ekler. Giriş yapıp Oyna düğmesine yine orada basarsın.',
    launcherLabel: 'Başlatıcı',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Başka bir başlatıcı',
    },
    foundAt: (folder) => `Bulundu. Oyun klasörü: ${folder}`,
    found: 'Bu bilgisayarda bulundu',
    notFound: 'Bu bilgisayarda yok',
    otherDetail:
      'Prism, CurseForge, MultiMC ya da başka biri: örnek klasörünü seç, CosmioCraft onu paketle doldurur.',
    noneFound: {
      before: "Bu bilgisayarda başlatıcı bulunamadı. Minecraft Launcher'ı ",
      link: 'minecraft.net',
      after: ' adresinden yükleyip geri gel ya da başka bir başlatıcının klasörünü seç.',
    },
    notThere: (name) => `${name} bu bilgisayarda yok. Önce onu yükle ya da başka birini seç.`,
    ownProfile:
      'Paketin kendi profili ya da örneği olur. Diğer dünyaların, paketlerin ve ayarların olduğu gibi kalır.',
    pickFolder: 'Örnek klasörünü seç',
    pickAnother: 'Başka bir klasör seç',
    picked: (folder) => `Paket şuraya yüklenir: ${folder}`,
    instances: 'Ya da bu bilgisayarda bulunan bir örneği kullan:',
    folderProblems: {
      'not-found': 'Bu klasör yok.',
      'not-a-folder': 'Bu bir dosya, klasör değil.',
      'not-absolute': 'Bu tam bir klasör yolu değil.',
      empty: 'Klasör seçilmedi.',
    },
    needFolder: 'Önce örnek klasörünü seç.',
    continue: 'Devam et',
    back: 'Geri',
    serverTitle: 'Sunucu',
    serverSet: (address) =>
      `Ana sayfa, ${address} sunucusunun çevrim içi olup olmadığını gösterir.`,
    skip: 'Şimdilik atla',
    installTitle: 'Yükleme',
    installLead: 'İstediğin isteğe bağlı modları seç, sonra yükle. Birkaç dakika sürer.',
    goHome: 'Ana sayfaya git',
  },

  extras: {
    title: 'Ekstralar ve grafikler',
    loading: 'Görüntü ayarları okunuyor',
    failed: 'Görüntü ayarları okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled:
      'Önce paketi Ana sayfadan yükle. Sonra oyunun ne kadar ayrıntı çizeceğini burada seç.',
    graphics: 'Grafikler',
    level: 'Grafik seviyesi',
    levels: { low: 'Düşük', medium: 'Orta', high: 'Yüksek' },
    levelNotes: {
      low: 'Eski dizüstü bilgisayarlar için: kısa görüş mesafesi, düz yapraklar, bulut ve gölge yok.',
      medium:
        'Çoğu bilgisayar için: sunucunun izin verdiği tüm görüş mesafesi, dengeli bir kare hızı.',
      high: 'Oyun bilgisayarları için: uzak görüş, 3D bulutlar ve tüm efektler açık.',
    },
    ownMix:
      'Görüntü ayarların sana özel bir karışım. Bir seviye seçmek görüş mesafesini, yaprakları, parçacıkları, gölgeleri, bulutları ve ışıklandırmayı değiştirir.',
    suits: (level) =>
      `Bu bilgisayar için önerilen seviye: ${level}. Tek tek ayarları oyundaki Görüntü Ayarları menüsünden yine de değiştirebilirsin.`,
    apply: 'Uygula',
    undo: 'Geri al',
    saving: 'Kaydediliyor',
    saved: 'Kaydedildi. Oyunun bir sonraki açılışında geçerli olur.',
    mods: 'İsteğe bağlı modlar',
    modsFailed: 'İsteğe bağlı modlar okunamadı.',
    modsOffline:
      "Paketin isteğe bağlı mod listesi GitHub'dan alınamadı. İnternet bağlantını kontrol et.",
    applyMods: (n) => `${n} değişikliği uygula`,
  },

  settings: {
    title: 'Ayarlar',
    game: 'Oyun',
    launcher: 'Başlatıcı',
    launcherNames: {
      official: 'Minecraft Launcher, "CosmioCraft" kurulumu',
      sklauncher: 'SKlauncher, "CosmioCraft" profili',
      other: 'Başka bir başlatıcı, kendi CosmioCraft örneğiyle',
    },
    noLauncher: 'Henüz seçilmedi. Paketi yüklerken sorulur.',
    gameFolder: 'Oyun klasörü',
    noGameFolder: 'Henüz yok. Paket yüklenince oluşur.',
    openFolder: 'Klasörü aç',
    opened: {
      windows: "Dosya Gezgini'nde açıldı.",
      mac: "Finder'da açıldı.",
      linux: 'Dosya yöneticisinde açıldı.',
    },
    memory: 'Oyun belleği',
    memoryLoading: 'Başlatıcı okunuyor',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `${computerGb} GB belleği olan bu bilgisayarda bu paket için doğru miktar.`,
    memoryLow: 'Bu kadar mod için çok az: oyun takılabilir ya da çökebilir.',
    memoryHigh: 'Paketin ihtiyacından fazla, bilgisayarın geri kalanına daha az kalır.',
    memoryElsewhere: (gb, computerGb) =>
      `Bunu başlatıcında, CosmioCraft örneği için ayarla. ${computerGb} GB belleği olan bu bilgisayara ${gb} GB uygun.`,
    memoryNoProfile: 'Başlatıcıda henüz CosmioCraft kurulumu yok. Paket yüklenince oluşur.',
    save: 'Kaydet',
    saving: 'Kaydediliyor',
    undo: 'Geri al',
    memorySaved: (gb) => `Kaydedildi. Oyun bir sonraki açılışından itibaren ${gb} GB kullanır.`,
    server: 'Sunucu',
    serverAddress: 'Sunucu adresi',
    noServer: 'Henüz ayarlanmadı. Adresi sunucuyu yöneten kişi söyleyebilir.',
    change: 'Değiştir',
    app: 'Uygulama',
    language: 'Dil',
    version: 'Sürüm',
    fix: 'Onar ya da kaldır',
    cleanup: {
      name: 'Eski dosyaları temizle',
      about:
        'Önceki yüklemelerden kalanları arar: indirilmiş sürümler, yardımcı betikler, geçici dosyalar, eski PowerShell menüsü ve fazladan başlatıcı kurulumları.',
      look: 'Dosyaları ara',
      looking: 'Aranıyor',
      nothing: 'Geride hiçbir şey kalmamış.',
      found: (n) => `Önceki yüklemelerden ${n} öğe kalmış.`,
      kinds: {
        'release-download': 'İndirilmiş sürüm',
        'helper-script': 'Yardımcı betik',
        'temp-files': 'Geçici dosyalar',
        'old-menu': 'Eski PowerShell menüsü',
        'launcher-profile': 'Başlatıcı kurulumu',
        'other-game-folder': 'Başka bir oyun klasörü',
      },
      worlds: (n) => `${n} dünya içeriyor`,
      folderWarning:
        'İşaretlenen bir oyun klasörü, içindeki dünyalar ve ekran görüntüleriyle birlikte gider.',
      move: {
        windows: "İşaretlenenleri Geri Dönüşüm Kutusu'na taşı",
        mac: "İşaretlenenleri Çöp Sepeti'ne taşı",
        linux: 'İşaretlenenleri çöpe taşı',
      },
      moving: 'Kaldırılıyor',
      removed: (n) => `${n} öğe kaldırıldı.`,
      failed: (names) =>
        names.length === 1
          ? `Şu öğe kaldırılamadı: ${list(names)}. Onu kullanan programı kapatıp tekrar dene.`
          : `Şu öğeler kaldırılamadı: ${list(names)}. Onları kullanan programları kapatıp tekrar dene.`,
    },
    reinstall: {
      name: 'Temiz yeniden yükleme',
      about:
        '"Kontrol et ve onar" aracının düzeltemediği bir yükleme için. Oyun klasörü kenara alınır, paket sıfırdan yüklenir, dünyaların, ekran görüntülerin, ayarların ve tuşların geri gelir.',
      notInstalled: 'Paket yüklü değil, yani yeniden yüklenecek bir şey yok.',
      sharedFolder:
        'Oyun klasöründe Minecraft\'ın kendi dosyaları da var, bu yüzden kenara alınamıyor. Paketin dosyalarını Yardım sayfasındaki "Kontrol et ve onar" aracı düzeltir.',
      start: 'Yeniden yükle',
      question:
        "CosmioCraft sıfırdan yeniden yüklensin mi? Bütün modlar yeniden indirilir, bu birkaç dakika sürer. Önce Minecraft'ı ve başlatıcıyı kapat.",
      confirm: 'Yeniden yükle',
      cancel: 'İptal',
      stop: 'Durdur',
      done: (version) => `CosmioCraft ${version} sıfırdan yüklendi, dosyaların geri geldi.`,
      checkFirst:
        'Eski oyun klasörü, bir kez oynayıp bütün dünyalarının yerinde olduğunu görene kadar kalır.',
      oldFolders: (n) =>
        n === 1
          ? 'Temiz yeniden yüklemeden kalan eski bir oyun klasörü hâlâ burada:'
          : `Temiz yeniden yüklemelerden kalan ${n} eski oyun klasörü hâlâ burada:`,
      show: 'Klasörde göster',
      remove: {
        windows: "Geri Dönüşüm Kutusu'na taşı",
        mac: "Çöp Sepeti'ne taşı",
        linux: 'Çöpe taşı',
      },
      removing: 'Taşınıyor',
    },
    uninstall: {
      name: "CosmioCraft'ı kaldır",
      about:
        'Paketi bu bilgisayardan kaldırır: modlarını ve başlatıcı kurulumunu. Minecraft, diğer kurulumların ve NeoForge yerinde kalır.',
      notInstalled: 'Paket yüklü değil, yani kaldırılacak bir şey yok.',
      start: 'Kaldır',
      question:
        'CosmioCraft kaldırılsın mı? Dünyaların, kendin silmediğin sürece oyun klasöründe kalır.',
      folderToo: {
        windows:
          "Tüm oyun klasörünü de Geri Dönüşüm Kutusu'na gönder. Dünyaların, ekran görüntülerin ve ayarların önce Belgeler klasörüne taşınır.",
        mac: "Tüm oyun klasörünü de Çöp Sepeti'ne gönder. Dünyaların, ekran görüntülerin ve ayarların önce Belgeler klasörüne taşınır.",
        linux:
          'Tüm oyun klasörünü de çöpe gönder. Dünyaların, ekran görüntülerin ve ayarların önce Belgeler klasörüne taşınır.',
      },
      confirm: 'Kaldır',
      cancel: 'İptal',
      working: 'Kaldırılıyor',
      done: 'CosmioCraft kaldırıldı.',
      worldsStay: 'Dünyaların hâlâ oyun klasöründe.',
      keptIn: (path) => `Dünyaların, ekran görüntülerin ve ayarların ${path} klasöründe.`,
      folderLeft: (path) => `Oyun klasörü kaldırılamadı, hâlâ ${path} konumunda.`,
      modsLeft: (path) => `Paketin modları kaldırılamadı, ${path} klasöründeler.`,
    },
  },

  help: {
    title: 'Yardım',
    loading: 'Son oyunun kayıtları okunuyor',
    failed: 'Son oyunun kayıtları okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled: 'Paket yüklendiğinde, oyun çökerse bu sayfa nedenini hemen açıklar.',
    neverPlayed: 'Oyun henüz paketle hiç açılmadı. Çökerse nedenini bu sayfa açıklar.',
    normal: 'Son oyunun normal şekilde kapandı.',
    running: 'Oyun şu anda açık görünüyor.',
    unfinished: 'Son oyunun kapanmadan durdu: donup kapatıldı ya da bilgisayar kapandı.',
    crashed: 'Son oyunun çöktü',
    today: (time) => `Bugün saat ${time}`,
    yesterday: (time) => `Dün saat ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft'ın belleği yetmedi: oyunun ${gb} GB belleği vardı, paket daha fazlasını istiyor.`,
      outOfMemoryUnknown:
        "Minecraft'ın belleği yetmedi: paket, oyunun sahip olduğundan fazlasını istiyor.",
      computerOutOfMemory:
        'Oyun açıkken bu bilgisayarın belleği tükendi. Oynamadan önce web tarayıcısı gibi diğer programları kapat.',
      modMissing: (names) =>
        `Bazı modlar eksik ya da başka bir modun kabul etmediği bir sürümde: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge modları yükleyemedi.'
          : names.length === 1
            ? `NeoForge şu modu yükleyemedi: ${list(names)}.`
            : `NeoForge şu modları yükleyemedi: ${list(names)}.`,
      modFilesHint:
        'Bunun nedeni bozuk bir dosya ya da elle eklenmiş, paketin sürümlerine uymayan bir mod olabilir.',
      wrongJava: (found, needed) =>
        `Oyun Java ${found} ile açıldı ama paket Java ${needed} istiyor.`,
      wrongJavaUnknown: (needed) => `Oyun yanlış Java ile açıldı. Paket Java ${needed} istiyor.`,
      graphicsDriver: 'Oyun grafik sürücüsünde çöktü.',
      graphicsDriverNamed: (driver) => `Oyun grafik sürücüsünde çöktü: ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'Bir mod hata verdi.'
          : names.length === 1
            ? `Oyun şu modda çöktü: ${list(names)}.`
            : `Oyun şu modlarda çöktü: ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Bir mod oyunun kodunu değiştiremedi. Bu, bir mod paketin sürümlerine uymadığında olur.'
          : `${list(names)} oyunun kodunu değiştiremedi. Bu, bir mod paketin sürümlerine uymadığında olur.`,
      unknown: 'Oyunun yazdıkları nedenini söylemiyor.',
    },
    javaFix: {
      official:
        "Minecraft Launcher'da CosmioCraft kurulumunu düzenle, Daha fazla seçenek bölümünü aç ve Java yürütülebilir dosyası alanını boşalt. Böylece başlatıcı kendi Java'sını kullanır.",
      sklauncher:
        "SKlauncher'da CosmioCraft profilinin ayarlarını aç ve Java'yı yeniden otomatiğe al.",
      other: 'Başlatıcını, CosmioCraft örneği için Java 21 kullanacak şekilde ayarla.',
    },
    driverFix: {
      nvidia: "NVIDIA'nın en yeni sürücüsünü yükle, sonra bilgisayarı yeniden başlat.",
      amd: "AMD'nin en yeni sürücüsünü yükle, sonra bilgisayarı yeniden başlat.",
      intel: "Intel'in en yeni sürücüsünü yükle, sonra bilgisayarı yeniden başlat.",
      apple: "Sistem Ayarları'ndan en yeni macOS güncellemesini yükle.",
    },
    driverFixUnknown:
      'Ekran kartının en yeni sürücüsünü üreticisinin web sitesinden yükle, sonra bilgisayarı yeniden başlat.',
    driverPage: {
      nvidia: 'NVIDIA sürücü sayfası',
      amd: 'AMD sürücü sayfası',
      intel: 'Intel sürücü sayfası',
    },
    memorySuits: (computerGb, gb) =>
      `Bu bilgisayarda ${computerGb} GB bellek var, yani oyuna güvenle ${gb} GB verilebilir.`,
    memoryRaised: (gb) => `Oyunun şimdi ${gb} GB belleği var, çöktüğü zamankinden fazla.`,
    memoryAtMost:
      'Oyun zaten bu bilgisayarın ayırabileceği kadar belleğe sahipti. Oynamadan önce diğer programları kapat ya da daha düşük bir grafik seviyesi seç.',
    memoryInLauncher: (gb) => `Başlatıcının ayarlarında CosmioCraft örneğine ${gb} GB ver.`,
    memoryLess: (gb, computerGb) =>
      `Oyun ayrıca bu bilgisayarın ${computerGb} GB belleğinden ${gb} GB alacak şekilde ayarlı.`,
    giveMemory: (gb) => `Oyuna ${gb} GB ver`,
    memoryDone: (gb) => `Tamam. Oyun bir sonraki açılışından itibaren ${gb} GB kullanır.`,
    sendReport:
      'Tekrar olursa aşağıdan bir sorun raporu oluştur ve sunucuyu yöneten kişiye gönder.',
    showDetails: 'Oyunun yazdıklarını göster',
    hideDetails: 'Oyunun yazdıklarını gizle',
    from: (file) => `Kaynak: ${file}`,
    tools: 'Araçlar',
    repairHint:
      'Aşağıdaki "Kontrol et ve onar" aracı, eksik ya da bozuk her paket dosyasını yerine koyar.',
    repair: {
      heading: 'Kontrol et ve onar',
      about:
        'Her paket dosyasını ve başlatıcı kurulumunu kontrol eder, eksik ya da bozuk olanları yerine koyar.',
      start: 'Kontrol et ve onar',
    },
    report: {
      heading: 'Sorun raporu',
      about:
        'Günlüklerini, çökme raporlarını ve paket bilgilerini içeren, sunucuyu yöneten kişiye gönderebileceğin tek bir dosya. Oturum belirtecin, kullanıcı adın ve klasör adların dosyadan çıkarılır.',
      make: 'Rapor oluştur',
      making: 'Rapor oluşturuluyor',
      saved: {
        desktop: 'Masaüstüne kaydedildi. Dosya adı:',
        downloads: 'İndirilenler klasörüne kaydedildi. Dosya adı:',
      },
      show: 'Klasörde göster',
    },
    common: {
      heading: 'Sık görülen sorunlar',
      wontStart: {
        question: 'Oyun açılmıyor',
        answer:
          'Oyun yüklenirken çökerse bu sayfa nedenini hemen açıklar. Bir açıklama çıkmazsa yukarıdaki "Kontrol et ve onar" aracını kullan: eksik ya da bozuk her paket dosyasını yerine koyar. Bu da işe yaramazsa bir sorun raporu oluştur ve sunucuyu yöneten kişiye gönder.',
      },
      cantJoin: {
        question: 'Sunucuya katılamıyorum',
        answer: [
          { page: 'home', text: 'Ana sayfa' },
          ', sunucunun çevrim içi olup olmadığını ve daha yeni bir paket çıkıp çıkmadığını gösterir. Oyunda modların ya da sürümlerin uyuşmadığını söyleyen bir mesaj, paketinin eski olduğu anlamına gelir. Sunucu yanıt vermiyorsa yeniden başlıyor olabilir.',
        ],
      },
      slow: {
        question: 'Oyun yavaş ya da takılıyor',
        answer: (gb) => [
          { page: 'extras', text: 'Ekstralar ve grafikler' },
          ` sayfasında Düşük ya da Orta seviyeyi seç. Oyunun en az ${gb} GB belleği olmalı. Daha azsa `,
          { page: 'settings', text: 'Ayarlar' },
          ' sayfasından artır.',
        ],
      },
      crosshair: {
        question: 'İmlecin yanında bir simge takılı kaldı',
        answer: (key) =>
          `Bu, Quark'ın döndürme kilidi: açıkken koyduğun her blok aynı yöne bakar. ${key} tuşu onu açıp kapatır.`,
        noKey: [
          "Bu, Quark'ın döndürme kilidi: açıkken koyduğun her blok aynı yöne bakar. Şu anda bir tuşu yok. ",
          { page: 'controls', text: 'Kontroller' },
          ' sayfasında bunun için paketin tuşunu kullan, sonra o tuşa bas.',
        ],
      },
      looks: {
        question: 'Oyun birden farklı görünüyor',
        answer: (key) =>
          `${key} tuşu Iris gölgelendiricilerini açıp kapatır. Eski haline dönmek için ${key} tuşuna yeniden bas.`,
      },
    },
  },

  server: {
    heading: 'Sunucu',
    askAddress: 'Adresini bir kez yazman yeterli. Adresi sunucuyu yöneten kişi söyleyebilir.',
    addressLabel: 'Sunucu adresi',
    save: 'Kaydet',
    cancel: 'İptal',
    change: 'Değiştir',
    checkAgain: 'Yeniden kontrol et',
    checking: 'Kontrol ediliyor',
    invalid:
      'Bu bir sunucu adresi değil. Adresler play.example.com ya da 203.0.113.5:25565 gibi görünür.',
    saveFailed: 'Adres kaydedilemedi. Tekrar dene.',
    checkFailed: 'Sunucu kontrol edilemedi. Tekrar dene.',
    online: (n) => (n === 0 ? 'Çevrim içi, kimse oynamıyor' : `Çevrim içi, ${n} kişi oynuyor`),
    morePlayers: (n) => `ve ${n} kişi daha`,
    problem: {
      'not-found': 'Bu adreste bir sunucu yok. Yazım hatası olup olmadığını kontrol et.',
      'no-answer': 'Yanıt vermiyor. Yeniden başlıyor olabilir.',
      refused: 'Çevrim dışı. Bilgisayar açık ama sunucu çalışmıyor.',
      'bad-reply': 'Bir şey yanıt verdi ama bu bir Minecraft sunucusu değil.',
    },
  },
};
