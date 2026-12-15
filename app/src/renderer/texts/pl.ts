// Every text a player sees, in Polish, as en.ts has them in English.
// Register: neutral and technical, as en.ts. Statements are impersonal ("nie udało się", "nie można", forms in
// -no/-to, the passive); instructions use the imperative with no pronoun ("Zamknij launcher i spróbuj ponownie"),
// never Ty, Twój or Ci. Buttons and labels follow Microsoft's Polish style guide. Game terms follow Minecraft's
// pl_pl.json.
// Glossary (keep later texts consistent with it):
//   pack: paczka (short for "paczka modów", like Minecraft's "paczki zasobów"; feminine)
//   CosmioCraft as the pack: "paczka CosmioCraft" where a sentence needs its gender or case
//   mod: mod (modu, mody, modów); optional mods: dodatkowe mody
//   launcher: launcher, declined as a common noun (launchera, w launcherze); product names never declined:
//     "program Minecraft Launcher", "w programie SKlauncher", "z serwisu GitHub", "środowisko Java"
//   installation (Minecraft Launcher): instalacja, as the Polish launcher's "Instalacje" tab
//   profile (SKlauncher): profil; instance (Prism, MultiMC...): instancja
//   game folder: folder gry; backups: folder kopii zapasowych (Minecraft's "kopia zapasowa")
//   world: świat; screenshots: zrzuty ekranu (Minecraft: "Zrób zrzut ekranu")
//   key: klawisz; key layout: układ klawiszy; not set: "Nieprzypisany" (Minecraft)
//   game session: sesja gry; game log: log gry
//   crash: awaria ("zakończyła się awarią"), as Minecraft's pl_pl says
//   memory: pamięć; to give the game memory: przydzielić (what players say for RAM)
//   Video Settings: „Ustawienia graficzne”; render distance: zasięg renderowania; particles: cząsteczki
//     (all Minecraft's)
//   release (on GitHub): wydanie; problem report: raport o problemie; logs: logi
//   clean reinstall: czysta reinstalacja; the button: "Zainstaluj ponownie"
//   the server operator: administrator serwera
//   Retry: "Ponów próbę" (button), "spróbuj ponownie" (sentence); Select: wybierz
//   Recycle Bin and Mac Trash: Kosz; File Explorer: Eksplorator plików
//   pages, used word for word inside sentences as „Start”, „Przewodnik po paczce”, „Zrzuty ekranu”, „Sterowanie”,
//   „Dodatki i grafika”, „Wydajność”, „Ustawienia”, „Pomoc”; the tool „Sprawdź i napraw” has that one name as
//   heading and button.
//   performance check: pomiar (wydajności); readings: odczyty; thread: wątek; part of the computer: podzespół;
//   chunks: chunki (Minecraft); quest: zadanie; quest book: księga zadań; quest chapter: rozdział
//   No gendered past tense about the player ("Klawisze różnią się od układu paczki", not "Zmieniłeś").
//   Counts: whole sentences per one/few/many form; "Pliki: 3 z 10" style where a sentence gets awkward.
import type { Texts, Translation } from './en.ts';

const rules = new Intl.PluralRules('pl');
/** The form for n: one (1), few (2-4, 22-24), many (0, 5-21, 25). */
const plural = (n: number, one: string, few: string, many: string) => {
  const r = rules.select(n);
  return r === 'one' ? one : r === 'few' ? few : many;
};
const list = (names: string[]) => new Intl.ListFormat('pl', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

// In the accusative, as home.readyLead uses them ("otwórz program Minecraft Launcher").
const launcher: Texts['launcher'] = {
  official: 'program Minecraft Launcher',
  sklauncher: 'program SKlauncher',
  other: 'launcher',
};

export const pl: Translation = {
  languageName: 'Polski',
  locale: 'pl',
  startFailed:
    'Nie udało się uruchomić aplikacji CosmioCraft. Zamknij aplikację i otwórz ją ponownie.',

  nav: {
    label: 'Strony',
    home: 'Start',
    guide: 'Przewodnik po paczce',
    screenshots: 'Zrzuty ekranu',
    controls: 'Sterowanie',
    extras: 'Dodatki i grafika',
    performance: 'Wydajność',
    settings: 'Ustawienia',
    help: 'Pomoc',
  },

  problems: {
    'rate-limited':
      'GitHub chwilowo ogranicza zapytania z tego połączenia. Spróbuj ponownie później; limit znika w ciągu godziny.',
    'needs-newer-app':
      'Ta wersja paczki wymaga nowszej wersji aplikacji. Najpierw zaktualizuj aplikację, a potem spróbuj ponownie.',
    'bad-release':
      'Wydanie paczki w serwisie GitHub jest niekompletne lub uszkodzone, więc nie da się go zainstalować. Spróbuj ponownie później.',
    'cant-tell':
      'Aplikacja nie może ustalić, czy gra Minecraft jest uruchomiona. Zamknij grę, a potem potwierdź, że jest zamknięta.',
    'game-running':
      'Gra Minecraft jest uruchomiona. Najpierw ją zamknij: przy zamykaniu gra nadpisuje swoje ustawienia.',
    'launcher-running':
      'Launcher jest uruchomiony. Najpierw go zamknij: przy zamykaniu nadpisuje swoje ustawienia.',
    busy: 'Trwa instalacja lub aktualizacja. Poczekaj na jej zakończenie.',
    'not-installed': 'Paczka nie jest zainstalowana w tym folderze gry.',
    offline:
      'Nie udało się połączyć z serwisem GitHub. Sprawdź połączenie z internetem i spróbuj ponownie.',
    damaged: 'Pobierany plik kilka razy dotarł uszkodzony. Spróbuj ponownie później.',
    'read-only': 'Nie można zmienić folderu gry. Sprawdź, czy nie jest tylko do odczytu.',
    'disk-full': 'Dysk jest pełny. Zwolnij miejsce i spróbuj ponownie.',
    disk: 'Nie udało się zmienić pliku w folderze gry. Spróbuj ponownie.',
    cancelled: 'Zatrzymano. Nie wprowadzono żadnych zmian.',
    'no-minecraft-folder':
      'Gra Minecraft nie była jeszcze uruchamiana na tym komputerze. Otwórz launcher, zaloguj się, a potem spróbuj ponownie.',
    'launcher-not-set-up':
      'Konfiguracja programu Minecraft Launcher nie jest ukończona. Otwórz go, zaloguj się i zamknij, a potem spróbuj ponownie.',
    'launcher-file':
      'Nie udało się odczytać ani zmienić listy instalacji launchera. Zamknij launcher i spróbuj ponownie.',
    'missing-requirement': 'Wybrany dodatkowy mod wymaga innego. Wybierz oba albo żaden.',
    'not-enough-space':
      'Na dysku jest za mało miejsca na paczkę. Zwolnij miejsce i spróbuj ponownie.',
    'java-download':
      'Nie udało się pobrać środowiska Java 21, którego wymaga instalator NeoForge. Sprawdź połączenie z internetem i spróbuj ponownie.',
    neoforge:
      'Instalator NeoForge nie zadziałał. Spróbuj ponownie; jeśli błąd się powtórzy, utwórz raport o problemie na stronie „Pomoc”.',
    'shared-folder':
      'Folder gry zawiera też własne pliki gry Minecraft, więc nie można go odłożyć na bok. Zamiast tego użyj opcji „Sprawdź i napraw” na stronie „Pomoc”.',
    'reinstall-stuck':
      'Reinstalacja nie powiodła się, a poprzedniego folderu gry nie udało się przywrócić. Żadne dane nie zostały utracone: folder jest na liście poniżej.',
    'reinstall-copy-back':
      'Paczka jest zainstalowana od nowa, ale części plików nie udało się skopiować z powrotem. Wszystkie są nadal w poprzednim folderze gry, podanym poniżej.',
    unknown:
      'Wystąpił nieoczekiwany błąd. Spróbuj ponownie; jeśli błąd się powtarza, utwórz raport o problemie na stronie „Pomoc”.',
  },

  sidebar: {
    packVersion: (version) => `Paczka ${version}`,
    appVersion: (version) => `Aplikacja ${version}`,
  },

  appUpdate: {
    check: 'Sprawdź aktualizacje',
    checkAgain: 'Sprawdź ponownie',
    checking: 'Sprawdzanie aktualizacji aplikacji',
    current: 'Aplikacja jest aktualna.',
    downloading: (version, percent) => `Pobieranie aplikacji w wersji ${version}: ${percent}%`,
    downloadingAny: (version) => `Pobieranie aplikacji w wersji ${version}`,
    failed: {
      offline: 'Nie udało się sprawdzić aktualizacji: nie można połączyć się z serwisem GitHub.',
      'rate-limited': 'Nie udało się sprawdzić aktualizacji: GitHub chwilowo ogranicza zapytania.',
      damaged:
        'Aktualizacja aplikacji dotarła uszkodzona. Zostanie pobrana ponownie przy następnym sprawdzeniu.',
      disk: 'Nie udało się zapisać aktualizacji aplikacji. Sprawdź wolne miejsce na dysku.',
      unknown: 'Aktualizacja aplikacji nie powiodła się. Aplikacja spróbuje ponownie później.',
    },
    limitedUntil: (time) =>
      `Nie udało się sprawdzić aktualizacji: GitHub ogranicza zapytania do ${time}.`,
    ready: (version) => `Wersja ${version} aplikacji jest gotowa do instalacji.`,
    restart: 'Uruchom ponownie, aby zaktualizować',
    out: (version) => `Dostępna jest wersja ${version} aplikacji.`,
    download: 'Pobierz',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'Instalowanie paczki',
      update: 'Aktualizowanie paczki',
      repair: 'Naprawianie paczki',
      reinstall: 'Ponowne instalowanie paczki',
      extras: 'Zmienianie dodatków',
      uninstall: 'Odinstalowywanie paczki',
      cleanup: 'Porządkowanie starych plików',
      settings: 'Zapisywanie zmiany w grze',
      check: 'Sprawdzanie plików paczki',
    },
    withPercent: (name, percent) => `${name}, ${percent}%`,
    closeStops: (job) => `${job}. Zamknięcie aplikacji teraz przerwie tę operację.`,
    closeWaits: (job) =>
      `${job}. Tej operacji nie da się już przerwać, więc aplikacja zamknie się po jej zakończeniu.`,
    stopAndClose: 'Przerwij i zamknij',
    closeWhenDone: 'Zamknij po zakończeniu',
    keepOpen: 'Zostaw aplikację otwartą',
    closing: 'Aplikacja zamknie się zaraz po zakończeniu.',
  },
  broken: {
    title: 'Ta strona przestała działać',
    about: 'Podczas jej wyświetlania coś poszło nie tak. Reszta aplikacji nadal działa.',
    home: 'Przejdź do strony Start',
    again: 'Pokaż ją ponownie',
  },
  gameCheck: {
    closed: 'Minecraft jest zamknięty',
    retryNow: 'Spróbuj teraz ponownie wprowadzić zmianę.',
  },
  gamePlace: {
    loading: 'podczas wczytywania',
    titleScreen: 'na ekranie tytułowym lub w menu',
    joining: 'podczas dołączania do świata',
    joiningServer: (server) => `podczas łączenia z serwerem ${server}`,
    inWorld: 'w świecie',
    inServer: (server) => `w świecie na serwerze ${server}`,
    singleplayer: 'w świecie jednoosobowym',
    closed: 'po normalnym zamknięciu',
  },

  keyNames: {
    notSet: 'Nieprzypisany',
    words: {
      space: 'Spacja',
      tab: 'Tab',
      enter: 'Enter',
      escape: 'Esc',
      backspace: 'Backspace',
      insert: 'Insert',
      delete: 'Delete',
      home: 'Home',
      end: 'End',
      'page.up': 'Page Up',
      'page.down': 'Page Down',
      up: 'Strzałka w górę',
      down: 'Strzałka w dół',
      left: 'Strzałka w lewo',
      right: 'Strzałka w prawo',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause',
      menu: 'Menu',
      'left.shift': 'Lewy Shift',
      'right.shift': 'Prawy Shift',
      'left.control': 'Lewy Ctrl',
      'right.control': 'Prawy Ctrl',
      'left.alt': 'Lewy Alt',
      'right.alt': 'Prawy Alt',
      // The Windows key, which is Command on a Mac and Super on Linux.
      'left.win': 'Lewy klawisz Win/Cmd',
      'right.win': 'Prawy klawisz Win/Cmd',
      'world.1': 'Świat 1',
      'world.2': 'Świat 2',
      'keypad.add': 'Numeryczny +',
      'keypad.subtract': 'Numeryczny -',
      'keypad.multiply': 'Numeryczny *',
      'keypad.divide': 'Numeryczny /',
      'keypad.decimal': 'Numeryczny .',
      'keypad.enter': 'Numeryczny Enter',
      'keypad.equal': 'Numeryczny =',
    },
    mouse: {
      left: 'Lewy przycisk',
      right: 'Prawy przycisk',
      middle: 'Środkowy przycisk',
      '4': 'Przycisk myszy 4 (wstecz)',
      '5': 'Przycisk myszy 5 (dalej)',
      '6': 'Przycisk myszy 6',
      '7': 'Przycisk myszy 7',
      '8': 'Przycisk myszy 8',
    },
    keypad: (key) => `Numeryczne ${key}`,
    numbered: (n) => `Klawisz ${n}`,
    mouseButton: (n) => `Przycisk myszy ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  gameActions: {
    names: {
      'key.forward': 'Idź do przodu',
      'key.back': 'Idź do tyłu',
      'key.left': 'Idź w lewo',
      'key.right': 'Idź w prawo',
      'key.jump': 'Skok',
      'key.sneak': 'Skradanie się',
      'key.sprint': 'Bieg',
      'key.attack': 'Atakuj/niszcz',
      'key.use': 'Użyj przedmiotu/umieść blok',
      'key.pickItem': 'Wybierz blok',
      'key.inventory': 'Otwórz/zamknij ekwipunek',
      'key.drop': 'Upuść wybrany przedmiot',
      'key.swapOffhand': 'Przerzuć przedmiot do drugiej ręki',
      'key.chat': 'Otwórz czat',
      'key.command': 'Wpisywanie polecenia',
      'key.playerlist': 'Lista graczy',
      'key.screenshot': 'Zrób zrzut ekranu',
      'key.togglePerspective': 'Przełącz perspektywę',
      'key.smoothCamera': 'Przełącz tryb kamery filmowej',
      'key.fullscreen': 'Przełącz na pełny ekran',
      'key.spectatorOutlines': 'Podświetlaj graczy',
      'key.advancements': 'Postępy',
      'key.socialInteractions': 'Ekran interakcji społecznych',
      'key.saveToolbarActivator': 'Zapisz pasek szybkiego wyboru',
      'key.loadToolbarActivator': 'Załaduj pasek szybkiego wyboru',
    },
    hotbar: (slot) => `Pole ${slot} paska szybkiego wyboru`,
  },

  home: {
    rateLimited:
      'GitHub chwilowo ogranicza zapytania z tego połączenia; może być dostępna nowsza wersja paczki. Aplikacja sprawdzi to ponownie później.',
    rateLimitedUntil: (time) =>
      `GitHub ogranicza zapytania z tego połączenia do ${time}; może być dostępna nowsza wersja paczki.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} wymaga aplikacji w wersji ${app} lub nowszej. Najpierw zaktualizuj aplikację; pasek boczny pokaże, kiedy aktualizacja będzie gotowa.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} wymaga nowszej wersji tej aplikacji. Najpierw zaktualizuj aplikację; pasek boczny pokaże, kiedy aktualizacja będzie gotowa.`,
    badRelease: (version) =>
      `CosmioCraft ${version} jest w serwisie GitHub, ale jego pliki są niekompletne lub uszkodzone, więc nie da się go jeszcze zainstalować.`,
    badReleaseAny:
      'Najnowsze wydanie paczki w serwisie GitHub jest niekompletne lub uszkodzone, więc nie da się go jeszcze zainstalować.',
    cacheDisk:
      'Nie można zapisać w folderze pamięci podręcznej aplikacji, więc nie da się odczytać najnowszej paczki. Sprawdź wolne miejsce na dysku.',
    checking: 'Sprawdzanie paczki',
    failed: 'Nie udało się sprawdzić paczki',
    failedLead: 'Nie udało się odczytać folderu gry.',
    tryAgain: 'Ponów próbę',
    title: {
      ready: 'Gotowe do gry',
      update: 'Dostępna aktualizacja',
      'not-installed': 'Nie zainstalowano',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `Paczka CosmioCraft ${version} jest zainstalowana. Aby zagrać, uruchom jej instancję w launcherze.`
        : `Paczka CosmioCraft ${version} jest zainstalowana. Aby zagrać, otwórz ${launcher[name ?? 'official']}, wybierz CosmioCraft i naciśnij „Graj”.`,
    updateLead: (installed, latest) =>
      `Dostępna jest wersja CosmioCraft ${latest} (zainstalowana: ${installed}). Serwer może odrzucić starszą wersję paczki.`,
    notInstalledLead:
      'Paczka instaluje się w istniejącym launcherze gry Minecraft. Instalacja trwa kilka minut; istniejące światy i ustawienia pozostają bez zmian.',
    setUp: 'Skonfiguruj',
    updateNow: 'Zaktualizuj teraz',
    crashed: 'Ostatnia sesja gry zakończyła się awarią.',
    seeWhy: 'Pokaż szczegóły',
    offline: 'Nie udało się połączyć z serwisem GitHub; może być dostępna nowsza wersja paczki.',
    noRelease: 'W serwisie GitHub nie ma jeszcze żadnego wydania paczki.',
    whatsNew: (version) => `Zmiany w wersji ${version}`,
    allReleases: 'Wszystkie wydania',
    releasePage: 'Strona wydania',
    noNotes: 'To wydanie nie ma opisu zmian.',
    serverTitle: 'Serwer ma inną wersję',
    serverLead: (server, installed) =>
      `Serwer działa na CosmioCraft ${server}; na tym komputerze jest ${installed}. Serwer może odrzucić inną wersję.`,
    versions: { installed: 'Zainstalowana', newest: 'Najnowsze wydanie', server: 'Serwer' },
    installVersion: (version) => `Zainstaluj ${version}`,
    serverReason: (version) => `Serwer działa na ${version}.`,
    serverNotPublished: (version) =>
      `Serwer podaje CosmioCraft ${version}, a ta wersja nie jest opublikowanym wydaniem, więc nic nie zostanie zainstalowane.`,
    back: (version) => `Wróć do ${version}`,
    backReason: (version) => `${version} to wersja sprzed ostatniej aktualizacji.`,
    cancel: 'Anuluj',
    changes: {
      heading: (from, to) => `Z ${from} na ${to}`,
      added: (names) => `Dodane mody: ${list(names)}`,
      removed: (names) => `Usunięte mody: ${list(names)}`,
      updated: (names) => `Zaktualizowane mody: ${list(names)}`,
      chaptersAdded: (titles) => `Nowe rozdziały zadań: ${list(titles)}`,
      chaptersRemoved: (titles) => `Usunięte rozdziały zadań: ${list(titles)}`,
      keysAdded: (labels) => `Nowe klawisze: ${list(labels)}`,
      more: (n) => `jeszcze ${n}`,
      none: 'Mody, rozdziały zadań i klawisze pozostają bez zmian.',
    },
  },

  controls: {
    title: 'Sterowanie',
    loading: 'Odczytywanie przypisań klawiszy',
    failed: 'Nie udało się odczytać przypisań klawiszy.',
    tryAgain: 'Ponów próbę',
    notInstalled: 'Paczka ma własny układ klawiszy. Najpierw zainstaluj paczkę na stronie „Start”.',
    noPackData:
      'Nie udało się pobrać układu klawiszy paczki z serwisu GitHub. Sprawdź połączenie z internetem i spróbuj ponownie.',
    notPlayed: 'Gra nie była jeszcze uruchomiona z paczką. Poniżej są klawisze domyślne.',
    allPack: 'Wszystkie klawisze są zgodne z układem paczki.',
    yours: (n) =>
      plural(
        n,
        `${n} klawisz różni się od układu paczki.`,
        `${n} klawisze różnią się od układu paczki.`,
        `${n} klawiszy różni się od układu paczki.`,
      ),
    clashes: (n) =>
      plural(
        n,
        `${n} klawisz ma przypisane dwie czynności.`,
        `${n} klawisze mają przypisane po dwie czynności.`,
        `${n} klawiszy ma przypisane po dwie czynności.`,
      ),
    reset: 'Przywróć wszystkie klawisze do układu paczki',
    resetQuestion:
      'Wszystkie klawisze wrócą do układu paczki, także zmienione. Kopia bieżących ustawień zostanie zapisana w folderze backups w folderze gry.',
    resetConfirm: 'Zresetuj klawisze',
    cancel: 'Anuluj',
    resetDone: 'Przywrócono układ klawiszy paczki. Zmiana zadziała od następnego uruchomienia gry.',
    groups: 'Grupy klawiszy',
    allGroups: 'Wszystkie klawisze',
    find: 'Znajdź klawisz',
    findHint: 'Nazwa lub klawisz, np. Alt+J',
    count: (n) => plural(n, `${n} klawisz`, `${n} klawisze`, `${n} klawiszy`),
    noMatch: (query) => `Żaden klawisz nie pasuje do „${query}”.`,
    notSet: 'Nieprzypisany',
    packKey: (name) => `Domyślny klawisz paczki: ${name}.`,
    usePackKey: 'Użyj domyślnego klawisza paczki',
    sameKeyAs: (labels) => `Ten sam klawisz co: ${labels.join(', ')}.`,
    changeHint: 'Wybierz klawisz, aby go zmienić. Gra musi być zamknięta.',
    changeKey: (label, key) => `${label}: ${key}. Zmień`,
    recording: (label) => `Nowy klawisz: ${label}`,
    pressKey: 'Naciśnij klawisz lub kliknij tutaj',
    noKey: 'Brak klawisza',
    keyUnusable: 'Gra nie może użyć tego klawisza.',
    keySet: 'Zmieniono klawisz. Zmiana zadziała od następnego uruchomienia gry.',
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `Starsze kopie zapasowe folderu modów przeniesiono do Kosza: ${list(names)}.`,
      mac: (names) => `Starsze kopie zapasowe folderu modów przeniesiono do Kosza: ${list(names)}.`,
      linux: (names) =>
        `Starsze kopie zapasowe folderu modów przeniesiono do Kosza: ${list(names)}.`,
    },
    preparing: 'Sprawdzanie wymaganych zmian',
    steps: {
      'pack-data': 'Pobieranie danych paczki',
      checking: 'Sprawdzanie plików',
      java: 'Pobieranie środowiska Java 21',
      neoforge: 'Instalowanie NeoForge',
      mods: 'Pobieranie modów',
      settings: 'Stosowanie klawiszy i ustawień',
      profile: 'Dodawanie CosmioCraft do launchera',
      moving: 'Przenoszenie starych plików',
      removing: 'Usuwanie plików',
    },
    filesDone: (done, total) => `Pliki: ${done} z ${total}`,
    bytesDone: (done, total) => `${mb(done)} z ${mb(total)}\u00a0MB`,
    stop: 'Zatrzymaj',
    download: (files, bytes) =>
      plural(
        files,
        `Do pobrania: ${files} plik (${mb(bytes)}\u00a0MB).`,
        `Do pobrania: ${files} pliki (${mb(bytes)}\u00a0MB).`,
        `Do pobrania: ${files} plików (${mb(bytes)}\u00a0MB).`,
      ),
    nothingToDownload: 'Wszystkie pliki są na miejscu.',
    javaToo:
      'Instalator NeoForge wymaga środowiska Java 21, które również zostanie pobrane (około 50\u00a0MB).',
    neoForgeToo: 'NeoForge również zostanie dodany do launchera.',
    moveOld: (n) =>
      plural(
        n,
        `${n} stary plik paczki zostanie przeniesiony do folderu kopii zapasowych.`,
        `${n} stare pliki paczki zostaną przeniesione do folderu kopii zapasowych.`,
        `${n} starych plików paczki zostanie przeniesionych do folderu kopii zapasowych.`,
      ),
    foreign: (n) =>
      plural(
        n,
        `Przenieś ${n} inny plik modu z tego folderu do folderu kopii zapasowych, aby gra wczytała tylko paczkę.`,
        `Przenieś ${n} inne pliki modów z tego folderu do folderu kopii zapasowych, aby gra wczytała tylko paczkę.`,
        `Przenieś ${n} innych plików modów z tego folderu do folderu kopii zapasowych, aby gra wczytała tylko paczkę.`,
      ),
    newExtras: 'Nowe dodatkowe mody',
    extras: 'Dodatkowe mody',
    needs: (names) =>
      names.length > 1 ? `Wymaga modów ${list(names)}.` : `Wymaga modu ${list(names)}.`,
    comesWith: (names) =>
      names.length > 1 ? `Instaluje też mody ${list(names)}.` : `Instaluje też mod ${list(names)}.`,
    noLauncherFolder:
      'Gra Minecraft nie była jeszcze uruchamiana na tym komputerze. Otwórz launcher i zaloguj się, a potem wróć tutaj.',
    launcherNotSetUp:
      'Konfiguracja programu Minecraft Launcher nie jest ukończona. Otwórz go, zaloguj się i zamknij, a potem wróć tutaj.',
    missing: (names) =>
      names.length > 1
        ? `Mody ${list(names)} wymagają innych dodatkowych modów. Wybierz wszystkie albo żaden.`
        : `Mod ${list(names)} wymaga innego dodatkowego modu. Wybierz oba albo żaden.`,
    space: (need, free) =>
      `Paczka wymaga ${mb(need)}\u00a0MB na tym dysku; wolne miejsce: ${mb(free)}\u00a0MB.`,
    start: {
      install: 'Zainstaluj',
      update: 'Zaktualizuj',
      repair: 'Napraw',
    },
    cancel: 'Anuluj',
    tryAgain: 'Ponów próbę',
    installed: (version) => `Paczka CosmioCraft ${version} jest zainstalowana.`,
    updated: (version) => `Zaktualizowano do wersji CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Wszystkie pliki paczki są nienaruszone. Naprawa nie była potrzebna.'
        : plural(
            n,
            `Przywrócono ${n} plik, którego brakowało lub który był uszkodzony.`,
            `Przywrócono ${n} pliki, których brakowało lub które były uszkodzone.`,
            `Przywrócono ${n} plików, których brakowało lub które były uszkodzone.`,
          ),
    extrasDone: 'Zapisano. Dodatkowe mody zmienią się przy następnym uruchomieniu gry.',
    theirs: (n) =>
      plural(
        n,
        `${n} mod spoza paczki pozostał na miejscu.`,
        `${n} mody spoza paczki pozostały na miejscu.`,
        `${n} modów spoza paczki pozostało na miejscu.`,
      ),
    check: {
      allMatch: (n, version) =>
        plural(
          n,
          `Plik paczki zgadza się z CosmioCraft ${version}.`,
          `Wszystkie ${n} pliki paczki zgadzają się z CosmioCraft ${version}.`,
          `Wszystkie ${n} plików paczki zgadza się z CosmioCraft ${version}.`,
        ),
      differ: (n, version) =>
        plural(
          n,
          `1 różnica względem CosmioCraft ${version}:`,
          `${n} różnice względem CosmioCraft ${version}:`,
          `${n} różnic względem CosmioCraft ${version}:`,
        ),
      missing: 'Brak',
      changed: 'Zmieniony: uszkodzony lub z innej kompilacji',
      disabled: 'Wyłączony',
      extra: 'Spoza paczki',
      neoForgeOther: (found, needed) => `Wersja ${found}; paczka wymaga ${needed}`,
      neoForgeMissing: (needed) => `Wersja ${needed} nie jest zainstalowana`,
      more: (n) => `i jeszcze ${n}`,
    },
    movedAdded: (n, folder) =>
      plural(
        n,
        `${n} mod spoza paczki przeniesiono do backups/${folder} w folderze gry.`,
        `${n} mody spoza paczki przeniesiono do backups/${folder} w folderze gry.`,
        `${n} modów spoza paczki przeniesiono do backups/${folder} w folderze gry.`,
      ),
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version} jest już zainstalowany na tym komputerze.`,
      folder: (folder) => `Folder gry: ${folder}`,
      launcher: (name) => `Launcher: ${name}`,
      use: 'Użyj tej instalacji',
      orAgain:
        'Aplikacja zajmie się nią tam, gdzie jest. Albo skonfiguruj wszystko od nowa poniżej.',
      played: 'Foldery, w których grano w paczkę',
      playedNote: 'Instalacja w jednym z nich zachowuje jego światy i ustawienia.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) => `Ta instancja ma NeoForge ${version}, którego potrzebuje paczka.`,
      missing: (neoForge, minecraft) =>
        `Ta instancja nie ma NeoForge. Najpierw dodaj w launcherze NeoForge ${neoForge} dla Minecrafta ${minecraft}.`,
      wrong: (has, neoForge) =>
        `Ta instancja ma NeoForge ${has}, ale paczka potrzebuje NeoForge ${neoForge}. Najpierw zmień to w launcherze.`,
      needs: (neoForge, minecraft) =>
        `Instancja potrzebuje Minecrafta ${minecraft} z NeoForge ${neoForge}.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, bez NeoForge`,
    },
    steps: { launcher: 'Launcher', server: 'Serwer', install: 'Instalacja' },
    stepsLabel: 'Kroki konfiguracji',
    looking: 'Szukanie launcherów',
    launcherTitle: 'Launcher gry Minecraft',
    launcherLead:
      'CosmioCraft instaluje paczkę w istniejącym launcherze. Logowanie i uruchamianie gry odbywają się nadal w tym launcherze.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Inny launcher',
    },
    foundAt: (folder) => `Znaleziono. Folder gry: ${folder}`,
    found: 'Znaleziono na tym komputerze',
    notFound: 'Nie znaleziono na tym komputerze',
    otherDetail:
      'Prism, CurseForge, MultiMC lub inny launcher: wybierz folder jego instancji, a CosmioCraft zainstaluje w nim paczkę.',
    noneFound: {
      before:
        'Na tym komputerze nie znaleziono żadnego launchera. Zainstaluj program Minecraft Launcher ze strony ',
      link: 'minecraft.net',
      after: ', a potem wróć tutaj albo wybierz folder innego launchera.',
    },
    notThere: (name) =>
      `Program ${name} nie jest zainstalowany na tym komputerze. Najpierw go zainstaluj albo wybierz inny launcher.`,
    ownProfile:
      'Paczka dostaje własny profil lub instancję. Inne światy, paczki i ustawienia pozostają bez zmian.',
    pickFolder: 'Wybierz folder instancji',
    pickAnother: 'Wybierz inny folder',
    picked: (folder) => `Miejsce instalacji: ${folder}`,
    select: 'Wybierz',
    instances: 'Instancje znalezione na tym komputerze',
    folderProblems: {
      'not-found': 'Folder nie istnieje.',
      'not-a-folder': 'Ścieżka wskazuje plik, a nie folder.',
      'not-absolute': 'To nie jest pełna ścieżka folderu.',
      empty: 'Nie wybrano folderu.',
    },
    needFolder: 'Najpierw wybierz folder instancji.',
    continue: 'Dalej',
    back: 'Wstecz',
    serverTitle: 'Serwer',
    serverSet: (address) => `Strona „Start” pokazuje stan serwera ${address}.`,
    skip: 'Pomiń',
    installTitle: 'Instalacja',
    installLead: 'Wybierz dodatkowe mody, a potem zainstaluj. Instalacja trwa kilka minut.',
    goHome: 'Przejdź do strony „Start”',
  },

  extras: {
    title: 'Dodatki i grafika',
    loading: 'Odczytywanie ustawień graficznych',
    failed: 'Nie udało się odczytać ustawień graficznych.',
    tryAgain: 'Ponów próbę',
    notInstalled:
      'Najpierw zainstaluj paczkę na stronie „Start”. Potem poziom grafiki ustawia się tutaj.',
    graphics: 'Grafika',
    level: 'Poziom grafiki',
    levels: { low: 'Niski', medium: 'Średni', high: 'Wysoki' },
    levelNotes: {
      low: 'Dla starszych laptopów: mały zasięg renderowania, płaskie liście, bez chmur i cieni.',
      medium:
        'Dla większości komputerów: pełny zasięg renderowania serwera przy stabilnej liczbie klatek na sekundę.',
      high: 'Dla komputerów do gier: duży zasięg renderowania, chmury 3D i wszystkie efekty.',
    },
    ownMix:
      'Używane są niestandardowe ustawienia graficzne. Wybór poziomu zastąpi zasięg renderowania, liście, cząsteczki, cienie, chmury i oświetlenie.',
    suits: (level) =>
      `Zalecany dla tego komputera: poziom „${level}”. Pojedyncze opcje można nadal zmieniać w grze, w menu „Ustawienia graficzne”.`,
    apply: 'Zastosuj',
    undo: 'Cofnij',
    saving: 'Zapisywanie',
    saved: 'Zapisano. Zmiana zadziała od następnego uruchomienia gry.',
    mods: 'Dodatkowe mody',
    modsFailed: 'Nie udało się odczytać dodatkowych modów.',
    modsOffline:
      'Nie udało się pobrać listy dodatkowych modów paczki z serwisu GitHub. Sprawdź połączenie z internetem.',
    applyMods: (n) =>
      plural(n, `Zastosuj ${n} zmianę`, `Zastosuj ${n} zmiany`, `Zastosuj ${n} zmian`),
  },

  settings: {
    title: 'Ustawienia',
    game: 'Gra',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, instalacja „CosmioCraft”',
      sklauncher: 'SKlauncher, profil „CosmioCraft”',
      other: 'Inny launcher, z własną instancją CosmioCraft',
    },
    noLauncher: 'Nie wybrano. Wybór następuje podczas instalacji paczki.',
    gameFolder: 'Folder gry',
    noGameFolder: 'Brak. Folder powstanie podczas instalacji paczki.',
    openFolder: 'Otwórz folder',
    opened: {
      windows: 'Otwarto w Eksploratorze plików.',
      mac: 'Otwarto w programie Finder.',
      linux: 'Otwarto w menedżerze plików.',
    },
    memory: 'Pamięć gry',
    memoryLoading: 'Odczytywanie ustawień launchera',
    gb: (gb) => `${gb}\u00a0GB`,
    memoryRight: (computerGb) =>
      `Zalecane dla tej paczki na tym komputerze (zainstalowano ${computerGb}\u00a0GB).`,
    memoryLow: 'Za mało dla tej paczki: gra może się przycinać lub ulegać awarii.',
    memoryHigh: 'Więcej, niż potrzebuje paczka; dla innych programów zostaje mniej pamięci.',
    memoryElsewhere: (gb, computerGb) =>
      `Ustawiane w launcherze, dla instancji CosmioCraft. Zalecane: ${gb}\u00a0GB (ten komputer ma ${computerGb}\u00a0GB).`,
    memoryNoProfile:
      'Launcher nie ma jeszcze instalacji CosmioCraft. Powstanie podczas instalacji paczki.',
    save: 'Zapisz',
    saving: 'Zapisywanie',
    undo: 'Cofnij',
    memorySaved: (gb) => `Zapisano. Gra będzie używać ${gb}\u00a0GB od następnego uruchomienia.`,
    server: 'Serwer',
    serverAddress: 'Adres serwera',
    noServer: 'Nie ustawiono. Adres podaje administrator serwera.',
    change: 'Zmień',
    app: 'Aplikacja',
    language: 'Język',
    version: 'Wersja',
    fix: 'Konserwacja',
    cleanup: {
      listTitle: 'Znalezione pozostałości',
      name: 'Sprzątanie starych plików',
      about:
        'Wyszukuje pliki pozostawione przez wcześniejsze instalacje: pobrane wydania, skrypty pomocnicze, pliki tymczasowe, stare menu PowerShell i zbędne instalacje w launcherze.',
      look: 'Szukaj',
      looking: 'Szukanie',
      nothing: 'Nie znaleziono pozostałych plików.',
      found: (n) =>
        plural(
          n,
          `Znaleziono ${n} pozostały element.`,
          `Znaleziono ${n} pozostałe elementy.`,
          `Znaleziono ${n} pozostałych elementów.`,
        ),
      kinds: {
        'release-download': 'Pobrane wydanie',
        'helper-script': 'Skrypt pomocniczy',
        'temp-files': 'Pliki tymczasowe',
        'old-menu': 'Stare menu PowerShell',
        'launcher-profile': 'Instalacja w launcherze',
        'other-game-folder': 'Inny folder gry',
      },
      worlds: (n) => plural(n, `zawiera ${n} świat`, `zawiera ${n} światy`, `zawiera ${n} światów`),
      folderWarning: 'Usunięcie zaznaczonego folderu gry usuwa też jego światy i zrzuty ekranu.',
      move: {
        windows: 'Przenieś zaznaczone do Kosza',
        mac: 'Przenieś zaznaczone do Kosza',
        linux: 'Przenieś zaznaczone do Kosza',
      },
      moving: 'Usuwanie',
      removed: (n) =>
        plural(n, `Usunięto ${n} element.`, `Usunięto ${n} elementy.`, `Usunięto ${n} elementów.`),
      failed: (names) =>
        `Nie udało się usunąć: ${list(names)}. Zamknij programy, które z tego korzystają, i spróbuj ponownie.`,
    },
    reinstall: {
      name: 'Czysta reinstalacja',
      about:
        'Dla instalacji, której nie naprawia opcja „Sprawdź i napraw”. Folder gry zostaje odłożony na bok, paczka instaluje się od nowa, a światy, zrzuty ekranu, ustawienia i klawisze zostają przywrócone.',
      notInstalled: 'Paczka nie jest zainstalowana.',
      sharedFolder:
        'Folder gry zawiera też własne pliki gry Minecraft, więc nie można go odłożyć na bok. Pliki paczki naprawia opcja „Sprawdź i napraw” na stronie „Pomoc”.',
      start: 'Zainstaluj ponownie',
      question:
        'Zainstalować CosmioCraft od nowa? Wszystkie mody zostaną pobrane ponownie, co zajmie kilka minut. Najpierw zamknij grę Minecraft i launcher.',
      confirm: 'Zainstaluj ponownie',
      cancel: 'Anuluj',
      stop: 'Zatrzymaj',
      done: (version) =>
        `Paczka CosmioCraft ${version} jest zainstalowana od nowa; światy, zrzuty ekranu, ustawienia i klawisze zostały przywrócone.`,
      checkFirst:
        'Poprzedni folder gry zostaje zachowany. Usuń go po jednokrotnym uruchomieniu gry i sprawdzeniu światów.',
      oldFolders: (n) =>
        plural(
          n,
          'Pozostał poprzedni folder gry z czystej reinstalacji:',
          `Pozostały ${n} poprzednie foldery gry z czystych reinstalacji:`,
          `Pozostało ${n} poprzednich folderów gry z czystych reinstalacji:`,
        ),
      show: 'Pokaż w folderze',
      remove: {
        windows: 'Przenieś do Kosza',
        mac: 'Przenieś do Kosza',
        linux: 'Przenieś do Kosza',
      },
      removing: 'Przenoszenie',
    },
    uninstall: {
      name: 'Odinstaluj CosmioCraft',
      about:
        'Usuwa paczkę z tego komputera: jej mody i jej instalację w launcherze. Minecraft, inne instalacje i NeoForge pozostają.',
      notInstalled: 'Paczka nie jest zainstalowana.',
      start: 'Odinstaluj',
      question:
        'Odinstalować CosmioCraft? Światy pozostaną w folderze gry, o ile nie zostaną usunięte ręcznie.',
      setAside: {
        windows: (count) =>
          plural(
            count,
            'Folder odłożony na bok przy czystej reinstalacji również trafi do Kosza.',
            `${String(count)} foldery odłożone na bok przy czystych reinstalacjach również trafią do Kosza.`,
            `${String(count)} folderów odłożonych na bok przy czystych reinstalacjach również trafi do Kosza.`,
          ),
        mac: (count) =>
          plural(
            count,
            'Folder odłożony na bok przy czystej reinstalacji również trafi do Kosza.',
            `${String(count)} foldery odłożone na bok przy czystych reinstalacjach również trafią do Kosza.`,
            `${String(count)} folderów odłożonych na bok przy czystych reinstalacjach również trafi do Kosza.`,
          ),
        linux: (count) =>
          plural(
            count,
            'Folder odłożony na bok przy czystej reinstalacji również trafi do Kosza.',
            `${String(count)} foldery odłożone na bok przy czystych reinstalacjach również trafią do Kosza.`,
            `${String(count)} folderów odłożonych na bok przy czystych reinstalacjach również trafi do Kosza.`,
          ),
      },
      folderToo: {
        windows:
          'Przenieś też cały folder gry do Kosza. Światy, zrzuty ekranu i ustawienia zostaną najpierw przeniesione do folderu Dokumenty.',
        mac: 'Przenieś też cały folder gry do Kosza. Światy, zrzuty ekranu i ustawienia zostaną najpierw przeniesione do folderu Dokumenty.',
        linux:
          'Przenieś też cały folder gry do Kosza. Światy, zrzuty ekranu i ustawienia zostaną najpierw przeniesione do folderu Dokumenty.',
      },
      confirm: 'Odinstaluj',
      cancel: 'Anuluj',
      working: 'Odinstalowywanie',
      done: 'Paczka CosmioCraft jest odinstalowana.',
      worldsStay: 'Światy pozostają w folderze gry.',
      keptIn: (path) => `Światy, zrzuty ekranu i ustawienia przeniesiono do: ${path}.`,
      folderLeft: (path) => `Nie udało się usunąć folderu gry; pozostaje w lokalizacji: ${path}.`,
      modsLeft: (path) => `Nie udało się usunąć modów paczki; pozostają w lokalizacji: ${path}.`,
      setAsideLeft: (paths) =>
        `Nie udało się usunąć folderu odłożonego na bok przy czystej reinstalacji; pozostaje w lokalizacji: ${paths.join(', ')}.`,
    },
    appData: {
      name: 'Dane aplikacji',
      about:
        'Ustawienia, pobrane pliki, pomiary wydajności i dziennik, które pozostają po usunięciu aplikacji. Zainstalowana paczka i światy pozostają bez zmian.',
      start: 'Usuń',
      question: 'Usunąć dane aplikacji? Aplikacja zostanie zamknięta.',
      confirm: 'Usuń i zamknij',
      cancel: 'Anuluj',
      working: 'Zamykanie',
    },
  },

  help: {
    title: 'Pomoc',
    loading: 'Odczytywanie ostatniej sesji gry',
    failed: 'Nie udało się odczytać ostatniej sesji gry.',
    tryAgain: 'Ponów próbę',
    notInstalled: 'Po zainstalowaniu paczki ta strona pokazuje przyczynę każdej awarii gry.',
    neverPlayed:
      'Gra nie była jeszcze uruchomiona z paczką. Ta strona pokazuje przyczynę każdej awarii.',
    normal: 'Ostatnia sesja gry zakończyła się normalnie.',
    running: 'Gra jest prawdopodobnie uruchomiona.',
    unfinished:
      'Ostatnia sesja gry zakończyła się bez zamknięcia gry: gra się zawiesiła i została przerwana albo komputer się wyłączył.',
    crashed: 'Ostatnia sesja gry zakończyła się awarią',
    stoppedAt: (place) => `Gra zatrzymała się ${place}.`,
    today: (time) => `Dzisiaj o ${time}`,
    yesterday: (time) => `Wczoraj o ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Grze Minecraft zabrakło pamięci: paczka potrzebuje więcej niż przydzielone ${gb}\u00a0GB.`,
      outOfMemoryUnknown:
        'Grze Minecraft zabrakło pamięci: paczka potrzebuje więcej, niż przydzielono.',
      computerOutOfMemory:
        'Komputerowi zabrakło pamięci podczas działania gry. Przed grą zamknij inne programy, na przykład przeglądarki internetowe.',
      modMissing: (names) =>
        `Brakuje modów albo mają wersję odrzucaną przez inny mod: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge nie mógł załadować modów.'
          : names.length > 1
            ? `NeoForge nie mógł załadować modów ${list(names)}.`
            : `NeoForge nie mógł załadować modu ${list(names)}.`,
      modFilesHint:
        'Typowe przyczyny: uszkodzony plik albo ręcznie dodany mod niezgodny z wersjami paczki.',
      wrongJava: (found, needed) =>
        `Gra uruchomiła się z wersją Java ${found}; paczka wymaga wersji Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Gra uruchomiła się z niezgodną wersją Java. Paczka wymaga wersji Java ${needed}.`,
      graphicsDriver: 'Awaria nastąpiła w sterowniku karty graficznej.',
      graphicsDriverNamed: (driver) =>
        `Awaria nastąpiła w sterowniku karty graficznej (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'W jednym z modów wystąpił błąd.'
          : names.length > 1
            ? `Awaria nastąpiła w modach ${list(names)}.`
            : `Awaria nastąpiła w modzie ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Mod nie mógł zmienić kodu gry. Dzieje się tak, gdy mod jest niezgodny z wersjami paczki.'
          : names.length > 1
            ? `Mody ${list(names)} nie mogły zmienić kodu gry. Dzieje się tak, gdy mody są niezgodne z wersjami paczki.`
            : `Mod ${list(names)} nie mógł zmienić kodu gry. Dzieje się tak, gdy mod jest niezgodny z wersjami paczki.`,
      unknown: 'Log gry nie wskazuje przyczyny.',
    },
    javaFix: {
      official:
        'W programie Minecraft Launcher edytuj instalację CosmioCraft, otwórz „Więcej opcji” i wyczyść pole pliku wykonywalnego Java, aby launcher używał dołączonej wersji Java.',
      sklauncher:
        'W programie SKlauncher otwórz ustawienia profilu CosmioCraft i ustaw automatyczny wybór wersji Java.',
      other: 'Ustaw w launcherze wersję Java 21 dla instancji CosmioCraft.',
    },
    driverFix: {
      nvidia: 'Zainstaluj najnowszy sterownik od firmy NVIDIA, a potem uruchom komputer ponownie.',
      amd: 'Zainstaluj najnowszy sterownik od firmy AMD, a potem uruchom komputer ponownie.',
      intel: 'Zainstaluj najnowszy sterownik od firmy Intel, a potem uruchom komputer ponownie.',
      apple: 'Zainstaluj najnowszą aktualizację systemu macOS w Ustawieniach systemowych.',
    },
    driverFixUnknown:
      'Zainstaluj najnowszy sterownik karty graficznej ze strony jej producenta, a potem uruchom komputer ponownie.',
    driverPage: {
      nvidia: 'Strona sterowników NVIDIA',
      amd: 'Strona sterowników AMD',
      intel: 'Strona sterowników Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Ten komputer ma ${computerGb}\u00a0GB pamięci; gra może używać ${gb}\u00a0GB.`,
    memoryRaised: (gb) => `Gra ma teraz ${gb}\u00a0GB, więcej niż w chwili awarii.`,
    memoryAtMost:
      'Gra miała już maksimum, jakie ten komputer może przydzielić. Przed grą zamknij inne programy albo wybierz niższy poziom grafiki.',
    memoryInLauncher: (gb) =>
      `Przydziel grze ${gb}\u00a0GB w ustawieniach launchera, w instancji CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Gra ma też ustawione ${gb}\u00a0GB z ${computerGb}\u00a0GB pamięci tego komputera.`,
    giveMemory: (gb) => `Przydziel grze ${gb}\u00a0GB`,
    memoryDone: (gb) => `Zapisano. Gra będzie używać ${gb}\u00a0GB od następnego uruchomienia.`,
    sendReport:
      'Jeśli problem się powtórzy, utwórz poniżej raport o problemie i wyślij go administratorowi serwera.',
    showDetails: 'Pokaż fragment logu gry',
    hideDetails: 'Ukryj fragment logu gry',
    from: (file) => `Z pliku ${file}`,
    tools: 'Narzędzia',
    repairHint:
      'Opcja „Sprawdź i napraw” poniżej przywraca każdy brakujący lub uszkodzony plik paczki.',
    rule: {
      jars: 'Pliki',
      moveJars: (n) =>
        plural(
          n,
          'Przenieś do folderu kopii zapasowej',
          `Przenieś ${n} pliki do folderu kopii zapasowej`,
          `Przenieś ${n} plików do folderu kopii zapasowej`,
        ),
      shadersOff: 'Wyłącz shadery',
      shadersAreOff: 'Shadery są wyłączone.',
      moved: (n, folder) =>
        plural(
          n,
          `Przeniesiono 1 plik do backups/${folder} w folderze gry.`,
          `Przeniesiono ${n} pliki do backups/${folder} w folderze gry.`,
          `Przeniesiono ${n} plików do backups/${folder} w folderze gry.`,
        ),
      restored: 'Pliki paczki zostały przywrócone.',
      undo: 'Cofnij',
      undone: 'Zmiana została cofnięta.',
    },
    upload: {
      heading: 'Prześlij log',
      about:
        'Czyści log gry i pokazuje go przed przesłaniem. Nazwy graczy, folder użytkownika, adresy, tokeny i identyfikatory sesji są usuwane.',
      prepare: 'Wyczyść log',
      cleaning: 'Czyszczenie logu',
      none: 'Brak logu gry: gra nie była jeszcze uruchomiona z paczką.',
      notice:
        'Przesłanie umieszcza ten tekst w zewnętrznym serwisie mclo.gs i tworzy link dostępny dla każdego, kto go ma.',
      preview: (file) => `Wyczyszczony plik ${file}`,
      lines: (n) => plural(n, '1 wiersz.', `${n} wiersze.`, `${n} wierszy.`),
      linesCut: (n) =>
        `${plural(n, '1 wiersz', `${n} wiersze`, `${n} wierszy`)}. Log jest dłuższy, niż mclo.gs przechowuje; uwzględniono jego początek i koniec.`,
      send: 'Prześlij do mclo.gs',
      sending: 'Przesyłanie',
      cancel: 'Anuluj',
      sent: 'Przesłano log.',
      sentNote: 'Link otwiera log w serwisie mclo.gs. Każdy, kto ma ten link, może go przeczytać.',
    },
    startTime: {
      last: (seconds, version) => `Ostatnie uruchomienie: ${seconds}\u00a0s (wersja ${version}).`,
      lastNoVersion: (seconds) => `Ostatnie uruchomienie: ${seconds}\u00a0s.`,
      previous: (seconds, version) => `Wersja ${version}: ${seconds}\u00a0s.`,
      none: 'Czas uruchamiania: brak w logach gry.',
    },
    repair: {
      heading: 'Sprawdź i napraw',
      about:
        'Sprawdza wszystkie pliki paczki i instalację w launcherze oraz przywraca wszystko, czego brakuje lub co jest uszkodzone.',
      check: 'Sprawdź pliki',
      checking: 'Sprawdzanie plików',
      restore: 'Przywróć pliki paczki',
      restoreNote:
        'Brakujące i zmienione pliki zostaną pobrane ponownie. Mody spoza paczki trafią do folderu kopii zapasowej w folderze gry.',
      neoForgeElsewhere:
        'NeoForge wybiera się w ustawieniach instancji w launcherze: tam trzeba ustawić wersję wymaganą przez paczkę.',
    },
    report: {
      heading: 'Raport o problemie',
      about:
        'Jeden plik z logami, raportami awarii i danymi paczki, dla administratora serwera. Tokeny logowania, nazwy użytkowników i nazwy folderów są usuwane.',
      make: 'Utwórz raport',
      making: 'Tworzenie raportu',
      saved: {
        desktop: 'Zapisano na Pulpicie jako',
        downloads: 'Zapisano w folderze Pobrane jako',
      },
      show: 'Pokaż w folderze',
    },
    common: {
      heading: 'Częste problemy',
      wontStart: {
        question: 'Gra się nie uruchamia',
        answer:
          'Awaria podczas ładowania zostaje wyjaśniona na tej stronie od razu, gdy wystąpi. Jeśli nie ma wyjaśnienia, użyj opcji „Sprawdź i napraw” powyżej, aby przywrócić brakujące lub uszkodzone pliki paczki. Jeśli problem nie ustępuje, utwórz raport o problemie i wyślij go administratorowi serwera.',
      },
      cantJoin: {
        question: 'Nie można dołączyć do serwera',
        answer: [
          'Strona „',
          { page: 'home', text: 'Start' },
          '” pokazuje stan serwera i to, czy jest dostępna nowsza wersja paczki. Komunikat w grze o niezgodnych modach lub wersjach oznacza nieaktualną paczkę. Serwer, który nie odpowiada, może się właśnie restartować.',
        ],
      },
      slow: {
        question: 'Niska liczba klatek na sekundę lub przycinanie',
        answer: (gb) => [
          'Pomiar na stronie „',
          { page: 'performance', text: 'Wydajność' },
          '” wskazuje podzespół, który ogranicza liczbę klatek na sekundę. Wybierz „Niski” lub „Średni” na stronie „',
          { page: 'extras', text: 'Dodatki i grafika' },
          `”. Jeśli gra ma mniej niż ${gb}\u00a0GB pamięci, zwiększ ją na stronie „`,
          { page: 'settings', text: 'Ustawienia' },
          '”.',
        ],
      },
      crosshair: {
        question: 'Symbol przy celowniku',
        answer: (key) =>
          `Blokada obrotu z modu Quark jest włączona: każdy stawiany blok jest zwrócony w tę samą stronę. Klawisz ${key} ją włącza i wyłącza.`,
        noKey: [
          'Blokada obrotu z modu Quark jest włączona: każdy stawiany blok jest zwrócony w tę samą stronę. Nie ma przypisanego klawisza. Na stronie „',
          { page: 'controls', text: 'Sterowanie' },
          '” użyj dla niej domyślnego klawisza paczki, a potem go naciśnij.',
        ],
      },
      looks: {
        question: 'Gra wygląda inaczej',
        answer: (key) =>
          `Klawisz ${key} włącza i wyłącza shadery Iris. Naciśnij ${key} ponownie, aby wrócić do poprzedniego wyglądu.`,
      },
    },
  },

  guide: {
    cached: (version) => `CosmioCraft ${version}, w postaci ostatnio pobranej przez aplikację.`,
    title: 'Przewodnik po paczce',
    loading: 'Odczytywanie danych paczki',
    offline:
      'Nie udało się pobrać danych paczki z serwisu GitHub. Sprawdź połączenie z internetem i spróbuj ponownie.',
    tryAgain: 'Ponów próbę',
    installed: (version) => `CosmioCraft ${version}, zainstalowana wersja.`,
    latest: (version) =>
      `CosmioCraft ${version}, najnowsze wydanie. Paczka nie jest jeszcze zainstalowana.`,
    view: 'Widok',
    views: { mods: 'Mody', chapters: 'Rozdziały zadań' },
    mods: 'Mody',
    modCount: (n) => plural(n, `${n} mod`, `${n} mody`, `${n} modów`),
    libraries: 'Biblioteki',
    find: 'Znajdź mod',
    // The mods' descriptions are in English, so the example is an English word.
    findHint: 'Nazwa lub to, co dodaje, np. backpack',
    noMatch: (words) => `Żaden mod nie pasuje do „${words}”.`,
    newIn: (version) => `Nowe w wersji ${version}`,
    otherMods: 'Pozostałe mody',
    optional: 'Dodatkowy mod: włączany i wyłączany na stronie „Dodatki i grafika”.',
    library: 'Biblioteka: potrzebują jej inne mody; sama niczego nie dodaje.',
    shaderPack: 'Pakiet shaderów: wybierany w grze, w menu pakietów shaderów Iris.',
    gunPack: 'Pakiet broni do Timeless and Classics Zero: na serwerze i w grze każdego gracza.',
    comesWith: (names) =>
      names.length > 1
        ? `Instalowany razem z modami ${list(names)} ze strony „Dodatki i grafika”.`
        : `Instalowany razem z modem ${list(names)} ze strony „Dodatki i grafika”.`,
    page: 'Strona modu',
    chapters: 'Rozdziały zadań',
    chapterCount: (chapters, quests) =>
      `${plural(chapters, `${chapters} rozdział`, `${chapters} rozdziały`, `${chapters} rozdziałów`)}, ${plural(quests, `${quests} zadanie`, `${quests} zadania`, `${quests} zadań`)}`,
    questCount: (n) => plural(n, `${n} zadanie`, `${n} zadania`, `${n} zadań`),
    bookNote: [
      'Księgę zadań otwiera się w grze klawiszem podanym na stronie „',
      { page: 'controls', text: 'Sterowanie' },
      '”. Postępy w zadaniach przechowuje serwer.',
    ],
    noBook: 'Ta wersja paczki nie ma księgi zadań.',
    ungrouped: 'Rozdziały',
    neededBy: (names) => `Wymagana przez: ${names.join(', ')}.`,
    findQuest: 'Znajdź zadanie',
    findQuestHint: 'Tytuł lub cel, np. Moon',
    questMatches: (n) => plural(n, '1 zadanie pasuje', `${n} zadania pasują`, `${n} zadań pasuje`),
    noQuestMatch: (words) => `Żadne zadanie nie pasuje do „${words}”.`,
    questOptional: 'Opcjonalne',
    questRepeatable: 'Powtarzalne',
    questTasks: 'Cele',
    questAfter: (titles) => `Wymaga: ${titles.map((title) => `„${title}”`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `Zdobądź: ${what} × ${count}` : `Zdobądź: ${what}`),
      kill: (what, count) => (count > 1 ? `Pokonaj: ${what} × ${count}` : `Pokonaj: ${what}`),
      advancement: (what) => `Postęp: ${what}`,
      structure: (what) => `Znajdź: ${what}`,
      biome: (what) => `Odwiedź biom: ${what}`,
      dimension: (what) => `Udaj się do: ${what}`,
      stat: (what, count) => `Statystyka ${what}: ${count}`,
      checkmark: (what) => `Zaznacz w księdze: ${what}`,
      tick: 'Zaznacz w księdze',
      other: 'Cel, którego przewodnik nie opisuje',
    },
  },

  screenshots: {
    title: 'Zrzuty ekranu',
    loading: 'Odczytywanie zrzutów ekranu',
    failed: 'Nie udało się odczytać zrzutów ekranu.',
    tryAgain: 'Ponów próbę',
    notInstalled:
      'Najpierw zainstaluj paczkę na stronie „Start”. Potem pojawią się tutaj zrzuty ekranu z gry.',
    count: (n) => plural(n, `${n} obraz`, `${n} obrazy`, `${n} obrazów`),
    openFolder: 'Otwórz folder',
    empty: 'Nie ma jeszcze zrzutów ekranu. Klawisz F2 w grze zapisuje zrzut ekranu.',
    emptyKey: (key) =>
      `Nie ma jeszcze zrzutów ekranu. Klawisz ${key} w grze zapisuje zrzut ekranu.`,
    picture: (when) => `Zrzut ekranu z ${when}`,
    position: (n, total) => `${n} z ${total}`,
    previous: 'Poprzedni',
    next: 'Następny',
    all: 'Wszystkie zrzuty ekranu',
    copy: 'Kopiuj obraz',
    copied: 'Skopiowano do schowka.',
    open: 'Otwórz',
    show: 'Pokaż w folderze',
    trash: {
      windows: 'Przenieś do Kosza',
      mac: 'Przenieś do Kosza',
      linux: 'Przenieś do Kosza',
    },
    trashed: {
      windows: 'Przeniesiono do Kosza.',
      mac: 'Przeniesiono do Kosza.',
      linux: 'Przeniesiono do Kosza.',
    },
    unreadable: 'Nie udało się odczytać tego obrazu.',
    megabytes: (amount) => `${amount}\u00a0MB`,
    kilobytes: (amount) => `${amount}\u00a0KB`,
    keys: 'Klawisze strzałek przechodzą do poprzedniego i następnego obrazu; Esc wraca do wszystkich.',
  },

  performance: {
    title: 'Wydajność',
    loading: 'Odczytywanie stanu gry',
    failed: 'Nie udało się odczytać pomiaru wydajności.',
    tryAgain: 'Ponów próbę',
    notInstalled:
      'Najpierw zainstaluj paczkę na stronie „Start”. Pomiar wydajności rejestruje grę podczas jej działania.',
    lead: 'Pomiar wydajności rejestruje pracę procesora, karty graficznej i pamięci podczas zwykłej gry, a potem wskazuje, co ogranicza liczbę klatek na sekundę i jaka zmiana pomoże.',
    kind: 'Rodzaj',
    kinds: {
      play: 'Zwykła gra',
      fixed: 'Test stały',
    },
    fixedLead:
      'Test stały trwa minutę w grze. Widok obraca się wokół gracza bez limitu klatek na sekundę i bez synchronizacji pionowej, dzięki czemu wyniki z tego samego miejsca można porównywać, na przykład przed zmianą ustawień i po niej.',
    fixedRunning:
      'Gra działa. Test stały rozpocznie się, gdy okno gry będzie aktywne i bez otwartego menu. Ruch, obrażenia lub otwarcie menu go przerywa.',
    fixedWaiting:
      'Oczekiwanie na okno gry. Test rozpocznie się, gdy będzie ono aktywne i bez otwartego menu.',
    fixedNote: 'Ruch, obrażenia lub otwarcie menu w grze przerywa test bez wyniku.',
    length: 'Czas trwania',
    minutes: (n) => plural(n, `${n} minuta`, `${n} minuty`, `${n} minut`),
    gameRunning:
      'Gra jest uruchomiona. Podczas pomiaru graj jak zwykle w ruchliwym miejscu: w bazie, w wiosce, w czasie walki. Aplikacja może pozostać za oknem gry.',
    gameClosed: 'Najpierw uruchom grę: pomiar rejestruje ją podczas działania.',
    gameUnknown:
      'Aplikacja nie może ustalić, czy gra jest uruchomiona. Jeśli nie jest, najpierw ją uruchom.',
    start: 'Rozpocznij pomiar',
    starting: 'Uruchamianie',
    problems: {
      'game-not-running': 'Gra nie jest uruchomiona z paczką. Uruchom ją, a potem pomiar.',
      'cant-measure':
        'Ten komputer nie podał, jak działa gra, więc pomiar nie mógł jej zarejestrować. Szczegóły są w logu aplikacji.',
      'not-installed': 'Paczka nie jest zainstalowana w tym folderze gry.',
      busy: 'Pomiar już trwa.',
      'too-short': 'Pomiar zakończył się, zanim zebrano pół minuty odczytów, więc nie ma wyniku.',
      'test-needs-mod':
        'Uruchomiona gra nie ma testu stałego. Zawiera go najnowsza wersja moda CosmioCraft z paczki: zaktualizuj paczkę, a potem uruchom grę ponownie.',
      'test-stopped':
        'Test stały nie ma wyniku: okno gry nie było aktywne, otwarto menu albo gracz się poruszył lub otrzymał obrażenia.',
    },
    recording: 'Rejestrowanie',
    elapsed: (done, total) => `${done} z ${total}`,
    recordingNote:
      'Wynik pojawi się po zakończeniu pomiaru. Zamknięcie gry kończy go wcześniej, z tym, co zostało już zarejestrowane.',
    now: 'Teraz',
    stop: 'Zatrzymaj pomiar',
    stopping: 'Zatrzymywanie',
    thread: 'Procesor (najbardziej obciążony wątek gry)',
    graphics: 'Karta graficzna',
    gameMemory: 'Pamięć używana przez grę',
    renderThread: 'Procesor (wątek renderowania gry)',
    javaHeap: 'Pamięć używana przez grę (sterta Java)',
    frameRate: 'Liczba klatek na sekundę',
    fps: (fps) => `${fps}\u00a0FPS`,
    fpsRange: (average, lowest) => `średnio ${average}, najmniej ${lowest}`,
    computerMemory: 'Pamięć używana na komputerze',
    notRead: 'Ten komputer tego nie podaje',
    readFailed: 'Nie udało się odczytać',
    graphicsEstimated: 'Karta graficzna (szacunek na podstawie klatek gry)',
    diskReads: 'Pamięć odczytywana z powrotem z dysku',
    mbPerSecond: (mb) => `${mb}\u00a0MB/s`,
    clock: 'Taktowanie procesora (część taktowania znamionowego)',
    waiting: 'Pierwszy odczyt za chwilę',
    gb: (amount) => `${amount}\u00a0GB`,
    gbOf: (used, total) => `${used} z ${total}\u00a0GB`,
    limits: {
      processor: 'Procesor ogranicza liczbę klatek na sekundę',
      graphics: 'Karta graficzna ogranicza liczbę klatek na sekundę',
      'processor-or-graphics': 'Procesor lub karta graficzna ogranicza liczbę klatek na sekundę',
      'computer-memory': 'Komputerowi brakuje pamięci',
      freezes: 'Gra się zacięła',
      'frame-limit':
        'Gra osiąga najwyższą liczbę klatek na sekundę, na jaką pozwalają jej ustawienia',
      none: 'Żaden podzespół nie pracował na granicy możliwości',
    },
    why: {
      processor: (share) =>
        `Przez ${share} czasu pomiaru najbardziej obciążony wątek gry w pełni zajmował jeden rdzeń procesora: gra czekała na procesor.`,
      graphicsAverage: (average) => `Średnie obciążenie karty graficznej wyniosło ${average}.`,
      graphics: (share) =>
        `Przez ${share} czasu pomiaru karta graficzna była obciążona w 90% lub więcej: gra czekała na nią.`,
      threadAverage: (average) =>
        `Najbardziej obciążony wątek gry zajmował średnio ${average} rdzenia procesora.`,
      processorOrGraphics: (share) =>
        `Przez ${share} czasu pomiaru najbardziej obciążony wątek gry w pełni zajmował jeden rdzeń procesora. Ten komputer nie podaje obciążenia karty graficznej, a z perspektywy procesora obciążona karta graficzna wygląda tak samo.`,
      memory: (share) =>
        `Przez ${share} czasu pomiaru komputerowi zostawało mało wolnej pamięci. Przenosi on wtedy część pamięci na dysk, przez co gra się przycina.`,
      none: 'Żaden podzespół nie pozostawał długo na granicy możliwości. Liczbę klatek na sekundę wyznaczał jej limit lub synchronizacja pionowa w menu „Ustawienia graficzne” albo komputer miał zapas mocy.',
      noneMeasured:
        'Żaden podzespół nie pozostawał długo na granicy możliwości i nie zarejestrowano długiego zacięcia.',
      frameLimit: (share, fps) =>
        `Przez ${share} czasu pomiaru gra działała z ${fps}\u00a0FPS, czyli z limitem klatek na sekundę z menu „Ustawienia graficzne”.`,
      vsync: (share, fps) =>
        `Przez ${share} czasu pomiaru gra działała z ${fps}\u00a0FPS ekranu: synchronizacja pionowa w menu „Ustawienia graficzne” nie pozwala na więcej.`,
      freezes: (count, total, longest) =>
        count === 1
          ? `Obraz zatrzymał się raz, na ${longest}\u00a0s.`
          : `Obraz zatrzymał się ${count} razy, łącznie na ${total}\u00a0s, najdłużej na ${longest}\u00a0s.`,
      slowest: (low, ms) =>
        `Najwolniejszy 1% klatek miał ${low}\u00a0FPS; najwolniejsza klatka trwała ${ms}\u00a0ms.`,
      fixedTest: (average, low) =>
        `Średnia w teście stałym wyniosła ${average}\u00a0FPS; najwolniejszy 1% klatek miał ${low}\u00a0FPS.`,
      fixedBefore: (average, when) =>
        `W poprzednim teście stałym z tego samego miejsca, ${when}, średnia wyniosła ${average}\u00a0FPS.`,
      renderProcessor: (share) =>
        `Przez ${share} czasu pomiaru wątek renderowania gry w pełni zajmował jeden rdzeń procesora: gra czekała na procesor.`,
      renderThreadAverage: (average) =>
        `Wątek renderowania gry zajmował średnio ${average} rdzenia procesora.`,
      renderProcessorOrGraphics: (share) =>
        `Przez ${share} czasu pomiaru wątek renderowania gry w pełni zajmował jeden rdzeń procesora. Ten komputer nie podaje obciążenia karty graficznej, a z perspektywy procesora obciążona karta graficzna wygląda tak samo.`,
      frameRate: (average, lowest) =>
        `Średnia liczba klatek na sekundę wyniosła ${average}\u00a0FPS; najwolniejsze 2 sekundy miały ${lowest}\u00a0FPS.`,
    },
    freezeCauses: {
      memory: 'brak pamięci komputera',
      paused: 'komputer uśpiony lub wstrzymany',
      'garbage-collection': 'czyszczenie pamięci przez Javę',
      window: 'system okien',
      'graphics-driver': 'sterownik graficzny',
      waiting: 'oczekiwanie na inne zadanie',
      loading: 'wczytywanie świata',
      game: 'kod gry',
    },
    freezeWhy: {
      memory:
        'Komputer nie miał prawie wolnej pamięci i przenosił ją na dysk. Zamknięcie innych programów zostawi jej więcej dla gry.',
      paused:
        'Cały komputer się zatrzymał, jak przy przejściu w stan uśpienia. O tym, kiedy to następuje, decydują ustawienia zasilania systemu.',
      'garbage-collection': 'Większość tego czasu zajęło Javie czyszczenie pamięci gry.',
      window:
        'Przez większość tego czasu gra czekała na system okien, jak przy przesuwaniu okna lub zmianie ekranu.',
      'graphics-driver':
        'Przez większość tego czasu gra czekała na sterownik graficzny. Może pomóc nowszy sterownik od producenta karty graficznej.',
      waiting: 'Przez większość tego czasu gra czekała na inne ze swoich zadań.',
      loading: 'Przez większość tego czasu gra wczytywała świat.',
      game: 'Przez większość tego czasu gra była zajęta własnym kodem.',
    },
    freezeMod: (mod) => `Najbardziej prawdopodobny mod: ${mod}.`,
    freezes: 'Zacięcia',
    freezesTotal: (count, seconds) =>
      count === 1 ? `1, ${seconds}\u00a0s` : `${count}, łącznie ${seconds}\u00a0s`,
    noFreezes: 'Brak',
    freezeLength: (seconds) => `${seconds}\u00a0s`,
    found: {
      title: 'Wykryto także',
      freezes: (count, total, cause) =>
        plural(
          count,
          `1 zacięcie trwające ${total}\u00a0s, przyczyna: ${cause}`,
          `${count} zacięcia, łącznie ${total}\u00a0s, główna przyczyna: ${cause}`,
          `${count} zacięć, łącznie ${total}\u00a0s, główna przyczyna: ${cause}`,
        ),
      slow: (seconds) =>
        `${seconds}\u00a0s znacznie poniżej zwykłej liczby klatek na sekundę, bez podzespołu na granicy możliwości`,
      slowPart: (seconds, part) =>
        `${seconds}\u00a0s znacznie poniżej zwykłej liczby klatek na sekundę, główna przyczyna: ${part}`,
      slowParts: {
        processor: 'procesor',
        graphics: 'karta graficzna',
        'computer-memory': 'pamięć komputera',
        'garbage-collection': 'czyszczenie pamięci przez Javę',
      },
      memoryLeft: (gb) => `Wolna pamięć komputera spadła do ${gb}\u00a0GB`,
      strongerCard: (used, other) =>
        `Gra korzysta z ${used}, a nie z ${other}. Kartę dla każdego programu wybierają ustawienia grafiki systemu.`,
      battery: 'Komputer działał na baterii, co spowalnia procesor i kartę graficzną',
      clock: (percent) =>
        `Taktowanie procesora pod obciążeniem spadło do ${percent} taktowania znamionowego: ciepło lub tryb oszczędzania energii`,
      serverTick: (ms) =>
        `Tiki serwera średnio do ${ms}\u00a0ms: powyżej 50\u00a0ms zwalnia sam świat`,
    },
    fixLevel: {
      low: 'Poziom grafiki „Niski” zmniejsza zasięg renderowania do 6 chunków i wyłącza chmury, cienie oraz gładkie oświetlenie, dzięki czemu każda klatka wymaga mniej pracy.',
      medium:
        'Poziom grafiki „Średni” zmniejsza zasięg renderowania do 10 chunków i rysuje płaskie chmury, dzięki czemu każda klatka wymaga mniej pracy.',
      high: 'Poziom grafiki „Wysoki” rysuje więcej w każdej klatce.',
    },
    fixClose: 'Najpierw zamknij grę: zmiana zadziała od jej następnego uruchomienia.',
    alreadyLow:
      'Poziom grafiki to już „Niski”. Zamknięcie innych programów, które używają procesora lub karty graficznej, zostawi grze więcej mocy.',
    shaders: [
      'Jeśli shadery są włączone, najbardziej pomoże wyłączenie ich w grze. Klawisz jest podany na stronie „',
      { page: 'controls', text: 'Sterowanie' },
      '”.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `Gra ma ${gameGb}\u00a0GB z ${computerGb}\u00a0GB pamięci tego komputera.`,
    memoryLeaves: (gb) =>
      `Przy ${gb}\u00a0GB zostanie więcej pamięci dla systemu i innych programów.`,
    memoryFull: (gameGb) =>
      `Gra wykorzystała prawie całe swoje ${gameGb}\u00a0GB, więc Java musiała często czyścić pamięć.`,
    memoryMore: (gb) => `${gb}\u00a0GB pasuje do tego komputera i zostawia Javie więcej miejsca.`,
    closePrograms:
      'Zamknięcie innych programów, na przykład przeglądarki internetowej, zostawi grze więcej pamięci.',
    apply: (level) => `Zastosuj poziom „${level}”`,
    giveMemory: (gb) => `Przydziel grze ${gb}\u00a0GB`,
    applied: 'Zapisano. Zmiana zadziała od następnego uruchomienia gry.',
    newCheck: 'Nowy pomiar',
    readings: 'Odczyty',
    readingsCount: (minutes, seconds) =>
      plural(
        seconds,
        `${minutes}, co sekundę`,
        `${minutes}, co ${seconds} sekundy`,
        `${minutes}, co ${seconds} sekund`,
      ),
    lengthSeconds: (minutes, seconds) => `${minutes}\u00a0min ${seconds}\u00a0s`,
    average: (average, peak) => `średnio ${average}, maksymalnie ${peak}`,
    at: (time, value) => `w chwili ${time}: ${value}`,
    noFigures: 'brak danych z gry',
    gaps: {
      'not-focused': 'gra w tle',
      'screen-open': 'otwarte menu',
      'no-world': 'poza światem',
    },
    saveReport: 'Zapisz raport',
    saving: 'Zapisywanie',
    saved: {
      desktop: 'Zapisano na Pulpicie jako',
      downloads: 'Zapisano w folderze Pobrane jako',
    },
    showReport: 'Pokaż w folderze',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `Od ${from} do ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `poziom grafiki „${level}”`,
    customLevel: 'niestandardowe ustawienia graficzne',
    memoryOf: (gameGb, computerGb) => `${gameGb}\u00a0GB z ${computerGb}\u00a0GB`,
    computerMemoryOnly: (gb) => `${gb}\u00a0GB pamięci`,
    threads: (n) =>
      plural(n, `${n} wątek procesora`, `${n} wątki procesora`, `${n} wątków procesora`),
    endedEarly: 'zakończony przedwcześnie',
    renderDistance: (chunks) =>
      plural(
        chunks,
        'zasięg renderowania 1 chunk',
        `zasięg renderowania ${chunks} chunki`,
        `zasięg renderowania ${chunks} chunków`,
      ),
    cap: {
      limit: (fps) => `limit ${fps}\u00a0FPS`,
      vsync: (fps) => `synchronizacja pionowa przy ${fps}\u00a0FPS`,
    },
    noCap: 'bez limitu klatek na sekundę',
    shadersOn: 'shadery włączone',
    earlier: 'Wcześniejsze pomiary',
    show: 'Pokaż',
    back: 'Wstecz',
    view: 'Widok',
    views: { sessions: 'Sesje gry', check: 'Pomiar wydajności' },
    sessions: {
      failed: 'Nie udało się odczytać sesji gry.',
      title: 'Ostatnie sesje',
      note: 'Dane o klatkach obejmują tylko czas w świecie, gdy okno gry jest aktywne i nie jest otwarte żadne menu. Pamięć to sterta Java.',
      empty:
        'Nie zarejestrowano jeszcze żadnej sesji gry. Mod CosmioCraft z paczki rejestruje każdą sesję od uruchomienia gry do jej zamknięcia.',
      columns: {
        session: 'Sesja',
        fps: 'Średnie FPS',
        low: '1% najniższych FPS',
        slowest: 'Najwolniejsza klatka',
        freezes: 'Zacięcia',
        memory: 'Najwyższe użycie pamięci',
        join: 'Czas dołączania',
        tick: 'Tik serwera',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? 'poniżej 1\u00a0min'
            : `${minutes}\u00a0min`
          : `${hours}\u00a0h ${minutes}\u00a0min`,
      saveNewest: 'Zapisz najnowszą sesję',
      running: 'Trwa teraz',
      stopped: (place) => `Zakończona ${place}`,
      stoppedUnknown: 'Nie zakończyła się normalnie',
      ms: (ms) => `${ms}\u00a0ms`,
      seconds: (seconds) => `${seconds}\u00a0s`,
      gbOf: (used, max) => `${used} z ${max}\u00a0GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds}\u00a0s)`),
    },
    live: {
      waiting: 'Dane gry pojawią się, gdy zakończy się jej wczytywanie.',
      withoutMod: 'Uruchomiona gra nie wysyła danych: działa bez modu CosmioCraft z paczki.',
      slowest: (fps, ms) => `${fps}\u00a0FPS, najwolniejsza klatka ${ms}\u00a0ms`,
      ago: (time, value) => `${time} temu: ${value}`,
      noFrames: 'Brak policzonych klatek',
      gameMemory: 'Pamięć gry',
      renderThread: 'Wątek renderowania',
      ofCore: (percent) => `${percent} jednego rdzenia`,
      processor: 'Procesor',
      ofAll: (percent) => `${percent} wszystkich rdzeni`,
      serverTick: 'Tik serwera',
      notCounted: {
        'not-focused': 'Klatki nie są liczone, gdy okno gry jest w tle.',
        'screen-open': 'Klatki nie są liczone, gdy otwarte jest menu lub inny ekran.',
        'no-world': 'Klatki są liczone tylko w świecie.',
      },
    },
  },

  server: {
    heading: 'Serwer',
    askAddress: 'Wpisz adres serwera. Adres podaje administrator serwera.',
    addressLabel: 'Adres serwera',
    save: 'Zapisz',
    cancel: 'Anuluj',
    change: 'Zmień',
    checkAgain: 'Sprawdź ponownie',
    checking: 'Sprawdzanie',
    invalid: 'Nieprawidłowy adres serwera. Przykłady: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'Nie udało się zapisać adresu. Spróbuj ponownie.',
    checkFailed: 'Nie udało się sprawdzić stanu serwera. Spróbuj ponownie.',
    online: (n) =>
      n === 0
        ? 'Online, brak graczy'
        : plural(n, `Online, ${n} gracz`, `Online, ${n} graczy`, `Online, ${n} graczy`),
    morePlayers: (n) => `i jeszcze ${n}`,
    problem: {
      'not-found': 'Adres nie prowadzi do żadnego serwera. Sprawdź, czy nie zawiera literówek.',
      'no-answer': 'Brak odpowiedzi. Serwer może się właśnie restartować.',
      refused: 'Offline. Host jest osiągalny, ale serwer nie działa.',
      'bad-reply': 'Adres odpowiedział, ale nie jak serwer Minecraft.',
    },
    maintenance: 'Trwa konserwacja. Do jej końca dołączenie może się nie udać.',
    restart: (when) => `Planowany restart: ${when}`,
    day: (day) => `Dzień ${day} w świecie`,
    voice: {
      checking: 'Czat głosowy: sprawdzanie',
      failed: 'Czat głosowy: nie udało się odczytać ustawień.',
      notInstalled: 'Czat głosowy: Simple Voice Chat nie jest zainstalowany.',
      disabled: 'Czat głosowy: wyłączony w ustawieniach.',
      connected: 'Czat głosowy: połączony w ostatniej sesji gry.',
      noAnswer: 'Czat głosowy: brak odpowiedzi serwera w ostatniej sesji gry.',
      noAnswerHint:
        'Zwykle oznacza to, że port UDP czatu głosowego na serwerze jest zamknięty. Otworzyć go może tylko administrator serwera.',
      notTried: 'Czat głosowy: brak połączenia w ostatniej sesji gry.',
      pushToTalk: (key) => `Naciśnij i mów: ${key}`,
      noKey: 'Naciśnij i mów: brak przypisanego klawisza',
      voiceActivated: 'Aktywacja głosem',
    },
  },
};
