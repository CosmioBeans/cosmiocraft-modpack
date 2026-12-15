// Every text a player sees, in Turkish, as en.ts has them in English.
// Tone: neutral, technical and impersonal, as en.ts has it: no "sen" or "siz" address. Sentences use the passive or
// -malı/-meli ("İnternet bağlantısı kontrol edilmeli"); buttons and toggles are verb stems, as Microsoft's Turkish
// style guide has them (sentence case, "%50", "12 MB"). “ ” quotes; no dashes. Game terms follow Minecraft's tr_tr.json.
// No case suffix ever sits on an inserted value: a noun goes between ("{path} klasöründe", "{version} sürümüne")
// or the value comes after a colon. Fixed names take the apostrophe ("GitHub'dan", "Minecraft'ın", "NeoForge'un").
// Glossary (keep later texts consistent with it):
//   pack: paket (the modpack; "paket" alone, since the app only ever means this one)
//   mod: mod, plural modlar; optional mods: isteğe bağlı modlar; mods not from the pack: paketin parçası olmayan modlar
//   launcher: başlatıcı (a launcher in general); product names stay: Minecraft Launcher, SKlauncher
//   install / installer: yükle, yükleme / yükleyici (Microsoft's words); uninstall: kaldır; reinstall: yeniden yükle
//   installation (the Minecraft Launcher's entry): kurulum, to keep it apart from the act of installing
//   profile (SKlauncher): profil; instance (Prism, MultiMC): örnek, as those launchers' Turkish has it
//   game folder: oyun klasörü; previous: önceki; world: dünya; screenshot: ekran görüntüsü (all as tr_tr.json)
//   key: tuş; key bindings: tuş atamaları (tr_tr.json); key layout: tuş düzeni; pack default: paket varsayılanı
//   not set: Atanmamış (the game's own word for an unbound key)
//   Controls page: Kontroller (tr_tr.json "Kontroller"); Video Settings: Görüntü Ayarları (in-game name, Title Case)
//   crash: çökmek, çökme (tr_tr.json: "oyunu çökert"); crash report: çökme raporu; game session: oyun oturumu
//   memory: bellek (Microsoft; players also say RAM); graphics: grafikler; graphics level: grafik seviyesi
//   shaders: gölgelendiriciler (tr_tr.json's word in the Fabulous tooltip); crosshair: imleç (tr_tr.json)
//   server: sunucu; online/offline: çevrim içi / çevrim dışı; the server operator: sunucu yöneticisi
//   release (on GitHub): sürüm; version: sürüm; game log: oyun günlüğü
//   Check and repair: “Kontrol et ve onar”, in quotes inside sentences; page names inside sentences are bare and
//   followed by "sayfası" ("Yardım sayfasında"), except Ana sayfa, which takes its suffix directly ("Ana sayfadan").
//   retry: Tekrar dene (button), "tekrar denenmeli" (sentence); select: seç; sign in: giriş yap
import type { Texts, Translation } from './en.ts';

const list = (names: string[]) => new Intl.ListFormat('tr', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

// Only used in this file's own sentences, always followed by "uygulaması" so no suffix lands on the name.
const launcher: Texts['launcher'] = {
  official: 'Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'başlatıcı',
};

export const tr: Translation = {
  languageName: 'Türkçe',
  locale: 'tr',
  startFailed: 'CosmioCraft başlatılamadı. Uygulama kapatılıp yeniden açılmalı.',

  nav: {
    label: 'Sayfalar',
    home: 'Ana sayfa',
    guide: 'Paket rehberi',
    screenshots: 'Ekran görüntüleri',
    controls: 'Kontroller',
    extras: 'Ekstralar ve grafikler',
    performance: 'Performans',
    settings: 'Ayarlar',
    help: 'Yardım',
  },

  problems: {
    'rate-limited':
      'GitHub şu anda bu bağlantıdan gelen istekleri sınırlıyor. Daha sonra tekrar denenmeli; sınır bir saat içinde kalkar.',
    'needs-newer-app':
      'Bu paket sürümü uygulamanın daha yeni bir sürümünü gerektiriyor. Önce uygulama güncellenmeli, sonra tekrar denenmeli.',
    'bad-release':
      "GitHub'daki paket sürümü eksik ya da bozuk, bu yüzden yüklenemiyor. Daha sonra tekrar denenmeli.",
    'cant-tell':
      "Uygulama Minecraft'ın açık olup olmadığını anlayamıyor. Oyun kapatılmalı, sonra kapalı olduğu onaylanmalı.",
    'game-running': 'Minecraft açık. Önce kapatılmalı: oyun kapanırken ayarlarının üzerine yazar.',
    'launcher-running':
      'Başlatıcı açık. Önce kapatılmalı: başlatıcı kapanırken ayarlarının üzerine yazar.',
    busy: 'Bir yükleme ya da güncelleme sürüyor. Bitmesi beklenmeli.',
    'not-installed': 'Paket bu oyun klasöründe yüklü değil.',
    offline: "GitHub'a ulaşılamıyor. İnternet bağlantısı kontrol edilip tekrar denenmeli.",
    damaged: 'Bir indirme birkaç kez bozuk geldi. Daha sonra tekrar denenmeli.',
    'read-only': 'Oyun klasörü değiştirilemiyor. Klasörün salt okunur olmadığı kontrol edilmeli.',
    'disk-full': 'Disk dolu. Yer açılıp tekrar denenmeli.',
    disk: 'Oyun klasöründeki bir dosya değiştirilemedi. Tekrar denenmeli.',
    cancelled: 'Durduruldu. Hiçbir değişiklik yapılmadı.',
    'no-minecraft-folder':
      'Minecraft bu bilgisayarda henüz başlatılmamış. Başlatıcı bir kez açılıp giriş yapılmalı, ardından tekrar denenmeli.',
    'launcher-not-set-up':
      'Minecraft Launcher kurulumu tamamlanmamış. Başlatıcı bir kez açılmalı, giriş yapılıp kapatılmalı, ardından tekrar denenmeli.',
    'launcher-file':
      'Başlatıcının kurulum listesi okunamadı ya da değiştirilemedi. Başlatıcı kapatılıp tekrar denenmeli.',
    'missing-requirement':
      'Seçilen bir isteğe bağlı mod başka bir modu da gerektiriyor. İkisi birden seçilmeli ya da hiçbiri seçilmemeli.',
    'not-enough-space': 'Diskte paket için yeterli yer yok. Yer açılıp tekrar denenmeli.',
    'java-download':
      'NeoForge yükleyicisinin gerektirdiği Java 21 indirilemedi. İnternet bağlantısı kontrol edilip tekrar denenmeli.',
    neoforge:
      'NeoForge yükleyicisi başarısız oldu. Tekrar denenmeli; yine başarısız olursa Yardım sayfasından bir sorun raporu oluşturulmalı.',
    'shared-folder':
      "Oyun klasörü Minecraft'ın kendi dosyalarını da içerdiği için kenara alınamıyor. Bunun yerine Yardım sayfasındaki “Kontrol et ve onar” aracı kullanılmalı.",
    'reinstall-stuck':
      'Yeniden yükleme başarısız oldu ve önceki oyun klasörü geri yüklenemedi. Veri kaybı yok: klasör aşağıda listeleniyor.',
    'reinstall-copy-back':
      'Paket yeniden yüklendi ancak bazı dosyalar geri kopyalanamadı. Hepsi aşağıda listelenen önceki oyun klasöründe duruyor.',
    unknown:
      'Beklenmeyen bir hata oluştu. Tekrar denenmeli; sorun sürerse Yardım sayfasından bir sorun raporu oluşturulmalı.',
  },

  sidebar: {
    packVersion: (version) => `Paket ${version}`,
    appVersion: (version) => `Uygulama ${version}`,
  },

  appUpdate: {
    check: 'Güncellemeleri denetle',
    checkAgain: 'Tekrar denetle',
    checking: 'Uygulama güncellemeleri denetleniyor',
    current: 'Uygulama güncel.',
    downloading: (version, percent) => `Uygulamanın ${version} sürümü indiriliyor: %${percent}`,
    downloadingAny: (version) => `Uygulamanın ${version} sürümü indiriliyor`,
    failed: {
      offline: "Güncelleme denetlenemedi: GitHub'a ulaşılamıyor.",
      'rate-limited': 'Güncelleme denetlenemedi: GitHub şu anda istekleri sınırlıyor.',
      damaged: 'Uygulama güncellemesi bozuk geldi. Bir sonraki denetimde yeniden indirilir.',
      disk: 'Uygulama güncellemesi kaydedilemedi. Diskteki boş alan kontrol edilmeli.',
      unknown: 'Uygulama güncellenemedi. Uygulama daha sonra tekrar dener.',
    },
    limitedUntil: (time) =>
      `Güncelleme denetlenemedi: GitHub istekleri ${time} saatine kadar sınırlıyor.`,
    ready: (version) => `Uygulamanın ${version} sürümü yüklenmeye hazır.`,
    restart: 'Güncellemek için yeniden başlat',
    out: (version) => `Uygulamanın ${version} sürümü kullanılabilir.`,
    download: 'İndir',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'Paket kuruluyor',
      update: 'Paket güncelleniyor',
      repair: 'Paket onarılıyor',
      reinstall: 'Paket yeniden kuruluyor',
      extras: 'Ekstralar değiştiriliyor',
      uninstall: 'Paket kaldırılıyor',
      cleanup: 'Eski dosyalar temizleniyor',
      settings: 'Oyundaki bir değişiklik kaydediliyor',
      check: 'Paket dosyaları kontrol ediliyor',
    },
    withPercent: (name, percent) => `${name}, %${percent}`,
    closeStops: (job) => `${job}. Uygulama şimdi kapatılırsa işlem durur.`,
    closeWaits: (job) => `${job}. Artık durdurulamaz, bu yüzden uygulama işlem bitince kapanır.`,
    stopAndClose: 'Durdur ve kapat',
    closeWhenDone: 'Bitince kapat',
    keepOpen: 'Uygulamayı açık tut',
    closing: 'Uygulama bu işlem biter bitmez kapanır.',
  },
  broken: {
    title: 'Bu sayfa çalışmayı durdurdu',
    about: 'Gösterilirken bir sorun oluştu. Uygulamanın geri kalanı çalışmaya devam ediyor.',
    home: 'Ana sayfaya git',
    again: 'Yeniden göster',
  },
  gameCheck: {
    closed: 'Minecraft kapalı',
    retryNow: 'Değişiklik şimdi tekrar denenmeli.',
  },
  // Placed before the verb: "Oyun yüklenirken durdu.", "Yüklenirken durdu".
  gamePlace: {
    loading: 'yüklenirken',
    titleScreen: 'başlık ekranında ya da bir menüdeyken',
    joining: 'bir dünyaya katılırken',
    joiningServer: (server) => `${server} sunucusuna katılırken`,
    inWorld: 'bir dünyadayken',
    inServer: (server) => `${server} sunucusundaki bir dünyadayken`,
    singleplayer: 'tek oyunculu bir dünyadayken',
    closed: 'normal şekilde kapanarak',
  },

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
    rateLimited:
      'GitHub şu anda bu bağlantıdan gelen istekleri sınırlıyor; daha yeni bir paket olabilir. Uygulama daha sonra tekrar bakar.',
    rateLimitedUntil: (time) =>
      `GitHub bu bağlantıdan gelen istekleri ${time} saatine kadar sınırlıyor; daha yeni bir paket olabilir.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version}, uygulamanın ${app} veya daha yeni bir sürümünü gerektiriyor. Önce uygulama güncellenmeli; güncelleme hazır olduğunda kenar çubuğunda görünür.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version}, bu uygulamanın daha yeni bir sürümünü gerektiriyor. Önce uygulama güncellenmeli; güncelleme hazır olduğunda kenar çubuğunda görünür.`,
    badRelease: (version) =>
      `CosmioCraft ${version} GitHub'da var, ancak dosyaları eksik ya da bozuk, bu yüzden henüz yüklenemiyor.`,
    badReleaseAny:
      "GitHub'daki en yeni paket sürümü eksik ya da bozuk, bu yüzden henüz yüklenemiyor.",
    cacheDisk:
      'Uygulamanın önbellek klasörüne yazılamıyor, bu yüzden en yeni paket okunamıyor. Diskteki boş alan kontrol edilmeli.',
    checking: 'Paket kontrol ediliyor',
    failed: 'Paket kontrolü başarısız oldu',
    failedLead: 'Oyun klasörü okunamadı.',
    tryAgain: 'Tekrar dene',
    title: {
      ready: 'Oynamaya hazır',
      update: 'Güncelleme mevcut',
      'not-installed': 'Yüklü değil',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} yüklü. Oynamak için başlatıcıdaki CosmioCraft örneği başlatılmalı.`
        : `CosmioCraft ${version} yüklü. Oynamak için ${launcher[name ?? 'official']} uygulaması açılmalı, CosmioCraft seçilip Oyna düğmesine basılmalı.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} kullanılabilir (yüklü sürüm: ${installed}). Sunucu eski bir paketi kabul etmeyebilir.`,
    notInstalledLead:
      'Paket, mevcut Minecraft başlatıcısına yüklenir. Yükleme birkaç dakika sürer; mevcut dünyalar ve ayarlar değişmez.',
    setUp: 'Kur',
    updateNow: 'Şimdi güncelle',
    crashed: 'Son oyun oturumu çöktü.',
    seeWhy: 'Ayrıntıları göster',
    offline: "GitHub'a ulaşılamıyor; daha yeni bir paket olabilir.",
    noRelease: "GitHub'da henüz paket sürümü yok.",
    whatsNew: (version) => `${version} sürümündeki değişiklikler`,
    allReleases: 'Tüm sürümler',
    releasePage: 'Sürüm sayfası',
    noNotes: 'Bu sürümün notu yok.',
    serverTitle: 'Sunucu başka bir sürümde',
    serverLead: (server, installed) =>
      `Sunucu CosmioCraft ${server} kullanıyor; bu bilgisayarda ${installed} var. Sunucu farklı bir sürümü reddedebilir.`,
    versions: { installed: 'Yüklü', newest: 'En yeni sürüm', server: 'Sunucu' },
    installVersion: (version) => `${version} sürümünü yükle`,
    serverReason: (version) => `Sunucu ${version} kullanıyor.`,
    serverNotPublished: (version) =>
      `Sunucu CosmioCraft ${version} bildiriyor; bu yayımlanmış bir sürüm değil, bu yüzden onun için hiçbir şey yüklenmiyor.`,
    back: (version) => `${version} sürümüne dön`,
    backReason: (version) => `${version}, son güncellemeden önceki sürüm.`,
    cancel: 'İptal',
    changes: {
      heading: (from, to) => `${from} sürümünden ${to} sürümüne`,
      added: (names) => `Eklenen modlar: ${list(names)}`,
      removed: (names) => `Kaldırılan modlar: ${list(names)}`,
      updated: (names) => `Güncellenen modlar: ${list(names)}`,
      chaptersAdded: (titles) => `Yeni görev bölümleri: ${list(titles)}`,
      chaptersRemoved: (titles) => `Kaldırılan görev bölümleri: ${list(titles)}`,
      keysAdded: (labels) => `Yeni tuşlar: ${list(labels)}`,
      more: (n) => `${n} tane daha`,
      none: 'Modlar, görev bölümleri ve tuşlar aynı kalıyor.',
    },
  },

  controls: {
    title: 'Kontroller',
    loading: 'Tuş atamaları okunuyor',
    failed: 'Tuş atamaları okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled: 'Paket kendi tuş düzenini içerir. Önce paket Ana sayfadan yüklenmeli.',
    noPackData:
      "Paketin tuş düzeni GitHub'dan indirilemedi. İnternet bağlantısı kontrol edilip tekrar denenmeli.",
    notPlayed: 'Oyun henüz paketle başlatılmadı. Bunlar varsayılan tuşlar.',
    allPack: 'Tüm tuşlar paketin düzeniyle aynı.',
    yours: (n) => `${n} tuş paketin düzeninden farklı.`,
    clashes: (n) => `${n} tuş iki eyleme birden atanmış.`,
    reset: 'Tüm tuşları paketin düzenine sıfırla',
    resetQuestion:
      'Değiştirilenler de dahil tüm tuşlar paketin düzenine döner. Mevcut ayarların bir kopyası oyun klasöründeki yedeklere kaydedilir.',
    resetConfirm: 'Tuşları sıfırla',
    cancel: 'İptal',
    resetDone:
      'Tuşlar paketin düzenine sıfırlandı. Değişiklik oyunun bir sonraki açılışında geçerli olur.',
    groups: 'Tuş grupları',
    allGroups: 'Tüm tuşlar',
    find: 'Tuş bul',
    findHint: 'Ad ya da tuş, örneğin Alt+J',
    count: (n) => `${n} tuş`,
    noMatch: (query) => `“${query}” ile eşleşen tuş yok.`,
    notSet: 'Atanmamış',
    packKey: (name) => `Paket varsayılanı: ${name}.`,
    usePackKey: 'Paket varsayılanını kullan',
    sameKeyAs: (labels) => `Bu tuş şunlar için de kullanılıyor: ${labels.join(', ')}.`,
    changeHint: 'Bir tuş, seçilerek değiştirilir. Oyun kapalı olmalı.',
    changeKey: (label, key) => `${label}: ${key}. Değiştir`,
    recording: (label) => `Yeni tuş: ${label}`,
    pressKey: 'Bir tuşa bas ya da buraya tıkla',
    noKey: 'Tuş yok',
    keyUnusable: 'Bu tuş oyunda kullanılamaz.',
    keySet: 'Tuş değiştirildi. Değişiklik oyunun bir sonraki açılışında geçerli olur.',
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `Mod klasörünün eski yedekleri Geri Dönüşüm Kutusu'na taşındı: ${list(names)}.`,
      mac: (names) => `Mod klasörünün eski yedekleri Çöp Kutusu'na taşındı: ${list(names)}.`,
      linux: (names) => `Mod klasörünün eski yedekleri Çöp Kutusu'na taşındı: ${list(names)}.`,
    },
    preparing: 'Gerekli değişiklikler kontrol ediliyor',
    steps: {
      'pack-data': 'Paket verileri indiriliyor',
      checking: 'Dosyalar kontrol ediliyor',
      java: 'Java 21 indiriliyor',
      neoforge: 'NeoForge yükleniyor',
      mods: 'Modlar indiriliyor',
      settings: 'Tuşlar ve ayarlar uygulanıyor',
      profile: 'CosmioCraft başlatıcıya ekleniyor',
      moving: 'Eski dosyalar taşınıyor',
      removing: 'Dosyalar kaldırılıyor',
    },
    filesDone: (done, total) => `${done}/${total} dosya`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)} MB`,
    stop: 'Durdur',
    download: (files, bytes) => `İndirilecek ${files} dosya (${mb(bytes)} MB).`,
    nothingToDownload: 'Tüm dosyalar mevcut.',
    javaToo: 'NeoForge yükleyicisi Java 21 gerektirir; Java 21 de indirilir (yaklaşık 50 MB).',
    neoForgeToo: 'NeoForge da başlatıcıya eklenir.',
    moveOld: (n) => `${n} eski paket dosyası bir yedek klasörüne taşınır.`,
    foreign: (n) =>
      `Bu klasördeki diğer ${n} mod dosyasını bir yedek klasörüne taşı; böylece oyun yalnızca paketi yükler.`,
    newExtras: 'Yeni isteğe bağlı modlar',
    extras: 'İsteğe bağlı modlar',
    needs: (names) =>
      names.length === 1 ? `Gereken mod: ${list(names)}.` : `Gereken modlar: ${list(names)}.`,
    comesWith: (names) =>
      names.length === 1
        ? `Birlikte gelen mod: ${list(names)}.`
        : `Birlikte gelen modlar: ${list(names)}.`,
    noLauncherFolder:
      'Minecraft bu bilgisayarda henüz başlatılmamış. Başlatıcı bir kez açılıp giriş yapılmalı, ardından buraya dönülmeli.',
    launcherNotSetUp:
      'Minecraft Launcher kurulumu tamamlanmamış. Başlatıcı bir kez açılmalı, giriş yapılıp kapatılmalı, ardından buraya dönülmeli.',
    missing: (names) =>
      `${list(names)} başka bir isteğe bağlı modu da gerektiriyor. İkisi birden seçilmeli ya da hiçbiri seçilmemeli.`,
    space: (need, free) => `Paket bu diskte ${mb(need)} MB gerektiriyor; boş alan ${mb(free)} MB.`,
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
        ? 'Tüm paket dosyaları sağlam. Onarım gerekmedi.'
        : `Eksik ya da bozuk ${n} dosya geri yüklendi.`,
    extrasDone: 'Kaydedildi. İsteğe bağlı modlar oyunun bir sonraki açılışında değişir.',
    theirs: (n) => `Paketin parçası olmayan ${n} mod yerinde bırakıldı.`,
    check: {
      allMatch: (n, version) => `${n} paket dosyasının tümü CosmioCraft ${version} ile eşleşiyor.`,
      differ: (n, version) => `CosmioCraft ${version} ile ${n} fark var:`,
      missing: 'Eksik',
      changed: 'Değişmiş: bozuk ya da başka bir derleme',
      disabled: 'Kapalı',
      extra: 'Pakette yok',
      neoForgeOther: (found, needed) => `Sürüm ${found}; paket ${needed} sürümünü istiyor`,
      neoForgeMissing: (needed) => `${needed} sürümü yüklü değil`,
      more: (n) => `ve ${n} tane daha`,
    },
    movedAdded: (n, folder) =>
      `Paketin parçası olmayan ${n} mod, oyun klasöründeki backups/${folder} klasörüne taşındı.`,
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version} bu bilgisayarda zaten kurulu.`,
      folder: (folder) => `Oyun klasörü: ${folder}`,
      launcher: (name) => `Başlatıcı: ${name}`,
      use: 'Bu kurulumu kullan',
      orAgain: 'Uygulama onu olduğu yerde yönetir. Ya da aşağıdan yeniden kurulabilir.',
      played: 'Paketin oynandığı klasörler',
      playedNote: 'Bunlardan birine kurmak, içindeki dünyaları ve ayarları korur.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) => `Bu örnekte paketin ihtiyaç duyduğu NeoForge ${version} var.`,
      missing: (neoForge, minecraft) =>
        `Bu örnekte NeoForge yok. Önce başlatıcıda Minecraft ${minecraft} için NeoForge ${neoForge} eklenmeli.`,
      wrong: (has, neoForge) =>
        `Bu örnekte NeoForge ${has} var, ama paketin NeoForge ${neoForge} sürümüne ihtiyacı var. Önce başlatıcıda değiştirilmeli.`,
      needs: (neoForge, minecraft) =>
        `Örneğin Minecraft ${minecraft} ve NeoForge ${neoForge} gerektirir.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, NeoForge yok`,
    },
    steps: { launcher: 'Başlatıcı', server: 'Sunucu', install: 'Yükleme' },
    stepsLabel: 'Kurulum adımları',
    looking: 'Başlatıcılar aranıyor',
    launcherTitle: 'Minecraft başlatıcısı',
    launcherLead:
      'CosmioCraft, paketi mevcut bir başlatıcıya yükler. Giriş yapmak ve oyunu başlatmak yine o başlatıcıda yapılır.',
    launcherLabel: 'Başlatıcı',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Başka bir başlatıcı',
    },
    foundAt: (folder) => `Bulundu. Oyun klasörü: ${folder}`,
    found: 'Bu bilgisayarda bulundu',
    notFound: 'Bu bilgisayarda bulunamadı',
    otherDetail:
      'Prism, CurseForge, MultiMC ya da başka bir başlatıcı: başlatıcının örnek klasörü seçilmeli; CosmioCraft paketi oraya yükler.',
    noneFound: {
      before: 'Bu bilgisayarda başlatıcı bulunamadı. Minecraft Launcher, ',
      link: 'minecraft.net',
      after:
        ' adresinden yüklenmeli, ardından buraya dönülmeli ya da başka bir başlatıcının klasörü seçilmeli.',
    },
    notThere: (name) =>
      `${name} bu bilgisayarda yüklü değil. Önce yüklenmeli ya da başka bir başlatıcı seçilmeli.`,
    ownProfile:
      'Paketin kendi profili ya da örneği olur. Diğer dünyalar, paketler ve ayarlar değişmez.',
    pickFolder: 'Örnek klasörünü seç',
    pickAnother: 'Başka bir klasör seç',
    picked: (folder) => `Yükleme konumu: ${folder}`,
    select: 'Seç',
    instances: 'Bu bilgisayarda bulunan örnekler',
    folderProblems: {
      'not-found': 'Klasör mevcut değil.',
      'not-a-folder': 'Yol bir dosyayı gösteriyor, klasörü değil.',
      'not-absolute': 'Yol tam bir klasör yolu değil.',
      empty: 'Klasör seçilmedi.',
    },
    needFolder: 'Önce örnek klasörü seçilmeli.',
    continue: 'Devam et',
    back: 'Geri',
    serverTitle: 'Sunucu',
    serverSet: (address) => `Ana sayfa, ${address} sunucusunun durumunu gösterir.`,
    skip: 'Atla',
    installTitle: 'Yükleme',
    installLead:
      'İsteğe bağlı modlar seçilebilir, ardından yükleme başlatılır. Yükleme birkaç dakika sürer.',
    goHome: 'Ana sayfaya git',
  },

  extras: {
    title: 'Ekstralar ve grafikler',
    loading: 'Görüntü ayarları okunuyor',
    failed: 'Görüntü ayarları okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled:
      'Önce paket Ana sayfadan yüklenmeli. Grafik seviyesi daha sonra burada ayarlanır.',
    graphics: 'Grafikler',
    level: 'Grafik seviyesi',
    levels: { low: 'Düşük', medium: 'Orta', high: 'Yüksek' },
    levelNotes: {
      low: 'Eski dizüstü bilgisayarlar için: kısa görüş mesafesi, basit yapraklar, bulut ve gölge yok.',
      medium: 'Çoğu bilgisayar için: dengeli kare hızında sunucunun tam görüş mesafesi.',
      high: 'Oyun bilgisayarları için: uzun görüş mesafesi, 3D bulutlar ve tüm efektler.',
    },
    ownMix:
      'Özel görüntü ayarları kullanılıyor. Bir seviye seçmek görüş mesafesini, yaprakları, parçacıkları, gölgeleri, bulutları ve ışıklandırmayı değiştirir.',
    suits: (level) =>
      `Bu bilgisayar için önerilen: ${level}. Tek tek ayarlar oyundaki Görüntü Ayarları menüsünden yine değiştirilebilir.`,
    apply: 'Uygula',
    undo: 'Geri al',
    saving: 'Kaydediliyor',
    saved: 'Kaydedildi. Oyunun bir sonraki açılışında geçerli olur.',
    mods: 'İsteğe bağlı modlar',
    modsFailed: 'İsteğe bağlı modlar okunamadı.',
    modsOffline:
      "Paketin isteğe bağlı mod listesi GitHub'dan indirilemedi. İnternet bağlantısı kontrol edilmeli.",
    applyMods: (n) => `${n} değişikliği uygula`,
  },

  settings: {
    title: 'Ayarlar',
    game: 'Oyun',
    launcher: 'Başlatıcı',
    launcherNames: {
      official: 'Minecraft Launcher, “CosmioCraft” kurulumu',
      sklauncher: 'SKlauncher, “CosmioCraft” profili',
      other: 'Başka bir başlatıcı, ayrı bir CosmioCraft örneğiyle',
    },
    noLauncher: 'Seçilmedi. Paket yüklenirken sorulur.',
    gameFolder: 'Oyun klasörü',
    noGameFolder: 'Yok. Paket yüklenirken oluşturulur.',
    openFolder: 'Klasörü aç',
    opened: {
      windows: "Dosya Gezgini'nde açıldı.",
      mac: "Finder'da açıldı.",
      linux: 'Dosya yöneticisinde açıldı.',
    },
    memory: 'Oyun belleği',
    memoryLoading: 'Başlatıcı ayarları okunuyor',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Bu bilgisayarda bu paket için önerilen miktar (bilgisayardaki bellek: ${computerGb} GB).`,
    memoryLow: 'Bu paket için çok az: oyun takılabilir ya da çökebilir.',
    memoryHigh: 'Paketin ihtiyacından fazla; diğer programlara daha az bellek kalır.',
    memoryElsewhere: (gb, computerGb) =>
      `Başlatıcıda, CosmioCraft örneği için ayarlanır. Önerilen: ${gb} GB (bu bilgisayarda ${computerGb} GB var).`,
    memoryNoProfile: 'Başlatıcıda henüz CosmioCraft kurulumu yok. Paket yüklenirken oluşturulur.',
    save: 'Kaydet',
    saving: 'Kaydediliyor',
    undo: 'Geri al',
    memorySaved: (gb) => `Kaydedildi. Oyun bir sonraki açılışından itibaren ${gb} GB kullanır.`,
    server: 'Sunucu',
    serverAddress: 'Sunucu adresi',
    noServer: 'Ayarlanmadı. Adresi sunucu yöneticisi verir.',
    change: 'Değiştir',
    app: 'Uygulama',
    language: 'Dil',
    version: 'Sürüm',
    fix: 'Bakım',
    cleanup: {
      listTitle: 'Bulunan kalıntılar',
      name: 'Eski dosyaları temizle',
      about:
        'Önceki yüklemelerden kalan dosyaları arar: indirilmiş sürümler, yardımcı betikler, geçici dosyalar, eski PowerShell menüsü ve fazladan başlatıcı kurulumları.',
      look: 'Ara',
      looking: 'Aranıyor',
      nothing: 'Kalan dosya bulunamadı.',
      found: (n) => `Kalan ${n} öğe bulundu.`,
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
        'Seçilen bir oyun klasörü kaldırılırsa içindeki dünyalar ve ekran görüntüleri de kaldırılır.',
      move: {
        windows: "Seçilenleri Geri Dönüşüm Kutusu'na taşı",
        mac: "Seçilenleri Çöp Sepeti'ne taşı",
        linux: 'Seçilenleri çöpe taşı',
      },
      moving: 'Kaldırılıyor',
      removed: (n) => `${n} öğe kaldırıldı.`,
      failed: (names) =>
        names.length === 1
          ? `Şu öğe kaldırılamadı: ${list(names)}. Onu kullanan program kapatılıp tekrar denenmeli.`
          : `Şu öğeler kaldırılamadı: ${list(names)}. Onları kullanan programlar kapatılıp tekrar denenmeli.`,
    },
    reinstall: {
      name: 'Temiz yeniden yükleme',
      about:
        '“Kontrol et ve onar” aracının düzeltemediği bir yükleme için. Oyun klasörü kenara alınır, paket sıfırdan yüklenir; dünyalar, ekran görüntüleri, ayarlar ve tuşlar geri yüklenir.',
      notInstalled: 'Paket yüklü değil.',
      sharedFolder:
        "Oyun klasörü Minecraft'ın kendi dosyalarını da içerdiği için kenara alınamıyor. Paketin dosyalarını Yardım sayfasındaki “Kontrol et ve onar” aracı düzeltir.",
      start: 'Yeniden yükle',
      question:
        'CosmioCraft sıfırdan yeniden yüklensin mi? Tüm modlar yeniden indirilir, bu birkaç dakika sürer. Önce Minecraft ve başlatıcı kapatılmalı.',
      confirm: 'Yeniden yükle',
      cancel: 'İptal',
      stop: 'Durdur',
      done: (version) =>
        `CosmioCraft ${version} yeniden yüklendi; dünyalar, ekran görüntüleri, ayarlar ve tuşlar geri yüklendi.`,
      checkFirst:
        'Önceki oyun klasörü saklanır. Oyun bir kez başlatılıp dünyalar kontrol edildikten sonra kaldırılabilir.',
      oldFolders: (n) =>
        n === 1
          ? 'Temiz yeniden yüklemeden kalan önceki bir oyun klasörü duruyor:'
          : `Temiz yeniden yüklemelerden kalan ${n} önceki oyun klasörü duruyor:`,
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
        'Paketi bu bilgisayardan kaldırır: modlarını ve başlatıcı kurulumunu. Minecraft, diğer kurulumlar ve NeoForge yerinde kalır.',
      notInstalled: 'Paket yüklü değil.',
      start: 'Kaldır',
      question: 'CosmioCraft kaldırılsın mı? Elle silinmedikçe dünyalar oyun klasöründe kalır.',
      setAside: {
        windows: (count) =>
          count === 1
            ? "Temiz yeniden yüklemenin kenara aldığı klasör de Geri Dönüşüm Kutusu'na taşınır."
            : `Temiz yeniden yüklemelerin kenara aldığı ${String(count)} klasör de Geri Dönüşüm Kutusu'na taşınır.`,
        mac: (count) =>
          count === 1
            ? "Temiz yeniden yüklemenin kenara aldığı klasör de Çöp Sepeti'ne taşınır."
            : `Temiz yeniden yüklemelerin kenara aldığı ${String(count)} klasör de Çöp Sepeti'ne taşınır.`,
        linux: (count) =>
          count === 1
            ? 'Temiz yeniden yüklemenin kenara aldığı klasör de çöpe taşınır.'
            : `Temiz yeniden yüklemelerin kenara aldığı ${String(count)} klasör de çöpe taşınır.`,
      },
      folderToo: {
        windows:
          "Tüm oyun klasörünü de Geri Dönüşüm Kutusu'na taşı. Dünyalar, ekran görüntüleri ve ayarlar önce Belgeler klasörüne taşınır.",
        mac: "Tüm oyun klasörünü de Çöp Sepeti'ne taşı. Dünyalar, ekran görüntüleri ve ayarlar önce Belgeler klasörüne taşınır.",
        linux:
          'Tüm oyun klasörünü de çöpe taşı. Dünyalar, ekran görüntüleri ve ayarlar önce Belgeler klasörüne taşınır.',
      },
      confirm: 'Kaldır',
      cancel: 'İptal',
      working: 'Kaldırılıyor',
      done: 'CosmioCraft kaldırıldı.',
      worldsStay: 'Dünyalar oyun klasöründe kalıyor.',
      keptIn: (path) => `Dünyalar, ekran görüntüleri ve ayarlar şuraya taşındı: ${path}.`,
      folderLeft: (path) => `Oyun klasörü kaldırılamadı ve şu konumda duruyor: ${path}.`,
      modsLeft: (path) => `Paketin modları kaldırılamadı; şu konumda duruyorlar: ${path}.`,
      setAsideLeft: (paths) =>
        `Temiz yeniden yüklemenin kenara aldığı bir klasör kaldırılamadı ve yerinde duruyor: ${paths.join(', ')}.`,
    },
    appData: {
      name: 'Uygulama verileri',
      about:
        'Uygulama silindikten sonra kalan ayarlar, indirilenler, performans kontrolleri ve günlük. Kurulu paket ve dünyalar etkilenmez.',
      start: 'Sil',
      question: 'Uygulamanın verileri silinsin mi? Uygulama kapanır.',
      confirm: 'Sil ve kapat',
      cancel: 'İptal',
      working: 'Kapatılıyor',
    },
  },

  help: {
    title: 'Yardım',
    loading: 'Son oyun oturumu okunuyor',
    failed: 'Son oyun oturumu okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled: 'Paket yüklendikten sonra bu sayfa her oyun çökmesinin nedenini gösterir.',
    neverPlayed: 'Oyun henüz paketle başlatılmadı. Bu sayfa her çökmenin nedenini gösterir.',
    normal: 'Son oyun oturumu normal şekilde sona erdi.',
    running: 'Oyun şu anda açık görünüyor.',
    unfinished:
      'Son oyun oturumu kapanmadan sona erdi: oyun dondu ve sonlandırıldı ya da bilgisayar kapandı.',
    crashed: 'Son oyun oturumu çöktü',
    stoppedAt: (place) => `Oyun ${place} durdu.`,
    today: (time) => `Bugün saat ${time}`,
    yesterday: (time) => `Dün saat ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft'ın belleği yetmedi: ayrılan bellek ${gb} GB, paket daha fazlasını gerektiriyor.`,
      outOfMemoryUnknown: "Minecraft'ın belleği yetmedi: paket, ayrılandan fazlasını gerektiriyor.",
      computerOutOfMemory:
        'Oyun çalışırken bilgisayarın belleği tükendi. Oynamadan önce web tarayıcıları gibi diğer programlar kapatılmalı.',
      modMissing: (names) =>
        `Bazı modlar eksik ya da başka bir modun reddettiği bir sürümde: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge modları yükleyemedi.'
          : names.length === 1
            ? `NeoForge şu modu yükleyemedi: ${list(names)}.`
            : `NeoForge şu modları yükleyemedi: ${list(names)}.`,
      modFilesHint:
        'Olası nedenler: bozuk bir dosya ya da elle eklenmiş, paketin sürümleriyle uyuşmayan bir mod.',
      wrongJava: (found, needed) =>
        `Oyun Java ${found} ile başlatıldı; paket Java ${needed} gerektiriyor.`,
      wrongJavaUnknown: (needed) =>
        `Oyun uyumsuz bir Java sürümüyle başlatıldı. Paket Java ${needed} gerektiriyor.`,
      graphicsDriver: 'Oyun grafik sürücüsünde çöktü.',
      graphicsDriverNamed: (driver) => `Oyun grafik sürücüsünde çöktü (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'Bir mod hatayla karşılaştı.'
          : names.length === 1
            ? `Oyun şu modda çöktü: ${list(names)}.`
            : `Oyun şu modlarda çöktü: ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Bir mod oyun kodunu değiştiremedi. Bu, bir mod paketin sürümleriyle uyuşmadığında olur.'
          : `${list(names)} oyun kodunu değiştiremedi. Bu, bir mod paketin sürümleriyle uyuşmadığında olur.`,
      unknown: 'Oyun günlüğü bir neden belirtmiyor.',
    },
    javaFix: {
      official:
        "Minecraft Launcher'da CosmioCraft kurulumu düzenlenmeli, Daha fazla seçenek bölümü açılıp Java yürütülebilir dosyası alanı boşaltılmalı. Böylece başlatıcı kendi Java'sını kullanır.",
      sklauncher:
        "SKlauncher'da CosmioCraft profilinin ayarları açılıp Java otomatik olarak ayarlanmalı.",
      other: 'Başlatıcı, CosmioCraft örneği için Java 21 kullanacak şekilde ayarlanmalı.',
    },
    driverFix: {
      nvidia: "NVIDIA'nın en son sürücüsü yüklenmeli, ardından bilgisayar yeniden başlatılmalı.",
      amd: "AMD'nin en son sürücüsü yüklenmeli, ardından bilgisayar yeniden başlatılmalı.",
      intel: "Intel'in en son sürücüsü yüklenmeli, ardından bilgisayar yeniden başlatılmalı.",
      apple: "Sistem Ayarları'ndan en son macOS güncellemesi yüklenmeli.",
    },
    driverFixUnknown:
      'En son grafik sürücüsü üreticinin web sitesinden yüklenmeli, ardından bilgisayar yeniden başlatılmalı.',
    driverPage: {
      nvidia: 'NVIDIA sürücü sayfası',
      amd: 'AMD sürücü sayfası',
      intel: 'Intel sürücü sayfası',
    },
    memorySuits: (computerGb, gb) =>
      `Bu bilgisayarda ${computerGb} GB bellek var; oyun ${gb} GB kullanabilir.`,
    memoryRaised: (gb) => `Oyunun artık ${gb} GB belleği var; bu, çökme anındakinden fazla.`,
    memoryAtMost:
      'Oyuna bu bilgisayarın ayırabileceği en fazla bellek zaten verilmişti. Oynamadan önce diğer programlar kapatılmalı ya da daha düşük bir grafik seviyesi seçilmeli.',
    memoryInLauncher: (gb) => `Başlatıcı ayarlarında CosmioCraft örneğine ${gb} GB ayrılmalı.`,
    memoryLess: (gb, computerGb) =>
      `Oyun ayrıca bu bilgisayarın ${computerGb} GB belleğinden ${gb} GB kullanacak şekilde ayarlı.`,
    giveMemory: (gb) => `Oyuna ${gb} GB ayır`,
    memoryDone: (gb) => `Kaydedildi. Oyun bir sonraki açılışından itibaren ${gb} GB kullanır.`,
    sendReport:
      'Sorun tekrarlanırsa aşağıdan bir sorun raporu oluşturulup sunucu yöneticisine gönderilmeli.',
    showDetails: 'Oyun günlüğünden alıntıyı göster',
    hideDetails: 'Oyun günlüğünden alıntıyı gizle',
    from: (file) => `Kaynak: ${file}`,
    tools: 'Araçlar',
    repairHint:
      'Aşağıdaki “Kontrol et ve onar” aracı, eksik ya da bozuk her paket dosyasını geri yükler.',
    rule: {
      jars: 'Dosyalar',
      moveJars: (n) =>
        n === 1 ? 'Bir yedek klasörüne taşı' : `${n} dosyayı bir yedek klasörüne taşı`,
      shadersOff: 'Gölgelendiricileri kapat',
      shadersAreOff: 'Gölgelendiriciler kapalı.',
      moved: (n, folder) =>
        n === 1
          ? `1 dosya, oyun klasöründeki backups/${folder} klasörüne taşındı.`
          : `${n} dosya, oyun klasöründeki backups/${folder} klasörüne taşındı.`,
      restored: 'Paketin dosyaları geri yüklendi.',
      undo: 'Geri al',
      undone: 'Değişiklik geri alındı.',
    },
    upload: {
      heading: 'Günlüğü karşıya yükle',
      about:
        'Oyun günlüğü, karşıya yüklenmeden önce temizlenir ve gösterilir. Oyuncu adları, kullanıcı klasörü, adresler, belirteçler ve oturum kimlikleri çıkarılır.',
      prepare: 'Günlüğü temizle',
      cleaning: 'Günlük temizleniyor',
      none: 'Henüz oyun günlüğü yok: oyun paketle hiç başlatılmadı.',
      notice:
        'Karşıya yükleme, bu metni harici bir hizmet olan mclo.gs sitesine koyar ve bağlantıya sahip herkesin açabileceği bir bağlantı oluşturur.',
      preview: (file) => `Temizlenmiş dosya: ${file}`,
      lines: (n) => `${n} satır.`,
      linesCut: (n) =>
        `${n} satır. Günlük, mclo.gs sitesinin sakladığından uzun; başı ve sonu dahil edildi.`,
      send: 'mclo.gs sitesine yükle',
      sending: 'Karşıya yükleniyor',
      cancel: 'İptal',
      sent: 'Günlük karşıya yüklendi.',
      sentNote:
        'Bağlantı, günlüğü mclo.gs sitesinde açar. Bağlantıya sahip herkes günlüğü okuyabilir.',
    },
    startTime: {
      last: (seconds, version) => `Son başlatma: ${seconds} sn (sürüm ${version}).`,
      lastNoVersion: (seconds) => `Son başlatma: ${seconds} sn.`,
      previous: (seconds, version) => `Sürüm ${version}: ${seconds} sn.`,
      none: 'Başlatma süresi: oyun günlüklerinde yok.',
    },
    repair: {
      heading: 'Kontrol et ve onar',
      about:
        'Her paket dosyasını ve başlatıcı kurulumunu doğrular, eksik ya da bozuk olanları geri yükler.',
      check: 'Dosyaları kontrol et',
      checking: 'Dosyalar kontrol ediliyor',
      restore: 'Paket dosyalarını geri yükle',
      restoreNote:
        'Eksik ve değişmiş dosyalar yeniden indirilir. Paketin parçası olmayan modlar, oyun klasöründeki bir yedek klasörüne taşınır.',
      neoForgeElsewhere:
        'NeoForge, başlatıcıdaki örnek ayarlarından seçilir: paketin istediği sürümü orada seçin.',
    },
    report: {
      heading: 'Sorun raporu',
      about:
        'Günlükleri, çökme raporlarını ve paket bilgilerini içeren, sunucu yöneticisi için tek bir dosya. Oturum belirteçleri, kullanıcı adları ve klasör adları dosyadan çıkarılır.',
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
          'Yükleme sırasındaki bir çökme, gerçekleştiği anda bu sayfada açıklanır. Açıklama yoksa yukarıdaki “Kontrol et ve onar” aracıyla eksik ya da bozuk paket dosyaları geri yüklenmeli. Sorun sürerse bir sorun raporu oluşturulup sunucu yöneticisine gönderilmeli.',
      },
      cantJoin: {
        question: 'Sunucuya katılınamıyor',
        answer: [
          { page: 'home', text: 'Ana sayfa' },
          ', sunucunun durumunu ve daha yeni bir paket olup olmadığını gösterir. Oyunda modların ya da sürümlerin uyuşmadığını bildiren bir mesaj, paketin eski olduğunu gösterir. Yanıt vermeyen bir sunucu yeniden başlıyor olabilir.',
        ],
      },
      slow: {
        question: 'Düşük kare hızı ya da takılma',
        answer: (gb) => [
          { page: 'performance', text: 'Performans' },
          ' sayfasındaki bir kontrol, kare hızını sınırlayan parçayı belirtir. ',
          { page: 'extras', text: 'Ekstralar ve grafikler' },
          ` sayfasında Düşük ya da Orta seviye seçilmeli. Oyunun belleği en az ${gb} GB olmalı; daha azsa `,
          { page: 'settings', text: 'Ayarlar' },
          ' sayfasından artırılmalı.',
        ],
      },
      crosshair: {
        question: 'İmlecin yanındaki simge',
        answer: (key) =>
          `Quark'ın döndürme kilidi açık: yerleştirilen her blok aynı yöne bakar. ${key} tuşu kilidi açıp kapatır.`,
        noKey: [
          "Quark'ın döndürme kilidi açık: yerleştirilen her blok aynı yöne bakar. Kilide atanmış bir tuş yok. ",
          { page: 'controls', text: 'Kontroller' },
          ' sayfasında kilit için paket varsayılanı kullanılmalı, ardından o tuşa basılmalı.',
        ],
      },
      looks: {
        question: 'Oyun farklı görünüyor',
        answer: (key) =>
          `${key} tuşu Iris gölgelendiricilerini açıp kapatır. Önceki görünüme dönmek için ${key} tuşuna yeniden basılmalı.`,
      },
    },
  },

  guide: {
    cached: (version) => `CosmioCraft ${version}, uygulamanın en son indirdiği haliyle.`,
    title: 'Paket rehberi',
    loading: 'Paket verileri okunuyor',
    offline:
      "Paket verileri GitHub'dan indirilemedi. İnternet bağlantısı kontrol edilip tekrar denenmeli.",
    tryAgain: 'Tekrar dene',
    installed: (version) => `Yüklü sürüm: CosmioCraft ${version}.`,
    latest: (version) => `En yeni sürüm: CosmioCraft ${version}. Paket henüz yüklü değil.`,
    view: 'Göster',
    views: { mods: 'Modlar', chapters: 'Görev bölümleri' },
    mods: 'Modlar',
    modCount: (n) => `${n} mod`,
    libraries: 'Kütüphaneler',
    find: 'Mod bul',
    findHint: 'Ad ya da açıklamadaki bir sözcük, örneğin backpack',
    noMatch: (words) => `“${words}” ile eşleşen mod yok.`,
    newIn: (version) => `${version} sürümünde yeni`,
    otherMods: 'Diğer modlar',
    optional: 'İsteğe bağlı: Ekstralar ve grafikler sayfasında açılıp kapatılır.',
    library: 'Kütüphane: diğer modlar buna ihtiyaç duyar; kendisi bir şey eklemez.',
    shaderPack: "Gölgelendirici paketi: oyunda Iris'in Shader Paketleri menüsünden seçilir.",
    gunPack: 'Timeless and Classics Zero için silah paketi: sunucuda ve her oyunda yüklüdür.',
    comesWith: (names) =>
      `${list(names)} ile birlikte, Ekstralar ve grafikler sayfasından yüklenir.`,
    page: 'Mod sayfası',
    chapters: 'Görev bölümleri',
    chapterCount: (chapters, quests) => `${chapters} bölüm, ${quests} görev`,
    questCount: (n) => `${n} görev`,
    bookNote: [
      'Görev kitabı oyunda kendi tuşuyla açılır; bu tuş ',
      { page: 'controls', text: 'Kontroller' },
      ' sayfasında yer alır. Görev ilerlemesini sunucu saklar.',
    ],
    noBook: 'Bu paket sürümünde görev kitabı yok.',
    ungrouped: 'Bölümler',
    neededBy: (names) => `Gerektiren modlar: ${names.join(', ')}.`,
    findQuest: 'Görev bul',
    findQuestHint: 'Başlık ya da hedef, örneğin Moon',
    questMatches: (n) => `${n} görev eşleşiyor`,
    noQuestMatch: (words) => `“${words}” ile eşleşen görev yok.`,
    questOptional: 'İsteğe bağlı',
    questRepeatable: 'Tekrarlanabilir',
    questTasks: 'Hedefler',
    questAfter: (titles) => `Gerekli: ${titles.map((title) => `“${title}”`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `Elde et: ${what} × ${count}` : `Elde et: ${what}`),
      kill: (what, count) => (count > 1 ? `Yen: ${what} × ${count}` : `Yen: ${what}`),
      advancement: (what) => `Gelişme: ${what}`,
      structure: (what) => `Bul: ${what}`,
      biome: (what) => `Biyomu ziyaret et: ${what}`,
      dimension: (what) => `Git: ${what}`,
      stat: (what, count) => `İstatistik ${what}: ${count}`,
      checkmark: (what) => `Kitapta işaretle: ${what}`,
      tick: 'Kitapta işaretle',
      other: 'Rehberin açıklamadığı bir hedef',
    },
  },

  screenshots: {
    title: 'Ekran görüntüleri',
    loading: 'Ekran görüntüleri okunuyor',
    failed: 'Ekran görüntüleri okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled:
      'Önce paket Ana sayfadan yüklenmeli. Oyunun ekran görüntüleri daha sonra burada listelenir.',
    count: (n) => `${n} görüntü`,
    openFolder: 'Klasörü aç',
    empty: 'Henüz ekran görüntüsü yok. Oyunda F2 tuşu bir ekran görüntüsü kaydeder.',
    emptyKey: (key) =>
      `Henüz ekran görüntüsü yok. Oyunda ${key} tuşu bir ekran görüntüsü kaydeder.`,
    picture: (when) => `Ekran görüntüsü, ${when}`,
    position: (n, total) => `${n}/${total}`,
    previous: 'Önceki',
    next: 'Sonraki',
    all: 'Tüm ekran görüntüleri',
    copy: 'Görüntüyü kopyala',
    copied: 'Panoya kopyalandı.',
    open: 'Aç',
    show: 'Klasörde göster',
    trash: {
      windows: "Geri Dönüşüm Kutusu'na taşı",
      mac: "Çöp Sepeti'ne taşı",
      linux: 'Çöpe taşı',
    },
    trashed: {
      windows: "Geri Dönüşüm Kutusu'na taşındı.",
      mac: "Çöp Sepeti'ne taşındı.",
      linux: 'Çöpe taşındı.',
    },
    unreadable: 'Bu görüntü okunamadı.',
    megabytes: (amount) => `${amount} MB`,
    kilobytes: (amount) => `${amount} KB`,
    keys: 'Ok tuşları önceki ve sonraki görüntüye geçer; Esc tuşu tüm görüntülere geri döner.',
  },

  performance: {
    title: 'Performans',
    loading: 'Oyun bilgileri okunuyor',
    failed: 'Performans kontrolü okunamadı.',
    tryAgain: 'Tekrar dene',
    notInstalled:
      'Önce paket Ana sayfadan yüklenmeli. Performans kontrolü, oyunu çalışırken kaydeder.',
    lead: 'Performans kontrolü, oyun her zamanki gibi oynanırken işlemciyi, ekran kartını ve belleği kaydeder; ardından kare hızını neyin sınırladığını ve hangi değişikliğin yardımcı olacağını belirtir.',
    kind: 'Tür',
    kinds: {
      play: 'Normal oyun',
      fixed: 'Sabit test',
    },
    fixedLead:
      'Sabit test oyunda bir dakika sürer. Görüş, kare hızı sınırı ve dikey senkronizasyon olmadan oyuncunun çevresinde döner; böylece aynı yerden alınan sonuçlar, örneğin bir ayar değişikliğinden önce ve sonra, karşılaştırılabilir.',
    fixedRunning:
      'Oyun çalışıyor. Sabit test, oyun penceresi öne geldiğinde ve açık menü olmadığında başlar. Hareket etmek, hasar almak ya da menü açmak testi durdurur.',
    fixedWaiting:
      'Oyun penceresi bekleniyor. Test, pencere öne geldiğinde ve açık menü olmadığında başlar.',
    fixedNote: 'Oyunda hareket etmek, hasar almak ya da menü açmak testi sonuçsuz durdurur.',
    length: 'Süre',
    minutes: (n) => `${n} dakika`,
    gameRunning:
      'Oyun çalışıyor. Kontrol sırasında kalabalık bir yerde her zamanki gibi oynanmalı: bir üste, bir köyde, bir savaşta. Uygulama oyunun arkasında kalabilir.',
    gameClosed: 'Önce oyun başlatılmalı: kontrol, oyunu çalışırken kaydeder.',
    gameUnknown:
      'Uygulama oyunun çalışıp çalışmadığını anlayamıyor. Çalışmıyorsa önce oyun başlatılmalı.',
    start: 'Kontrolü başlat',
    starting: 'Başlatılıyor',
    problems: {
      'game-not-running': 'Oyun paketle çalışmıyor. Önce oyun, ardından kontrol başlatılmalı.',
      'cant-measure':
        'Bu bilgisayar oyunun nasıl çalıştığını bildirmedi, bu yüzden kontrol kayıt yapamadı. Ayrıntılar uygulamanın günlüğünde.',
      'not-installed': 'Paket bu oyun klasöründe yüklü değil.',
      busy: 'Zaten bir kontrol kaydediliyor.',
      'too-short': 'Kontrol, yarım dakikalık ölçüm toplanmadan bitti; bu yüzden sonuç yok.',
      'test-needs-mod':
        'Çalışan oyunda sabit test yok. Test, paketteki CosmioCraft modunun en yeni sürümünde yer alır: paket güncellenip oyun yeniden başlatılmalı.',
      'test-stopped':
        'Sabit testin sonucu yok: oyun penceresi önde değildi, bir menü açıldı ya da oyuncu hareket etti veya hasar aldı.',
    },
    recording: 'Kaydediliyor',
    elapsed: (done, total) => `${done}/${total}`,
    recordingNote:
      'Sonuç, kontrol bittiğinde görünür. Oyun kapatılırsa kontrol, o ana kadar kaydedilenlerle erken biter.',
    now: 'Şu an',
    stop: 'Kontrolü durdur',
    stopping: 'Durduruluyor',
    thread: 'İşlemci (oyunun en yoğun iş parçacığı)',
    graphics: 'Ekran kartı',
    gameMemory: 'Oyunun kullandığı bellek',
    renderThread: 'İşlemci (oyunun işleme iş parçacığı)',
    javaHeap: 'Oyunun kullandığı bellek (Java heap)',
    frameRate: 'Kare hızı',
    fps: (fps) => `${fps} FPS`,
    fpsRange: (average, lowest) => `ortalama ${average}, en düşük ${lowest}`,
    computerMemory: 'Bilgisayarda kullanılan bellek',
    notRead: 'Bu bilgisayar bu değeri bildirmiyor',
    readFailed: 'Okunamadı',
    graphicsEstimated: 'Ekran kartı (oyunun karelerinden tahmin)',
    diskReads: 'Diskten geri okunan bellek',
    mbPerSecond: (mb) => `${mb} MB/sn`,
    clock: 'İşlemci hızı (nominal hızına oranı)',
    waiting: 'İlk ölçüm birazdan alınacak',
    gb: (amount) => `${amount} GB`,
    gbOf: (used, total) => `${used}/${total} GB`,
    limits: {
      processor: 'Kare hızını işlemci sınırlıyor',
      graphics: 'Kare hızını ekran kartı sınırlıyor',
      'processor-or-graphics': 'Kare hızını işlemci ya da ekran kartı sınırlıyor',
      'computer-memory': 'Bilgisayarın belleği yetmiyor',
      freezes: 'Oyun dondu',
      'frame-limit': 'Oyun, ayarlarının izin verdiği en yüksek kare hızına ulaşıyor',
      none: 'Hiçbir parça sınırında çalışmadı',
    },
    why: {
      processor: (share) =>
        `Kontrol süresinin ${share} kadarında oyunun en yoğun iş parçacığı bir işlemci çekirdeğini tamamen meşgul etti: oyun işlemciyi bekledi.`,
      graphicsAverage: (average) => `Ekran kartının ortalama kullanımı: ${average}.`,
      graphics: (share) =>
        `Kontrol süresinin ${share} kadarında ekran kartı %90 ya da daha fazla kullanımdaydı: oyun ekran kartını bekledi.`,
      threadAverage: (average) =>
        `Oyunun en yoğun iş parçacığının ortalama işlemci çekirdeği kullanımı: ${average}.`,
      processorOrGraphics: (share) =>
        `Kontrol süresinin ${share} kadarında oyunun en yoğun iş parçacığı bir işlemci çekirdeğini tamamen meşgul etti. Bu bilgisayar ekran kartının ne kadar meşgul olduğunu bildirmiyor ve meşgul bir ekran kartı, işlemci tarafından bakıldığında aynı görünür.`,
      memory: (share) =>
        `Kontrol süresinin ${share} kadarında bilgisayarda az boş bellek kaldı. Bu durumda bilgisayar belleğin bir kısmını diske taşır ve oyun takılır.`,
      none: 'Hiçbir parça uzun süre sınırında kalmadı. Kare hızını oyundaki Görüntü Ayarları menüsünde yer alan kare hızı sınırı ya da dikey senkronizasyon belirledi; ya da bilgisayarın fazladan kare payı vardı.',
      noneMeasured: 'Hiçbir parça uzun süre sınırında kalmadı ve uzun bir donma kaydedilmedi.',
      frameLimit: (share, fps) =>
        `Kontrol süresinin ${share} kadarında oyun, Görüntü Ayarları menüsünde kare hızı sınırı olarak belirlenen ${fps} FPS ile çalıştı.`,
      vsync: (share, fps) =>
        `Kontrol süresinin ${share} kadarında oyun, ekranın ${fps} FPS hızında çalıştı: Görüntü Ayarları menüsündeki dikey senkronizasyon daha fazlasına izin vermez.`,
      freezes: (count, total, longest) =>
        count === 1
          ? `Görüntü bir kez, ${longest} sn boyunca durdu.`
          : `Görüntü ${count} kez, toplam ${total} sn boyunca durdu; en uzunu ${longest} sn sürdü.`,
      slowest: (low, ms) =>
        `Karelerin en yavaş %1'lik bölümü ${low} FPS ile çalıştı; en yavaş kare ${ms} ms sürdü.`,
      fixedTest: (average, low) =>
        `Sabit testin ortalaması ${average} FPS oldu; karelerin en yavaş %1'lik bölümü ${low} FPS ile çalıştı.`,
      fixedBefore: (average, when) =>
        `Aynı yerdeki önceki sabit testin (${when}) ortalaması ${average} FPS idi.`,
      renderProcessor: (share) =>
        `Kontrol süresinin ${share} kadarında oyunun işleme iş parçacığı bir işlemci çekirdeğini tamamen meşgul etti: oyun işlemciyi bekledi.`,
      renderThreadAverage: (average) =>
        `Oyunun işleme iş parçacığının ortalama işlemci çekirdeği kullanımı: ${average}.`,
      renderProcessorOrGraphics: (share) =>
        `Kontrol süresinin ${share} kadarında oyunun işleme iş parçacığı bir işlemci çekirdeğini tamamen meşgul etti. Bu bilgisayar ekran kartının ne kadar meşgul olduğunu bildirmiyor ve meşgul bir ekran kartı, işlemci tarafından bakıldığında aynı görünür.`,
      frameRate: (average, lowest) =>
        `Ortalama kare hızı ${average} FPS oldu; en yavaş 2 saniyede kare hızı ${lowest} FPS idi.`,
    },
    freezeCauses: {
      memory: 'bilgisayarın belleği doldu',
      paused: 'bilgisayar uykuda ya da duraklatılmış',
      'garbage-collection': 'Java bellek temizliği',
      window: 'pencere sistemi',
      'graphics-driver': 'ekran kartı sürücüsü',
      waiting: 'başka bir görevi bekleme',
      loading: 'dünyanın yüklenmesi',
      game: 'oyunun kodu',
    },
    freezeWhy: {
      memory:
        'Bilgisayarda neredeyse hiç boş bellek yoktu ve belleğin bir kısmı diske taşındı. Diğer programları kapatmak oyuna daha fazla bellek bırakır.',
      paused:
        'Uykuya geçerken olduğu gibi bilgisayarın tümü durdu. Bunun ne zaman olacağını sistemin güç ayarları belirler.',
      'garbage-collection': "Bu sürenin çoğu Java'nın oyun belleğini temizlemesine gitti.",
      window:
        'Bu sürenin çoğunda oyun pencere sistemini bekledi; bir pencere taşınırken ya da bir ekran değişirken olduğu gibi.',
      'graphics-driver':
        'Bu sürenin çoğunda oyun ekran kartı sürücüsünü bekledi. Ekran kartı üreticisinin daha yeni bir sürücüsü yardımcı olabilir.',
      waiting: 'Bu sürenin çoğunda oyun kendi görevlerinden bir başkasını bekledi.',
      loading: 'Bu sürenin çoğunda oyun dünyayı yüklüyordu.',
      game: 'Bu sürenin çoğunda oyun kendi koduyla meşguldü.',
    },
    freezeMod: (mod) => `Büyük olasılıkla meşgul olduğu mod: ${mod}.`,
    freezes: 'Donmalar',
    freezesTotal: (count, seconds) =>
      count === 1 ? `1, ${seconds} sn` : `${count}, toplam ${seconds} sn`,
    noFreezes: 'Yok',
    freezeLength: (seconds) => `${seconds} sn`,
    found: {
      title: 'Ayrıca saptananlar',
      freezes: (count, total, cause) =>
        count === 1
          ? `${total} sn süren 1 donma, nedeni: ${cause}`
          : `${count} donma, toplam ${total} sn, başlıca nedeni: ${cause}`,
      slow: (seconds) =>
        `${seconds} sn boyunca kare hızı olağan düzeyin çok altındaydı, hiçbir parça sınırında değildi`,
      slowPart: (seconds, part) =>
        `${seconds} sn boyunca kare hızı olağan düzeyin çok altındaydı, başlıca nedeni: ${part}`,
      slowParts: {
        processor: 'işlemci',
        graphics: 'ekran kartı',
        'computer-memory': 'bilgisayar belleği',
        'garbage-collection': 'Java bellek temizliği',
      },
      memoryLeft: (gb) => `Bilgisayarın boş belleği ${gb} GB düzeyine indi`,
      strongerCard: (used, other) =>
        `Oyun şu kartta çalışıyor: ${used}. Kullanılmayan kart: ${other}. Her programın kartını sistemin grafik ayarları belirler.`,
      battery: 'Bilgisayar pille çalıştı; bu, işlemciyi ve ekran kartını yavaşlatır',
      clock: (percent) =>
        `İşlemci yük altında nominal hızının ${percent} düzeyine indi: ısı ya da güç tasarrufu modu`,
      serverTick: (ms) =>
        `Sunucu birim zaman süresi ortalama ${ms} ms değerine çıktı: 50 ms üzerinde dünyanın kendisi yavaşlar`,
    },
    fixLevel: {
      low: 'Düşük grafik seviyesi görüş mesafesini 6 chunk değerine indirir ve bulutları, gölgeleri ve yumuşak ışıklandırmayı kapatır; böylece her karede daha az iş kalır.',
      medium:
        'Orta grafik seviyesi görüş mesafesini 10 chunk değerine indirir ve bulutları düz çizer; böylece her karede daha az iş kalır.',
      high: 'Yüksek grafik seviyesi her karede daha fazlasını çizer.',
    },
    fixClose: 'Önce oyun kapatılmalı: değişiklik oyunun bir sonraki açılışında geçerli olur.',
    alreadyLow:
      'Grafik seviyesi zaten Düşük. İşlemciyi ya da ekran kartını kullanan diğer programları kapatmak oyuna daha fazla kaynak bırakır.',
    shaders: [
      'Gölgelendiriciler açıksa en büyük farkı onları oyunda kapatmak yaratır. Tuş, ',
      { page: 'controls', text: 'Kontroller' },
      ' sayfasında yer alır.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `Oyuna bu bilgisayarın ${computerGb} GB belleğinden ${gameGb} GB ayrılmış.`,
    memoryLeaves: (gb) => `${gb} GB, sisteme ve diğer programlara daha fazla bellek bırakır.`,
    memoryFull: (gameGb) =>
      `Oyun, kendisine ayrılan ${gameGb} GB belleğin neredeyse tümünü kullandı; bu yüzden Java sık sık temizlik yapmak zorunda kaldı.`,
    memoryMore: (gb) => `${gb} GB bu bilgisayara uygundur ve Java'ya daha fazla yer bırakır.`,
    closePrograms:
      'Web tarayıcısı gibi diğer programları kapatmak oyuna daha fazla bellek bırakır.',
    apply: (level) => `${level} seviyeyi uygula`,
    giveMemory: (gb) => `Oyuna ${gb} GB ayır`,
    applied: 'Kaydedildi. Oyunun bir sonraki açılışında geçerli olur.',
    newCheck: 'Yeni kontrol',
    readings: 'Ölçümler',
    readingsCount: (minutes, seconds) => `${minutes}, ${seconds} saniyede bir`,
    lengthSeconds: (minutes, seconds) => `${minutes} dk ${seconds} sn`,
    average: (average, peak) => `ortalama ${average}, en yüksek ${peak}`,
    at: (time, value) => `${time} anında: ${value}`,
    noFigures: 'oyundan veri yok',
    gaps: {
      'not-focused': 'oyun arka planda',
      'screen-open': 'menü açık',
      'no-world': 'bir dünyada değil',
    },
    saveReport: 'Raporu kaydet',
    saving: 'Kaydediliyor',
    saved: {
      desktop: 'Masaüstüne kaydedildi. Dosya adı:',
      downloads: 'İndirilenler klasörüne kaydedildi. Dosya adı:',
    },
    showReport: 'Klasörde göster',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} ile ${to} arası`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `${level} grafik seviyesi`,
    customLevel: 'özel görüntü ayarları',
    memoryOf: (gameGb, computerGb) => `${computerGb} GB bellekten ${gameGb} GB`,
    computerMemoryOnly: (gb) => `${gb} GB bellek`,
    threads: (n) => `${n} işlemci iş parçacığı`,
    endedEarly: 'erken bitti',
    renderDistance: (chunks) => `görüş mesafesi ${chunks} chunk`,
    cap: {
      limit: (fps) => `${fps} FPS sınırı`,
      vsync: (fps) => `${fps} FPS dikey senkronizasyon`,
    },
    noCap: 'kare hızı sınırı yok',
    shadersOn: 'gölgelendiriciler açık',
    earlier: 'Önceki kontroller',
    show: 'Göster',
    back: 'Geri',
    view: 'Göster',
    views: { sessions: 'Oyun oturumları', check: 'Performans kontrolü' },
    sessions: {
      failed: 'Oyun oturumları okunamadı.',
      title: 'Son oturumlar',
      note: 'Kare değerleri yalnızca bir dünyada, oyun penceresi odaktayken ve hiçbir menü açık değilken geçen süreyi sayar. Bellek, Java heap değeridir.',
      empty:
        'Henüz kaydedilmiş oyun oturumu yok. Paketin CosmioCraft modu her oturumu oyunun açılışından kapanışına kadar kaydeder.',
      columns: {
        session: 'Oturum',
        fps: 'Ortalama FPS',
        low: '%1 düşük FPS',
        slowest: 'En yavaş kare',
        freezes: 'Donmalar',
        memory: 'En yüksek bellek',
        join: 'Katılma süresi',
        tick: 'Sunucu birim zaman süresi',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? '1 dakikadan kısa'
            : `${minutes} dk`
          : `${hours} sa ${minutes} dk`,
      saveNewest: 'En yeni oturumu kaydet',
      running: 'Şu anda çalışıyor',
      // The place starts the sentence ("Yüklenirken durdu"), so its first letter is capitalized.
      stopped: (place) => `${place.charAt(0).toLocaleUpperCase('tr')}${place.slice(1)} durdu`,
      stoppedUnknown: 'Normal şekilde kapanmadı',
      ms: (ms) => `${ms} ms`,
      seconds: (seconds) => `${seconds} sn`,
      gbOf: (used, max) => `${used}/${max} GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds} sn)`),
    },
    live: {
      waiting: 'Oyunun değerleri, oyun yüklenmeyi bitirince gelmeye başlar.',
      withoutMod: 'Çalışan oyun değer göndermiyor: paketin CosmioCraft modu olmadan çalışıyor.',
      slowest: (fps, ms) => `${fps} FPS, en yavaş kare ${ms} ms`,
      ago: (time, value) => `${time} önce: ${value}`,
      noFrames: 'Sayılan kare yok',
      gameMemory: 'Oyun belleği',
      renderThread: 'İşleme iş parçacığı',
      ofCore: (percent) => `bir çekirdeğin ${percent} kadarı`,
      processor: 'İşlemci',
      ofAll: (percent) => `tüm çekirdeklerin ${percent} kadarı`,
      serverTick: 'Sunucu birim zaman süresi',
      notCounted: {
        'not-focused': 'Oyun penceresi arka plandayken kareler sayılmaz.',
        'screen-open': 'Bir menü ya da ekran açıkken kareler sayılmaz.',
        'no-world': 'Kareler yalnızca bir dünyadayken sayılır.',
      },
    },
  },

  server: {
    heading: 'Sunucu',
    askAddress: 'Sunucu adresi girilmeli. Adresi sunucu yöneticisi verir.',
    addressLabel: 'Sunucu adresi',
    save: 'Kaydet',
    cancel: 'İptal',
    change: 'Değiştir',
    checkAgain: 'Yeniden kontrol et',
    checking: 'Kontrol ediliyor',
    invalid: 'Geçerli bir sunucu adresi değil. Örnekler: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'Adres kaydedilemedi. Tekrar denenmeli.',
    checkFailed: 'Sunucunun durumu kontrol edilemedi. Tekrar denenmeli.',
    online: (n) => (n === 0 ? 'Çevrim içi, oyuncu yok' : `Çevrim içi, ${n} oyuncu`),
    morePlayers: (n) => `ve ${n} oyuncu daha`,
    problem: {
      'not-found': 'Bu adreste bir sunucu yok. Adres yazım hatalarına karşı kontrol edilmeli.',
      'no-answer': 'Yanıt yok. Sunucu yeniden başlıyor olabilir.',
      refused: 'Çevrim dışı. Ana makineye ulaşılabiliyor ama sunucu çalışmıyor.',
      'bad-reply': 'Adres yanıt verdi ama bir Minecraft sunucusu olarak değil.',
    },
    maintenance: 'Bakımda. Bakım bitene kadar katılmak mümkün olmayabilir.',
    restart: (when) => `Planlanan yeniden başlatma: ${when}`,
    day: (day) => `Dünyada ${day}. gün`,
    voice: {
      checking: 'Sesli sohbet: kontrol ediliyor',
      failed: 'Sesli sohbet: ayarlar okunamadı.',
      notInstalled: 'Sesli sohbet: Simple Voice Chat yüklü değil.',
      disabled: 'Sesli sohbet: kendi ayarlarında kapatılmış.',
      connected: 'Sesli sohbet: son oyun oturumunda bağlandı.',
      noAnswer: 'Sesli sohbet: son oyun oturumunda sunucudan yanıt gelmedi.',
      noAnswerHint:
        'Bu genellikle sunucunun UDP ses bağlantı noktasının kapalı olduğu anlamına gelir. Bu bağlantı noktasını yalnızca sunucu yöneticisi açabilir.',
      notTried: 'Sesli sohbet: son oyun oturumunda bağlantı kurulmadı.',
      pushToTalk: (key) => `Bas-konuş: ${key}`,
      noKey: 'Bas-konuş: atanmış tuş yok',
      voiceActivated: 'Sesle etkinleşir',
    },
  },
};
