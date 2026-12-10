// The dashboard's texts in Turkish, as en.js has them in English. i18n.js loads one language file.
// Dates, times, durations and "3 saat önce" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical. Instructions are impersonal ("çalıştırılmalı"), steps in the passive
// ("Sunucu durdurulur"); no dashes, “ ” quotes. No case suffix ever sits on an inserted value: a noun goes between
// ("{name} oyuncusunu", "{command} komutuyla", "{file} dosyasında") or the value comes after a colon. Fixed names
// take the apostrophe ("GitHub'a", "RCON'un").
// Glossary (Minecraft's tr_tr.json and the CosmioCraft app's tr.ts):
//   whitelist: beyaz liste; operator: yönetici; ban: yasakla, yasak; unban: yasağı kaldır; kick: oyundan at
//   advancement/challenge/goal: gelişim/meydan okuma/hedef; tick: birim zaman; mob: canlı; dimension: boyut
//   Overworld/Nether/End: Dünya/Nether/End; Aether and Otherside keep their names (the mods have no Turkish ones)
//   quest/chapter/party: görev/bölüm/grup (FTB Quests and FTB Teams tr_tr)
//   pack: paket; the app: CosmioCraft uygulaması; its repair tool: “Kontrol et ve onar”; profile: profil
//   backup: yedek; server folder: sunucu klasörü; server log: sunucu günlüğü; dashboard: panel; Logbook: Defter
//   online/offline: çevrim içi/çevrim dışı; sign in: giriş yap; machine: bilgisayar; units: ms, sn, saat
// Counts arrive as numbers. A Turkish noun after a number stays singular (5 oyuncu), so no plural forms are needed.

const num = (n) => new Intl.NumberFormat('tr').format(n);
const list = (items) => new Intl.ListFormat('tr', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Türkçe',
  /** For numbers, dates and lists, by Intl. */
  locale: 'tr',

  app: {
    title: 'Sunucu paneli',
    loading: 'Yükleniyor…',
    unreachable: 'Panel yanıt vermiyor. Yeniden başlatılıyor olabilir.',
    httpError: (status) => `Panel HTTP ${status} yanıtı döndürdü.`,
  },

  login: {
    password: 'Parola',
    signIn: 'Giriş yap',
    noPassword: 'Panel parolası ayarlanmamış. Sunucuda, sunucu klasöründe şu komut çalıştırılmalı:',
    noPasswordRoot: 'Panel parolası ayarlanmamış. Sunucuda root olarak şu komut çalıştırılmalı:',
    reload: 'Ardından bu sayfa yeniden yüklenmeli.',
  },

  nav: {
    label: 'Sayfalar',
    logbook: 'Defter',
    players: 'Oyuncular',
    console: 'Konsol',
    backups: 'Yedekler',
    health: 'Durum',
    attention: (n) => `${num(n)} öğe dikkat gerektiriyor`,
    language: 'Dil',
    signOut: 'Çıkış yap',
  },

  state: {
    running: 'Çalışıyor',
    starting: 'Başlatılıyor',
    stopping: 'Durduruluyor',
    stopped: 'Durduruldu',
    failed: 'Hata nedeniyle durdu',
    checking: 'Kontrol ediliyor…',
    unreachable: 'Panel yanıt vermiyor',
  },

  common: {
    cancel: 'İptal',
    retry: 'Tekrar dene',
    refresh: 'Yenile',
    viewReport: 'Raporu göster',
    hideReport: 'Raporu gizle',
    reasonPlaceholder: 'Neden (isteğe bağlı)',
    reason: 'Neden',
    serverReply: 'Sunucu yanıtı',
    times: (n) => `${num(n)} kez`,
    attempts: (n) => `${num(n)} deneme`,
    players: (n) => `${num(n)} oyuncu`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'Dünya',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'End',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Otherside',
    'northstar:earth_orbit': 'Dünya yörüngesi',
    'northstar:moon': 'Ay',
    'northstar:mars': 'Mars',
    'northstar:mars_orbit': 'Mars yörüngesi',
    'northstar:mercury': 'Merkür',
    'northstar:mercury_orbit': 'Merkür yörüngesi',
    'northstar:venus': 'Venüs',
    'northstar:venus_orbit': 'Venüs yörüngesi',
  },

  control: {
    start: 'Başlat',
    stop: 'Durdur',
    restart: 'Yeniden başlat',
    cancel: 'İptal et',
    confirmStop: 'Sunucu durdurulsun mu?',
    confirmRestart: 'Sunucu yeniden başlatılsın mı?',
    warning: (seconds) => `Oyunculara sohbette ${num(seconds)} saniye önceden uyarı gönderilir.`,
    noStartAgain: 'Panel bu sunucuyu durdurduktan sonra tekrar başlatamaz.',
    stoppingIn: (seconds) => `${num(seconds)} sn sonra durdurulacak`,
    restartingIn: (seconds) => `${num(seconds)} sn sonra yeniden başlatılacak`,
    starting: 'Başlatılıyor…',
    stopping: 'Durduruluyor…',
    restarting: 'Yeniden başlatılıyor…',
    updating: 'Sunucu güncelleniyor. Başlatma, durdurma, yeniden başlatma ve yedekler güncelleme bitene kadar bekler.',
    failed: 'Son başlatma, durdurma ya da yeniden başlatma başarısız oldu:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'Sunucu {seconds} saniye sonra durdurulacak.',
      restartSoon: 'Sunucu {seconds} saniye sonra yeniden başlatılacak.',
      stopCancelled: 'Sunucunun durdurulması iptal edildi.',
      restartCancelled: 'Sunucunun yeniden başlatılması iptal edildi.',
    },
  },

  logbook: {
    title: 'Defter',
    upSince: (when) => `Başlangıç: ${when}`,
    downSince: (when) => `Kapanış: ${when}`,
    slots: (count, max) => `${num(count)}/${num(max)} oyuncu çevrim içi`,
    backingUp: 'Yedekleme sürüyor',
    nextBackup: (when) => `Sonraki yedek: ${when}`,

    needs: 'Dikkat gerektirenler',
    needsNone: 'Dikkat gerektiren bir şey yok.',
    online: 'Çevrim içi',
    onlineNone: 'Çevrim içi oyuncu yok.',
    serverStopped: 'Sunucu çalışmıyor.',
    events: 'Olaylar',
    chat: 'Sohbet',
    eventsNone:
      'Henüz olay yok. Sunucunun başlaması ve durması, oyuncuların katılması ve ayrılması, reddedilen bağlantılar burada kaydedilir.',
    earlier: 'Önceki günleri yükle',
    noEarlier: 'Daha eski olay yok.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Bir istemci beyaz listede olmayan ${name} adını kullandı`,
      neoforge: (name) => `NeoForge olmayan bir istemci ${name} adını kullandı`,
      mods: (name) => `Farklı modlara sahip bir istemci ${name} adını kullandı`,
      version: (name) => `Farklı bir Minecraft sürümüne sahip bir istemci ${name} adını kullandı`,
      banned: (name) => `Bir istemci yasaklı ${name} adını kullandı`,
      verify: (name) => `Bir istemci ${name} adını doğrulanmış bir hesap olmadan kullandı`,
      other: (name) => `${name} adını kullanan bir istemci reddedildi`,
    },
    from: (addresses) => `Adresler: ${addresses}.`,
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'bu ad daha önce buradan katıldı',
    neoforgeDetail:
      'Oyun NeoForge olmadan başlatıldı. Oyuncunun CosmioCraft profilini başlatması gerekir; eksik bir profili CosmioCraft uygulamasındaki “Kontrol et ve onar” aracı yerine koyar.',
    modsDetail: (message) =>
      `İstemci mesajı: “${message}”. Paketi CosmioCraft uygulamasında güncellemek ya da onarmak modları uyumlu hâle getirir.`,
    serverMessage: (message) => `Sunucu mesajı: “${message}”`,
    verifyDetail:
      'Mojang kimlik doğrulama sunucuları hesabı doğrulamadı: ya bu sunuculara ulaşılamıyor ya da çevrim dışı bir oyuncu bir Microsoft hesabının adını kullanıyor. Böyle bir oyuncu çevrim dışı oyuncu olarak eklenebilir.',
    addToWhitelist: (name) => `${name} oyuncusunu beyaz listeye ekle`,
    unban: 'Yasağı kaldır',
    down: 'Sunucu beklenmedik şekilde durdu',
    downDetail: 'Genellikle bir çökme ya da elektrik kesintisi. Günlüğün son satırları Konsol sayfasında.',
    crash: (when, description) => `Sunucu çöktü (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Raporda adı geçen modlar: ${list(mods)}.`,
    lag: (times, seconds) => `Sunucu son bir saatte ${times} geri kaldı, en fazla ${seconds} sn`,
    lagDetail: (start, stop) =>
      `Gecikme, blokların yeniden belirmesi ve canlıların sıçraması olarak görülür. Nedeni bulmak için Konsol sayfasında önce ${start}, birkaç dakika sonra da ${stop} çalıştırılmalı.`,
    disk: (free, total) => `Disk alanı az: ${free} boş, toplam ${total}`,
    diskDetail:
      'Dünya ve yedekleri büyümek için yer ister. Sunucudan ilk taşınacak dosyalar eski yedekler ve çökme raporlarıdır.',
    backupFailed: 'Son dünya yedeklemesi başarısız oldu',
    backupOld: (ago) => `En yeni dünya yedeği: ${ago}`,
    backupNone: 'Henüz dünya yedeği yok',
    backupDetail: 'Panel, sunucu çalışırken dünyayı düzenli aralıklarla yedekler.',
    backUpNow: 'Şimdi yedekle',
    backupStarted: 'Yedekleme başladı. Tamamlandığında Yedekler sayfasında görünür.',
    update: (latest, installed) => `CosmioCraft ${latest} kullanılabilir (yüklü sürüm: ${installed})`,
    updateDetail: (command) =>
      `Sunucu ${command} komutuyla güncellenir; ardından oyuncular paketi CosmioCraft uygulamasında günceller. Sürüm notları Durum sayfasında.`,
    rcon: 'RCON kapalı',
    rconDetail: (command) =>
      `Konsol ve oyuncu işlemleri RCON kullanır. Sunucuda, sunucu klasöründe ${command} komutu çalıştırılmalı, ardından sunucu yeniden başlatılmalı.`,

    // The events list.
    joined: (name) => `${name} oyuna katıldı`,
    left: (name) => `${name} oyundan ayrıldı`,
    leftAfter: (name, duration) => `${name}, ${duration} oynadıktan sonra ayrıldı`,
    advancement: (name, title) => `${name}, ${title} gelişimini yaptı`,
    challenge: (name, title) => `${name}, ${title} meydan okumasını tamamladı`,
    goal: (name, title) => `${name}, ${title} hedefine ulaştı`,
    command: (name, command) => `${name} komut çalıştırdı: ${command}`,
    refusedEvent: (name, reason, address) => `${name} adını kullanan bir istemci reddedildi: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'beyaz listede değil',
      neoforge: 'NeoForge yok',
      mods: 'modlar uyuşmuyor',
      version: 'Minecraft sürümü uyuşmuyor',
      banned: 'yasaklı',
      verify: 'hesap doğrulanmadı',
    },
    lagEvent: (seconds) => `Sunucu ${seconds} sn geri kaldı`,
    started: 'Sunucu başlatıldı',
    startedIn: (seconds) => `Sunucu ${num(seconds)} sn içinde başlatıldı`,
    stopped: 'Sunucu durduruldu',
    stoppedUnexpectedly: 'Sunucu beklenmedik şekilde durdu',
    crashed: 'Sunucu çöktü',
    scanner: (count, addresses) =>
      `${count === 1 ? 'Minecraft dışı bağlantı' : `${num(count)} Minecraft dışı bağlantı`}${addresses ? `, kaynak: ${addresses}` : ''} (internet taraması)`,
    andMore: (n) => `${num(n)} adres daha`,
    dashboard: {
      added: (name) => `${name} beyaz listeye eklendi`,
      addedOffline: (name) => `${name} beyaz listeye çevrim dışı oyuncu olarak eklendi`,
      removed: (name) => `${name} beyaz listeden çıkarıldı`,
      op: (name) => `${name} yönetici yapıldı`,
      deop: (name) => `${name} oyuncusunun yöneticiliği alındı`,
      kick: (name) => `${name} oyundan atıldı`,
      ban: (name) => `${name} yasaklandı`,
      pardon: (name) => `${name} oyuncusunun yasağı kaldırıldı`,
      passwordCleared: (name) => `${name} oyuncusunun parolası sıfırlandı`,
      backup: (file) => `Dünya yedeği oluşturuldu: ${file}`,
      backupFailed: (problem) => `Dünya yedeklemesi başarısız oldu: ${problem}`,
      started: 'Sunucu panelden başlatıldı',
      stopped: 'Sunucu panelden durduruldu',
      restarted: 'Sunucu panelden yeniden başlatıldı',
      signIn: (address) => `${address} adresinden panele giriş yapıldı`,
      signInFailed: (address) => `${address} adresinden yanlış panel parolası`,
      lockout: (address) => `Tekrarlanan yanlış parolalardan sonra ${address} adresinden giriş kilitlendi`,
      console: (command) => `Konsol komutu: ${command}`,
      startFailed: (problem) => `Panelden başlatma başarısız oldu: ${problem}`,
      stopFailed: (problem) => `Panelden durdurma başarısız oldu: ${problem}`,
      restartFailed: (problem) => `Panelden yeniden başlatma başarısız oldu: ${problem}`,
      stopCancelled: 'Durdurma panelden iptal edildi',
      restartCancelled: 'Yeniden başlatma panelden iptal edildi',
    },
  },

  players: {
    title: 'Oyuncular',
    onWhitelist: (n) => `Beyaz listede ${num(n)} oyuncu`,
    whitelistOff: 'Beyaz liste kapalı: adresi bilen her oyuncu katılabilir',
    onlineNow: (n) => `${num(n)} çevrim içi`,
    serverStopped: 'Sunucu çalışmıyor',

    add: 'Beyaz listeye ekle',
    name: 'Oyuncu adı',
    account: 'Hesap',
    microsoft: 'Microsoft hesabı',
    offline: 'Çevrim dışı (EasyAuth)',
    addButton: 'Ekle',
    nameRule: 'Minecraft adı 3 ila 16 harf, rakam ya da alt çizgiden oluşur.',
    offlineHint: (register, login) =>
      `Çevrim dışı oyuncular ilk katılışta ${register} ile parola belirler, sonrasında ${login} ile giriş yapar.`,

    whitelist: 'Beyaz liste',
    whitelistEmpty: 'Beyaz liste boş.',
    columns: { name: 'Ad', status: 'Durum', played: 'Oynanan süre', account: 'Hesap', party: 'Grup' },
    operator: 'yönetici',
    banned: 'yasaklı',
    onlineIn: (place) => `Çevrim içi, ${place}`,
    online: 'Çevrim içi',
    neverJoined: 'Hiç katılmadı',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Çevrim dışı',

    stats: {
      played: 'Oynanan süre',
      distance: 'Mesafe',
      mobKills: 'Öldürülen canlılar',
      playerKills: 'Öldürülen oyuncular',
      deaths: 'Ölüm sayısı',
    },
    noStats: 'Henüz istatistik yok.',
    position: 'Konum',
    lastPosition: 'Son konum',
    ban: 'Yasakla',
    banEntry: 'Yasak',
    banReason: (reason) => `Neden: ${reason}`,
    banUntil: (until) => `Bitiş: ${until}`,
    kick: 'Oyundan at',
    makeOperator: 'Yönetici yap',
    removeOperator: 'Yöneticiliği al',
    unban: 'Yasağı kaldır',
    clearPassword: 'Parolayı sıfırla',
    remove: 'Beyaz listeden çıkar',
    confirmKick: (name) => `${name} oyundan atılsın mı?`,
    confirmBan: (name) => `${name} yasaklansın mı?`,
    confirmClear: (name) =>
      `${name} oyuncusunun parolası sıfırlansın mı? Oyuncu bir sonraki katılışında /register ile yeni bir parola belirler.`,
    confirmRemove: (name) => `${name} beyaz listeden çıkarılsın mı? Yeniden eklenene kadar katılamaz.`,
    clear: 'Sıfırla',
    removeConfirm: 'Çıkar',
    stoppedNote: 'Sunucu çalışmıyorken yalnızca beyaz listeden çıkarma yapılabilir.',

    done: {
      'whitelist.added': (name) => `${name} beyaz listeye eklendi.`,
      'whitelist.addedOnStart': (name) => `${name} beyaz listeye eklendi. Sunucu başladığında geçerli olur.`,
      'whitelist.addedOffline': (name) =>
        `${name} beyaz listeye çevrim dışı oyuncu olarak eklendi. İlk katılışta: /register <parola> <parola>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `${name} çevrim dışı oyuncu olarak eklendi. Aynı adda bir Microsoft hesabı olduğu için EasyAuth bu oyuncuyu artık çevrim dışı sayar. İlk katılışta: /register <parola> <parola>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `${name} beyaz listeye çevrim dışı oyuncu olarak eklendi. Sunucu başladığında geçerli olur.`,
      'whitelist.removed': (name) => `${name} beyaz listeden çıkarıldı.`,
      'player.op': (name) => `${name} artık yönetici.`,
      'player.deop': (name) => `${name} artık yönetici değil.`,
      'player.kick': (name) => `${name} oyundan atıldı.`,
      'player.ban': (name) => `${name} yasaklandı.`,
      'player.pardon': (name) => `${name} oyuncusunun yasağı kaldırıldı.`,
      'player.passwordCleared': (name) =>
        `${name} oyuncusunun parolası sıfırlandı. Oyuncu /register ile yeni bir parola belirler.`,
    },

    former: 'Eski oyuncular',
    formerHint: 'Bu sunucuda oynamış, artık beyaz listede olmayan oyuncular.',
    lastSeen: (ago) => `Son görülme: ${ago}`,
    addAgain: 'Yeniden ekle',

    quests: 'Görev ilerlemesi',
    questsSize: (quests, chapters) => `${num(chapters)} bölümde ${num(quests)} görev`,
    questsShared: 'Gruplar ilerlemeyi paylaşır.',
    noQuestBook: 'Bu sunucuda görev kitabı yok.',
    noQuests: 'Henüz tamamlanan görev yok.',
    solo: 'Tek başına',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `%${num(percent)} tamamlandı`,
    byChapter: 'Bölümlere göre',
  },

  console: {
    title: 'Konsol',
    filters: 'Göster',
    all: 'Tümü',
    problems: 'Uyarılar ve hatalar',
    chat: 'Sohbet',
    find: 'Filtrele',
    findLabel: 'Günlüğü filtrele',
    log: 'Sunucu günlüğü',
    lines: (n) => `${num(n)} satır`,
    empty: 'Günlük boş. Sunucu başladığında dolar.',
    noMatch: (count, query) => `Son ${num(count)} satırın hiçbiri “${query}” içermiyor.`,
    noProblems: 'Sunucu başladığından beri uyarı ya da hata yok.',
    noChat: 'Sunucu başladığından beri sohbet yok.',
    command: 'Komut',
    placeholder: 'Komut, eğik çizgi olmadan',
    send: 'Gönder',
    you: 'gönderildi',
    noAnswer: 'Çıktı yok. Birçok komut burada bir şey yazmaz; etkisi günlükte görünür.',
    confirmStop:
      'stop komutu sunucuyu oyuncuları uyarmadan hemen kapatır. Defter sayfasındaki Durdur düğmesi önce oyuncuları uyarır.',
    stopNow: 'Şimdi durdur',
    rconOff: (command) =>
      `Komutlar RCON gerektirir ve RCON kapalı. Sunucuda, sunucu klasöründe ${command} komutu çalıştırılmalı, ardından sunucu yeniden başlatılmalı.`,
    stopped: 'Sunucu çalışmıyor. Komutlar sunucu çalışırken kullanılabilir.',
  },

  backups: {
    title: 'Yedekler',
    backUpNow: 'Şimdi yedekle',
    backingUp: 'Yedekleniyor…',
    schedule: (hours, keep) => `Sunucu çalışırken ${num(hours)} saatte bir; en yeni ${num(keep)} yedek saklanır`,
    next: (when) => `Sonraki: ${when}`,
    scheduleOff: (setting, file) => `Zamanlanmış yedekleme kapalı (${file} dosyasında ${setting}).`,
    busy: 'Yedekleme sürüyor. Sunucu çalışmaya devam eder; kopyalama bitene kadar kaydetme duraklatılır.',
    failed: (problem) => `Son yedekleme başarısız oldu: ${problem}`,

    world: 'Dünya yedekleri',
    worldEmpty: 'Henüz dünya yedeği yok.',
    folder: (folder) => `Klasör: ${folder}`,
    inServerFolder: 'sunucu klasöründe',
    columns: { made: 'Oluşturulma', size: 'Boyut', file: 'Dosya', update: 'Güncelleme', folder: 'Klasör' },
    download: 'İndir',

    updates: 'Güncelleme yedekleri',
    updatesHint:
      'Güncelleme programı her güncellemeden önce değiştirdiği her dosyayı, güncelleme zamanıyla adlandırılan bir klasöre kaydeder. cosmiocraft/settings.conf içinde BACKUP_WORLD=no ayarlı değilse bu klasörde dünyanın bir kopyası da bulunur.',
    updatesEmpty: 'Henüz güncelleme yok.',

    restore: 'Yedeği geri yükleme',
    stepStop: 'Sunucu durdurulur: Defter sayfasındaki Durdur düğmesiyle.',
    stepStopService: (command) => `Sunucu durdurulur: Defter sayfasındaki Durdur düğmesiyle ya da ${command} komutuyla.`,
    stepMove: (command) => `Sunucu klasöründe mevcut dünya kenara alınır: ${command}`,
    stepExtract: (command) =>
      `Yedek, sunucu klasörüne çıkarılır: ${command}. Bu işlem dünyayı, server.properties dosyasını, beyaz listeyi, yöneticileri ve yasakları geri yükler.`,
    stepStart: (folder) => `Sunucu başlatılır ve dünya kontrol edilir; ardından ${folder} silinir.`,
    checksum: (file) => `Her yedeğin yanında bir ${file} dosyası bulunur.`,
    checksumWindows: (command) => `İndirilen bir kopya, bu dosya ${command} komutunun çıktısıyla karşılaştırılarak doğrulanır.`,
    checksumUnix: (command) => `Doğrulamak için yedeğin klasöründe ${command} komutu çalıştırılır.`,
  },

  health: {
    title: 'Durum',
    keepingUp: (tps, ms) => `${tps} TPS, birim zaman başına ${ms}`,
    withinBudget: '50 ms sınırının altında',
    overBudget: '50 ms sınırının üstünde',
    noTicks: 'Birim zaman verisi yok: panel bu veriyi neoforge tps komutuyla okur, bunun için de RCON gerekir.',
    stopped: 'Sunucu çalışmıyor. Grafikler son 24 saati gösteriyor.',

    dimensions: 'Boyutlara göre birim zaman süresi',
    columns: {
      dimension: 'Boyut',
      mspt: 'Birim zaman süresi',
      tps: 'TPS',
      hour: 'Saat',
      peakPlayers: 'En fazla oyuncu',
      slowest: 'En yavaş birim zaman',
      source: 'Kaynak',
      warnings: 'Uyarılar',
      errors: 'Hatalar',
      latest: 'En son',
    },

    day: 'Son 24 saat',
    noLag: 'Son 24 saatte gecikme yok',
    lagSummary: (times, seconds, when) => `Sunucu ${times} geri kaldı, en fazla ${seconds} sn; sonuncusu: ${when}`,
    playersChart: 'Çevrim içi oyuncular',
    tickChart: 'Birim zaman süresi',
    budget: '50 ms sınırı',
    chartEmpty: 'Henüz örnek yok. Panel, sunucu çalışırken dakikada bir örnek kaydeder.',
    chartKeys: 'Ok tuşları ölçümler arasında gezinir.',
    perTick: (ms) => `Birim zaman başına ${ms}`,
    hourly: 'Saatlik tablo',

    machine: 'Bilgisayar',
    memory: 'Bellek',
    memoryServer: (used, heap) => (heap ? `Sunucu: ${used} (yığın sınırı: ${heap})` : `Sunucu: ${used}`),
    memoryMachine: (free, total) => `Bilgisayar: ${free} boş, toplam ${total}`,
    processor: 'İşlemci',
    cores: (n) => `${num(n)} çekirdek`,
    cpuServer: (percent) => `sunucu ${percent}`,
    cpuMachine: (percent) => `bilgisayar ${percent}`,
    disk: 'Disk',
    diskFree: (free, total) => `${free} boş, toplam ${total} (sunucu klasörü)`,
    process: 'Sunucu işlemi',
    processStarted: (when) => `Başlangıç: ${when}`,
    system: 'Sistem',

    crashes: 'Çökme raporları',
    crashesNone: 'Çökme raporu yok.',
    crashMods: (mods) => `Adı geçen modlar: ${list(mods)}`,

    problems: 'Kaynağa göre uyarılar ve hatalar',
    problemsSince: 'Son başlatmadan beri',
    problemsNone: 'Sunucu başladığından beri yok.',

    pack: 'Paket',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, sürüm bilinmiyor`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `${version} sürümü kullanılabilir${ago ? `, ${ago} yayımlandı` : ''}.`,
    updateHow: (command) =>
      `Sunucu ${command} komutuyla güncellenir; ardından oyuncular paketi CosmioCraft uygulamasında günceller.`,
    notes: 'Sürüm notları',
    upToDate: 'Güncel.',
    checkFailed: (problem) => `Güncelleme kontrolü başarısız oldu: ${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `İç hata: ${a.detail}`,
    interrupted: 'Kesintiye uğradı.',
    'request.origin': 'İstek panel sayfasından gelmedi.',
    'request.incomplete': 'İstekte bir ad ve bir işlem olmalı.',
    'request.json': 'İstek JSON biçiminde olmalı.',
    'request.large': 'İstek çok büyük.',
    'request.route': (a) => `Bilinmeyen istek: ${a.route}`,
    'login.required': 'Oturum süresi doldu. Yeniden giriş yapılmalı.',
    'login.wait': (a) => `Çok fazla başarısız deneme. ${a.seconds} sn sonra tekrar denenebilir.`,
    'login.noPassword': 'Panel parolası ayarlanmamış.',
    'login.wrong': 'Parola yanlış.',
    'login.busy': 'Başka bir giriş denemesi hâlâ kontrol ediliyor. Biraz sonra yeniden denenebilir.',
    'crash.missing': 'Çökme raporu bulunamadı.',
    'backup.missing': 'Yedek bulunamadı.',
    'command.empty': 'Komut girilmedi.',
    'command.tooLong': "Komut, RCON'un 1446 baytlık sınırını aşıyor.",
    'command.failed': (a) => `Komut başarısız oldu: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON yanıt vermiyor: ${a.detail}`,
    'rcon.unknown': (a) => `Komut gönderildikten sonra RCON yanıt vermeyi bıraktı: ${a.detail}. Komut çalışmış olabilir.`,
    'rcon.off': 'server.properties dosyasında RCON kapalı.',
    'rcon.closed': 'RCON kullanılamıyor: sunucu durdurulmuş ya da hâlâ başlıyor.',
    'rcon.password': 'Sunucu, server.properties dosyasındaki RCON parolasını reddetti.',
    'name.invalid': 'Minecraft adı 3 ila 16 harf, rakam ya da alt çizgiden oluşur.',
    'account.missing': (a) =>
      `${a.name} adında bir Microsoft hesabı yok. Böyle bir hesabı olmayan bir oyuncuyu eklemek için Çevrim dışı seçilmeli.`,
    'lookup.status': (a) => `Mojang ad sorgusu HTTP ${a.status} yanıtı döndürdü. Daha sonra tekrar denenebilir.`,
    'lookup.unreachable': (a) => `Mojang ad sorgusuna ulaşılamıyor: ${a.detail}`,
    'easyauth.missing': 'Sunucuda EasyAuth yüklü değil.',
    'name.taken': (a) =>
      `${a.name} aynı zamanda bir Microsoft hesabının adı. Çevrim dışı oyuncu olarak eklemek için sunucu başlatılmalı.`,
    'whitelist.absent': (a) => `${a.name} beyaz listede değil.`,
    'whitelist.present': (a) => `${a.name} zaten beyaz listede.`,
    'server.stopped': 'Sunucu çalışmıyor.',
    'action.unknown': 'Bilinmeyen işlem.',
    'file.write': (a) => `${a.file} dosyasına yazılamadı: ${a.detail}`,
    'control.busy': 'Bir başlatma, durdurma ya da yeniden başlatma zaten sürüyor.',
    'control.stopTimeout': 'Sunucu, durdurmadan on dakika sonra hâlâ çalışıyordu.',
    'update.running': 'Sunucu güncelleniyor. Başlatma, durdurma, yeniden başlatma ve yedekler güncelleme bitene kadar bekler.',
    'control.running': 'Sunucu zaten çalışıyor.',
    'control.noStart':
      'Bu sunucuyu başlatmanın bir yolu yapılandırılmamış: sistem hizmeti yok ve cosmiocraft/settings.conf dosyasındaki START_COMMAND boş.',
    'control.noRestart':
      'Bu sunucuyu tekrar başlatmanın bir yolu yapılandırılmamış: sistem hizmeti yok ve cosmiocraft/settings.conf dosyasındaki START_COMMAND boş.',
    'systemd.denied': (a) =>
      `systemd, ${a.service} için ${a.verb} işlemini reddetti. Yükleyicinin polkit kuralı buna izin verir; ayrıntılar sunucu kılavuzunda.`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} başarısız oldu: ${a.detail}`,
    'backup.busy': 'Bir yedekleme zaten sürüyor.',
    'backup.exists': 'Bu dakikaya ait bir yedek zaten var.',
    'backup.notSaved': (a) => `Sunucu kaydetmeyi onaylamadı: ${a.detail}`,
    'backup.noWorld': (a) => `${a.name} adında bir dünya klasörü yok.`,
    'github.status': (a) => `GitHub, HTTP ${a.status} yanıtı döndürdü.`,
    'github.unreachable': "GitHub'a ulaşılamıyor.",
  },
};
