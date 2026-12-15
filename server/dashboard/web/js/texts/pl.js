// The dashboard's texts in Polish, as en.js has them in English; a text missing here shows in English.
// Wording: short, neutral and technical; instructions in the imperative, as the app's Polish does, and impersonal
// forms ("Dodano", "Odrzucono") for what happened. Game terms follow Minecraft's pl_pl.json; sentences about a
// player start "Gracz ..." or use "gracza ...", as Minecraft does, so names are never declined.
// Glossary (keep later texts consistent with it):
//   dashboard: panel ... whitelist: biała lista ... operator: operator ("status operatora")
//   ban / unban: zablokować / odblokować ... kick: wyrzucić ... advancement: postęp ... challenge: wyzwanie
//   goal: cel ... mob: stworzenie ... tick: tik ... crash: awaria; crash report: raport awarii
//   backup: kopia zapasowa ... pack: paczka ... the CosmioCraft app: aplikacja CosmioCraft
//   server folder: folder serwera ... log: log ... command: polecenie ... offline player: gracz offline
//   quest / chapter / party: zadanie / rozdział / drużyna; quest book: księga zadań
//   pages, quoted inside sentences as the app does: „Dziennik”, „Gracze”, „Konsola”, „Kopie zapasowe”, „Kondycja”
//   Units take a no-break space: 30 s, 6 h, 50 ms.

const plural = (n, forms) => forms[new Intl.PluralRules('pl').select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('pl').format(n);
const list = (items) => new Intl.ListFormat('pl', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Polski',
  /** For numbers, dates and lists, by Intl. */
  locale: 'pl',

  app: {
    title: 'Panel serwera',
    loading: 'Wczytywanie…',
    unreachable: 'Panel nie odpowiada. Być może jest właśnie uruchamiany ponownie.',
    httpError: (status) => `Panel zwrócił kod HTTP ${status}.`,
  },

  login: {
    password: 'Hasło',
    signIn: 'Zaloguj się',
    noPassword: 'Nie ustawiono hasła panelu. Na serwerze, w folderze serwera, wykonaj:',
    noPasswordRoot: 'Nie ustawiono hasła panelu. Na serwerze, jako root, wykonaj:',
    reload: 'Następnie odśwież tę stronę.',
  },

  nav: {
    label: 'Strony',
    logbook: 'Dziennik',
    players: 'Gracze',
    console: 'Konsola',
    world: 'Świat',
    health: 'Kondycja',
    server: 'Serwer',
    attention: (n) =>
      `${num(n)} ${plural(n, {
        one: 'element wymaga',
        few: 'elementy wymagają',
        many: 'elementów wymaga',
        other: 'elementu wymaga',
      })} uwagi`,
    language: 'Język',
    signOut: 'Wyloguj się',
  },

  state: {
    running: 'Działa',
    starting: 'Uruchamianie',
    stopping: 'Zatrzymywanie',
    stopped: 'Zatrzymany',
    failed: 'Zatrzymany po błędzie',
    checking: 'Sprawdzanie…',
    unreachable: 'Panel nie odpowiada',
  },

  common: {
    cancel: 'Anuluj',
    retry: 'Spróbuj ponownie',
    refresh: 'Odśwież',
    viewReport: 'Pokaż raport',
    hideReport: 'Ukryj raport',
    reasonPlaceholder: 'Powód (opcjonalnie)',
    reason: 'Powód',
    serverReply: 'Odpowiedź serwera',
    times: (n) => `${num(n)} ${plural(n, { one: 'raz', few: 'razy', many: 'razy', other: 'raza' })}`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'próba', few: 'próby', many: 'prób', other: 'próby' })}`,
    players: (n) => `${num(n)} ${plural(n, { one: 'gracz', few: 'graczy', many: 'graczy', other: 'gracza' })}`,
    list,
    set: 'Ustaw',
  },

  dimensions: {
    'minecraft:overworld': 'Nadziemie',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'End',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Druga Strona',
    'northstar:earth_orbit': 'Orbita Ziemi',
    'northstar:moon': 'Księżyc',
    'northstar:mars': 'Mars',
    'northstar:mars_orbit': 'Orbita Marsa',
    'northstar:mercury': 'Merkury',
    'northstar:mercury_orbit': 'Orbita Merkurego',
    'northstar:venus': 'Wenus',
    'northstar:venus_orbit': 'Orbita Wenus',
  },

  control: {
    start: 'Uruchom',
    stop: 'Zatrzymaj',
    restart: 'Uruchom ponownie',
    cancel: 'Anuluj',
    confirmStop: 'Zatrzymać serwer?',
    confirmRestart: 'Uruchomić ponownie serwer?',
    warning: (seconds) => `Gracze dostaną na czacie ostrzeżenie z ${num(seconds)}-sekundowym wyprzedzeniem.`,
    noStartAgain: 'Panel nie może ponownie uruchomić tego serwera.',
    stoppingIn: (seconds) => `Zatrzymanie za ${num(seconds)}\u00a0s`,
    restartingIn: (seconds) => `Ponowne uruchomienie za ${num(seconds)}\u00a0s`,
    starting: 'Uruchamianie…',
    stopping: 'Zatrzymywanie…',
    restarting: 'Ponowne uruchamianie…',
    updating: 'Trwa aktualizacja serwera. Uruchamianie, zatrzymywanie, ponowne uruchamianie i kopie zapasowe czekają na jej zakończenie.',
    failed: 'Ostatnie uruchomienie, zatrzymanie lub ponowne uruchomienie nie powiodło się:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'Serwer zostanie zatrzymany za {seconds} s.',
      restartSoon: 'Serwer zostanie uruchomiony ponownie za {seconds} s.',
      stopCancelled: 'Anulowano zatrzymanie serwera.',
      restartCancelled: 'Anulowano ponowne uruchomienie serwera.',
    },
  },

  logbook: {
    title: 'Dziennik',
    backingUp: 'Trwa tworzenie kopii zapasowej',

    needs: 'Wymaga uwagi',
    needsNone: 'Nic nie wymaga uwagi.',
    online: 'Online',
    onlineNone: 'Brak graczy online.',
    serverStopped: 'Serwer jest zatrzymany.',
    events: 'Zdarzenia',
    chat: 'Czat',
    eventsNone:
      'Brak zdarzeń. Zapisywane są tu uruchomienia, zatrzymania, dołączenia i wyjścia graczy oraz odrzucone połączenia.',
    earlier: 'Wczytaj wcześniejsze dni',
    noEarlier: 'Brak wcześniejszych zdarzeń.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Klient użył nazwy ${name}, której nie ma na białej liście`,
      neoforge: (name) => `Klient bez NeoForge użył nazwy ${name}`,
      mods: (name) => `Klient z innymi modami użył nazwy ${name}`,
      version: (name) => `Klient z inną wersją Minecrafta użył nazwy ${name}`,
      banned: (name) => `Klient użył zablokowanej nazwy ${name}`,
      verify: (name) => `Klient użył nazwy ${name} bez zweryfikowanego konta`,
      other: (name) => `Odrzucono klienta używającego nazwy ${name}`,
    },
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'ta nazwa już z niego dołączała',
    neoforgeDetail:
      'Gra została uruchomiona bez NeoForge. Gracz musi uruchomić profil CosmioCraft; brakujący profil przywraca opcja „Sprawdź i napraw” w aplikacji CosmioCraft.',
    modsDetail: (message) =>
      `Komunikat klienta: „${message}”. Aktualizacja lub naprawa paczki w aplikacji CosmioCraft dopasowuje mody do serwera.`,
    serverMessage: (message) => `Komunikat serwera: „${message}”`,
    verifyDetail:
      'Serwery sesji Mojang nie zweryfikowały konta: są niedostępne albo gracz offline używa nazwy konta Microsoft. Takiego gracza można dodać jako gracza offline.',
    addToWhitelist: (name) => `Dodaj gracza ${name} do białej listy`,
    offlineWarning: 'Nazwa offline na białej liście należy do tego, kto pierwszy zarejestruje ją w EasyAuth.',
    // A name's account type on this server, from the UUID the game's lists hold for it.
    newAddress: (name) => `Próba logowania jako ${name} z adresu nowego dla tej nazwy`,
    unban: 'Odblokuj',
    down: 'Serwer nieoczekiwanie się zatrzymał',
    downDetail:
      'Zwykle z powodu awarii lub zaniku zasilania. Ostatnie linie logu są na stronie „Konsola”.',
    crash: (when, description) => `Awaria serwera (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Mody wymienione w raporcie: ${list(mods)}.`,
    lag: (times, seconds) =>
      `Serwer nie nadążał ${times} w ciągu ostatniej godziny, z opóźnieniem do ${seconds}\u00a0s`,
    lagDetail: (start, stop) =>
      `Opóźnienia serwera objawiają się powracającymi blokami i przeskakującymi stworzeniami. Aby znaleźć przyczynę, wykonaj ${start} na stronie „Konsola”, a kilka minut później ${stop}.`,
    disk: (free, total) => `Mało miejsca na dysku: wolne ${free} z ${total}`,
    diskDetail:
      'Świat i jego kopie zapasowe potrzebują miejsca, żeby rosnąć. Stare kopie zapasowe i raporty awarii to pierwsze pliki do przeniesienia z serwera.',
    backupFailed: 'Ostatnia kopia zapasowa świata nie powiodła się',
    backupOld: (ago) => `Najnowsza kopia zapasowa świata: ${ago}`,
    backupNone: 'Brak kopii zapasowej świata',
    backupDetail: 'Panel tworzy kopie zapasowe świata według harmonogramu, gdy serwer działa.',
    backUpNow: 'Utwórz kopię zapasową teraz',
    backupStarted: 'Rozpoczęto tworzenie kopii zapasowej. Po zakończeniu pojawi się na stronie „Świat”.',
    update: (latest, installed) => `Dostępna jest wersja CosmioCraft ${latest} (zainstalowana: ${installed})`,
    rcon: 'RCON jest wyłączony',
    rconDetail: (command) =>
      `Konsola i akcje dotyczące graczy korzystają z RCON. Na serwerze, w folderze serwera, wykonaj ${command}, a następnie uruchom ponownie serwer.`,

    // The events list.
    joined: (name) => `Gracz ${name} dołączył do gry`,
    left: (name) => `Gracz ${name} opuścił grę`,
    leftAfter: (name, duration) => `Gracz ${name} opuścił grę po ${duration}`,
    advancement: (name, title) => `Gracz ${name} dokonał postępu ${title}`,
    challenge: (name, title) => `Gracz ${name} ukończył wyzwanie ${title}`,
    goal: (name, title) => `Gracz ${name} osiągnął cel ${title}`,
    command: (name, command) => `Gracz ${name} wykonał polecenie ${command}`,
    refusedEvent: (name, reason, address) => `Odrzucono klienta używającego nazwy ${name}: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'brak na białej liście',
      neoforge: 'brak NeoForge',
      mods: 'niezgodne mody',
      version: 'niezgodna wersja gry Minecraft',
      banned: 'gracz zablokowany',
      verify: 'konto niezweryfikowane',
    },
    lagEvent: (seconds) => `Opóźnienie serwera: ${seconds}\u00a0s`,
    lagIn: (seconds, place) => `Opóźnienie serwera: ${seconds}\u00a0s; najbardziej obciążony wymiar: ${place}`,
    started: 'Serwer uruchomiony',
    startedIn: (seconds) => `Serwer uruchomiony w ${num(seconds)}\u00a0s`,
    stopped: 'Serwer zatrzymany',
    stoppedUnexpectedly: 'Serwer nieoczekiwanie się zatrzymał',
    crashed: 'Awaria serwera',
    scanner: (count, addresses) =>
      `${
        count === 1
          ? 'Połączenie spoza gry Minecraft'
          : `${num(count)} ${plural(count, { few: 'połączenia', many: 'połączeń', other: 'połączenia' })} spoza gry Minecraft`
      }${addresses ? `: ${addresses}` : ''} (skanowanie internetu)`,
    andMore: (n) => `jeszcze ${num(n)}`,
    dashboard: {
      added: (name) => `Dodano gracza ${name} do białej listy`,
      addedOffline: (name) => `Dodano gracza ${name} do białej listy jako gracza offline`,
      removed: (name) => `Usunięto gracza ${name} z białej listy`,
      op: (name) => `Nadano graczowi ${name} status operatora`,
      deop: (name) => `Odebrano graczowi ${name} status operatora`,
      kick: (name) => `Wyrzucono gracza ${name}`,
      ban: (name) => `Zablokowano gracza ${name}`,
      pardon: (name) => `Odblokowano gracza ${name}`,
      passwordCleared: (name) => `Wyczyszczono hasło gracza ${name}`,
      backup: (file) => `Utworzono kopię zapasową świata: ${file}`,
      backupFailed: (problem) => `Kopia zapasowa świata nie powiodła się: ${problem}`,
      started: 'Serwer uruchomiony z panelu',
      stopped: 'Serwer zatrzymany z panelu',
      restarted: 'Serwer uruchomiony ponownie z panelu',
      signIn: (address) => `Logowanie do panelu z ${address}`,
      signInFailed: (address) => `Błędne hasło panelu z ${address}`,
      lockout: (address) => `Logowanie z ${address} zablokowane po wielu błędnych hasłach`,
      banIp: (address) => `Zablokowano adres ${address}`,
      pardonIp: (address) => `Odblokowano adres ${address}`,
      motd: 'Zmieniono wiadomość na liście serwerów',
      icon: 'Zastąpiono ikonę na liście serwerów',
      historyStart: (when) => `Ustawiono początek historii: ${when}`,
      historyCleared: 'Usunięto początek historii',
      sessionEnded: 'Zakończono zalogowaną sesję',
      sessionsEnded: (n) =>
        `Zakończono inne zalogowane sesje: ${num(n)}`,
      tracking: 'Wykonano pomiar bytów',
      certificate: (reason) =>
        reason === 'new'
          ? 'Wystawiono certyfikat panelu'
          : reason === 'ending'
            ? 'Odnowiono certyfikat panelu przed jego wygaśnięciem'
            : 'Odnowiono certyfikat panelu dla nowych adresów',
      console: (command) => `Polecenie konsoli: ${command}`,
      startFailed: (problem) => `Uruchomienie z panelu nie powiodło się: ${problem}`,
      stopFailed: (problem) => `Zatrzymanie z panelu nie powiodło się: ${problem}`,
      restartFailed: (problem) => `Ponowne uruchomienie z panelu nie powiodło się: ${problem}`,
      stopCancelled: 'Zatrzymanie anulowane z panelu',
      restartCancelled: 'Ponowne uruchomienie anulowane z panelu',
      backupKept: 'Kopia zapasowa oznaczona do zachowania',
      backupUnkept: 'Kopia zapasowa nie jest już oznaczona do zachowania',
      worldRestore: 'Rozpoczęto przywracanie świata',
      worldRestored: 'Przywrócono świat z kopii zapasowej',
      worldSettingsRestored: 'Przywrócono świat i ustawienia z kopii zapasowej',
      worldRestoreFailed: 'Przywracanie świata nie powiodło się; niczego nie zastąpiono',
      worldStartFailed: 'Serwer nie uruchomił się po zmianie świata',
      newWorld: 'Rozpoczęto nowy świat',
      newWorldRetry: 'Nowy świat: inne ziarno',
      newWorldKept: 'Zachowano nowy świat',
      newWorldFailed: 'Nowy świat nie powiódł się',
      pregenStart: 'Rozpoczęto pregenerację',
      pregenPause: 'Wstrzymano pregenerację',
      pregenContinue: 'Wznowiono pregenerację',
      pregenCancel: 'Anulowano pregenerację',
    },
  },

  players: {
    title: 'Gracze',
    views: { label: 'Widok', whitelist: 'Biała lista', addresses: 'Adresy' },
    serverStopped: 'Serwer zatrzymany',

    add: 'Dodaj do białej listy',
    name: 'Nazwa gracza',
    account: 'Konto',
    microsoft: 'Konto Microsoft',
    offline: 'Offline (EasyAuth)',
    addButton: 'Dodaj',
    nameRule: 'Nazwa w grze Minecraft ma od 3 do 16 znaków: liter, cyfr lub podkreśleń.',
    offlineHint: (register, login) =>
      `Gracze offline ustawiają hasło poleceniem ${register} przy pierwszym dołączeniu, a potem logują się poleceniem ${login}.`,

    whitelist: 'Biała lista',
    whitelistEmpty: 'Biała lista jest pusta.',
    columns: { name: 'Nazwa', status: 'Stan', played: 'Czas gry', account: 'Konto', party: 'Drużyna' },
    operator: 'operator',
    banned: 'zablokowany',
    onlineIn: (place) => `Online (${place})`,
    online: 'Online',
    neverJoined: 'Nigdy nie dołączył',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Offline',

    stats: {
      played: 'Czas gry',
      distance: 'Dystans',
      mobKills: 'Zabitych stworzeń',
      playerKills: 'Zabitych graczy',
      deaths: 'Liczba zgonów',
    },
    noStats: 'Brak statystyk.',
    position: 'Pozycja',
    lastPosition: 'Ostatnia pozycja',
    ban: 'Zablokuj',
    banEntry: 'Blokada',
    banReason: (reason) => `Powód: ${reason}`,
    banUntil: (until) => `Do ${until}`,
    kick: 'Wyrzuć',
    makeOperator: 'Nadaj status operatora',
    removeOperator: 'Odbierz status operatora',
    unban: 'Odblokuj',
    clearPassword: 'Wyczyść hasło',
    remove: 'Usuń z białej listy',
    confirmKick: (name) => `Wyrzucić gracza ${name}?`,
    confirmBan: (name) => `Zablokować gracza ${name}?`,
    confirmClear: (name) =>
      `Wyczyścić hasło gracza ${name}? Przy następnym dołączeniu ustawi nowe poleceniem /register.`,
    confirmRemove: (name) =>
      `Usunąć gracza ${name} z białej listy? Nie dołączy, dopóki nie zostanie dodany ponownie.`,
    clear: 'Wyczyść',
    removeConfirm: 'Usuń',
    stoppedNote: 'Gdy serwer jest zatrzymany, dostępne jest tylko usuwanie z białej listy.',

    done: {
      'whitelist.added': (name) => `Dodano gracza ${name} do białej listy.`,
      'whitelist.addedOnStart': (name) =>
        `Dodano gracza ${name} do białej listy. Zmiana zacznie działać po uruchomieniu serwera.`,
      'whitelist.addedOffline': (name) =>
        `Dodano gracza ${name} do białej listy jako gracza offline. Przy pierwszym dołączeniu: /register <hasło> <hasło>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `Dodano gracza ${name} jako gracza offline. Konto Microsoft ma tę samą nazwę, więc EasyAuth traktuje teraz ${name} jako gracza offline. Przy pierwszym dołączeniu: /register <hasło> <hasło>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `Dodano gracza ${name} do białej listy jako gracza offline. Zmiana zacznie działać po uruchomieniu serwera.`,
      'whitelist.removed': (name) => `Usunięto gracza ${name} z białej listy.`,
      'player.op': (name) => `Gracz ${name} jest teraz operatorem.`,
      'player.deop': (name) => `Gracz ${name} nie jest już operatorem.`,
      'player.kick': (name) => `Wyrzucono gracza ${name}.`,
      'player.ban': (name) => `Zablokowano gracza ${name}.`,
      'player.pardon': (name) => `Odblokowano gracza ${name}.`,
      'player.passwordCleared': (name) =>
        `Wyczyszczono hasło gracza ${name}. Nowe hasło ustawia się poleceniem /register.`,
      'address.banned': (address) => `Zablokowano ${address}. Gra odrzuca każde połączenie z tego adresu.`,
      'address.pardoned': (address) => `Odblokowano ${address}.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Nazwy',
      addresses: 'Adresy',
      attempts: 'Próby',
      bans: 'Blokady',
      showAll: 'Pokaż wszystko',
      showAttempts: 'Pokaż próby',
      hint: 'Wybór nazwy lub adresu zawęża drugą listę.',
      namesEmpty: 'W logu nie ma jeszcze prób połączenia.',
      addressesEmpty: 'W logu nie ma jeszcze adresów.',
      attemptsEmpty: 'W logu nie ma jeszcze prób połączenia.',
      noNamesFrom: 'Z tego adresu nie przyszła żadna nazwa, tylko połączenia spoza gry Minecraft.',
      noAddressesFor: 'Log nie podaje adresu dla tej nazwy.',
      noAttempts: 'Brak pasujących prób.',
      notInLog: 'Brak w logu.',
      flaggedMark: 'Adres nowy dla tej nazwy',
      nameLine: (profile, attempts, joins) =>
        `${num(attempts)} ${plural(attempts, { one: 'próba', few: 'próby', many: 'prób', other: 'próby' })}, ${num(joins)} ${plural(joins, { one: 'dołączenie', few: 'dołączenia', many: 'dołączeń', other: 'dołączenia' })}; ${profile}`,
      fromThisAddress: (attempts, joins) =>
        `Z tego adresu: ${num(attempts)} ${plural(attempts, { one: 'próba', few: 'próby', many: 'prób', other: 'próby' })}, ${num(joins)} ${plural(joins, { one: 'dołączenie', few: 'dołączenia', many: 'dołączeń', other: 'dołączenia' })}`,
      asThisName: (attempts, joins) =>
        `Pod tą nazwą: ${num(attempts)} ${plural(attempts, { one: 'próba', few: 'próby', many: 'prób', other: 'próby' })}, ${num(joins)} ${plural(joins, { one: 'dołączenie', few: 'dołączenia', many: 'dołączeń', other: 'dołączenia' })}`,
      moreNames: (n) => `jeszcze ${num(n)}`,
      addressLine: (names, attempts) => `${names}; ${num(attempts)} ${plural(attempts, { one: 'próba', few: 'próby', many: 'prób', other: 'próby' })}`,
      scansOnly: (n) =>
        `${num(n)} ${plural(n, { one: 'połączenie', few: 'połączenia', many: 'połączeń', other: 'połączenia' })} spoza gry Minecraft`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'konto Microsoft',
        none: 'konto offline',
        unknown: 'konto nieznanego typu',
        missing: 'brak konta na tym serwerze',
      },
      // One attempt. address may be null: the log gives none for some refusals.
      facts: {
        profile: 'Konto',
        attempts: 'Próby',
        joins: 'Dołączenia',
        refused: 'Odrzucone',
        ended: 'Przerwane przy logowaniu',
        scans: 'Spoza gry Minecraft',
        names: 'Użyte nazwy',
        first: 'Pierwszy raz',
        last: 'Ostatni raz',
        joinedFrom: 'Dołączenia z',
      },
      noName: 'Brak, tylko połączenia spoza gry Minecraft',
      ban: 'Zablokuj adres',
      confirmBan: (address, joined) =>
        `Zablokować ${address}? Gra odrzuci każde połączenie z tego adresu, pod każdą nazwą, i rozłączy graczy połączonych z niego.${joined.length ? ` Nazwy, które z niego dołączały: ${list(joined)}.` : ''}`,
      ipv6Note: 'Blokady adresów w grze dotyczą tylko adresów IPv4.',
      stoppedNote: 'Przy zatrzymanym serwerze nie można dodawać ani zdejmować blokad.',
      updatingNote: 'Trwa aktualizacja serwera. Blokady czekają na jej koniec.',
      bannedPlayers: 'Gracze',
      bannedAddresses: 'Adresy',
      bansEmpty: 'Brak blokad.',
    },

    former: 'Byli gracze',
    formerHint: 'Grali na tym serwerze, ale nie ma ich już na białej liście.',
    addAgain: 'Dodaj ponownie',

    quests: 'Postęp zadań',
    questsShared: 'Drużyny mają wspólny postęp.',
    noQuestBook: 'Ten serwer nie ma księgi zadań.',
    noQuests: 'Brak ukończonych zadań.',
    solo: 'Bez drużyny',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `Ukończono ${num(percent)}%`,
    byChapter: 'Według rozdziałów',
  },

  console: {
    title: 'Konsola',
    filters: 'Pokaż',
    all: 'Wszystko',
    problems: 'Ostrzeżenia i błędy',
    chat: 'Czat',
    find: 'Filtruj',
    findLabel: 'Filtruj log',
    log: 'Log serwera',
    lines: (n) => `${num(n)} ${plural(n, { one: 'linia', few: 'linie', many: 'linii', other: 'linii' })}`,
    empty: 'Log jest pusty. Zapełni się po uruchomieniu serwera.',
    noMatch: (count, query) => `Żadna z ostatnich ${num(count)} linii nie zawiera „${query}”.`,
    noProblems: 'Brak ostrzeżeń i błędów od uruchomienia serwera.',
    noChat: 'Brak wiadomości na czacie od uruchomienia serwera.',
    command: 'Polecenie',
    placeholder: 'Polecenie bez ukośnika',
    send: 'Wyślij',
    you: 'wysłano',
    noAnswer: 'Brak odpowiedzi. Wiele poleceń nic tu nie wypisuje; ich efekt widać w logu.',
    confirmStop:
      'stop natychmiast wyłącza serwer, bez ostrzegania graczy. Przycisk „Zatrzymaj” na stronie „Dziennik” daje im czas na reakcję.',
    stopNow: 'Zatrzymaj teraz',
    rconOff: (command) =>
      `Polecenia wymagają RCON, który jest wyłączony. Na serwerze, w folderze serwera, wykonaj ${command}, a następnie uruchom ponownie serwer.`,
    stopped: 'Serwer jest zatrzymany. Polecenia są dostępne, gdy serwer działa.',
  },

  world: {
    title: 'Świat',
    backUpNow: 'Utwórz kopię zapasową teraz',
    backingUp: 'Tworzenie kopii zapasowej…',
    busy: 'Trwa tworzenie kopii zapasowej. Serwer nadal działa; zapisywanie świata jest wstrzymane do końca kopiowania.',
    failed: (problem) => `Ostatnia kopia zapasowa nie powiodła się: ${problem}`,

    // The world's facts, from its level.dat.
    seed: 'Ziarno',
    spawn: 'Punkt odrodzenia',
    folder: 'Folder',
    difficulty: { peaceful: 'Pokojowy', easy: 'Łatwy', normal: 'Normalny', hard: 'Trudny' },
    locked: 'zablokowany',
    hardcore: 'Hardcore',
    measuring: 'Trwa mierzenie rozmiaru',
    noWorld: (folder) => `Nie ma jeszcze folderu świata o nazwie ${folder}. Serwer utworzy go przy następnym uruchomieniu.`,
    noLevel: (folder) => `Folder świata ${folder} nie ma czytelnego pliku level.dat.`,

    // Backups, by the world they hold.
    columns: { made: 'Utworzono', world: 'Świat', by: 'Utworzył', size: 'Rozmiar', rule: 'Reguła', value: 'Wartość' },
    by: { dashboard: 'Panel', updater: 'Aktualizator' },
    keep: 'Zachowaj',
    unkeep: 'Nie zachowuj',
    download: 'Pobierz',
    reasons: {
      seed: 'inne ziarno',
      id: 'to samo ziarno, inny świat',
      later: 'to samo ziarno, grany dłużej niż ten świat',
      noWorld: 'brak bieżącego świata',
    },
    reading: 'Trwa odczyt świata w środku…',
    noArchive: 'Brak kopii świata w tej kopii zapasowej aktualizacji',
    noWorldInside: 'Brak świata w środku',
    unreadable: (problem) => `Nieczytelna: ${problem}`,
    fields: { version: 'Wersja', lastPlayed: 'Ostatnia gra', file: 'Plik' },

    // Restoring.
    restoreSteps:
      'Przywracanie zatrzymuje serwer, tworzy i zachowuje kopię zapasową bieżącego świata, sprawdza i rozpakowuje tę kopię, umieszcza jej świat na miejscu i ponownie uruchamia serwer, jeśli działał.',
    restoreOther: (name, seed) => `Ta kopia zapasowa zawiera inny świat: ${name}, ziarno ${seed}.`,
    withSettings: 'Przywróć też server.properties, białą listę, operatorów, blokady i konta EasyAuth',
    settingsWarning:
      'Zastępują one bieżące: gracze dodani, usunięci lub zablokowani od czasu tej kopii wracają do ówczesnego stanu.',

    // The job under way.
    jobs: { restore: 'Przywracanie', newWorld: 'Nowy świat' },
    close: 'Zamknij',
    stepStates: { doing: 'W toku', done: 'Gotowe', failed: 'Niepowodzenie', skipped: 'Pominięto' },
    steps: {
      stop: 'Zatrzymanie serwera',
      backup: 'Kopia zapasowa bieżącego świata',
      verify: 'Sprawdzenie kopii zapasowej',
      unpack: 'Rozpakowanie kopii zapasowej',
      swap: 'Umieszczenie świata na miejscu',
      settings: 'Umieszczenie ustawień na miejscu',
      start: 'Uruchomienie serwera',
      up: 'Oczekiwanie na pełne uruchomienie serwera',
      aside: 'Odłożenie starego folderu świata',
      properties: 'Zapisanie ziarna i nazwy poziomu',
      spawn: 'Ustawienie punktu odrodzenia',
      rules: 'Ustawienie reguł gry',
      save: 'Zapisanie świata',
      remove: 'Usunięcie świata próbnego',
    },
    skipped: { noWorld: 'brak bieżącego świata' },
    setAside: (folder) => `folder, który tam był, nazywa się teraz ${folder}`,
    jobDone: { restore: 'Przywrócono świat.', newWorld: 'Zachowano nowy świat.' },
    keepWorld: 'Zachowaj ten świat',
    tryAnother: 'Spróbuj innego ziarna',
    anotherSeed: 'Ziarno, puste dla losowego',
    trialNote: 'Inne ziarno usuwa ten świat próbny i tworzy nowy. Poprzedni świat zostaje w swojej zachowanej kopii zapasowej.',

    // A new world.
    newWorldNote: (folder) =>
      `Serwer się zatrzymuje, bieżący świat trafia do zachowanej kopii zapasowej, a jego folder zostaje odłożony jako ${folder}-before- z datą. Potem serwer uruchamia się z nowym światem.`,
    seedHint: 'Bieżące ziarno, jeśli nie zostanie zmienione. Puste dla losowego.',
    levelName: 'Nazwa poziomu (folder świata)',
    keepSpawn: (position) => `Zachowaj punkt odrodzenia w ${position}`,
    makeWorld: 'Utwórz nowy świat',
    confirmNew: 'Zastąpić bieżący świat?',

    // Pregeneration with Chunky.
    noChunky: 'Chunky nie ma w folderze modów serwera, a pregeneracja go wymaga.',
    pregenStopped: 'Pregeneracja działa, gdy działa serwer.',
    pregenEmpty: 'Brak pregeneracji w bieżącym logu serwera.',
    dimension: 'Wymiar',
    radius: 'Promień w blokach',
    startPregen: 'Uruchom',
    pregenCenter:
      'Kwadrat wokół punktu odrodzenia w Nadziemiu, wokół 0, 0 w innych wymiarach. Postęp pochodzi z wierszy Chunky w logu serwera.',
    task: { running: 'Działa', paused: 'Wstrzymane', stopped: 'Zatrzymane', done: 'Gotowe', cancelled: 'Anulowane' },
    pause: 'Wstrzymaj',
    resume: 'Wznów',
    cancelTask: 'Anuluj zadanie',
    confirmCancel: (dimension) =>
      `Anulować zadanie w wymiarze ${dimension}? Wygenerowane chunki zostają; postęp zadania przepada.`,

    // Game rules.
    rulesEmpty: 'Brak reguł gry w level.dat.',
  },

  health: {
    title: 'Kondycja',
    noTicks: 'Brak danych o tikach: panel odczytuje je poleceniem neoforge tps, które wymaga RCON.',

    dimensions: 'Czas tiku według wymiaru',
    dimensionsEmpty: 'Brak danych o tikach. Panel odczytuje je raz na minutę, gdy serwer działa.',
    overall: 'Wszystkie wymiary',
    columns: {
      dimension: 'Wymiar',
      now: 'Teraz',
      worst: 'Najgorszy, ostatnia godzina',
      worstSince: (time) => `Najgorszy od ${time}`,
      type: 'Typ',
      where: 'Miejsce',
      time: 'Na tik',
      source: 'Źródło',
      warnings: 'Ostrzeżenia',
      errors: 'Błędy',
    },

    day: 'Ostatnie 24 godziny',
    tickChart: 'Czas na tik, wszystkie wymiary',
    tickChartOf: (name) => `Czas na tik: ${name}`,
    since: (when) => `Zapisywane od: ${when}`,
    budget: 'Limit 50\u00a0ms',
    chartEmpty: 'Brak pomiarów. Panel zapisuje jeden pomiar na minutę, gdy serwer działa.',
    chartKeys: 'Klawisze strzałek przechodzą między odczytami.',
    perTick: (ms) => `${ms} na tik`,

    tracking: 'Najbardziej obciążające byty i byty bloków',
    track: (seconds) => `Mierz przez ${num(seconds)}\u00a0s`,
    trackingAbout: (seconds) =>
      `Pomiar sprawdza przez ${num(seconds)}\u00a0s, które byty i byty bloków zajmują najwięcej czasu tiku i gdzie się znajdują.`,
    trackingOps: 'Pomiar używa polecenia neoforge track przez RCON; operatorzy online widzą jego komunikaty na czacie.',
    trackingRunning: (time) => `Pomiar do ${time}…`,
    trackingStopped: 'Pomiar wymaga działającego serwera.',
    trackingFrom: (when) => `Zmierzono do: ${when}`,
    trackingFailed: (problem) => `Pomiar nie powiódł się: ${problem}`,
    trackingNone: 'Nic nie zmierzono.',
    entities: 'Byty',
    blockEntities: 'Byty bloków',

    crashes: 'Raporty awarii',
    crashesNone: 'Brak raportów awarii.',
    crashMods: (mods) => `Wymienione mody: ${list(mods)}`,

    problems: 'Ostrzeżenia i błędy według źródła',
    problemsSince: 'Od ostatniego uruchomienia',
    problemsNone: 'Brak od uruchomienia serwera.',

  },

  server: {
    title: 'Serwer',

    listing: 'Lista serwerów',
    line: (n) => `Wiersz ${num(n)}`,
    codes: 'Kody formatowania',
    colours: {
      0: 'Czarny',
      1: 'Ciemnoniebieski',
      2: 'Ciemnozielony',
      3: 'Ciemnobłękitny',
      4: 'Ciemnoczerwony',
      5: 'Ciemnofioletowy',
      6: 'Złoty',
      7: 'Szary',
      8: 'Ciemnoszary',
      9: 'Niebieski',
      a: 'Zielony',
      b: 'Błękitny',
      c: 'Czerwony',
      d: 'Jasnofioletowy',
      e: 'Żółty',
      f: 'Biały',
    },
    styles: { l: 'Pogrubienie', o: 'Kursywa', n: 'Podkreślenie', m: 'Przekreślenie', k: 'Zaciemnienie', r: 'Reset' },
    long: (line, count, max) =>
      `Wiersz ${num(line)} pokazuje ${num(count)} ${plural(count, { one: 'znak', few: 'znaki', many: 'znaków', other: 'znaku' })}; lista serwerów może ucinać wiersze dłuższe niż ${num(max)}.`,
    preview: 'Podgląd',
    token: (token) => `Przy każdej aktualizacji skrypt aktualizacji paczki wpisuje nową wersję w ${token}.`,
    noToken: (token) => `Gdy wiadomość zawiera ${token}, skrypt aktualizacji paczki utrzymuje aktualną wersję.`,
    save: 'Zapisz wiadomość',
    saved: 'Zapisano w server.properties.',
    icon: 'Ikona',
    iconRule: 'PNG, 64 × 64\u00a0px.',
    noIcon: 'Brak ikony.',
    chooseIcon: 'Wybierz plik PNG',
    iconSaved: 'Zapisano jako server-icon.png.',
    nextStart: 'Serwer odczytuje wiadomość i ikonę przy uruchomieniu: zmiany będą widoczne od następnego uruchomienia.',

    certificate: 'Certyfikat panelu',
    plainHttp: 'Panel działa przez zwykły HTTP (--http): żaden certyfikat nie jest używany.',
    facts: {
      valid: 'Ważny do',
      renewal: 'Odnowienie',
    },
    ownFile: (file) => `Certyfikat właściciela z pliku ${file}`,
    ownPending: (file) => `Plik ${file} jest gotowy i zastąpi ten certyfikat przy następnym uruchomieniu panelu.`,
    ownRenewal: 'Po stronie autora pliku; panel odczytuje go przy uruchomieniu.',
    renews: (when) => `Automatyczne (następne: ${when}); wcześniej przy nowym adresie komputera`,
    renewFailed: (problem) => `Nie udało się wystawić nowego certyfikatu: ${problem}`,

    history: 'Początek historii',
    startNow: 'Zacznij od teraz',
    confirmNow: 'Ukryć historię sprzed tej chwili? Żaden plik nie zostanie usunięty.',
    hide: 'Ukryj',
    date: 'Od dnia',
    showAll: 'Pokaż wszystko',
    historyScope:
      'Dotyczy wszystkiego, co strony odczytują z logów i pomiarów, oprócz prób połączenia w „Gracze”. Żaden plik nie jest usuwany: wcześniejszy początek znów pokazuje starszą historię.',

    sessions: 'Zalogowane sesje',
    sessionsNone: 'Brak sesji.',
    columns: { started: 'Zalogowano', used: 'Ostatnio używana', address: 'Adres' },
    current: 'Ta sesja',
    notRecorded: 'nie zapisano',
    end: 'Zakończ',
    endOthers: 'Zakończ wszystkie inne',
    confirmEndOthers: (n) =>
      `Zakończyć ${plural(n, { one: 'inną sesję', few: `${num(n)} inne sesje`, many: `${num(n)} innych sesji`, other: `${num(n)} innej sesji` })}?`,
    pack: 'Paczka',
    available: (version, ago) => `Dostępna jest wersja ${version}${ago ? `, wydana ${ago}` : ''}.`,
    updateHow: (command) =>
      `Zaktualizuj serwer poleceniem ${command}; potem gracze aktualizują paczkę w aplikacji CosmioCraft.`,
    notes: 'Informacje o wydaniu',
    upToDate: 'Aktualna wersja.',
    checkFailed: (problem) => `Nie udało się sprawdzić aktualizacji: ${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Błąd wewnętrzny: ${a.detail}`,
    interrupted: 'Przerwano.',
    'request.origin': 'Żądanie nie pochodzi ze strony panelu.',
    'request.incomplete': 'Żądanie wymaga nazwy i akcji.',
    'request.json': 'Żądanie musi być w formacie JSON.',
    'request.large': 'Żądanie jest za duże.',
    'request.route': (a) => `Nieznane żądanie: ${a.route}`,
    'login.required': 'Sesja wygasła. Zaloguj się ponownie.',
    'login.wait': (a) => `Zbyt wiele nieudanych prób. Spróbuj ponownie za ${a.seconds}\u00a0s.`,
    'login.noPassword': 'Nie ustawiono hasła panelu.',
    'login.wrong': 'Nieprawidłowe hasło.',
    'login.busy': 'Inna próba logowania jest jeszcze sprawdzana. Ponowna próba będzie możliwa za chwilę.',
    'session.current': 'Ta sesja kończy się przyciskiem „Wyloguj się”.',
    'session.missing': 'Sesja już się zakończyła.',
    'motd.invalid': 'Wiadomość zawiera znak sterujący.',
    'motd.lines': 'Lista serwerów pokazuje najwyżej dwa wiersze.',
    'motd.long': (a) => `Wiersz przekracza limit znaków: ${num(a.max)}.`,
    'icon.notPng': 'Plik nie jest obrazem PNG.',
    'icon.size': (a) => `Obraz ma wymiary ${num(a.width)} × ${num(a.height)}\u00a0px; lista serwerów wymaga 64 × 64\u00a0px.`,
    'icon.large': (a) => `Plik jest większy niż ${num(a.max)}\u00a0KB.`,
    'history.invalid': 'Początek historii musi być chwilą z przeszłości.',
    'tracking.busy': 'Pomiar już trwa.',
    'crash.missing': 'Nie znaleziono raportu awarii.',
    'backup.missing': 'Nie znaleziono kopii zapasowej.',
    'command.empty': 'Wpisz polecenie.',
    'command.tooLong': 'Polecenie przekracza limit RCON wynoszący 1446 bajtów.',
    'command.failed': (a) => `Polecenie nie powiodło się: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON nie odpowiada: ${a.detail}`,
    'rcon.unknown': (a) => `RCON przestał odpowiadać po wysłaniu polecenia: ${a.detail}. Polecenie mogło zostać wykonane.`,
    'rcon.off': 'RCON jest wyłączony w pliku server.properties.',
    'rcon.closed': 'RCON jest niedostępny: serwer jest zatrzymany lub jeszcze się uruchamia.',
    'rcon.password': 'Serwer odrzucił hasło RCON z pliku server.properties.',
    'name.invalid': 'Nazwa w grze Minecraft ma od 3 do 16 znaków: liter, cyfr lub podkreśleń.',
    'account.missing': (a) =>
      `Żadne konto Microsoft nie ma nazwy ${a.name}. Aby dodać gracza bez takiego konta, wybierz „Offline”.`,
    'lookup.status': (a) =>
      `Wyszukiwanie nazw Mojang zwróciło kod HTTP ${a.status}. Spróbuj ponownie później.`,
    'lookup.unreachable': (a) => `Nie można połączyć się z wyszukiwaniem nazw Mojang: ${a.detail}`,
    'easyauth.missing': 'Mod EasyAuth nie jest zainstalowany na serwerze.',
    'name.taken': (a) =>
      `${a.name} to także nazwa konta Microsoft. Uruchom serwer, aby dodać tego gracza jako gracza offline.`,
    'whitelist.absent': (a) => `Gracza ${a.name} nie ma na białej liście.`,
    'whitelist.present': (a) => `Gracz ${a.name} jest już na białej liście.`,
    'address.invalid': (a) => `To nie jest adres IP: ${a.address}`,
    'address.ipv6': 'Blokady adresów w grze dotyczą tylko adresów IPv4.',
    'address.alreadyBanned': (a) => `Adres ${a.address} jest już zablokowany.`,
    'address.notBanned': (a) => `Adres ${a.address} nie jest zablokowany.`,
    'server.stopped': 'Serwer nie działa.',
    'action.unknown': 'Nieznana akcja.',
    'file.write': (a) => `Nie udało się zapisać pliku ${a.file}: ${a.detail}`,
    'control.busy': 'Trwa już uruchamianie, zatrzymywanie lub ponowne uruchamianie.',
    'control.stopTimeout': 'Serwer nadal działał dziesięć minut po zatrzymaniu.',
    'update.running': 'Trwa aktualizacja serwera. Uruchamianie, zatrzymywanie, ponowne uruchamianie i kopie zapasowe czekają na jej zakończenie.',
    'control.running': 'Serwer już działa.',
    'control.noStart':
      'Nie skonfigurowano sposobu uruchamiania tego serwera: brak usługi systemowej, a ustawienie START_COMMAND w pliku cosmiocraft/settings.conf jest puste.',
    'control.noRestart':
      'Nie skonfigurowano sposobu ponownego uruchamiania tego serwera: brak usługi systemowej, a ustawienie START_COMMAND w pliku cosmiocraft/settings.conf jest puste.',
    'systemd.denied': (a) =>
      `systemd nie zezwolił na operację ${a.verb} usługi ${a.service}. Reguła polkit dodana przez instalator na to pozwala; szczegóły są w przewodniku po serwerze.`,
    'systemd.failed': (a) => `Polecenie systemctl ${a.verb} ${a.service} nie powiodło się: ${a.detail}`,
    'backup.busy': 'Tworzenie kopii zapasowej już trwa.',
    'backup.exists': 'Kopia zapasowa z tej minuty już istnieje.',
    'backup.notSaved': (a) => `Serwer nie potwierdził zapisu: ${a.detail}`,
    'backup.noWorld': (a) => `Brak folderu świata o nazwie ${a.name}.`,
    'world.busy': 'Na stronie „Świat” trwa przywracanie lub tworzenie nowego świata.',
    'world.noConsole': 'Serwer działa, ale jego konsola nie odpowiada, więc nie wiadomo, kto jest online.',
    'world.online': (a) =>
      `Graczy online: ${num(a.count)}. Przywracanie i nowe światy czekają, aż nikt nie będzie online.`,
    'world.notRunning': 'Serwer nie działa.',
    'world.unreadable': 'W tej kopii zapasowej nie znaleziono świata.',
    'world.noSettings': 'Ta kopia zapasowa nie zawiera ustawień serwera.',
    'world.reading': 'Kopia zapasowa jest jeszcze odczytywana. Za chwilę będzie można ją przywrócić.',
    'world.confirm': 'Wpisana nazwa nie jest nazwą kopii zapasowej.',
    'world.levelName':
      'Nazwa poziomu ma od 1 do 64 liter, cyfr, spacji, kropek, łączników lub podkreśleń i nie zaczyna się ani nie kończy spacją ani kropką.',
    'world.exists': (a) => `Folder o nazwie ${a.name} już istnieje.`,
    'world.noSpawn': 'Nie można odczytać punktu odrodzenia bieżącego świata.',
    'world.seed': 'Ziarno ma do 64 znaków, bez znaków sterujących.',
    'world.rule': (a) => `Nieznana reguła gry: ${a.rule}`,
    'world.ruleValue': (a) => `To nie jest wartość dla ${a.rule}.`,
    'world.noTrial': 'Żaden nowy świat nie czeka na odpowiedź.',
    'world.notTrial': (a) => `Folder ${a.name} nie jest światem próbnym, więc zostaje.`,
    'world.stillUp': 'Serwer nadal działał po zatrzymaniu.',
    'world.notStarted': 'Serwer zatrzymał się ponownie podczas uruchamiania. Przyczyna jest w logu serwera.',
    'world.startTimeout': (a) => `Serwer nie uruchomił się w pełni w ciągu ${num(a.minutes)} min.`,
    'world.noLevel': 'Nowy świat nie ma czytelnego pliku level.dat.',
    'world.seedDiffers': (a) => `Ziarno nowego świata to ${a.seed}, a nie ${a.expected}.`,
    'world.answer': (a) => `Odpowiedź gry: ${a.answer}`,
    'pregen.dimension': 'Nieznany wymiar.',
    'pregen.radius': 'Promień to liczba całkowita bloków od 16 do 100000.',
    'pregen.saved': (a) => `Chunky ma zapisane zadanie dla ${a.dimension}, do wznowienia lub anulowania w pierwszej kolejności.`,
    'pregen.missing': 'Serwer nie zna polecenia chunky: Chunky nie jest załadowany.',
    'pregen.none': (a) => `Chunky nie ma zadania dla ${a.dimension}.`,
    'pregen.running': (a) => `Zadanie dla ${a.dimension} już działa.`,
    'pregen.answer': (a) => `Odpowiedź Chunky: ${a.answer}`,
    'github.status': (a) => `Serwis GitHub zwrócił kod HTTP ${a.status}.`,
    'github.unreachable': 'Nie można połączyć się z serwisem GitHub.',
  },
};
