// Every text a player sees, in Polish, as en.ts has them in English.
// Address: ty, as Minecraft's own Polish does; written forms capitalized (Ty, Twój, Ci) per Microsoft's Polish
// style guide, and left out where the verb says enough. Game terms follow Minecraft's pl_pl.json.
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
//   key: klawisz; not set: "Nieprzypisany" (Minecraft)
//   crash: awaria ("zakończyła się awarią"), as Minecraft's pl_pl says
//   memory: pamięć; to give the game memory: przydzielić (what players say for RAM)
//   Video Settings: „Ustawienia graficzne”; render distance: zasięg renderowania (both Minecraft's)
//   release (on GitHub): wydanie; problem report: raport o problemie; logs: logi
//   clean reinstall: czysta reinstalacja; the button: "Zainstaluj ponownie"
//   whoever runs the server: właściciel serwera
//   Recycle Bin and Mac Trash: Kosz; File Explorer: Eksplorator plików
//   pages, used word for word inside sentences as „Start”, „Sterowanie”, „Dodatki i grafika”, „Ustawienia”,
//   „Pomoc”; the tool „Sprawdź i napraw” has that one name as heading and button.
//   No gendered past tense about the player ("Masz 2 własne klawisze", not "Zmieniłeś").
//   Counts: whole sentences per one/few/many form; "Pliki: 3 z 10" style where a sentence gets awkward.
import type { Texts } from './en.ts';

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
  other: 'Twój launcher',
};

export const pl: Texts = {
  languageName: 'Polski',
  locale: 'pl',
  startFailed: 'Nie udało się uruchomić aplikacji CosmioCraft. Zamknij ją i otwórz ponownie.',

  nav: {
    label: 'Strony',
    home: 'Start',
    controls: 'Sterowanie',
    extras: 'Dodatki i grafika',
    settings: 'Ustawienia',
    help: 'Pomoc',
  },

  problems: {
    'game-running':
      'Najpierw zamknij grę Minecraft. Przy zamykaniu gra zapisuje własne ustawienia i nadpisuje każdą zmianę.',
    'launcher-running':
      'Najpierw zamknij launcher. Przy zamykaniu zapisuje własne ustawienia i nadpisuje każdą zmianę.',
    busy: 'Poczekaj, aż skończy się trwająca instalacja lub aktualizacja.',
    'not-installed': 'Paczka nie jest zainstalowana w tym folderze gry.',
    offline:
      'Nie udało się połączyć z serwisem GitHub. Sprawdź połączenie z internetem i spróbuj ponownie.',
    damaged: 'Pobierany plik ciągle przychodzi uszkodzony. Spróbuj ponownie później.',
    'read-only': 'Nie można zmienić folderu gry. Sprawdź, czy nie jest tylko do odczytu.',
    'disk-full': 'Dysk jest pełny. Zwolnij trochę miejsca i spróbuj ponownie.',
    disk: 'Nie udało się zmienić pliku w folderze gry. Spróbuj ponownie.',
    cancelled: 'Zatrzymano. Nic nie zostało zmienione.',
    'no-minecraft-folder':
      'Gra Minecraft nie była jeszcze uruchamiana na tym komputerze. Otwórz launcher, zaloguj się i spróbuj ponownie.',
    'launcher-not-set-up':
      'Program Minecraft Launcher nie jest jeszcze w pełni gotowy. Otwórz go, zaloguj się, zamknij go i spróbuj ponownie.',
    'launcher-file':
      'Nie udało się odczytać ani zmienić listy instalacji launchera. Zamknij launcher i spróbuj ponownie.',
    'missing-requirement': 'Wybrany dodatkowy mod wymaga innego. Wybierz oba albo żaden.',
    'not-enough-space':
      'Na dysku jest za mało miejsca na paczkę. Zwolnij trochę miejsca i spróbuj ponownie.',
    'java-download':
      'Nie udało się pobrać środowiska Java 21, którego potrzebuje instalator NeoForge. Sprawdź połączenie z internetem i spróbuj ponownie.',
    neoforge:
      'Instalator NeoForge nie zadziałał. Spróbuj ponownie, a jeśli to się powtarza, utwórz raport o problemie na stronie „Pomoc”.',
    'shared-folder':
      'W folderze gry są też własne pliki gry Minecraft, więc nie da się go przenieść w całości. Zamiast tego użyj opcji „Sprawdź i napraw” na stronie „Pomoc”.',
    'reinstall-stuck':
      'Reinstalacja nie powiodła się, a starego folderu gry nie udało się przywrócić na miejsce. Nic nie zginęło: jest na liście poniżej.',
    'reinstall-copy-back':
      'Paczka jest zainstalowana od nowa, ale części Twoich rzeczy nie udało się skopiować z powrotem. Wszystkie są nadal w starym folderze gry, podanym poniżej.',
    unknown:
      'Coś poszło nie tak. Spróbuj ponownie, a jeśli to się powtarza, utwórz raport o problemie na stronie „Pomoc”.',
  },

  sidebar: {
    packVersion: (version) => `Paczka ${version}`,
    appVersion: (version) => `Aplikacja ${version}`,
  },

  appUpdate: {
    ready: (version) => `Wersja ${version} aplikacji jest gotowa.`,
    restart: 'Uruchom ponownie, aby zaktualizować',
    out: (version) => `Dostępna jest wersja ${version} aplikacji.`,
    download: 'Pobierz ją',
  },

  launcher,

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
    checking: 'Sprawdzanie paczki',
    failed: 'Nie udało się sprawdzić paczki',
    failedLead: 'Coś poszło nie tak podczas odczytu folderu gry.',
    tryAgain: 'Spróbuj ponownie',
    title: {
      ready: 'Gotowe do gry',
      update: 'Najpierw zaktualizuj',
      'not-installed': 'Jeszcze nie zainstalowano',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `Paczka CosmioCraft ${version} jest zainstalowana. Aby zagrać, uruchom jej instancję w swoim launcherze.`
        : `Paczka CosmioCraft ${version} jest zainstalowana. Aby zagrać, otwórz ${launcher[name ?? 'official']}, wybierz CosmioCraft i naciśnij „Graj”.`,
    updateLead: (installed, latest) =>
      `Wyszła wersja CosmioCraft ${latest}, a Ty masz ${installed}. Ze starszą wersją serwer może Cię nie wpuścić.`,
    notInstalledLead:
      'Paczka trafia do launchera, którego już używasz. Zajmie to kilka minut, a Twoje światy i ustawienia pozostaną nietknięte.',
    setUp: 'Zainstaluj',
    updateNow: 'Zaktualizuj teraz',
    crashed: 'Ostatnia gra zakończyła się awarią.',
    seeWhy: 'Zobacz, co zrobić',
    offline: 'Nie udało się połączyć z serwisem GitHub, więc może już być nowsza wersja paczki.',
    noRelease: 'W serwisie GitHub nie ma jeszcze żadnego wydania paczki.',
    whatsNew: (version) => `Co nowego w wersji ${version}`,
    moreChanges: (n) =>
      plural(
        n,
        `Jeszcze ${n} zmiana na stronie wydania`,
        `Jeszcze ${n} zmiany na stronie wydania`,
        `Jeszcze ${n} zmian na stronie wydania`,
      ),
    allReleases: 'Wszystkie wydania',
  },

  controls: {
    title: 'Sterowanie',
    loading: 'Odczytywanie klawiszy',
    failed: 'Nie udało się odczytać Twoich klawiszy.',
    tryAgain: 'Spróbuj ponownie',
    notInstalled:
      'Paczka ma własne ustawienia klawiszy. Najpierw zainstaluj ją na stronie „Start”.',
    noPackData:
      'Nie udało się pobrać ustawień klawiszy paczki z serwisu GitHub. Sprawdź połączenie z internetem i spróbuj ponownie.',
    notPlayed: 'Gra nie była jeszcze uruchomiona z paczką. Oto klawisze, z którymi wystartuje.',
    allPack: 'Wszystkie klawisze są z paczki.',
    yours: (n) =>
      plural(
        n,
        `Masz ${n} własny klawisz. Pozostałe są z paczki.`,
        `Masz ${n} własne klawisze. Pozostałe są z paczki.`,
        `Masz ${n} własnych klawiszy. Pozostałe są z paczki.`,
      ),
    clashes: (n) =>
      plural(
        n,
        `${n} klawisz ma dwie funkcje naraz.`,
        `${n} klawisze mają dwie funkcje naraz.`,
        `${n} klawiszy ma dwie funkcje naraz.`,
      ),
    reset: 'Przywróć wszystkie klawisze paczki',
    resetQuestion:
      'Wszystkie klawisze wrócą do ustawień paczki, także te zmienione przez Ciebie. Kopia starych ustawień trafi do folderu backups w folderze gry.',
    resetConfirm: 'Zresetuj klawisze',
    cancel: 'Anuluj',
    resetDone: 'Gotowe. Od następnego uruchomienia gry wszystkie klawisze znów są z paczki.',
    groups: 'Grupy klawiszy',
    allGroups: 'Wszystkie klawisze',
    find: 'Znajdź klawisz',
    findHint: 'Nazwa albo klawisz, na przykład Alt+J',
    count: (n) => plural(n, `${n} klawisz`, `${n} klawisze`, `${n} klawiszy`),
    noMatch: (query) =>
      `Żaden klawisz nie pasuje do „${query}”. Wpisz część nazwy, na przykład „map” albo „voice”.`,
    notSet: 'Nieprzypisany',
    packKey: (name) => `Klawisz paczki: ${name}.`,
    usePackKey: 'Użyj klawisza paczki',
    sameKeyAs: (labels) => `Ten klawisz jest też przypisany do: ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Przygotowanie',
    steps: {
      'pack-data': 'Pobieranie paczki',
      checking: 'Sprawdzanie plików',
      java: 'Pobieranie środowiska Java 21',
      neoforge: 'Instalowanie NeoForge',
      mods: 'Pobieranie modów',
      settings: 'Ustawianie klawiszy i opcji',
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
        `Do pobrania: ${files} plik, ${mb(bytes)}\u00a0MB.`,
        `Do pobrania: ${files} pliki, ${mb(bytes)}\u00a0MB.`,
        `Do pobrania: ${files} plików, ${mb(bytes)}\u00a0MB.`,
      ),
    nothingToDownload: 'Wszystkie pliki już są na miejscu.',
    javaToo:
      'Instalator NeoForge potrzebuje środowiska Java 21, więc ono też zostanie pobrane: około 50\u00a0MB.',
    neoForgeToo: 'NeoForge też trafi do launchera.',
    moveOld: (n) =>
      plural(
        n,
        `${n} stary plik paczki trafia do folderu kopii zapasowych.`,
        `${n} stare pliki paczki trafiają do folderu kopii zapasowych.`,
        `${n} starych plików paczki trafia do folderu kopii zapasowych.`,
      ),
    foreign: (n) =>
      plural(
        n,
        `W tym folderze jest już ${n} plik modu. Najpierw przenieś go do folderu kopii zapasowych, żeby gra wczytała tylko paczkę.`,
        `W tym folderze są już ${n} pliki modów. Najpierw przenieś je do folderu kopii zapasowych, żeby gra wczytała tylko paczkę.`,
        `W tym folderze jest już ${n} plików modów. Najpierw przenieś je do folderu kopii zapasowych, żeby gra wczytała tylko paczkę.`,
      ),
    newExtras: 'Paczka ma nowe dodatkowe mody. Dodać któreś?',
    extras: 'Dodatkowe mody',
    needs: (names) =>
      names.length > 1 ? `Wymaga modów ${list(names)}.` : `Wymaga modu ${list(names)}.`,
    noLauncherFolder:
      'Gra Minecraft nie była jeszcze uruchamiana na tym komputerze. Otwórz launcher i zaloguj się, a potem wróć tutaj.',
    launcherNotSetUp:
      'Program Minecraft Launcher nie jest jeszcze w pełni gotowy. Otwórz go, zaloguj się i zamknij, a potem wróć tutaj.',
    missing: (names) =>
      names.length > 1
        ? `Mody ${list(names)} wymagają innych dodatkowych modów. Wybierz wszystkie albo żaden.`
        : `Mod ${list(names)} wymaga innego dodatkowego modu. Wybierz oba albo żaden.`,
    space: (need, free) =>
      `Paczka potrzebuje ${mb(need)}\u00a0MB na tym dysku, a wolnego miejsca jest ${mb(free)}\u00a0MB.`,
    start: {
      install: 'Zainstaluj',
      update: 'Zaktualizuj',
      repair: 'Napraw',
    },
    cancel: 'Anuluj',
    tryAgain: 'Spróbuj ponownie',
    installed: (version) => `Paczka CosmioCraft ${version} jest zainstalowana.`,
    updated: (version) => `Zaktualizowano do wersji CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Wszystkie pliki paczki były w porządku. Nie trzeba było nic naprawiać.'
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
        `Na miejscu został ${n} Twój własny mod.`,
        `Na miejscu zostały ${n} Twoje własne mody.`,
        `Na miejscu zostało ${n} Twoich własnych modów.`,
      ),
  },

  setup: {
    steps: { launcher: 'Twój launcher', server: 'Serwer', install: 'Instalacja' },
    stepsLabel: 'Konfiguracja',
    looking: 'Szukanie launcherów',
    launcherTitle: 'Gdzie grasz w Minecraft?',
    launcherLead:
      'CosmioCraft dodaje paczkę do launchera, którego już używasz. Logujesz się i naciskasz „Graj” tam, gdzie zawsze.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Inny launcher',
    },
    foundAt: (folder) => `Znaleziono. Folder gry: ${folder}`,
    found: 'Znaleziono na tym komputerze',
    notFound: 'Brak na tym komputerze',
    otherDetail:
      'Prism, CurseForge, MultiMC lub inny: wybierz folder jego instancji, a CosmioCraft wypełni go paczką.',
    noneFound: {
      before:
        'Na tym komputerze nie znaleziono żadnego launchera. Zainstaluj program Minecraft Launcher ze strony ',
      link: 'minecraft.net',
      after: ', a potem wróć tutaj albo wybierz folder innego launchera.',
    },
    notThere: (name) =>
      `Programu ${name} nie ma na tym komputerze. Najpierw go zainstaluj albo wybierz inny.`,
    ownProfile:
      'Paczka dostaje własny profil lub instancję. Twoje inne światy, paczki i ustawienia zostają bez zmian.',
    pickFolder: 'Wybierz folder instancji',
    pickAnother: 'Wybierz inny folder',
    picked: (folder) => `Paczka trafi do: ${folder}`,
    instances: 'Albo użyj instancji znalezionej na tym komputerze:',
    folderProblems: {
      'not-found': 'Tego folderu nie ma.',
      'not-a-folder': 'To plik, a nie folder.',
      'not-absolute': 'To nie jest pełna ścieżka folderu.',
      empty: 'Nie wybrano folderu.',
    },
    needFolder: 'Najpierw wybierz folder instancji.',
    continue: 'Dalej',
    back: 'Wstecz',
    serverTitle: 'Serwer',
    serverSet: (address) => `Na stronie „Start” zobaczysz, czy serwer ${address} jest online.`,
    skip: 'Na razie pomiń',
    installTitle: 'Instalacja',
    installLead: 'Wybierz dodatkowe mody, jeśli chcesz, a potem zainstaluj. Zajmie to kilka minut.',
    goHome: 'Przejdź do strony Start',
  },

  extras: {
    title: 'Dodatki i grafika',
    loading: 'Odczytywanie ustawień graficznych',
    failed: 'Nie udało się odczytać Twoich ustawień graficznych.',
    tryAgain: 'Spróbuj ponownie',
    notInstalled:
      'Najpierw zainstaluj paczkę na stronie „Start”. Potem wybierzesz tutaj jakość grafiki w grze.',
    graphics: 'Grafika',
    level: 'Poziom grafiki',
    levels: { low: 'Niski', medium: 'Średni', high: 'Wysoki' },
    levelNotes: {
      low: 'Dla starszych laptopów: mały zasięg renderowania, płaskie liście, bez chmur i cieni.',
      medium: 'Dla większości komputerów: pełny zasięg renderowania serwera i płynny obraz.',
      high: 'Dla komputerów do gier: duży zasięg renderowania, chmury 3D i wszystkie efekty.',
    },
    ownMix:
      'Masz własny zestaw ustawień graficznych. Wybór poziomu zastąpi zasięg renderowania, liście, cząstki, cienie, chmury i oświetlenie.',
    suits: (level) =>
      `Do tego komputera pasuje poziom „${level}”. Pojedyncze opcje nadal zmienisz w grze, w menu „Ustawienia graficzne”.`,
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
    noLauncher: 'Jeszcze nie wybrany. Wybierzesz go podczas instalacji paczki.',
    gameFolder: 'Folder gry',
    noGameFolder: 'Jeszcze go nie ma. Powstanie podczas instalacji paczki.',
    openFolder: 'Otwórz folder',
    opened: {
      windows: 'Otwarto w Eksploratorze plików.',
      mac: 'Otwarto w programie Finder.',
      linux: 'Otwarto w menedżerze plików.',
    },
    memory: 'Pamięć dla gry',
    memoryLoading: 'Odczytywanie ustawień launchera',
    gb: (gb) => `${gb}\u00a0GB`,
    memoryRight: (computerGb) =>
      `Tyle pasuje do tej paczki na tym komputerze, który ma ${computerGb}\u00a0GB pamięci.`,
    memoryLow: 'Za mało na tyle modów: gra może się przycinać albo ulegać awarii.',
    memoryHigh: 'Więcej, niż potrzebuje paczka, a reszcie komputera zostaje mniej.',
    memoryElsewhere: (gb, computerGb) =>
      `Ustaw to w launcherze, dla instancji CosmioCraft. Ten komputer ma ${computerGb}\u00a0GB pamięci, więc najlepiej dać grze ${gb}\u00a0GB.`,
    memoryNoProfile:
      'Launcher nie ma jeszcze instalacji CosmioCraft. Powstanie podczas instalacji paczki.',
    save: 'Zapisz',
    saving: 'Zapisywanie',
    undo: 'Cofnij',
    memorySaved: (gb) => `Zapisano. Od następnego uruchomienia gra dostanie ${gb}\u00a0GB.`,
    server: 'Serwer',
    serverAddress: 'Adres serwera',
    noServer: 'Jeszcze nie ustawiony. Adres poda Ci właściciel serwera.',
    change: 'Zmień',
    app: 'Aplikacja',
    language: 'Język',
    version: 'Wersja',
    fix: 'Naprawa i usuwanie',
    cleanup: {
      name: 'Sprzątanie starych plików',
      about:
        'Szuka tego, co zostawiły wcześniejsze instalacje: pobranych wydań, skryptów pomocniczych, plików tymczasowych, starego menu PowerShell i zbędnych instalacji w launcherze.',
      look: 'Szukaj plików',
      looking: 'Szukanie',
      nothing: 'Nic nie zostało.',
      found: (n) =>
        plural(
          n,
          `Po wcześniejszych instalacjach została ${n} rzecz.`,
          `Po wcześniejszych instalacjach zostały ${n} rzeczy.`,
          `Po wcześniejszych instalacjach zostało ${n} rzeczy.`,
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
      folderWarning: 'Zaznaczony folder gry zostanie usunięty razem ze światami i zrzutami ekranu.',
      move: {
        windows: 'Przenieś zaznaczone do Kosza',
        mac: 'Przenieś zaznaczone do Kosza',
        linux: 'Przenieś zaznaczone do Kosza',
      },
      moving: 'Usuwanie',
      removed: (n) =>
        plural(n, `Usunięto ${n} rzecz.`, `Usunięto ${n} rzeczy.`, `Usunięto ${n} rzeczy.`),
      failed: (names) =>
        `Nie udało się usunąć: ${list(names)}. Zamknij inne programy i spróbuj ponownie.`,
    },
    reinstall: {
      name: 'Czysta reinstalacja',
      about:
        'Gdy „Sprawdź i napraw” nie pomaga. Folder gry zostaje odłożony na bok, paczka instaluje się od nowa, a Twoje światy, zrzuty ekranu, ustawienia i klawisze wracają na miejsce.',
      notInstalled: 'Paczka nie jest zainstalowana, więc nie ma czego instalować ponownie.',
      sharedFolder:
        'W folderze gry są też własne pliki gry Minecraft, więc nie da się go przenieść w całości. Pliki paczki naprawisz opcją „Sprawdź i napraw” na stronie „Pomoc”.',
      start: 'Zainstaluj ponownie',
      question:
        'Zainstalować CosmioCraft od zera? Wszystkie mody pobiorą się ponownie, co zajmie kilka minut. Najpierw zamknij grę Minecraft i launcher.',
      confirm: 'Zainstaluj ponownie',
      cancel: 'Anuluj',
      stop: 'Zatrzymaj',
      done: (version) =>
        `Paczka CosmioCraft ${version} jest zainstalowana od nowa, a Twoje rzeczy wróciły na miejsce.`,
      checkFirst:
        'Stary folder gry zostaje, dopóki nie zagrasz raz i nie sprawdzisz, czy wszystkie światy są na miejscu.',
      oldFolders: (n) =>
        plural(
          n,
          'Został jeszcze stary folder gry z czystej reinstalacji:',
          `Zostały jeszcze ${n} stare foldery gry z czystych reinstalacji:`,
          `Zostało jeszcze ${n} starych folderów gry z czystych reinstalacji:`,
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
        'Usuwa paczkę z tego komputera: jej mody i jej instalację w launcherze. Minecraft, Twoje inne instalacje i NeoForge zostają.',
      notInstalled: 'Paczka nie jest zainstalowana, więc nie ma czego odinstalowywać.',
      start: 'Odinstaluj',
      question:
        'Odinstalować CosmioCraft? Twoje światy zostaną w folderze gry, chyba że je usuniesz.',
      folderToo: {
        windows:
          'Wyślij też cały folder gry do Kosza. Twoje światy, zrzuty ekranu i ustawienia najpierw trafią do folderu Dokumenty.',
        mac: 'Wyślij też cały folder gry do Kosza. Twoje światy, zrzuty ekranu i ustawienia najpierw trafią do folderu Dokumenty.',
        linux:
          'Wyślij też cały folder gry do Kosza. Twoje światy, zrzuty ekranu i ustawienia najpierw trafią do folderu Dokumenty.',
      },
      confirm: 'Odinstaluj',
      cancel: 'Anuluj',
      working: 'Odinstalowywanie',
      done: 'Paczka CosmioCraft jest odinstalowana.',
      worldsStay: 'Twoje światy nadal są w folderze gry.',
      keptIn: (path) => `Twoje światy, zrzuty ekranu i ustawienia są tutaj: ${path}.`,
      folderLeft: (path) => `Nie udało się usunąć folderu gry, więc nadal jest tutaj: ${path}.`,
      modsLeft: (path) => `Nie udało się usunąć modów paczki. Są tutaj: ${path}.`,
    },
  },

  help: {
    title: 'Pomoc',
    loading: 'Odczytywanie ostatniej gry',
    failed: 'Nie udało się odczytać danych ostatniej gry.',
    tryAgain: 'Spróbuj ponownie',
    notInstalled:
      'Gdy paczka będzie zainstalowana, ta strona od razu wyjaśni przyczynę każdej awarii gry.',
    neverPlayed:
      'Gra nie była jeszcze uruchomiona z paczką. Jeśli dojdzie do awarii, ta strona wyjaśni dlaczego.',
    normal: 'Ostatnia gra zamknęła się normalnie.',
    running: 'Wygląda na to, że gra jest teraz uruchomiona.',
    unfinished:
      'Ostatnia gra nie zamknęła się normalnie: zawiesiła się i została zamknięta albo komputer się wyłączył.',
    crashed: 'Ostatnia gra zakończyła się awarią',
    today: (time) => `Dzisiaj o ${time}`,
    yesterday: (time) => `Wczoraj o ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Grze Minecraft zabrakło pamięci: ${gb}\u00a0GB to za mało dla tej paczki.`,
      outOfMemoryUnknown: 'Grze Minecraft zabrakło pamięci: paczka potrzebuje więcej, niż dostała.',
      computerOutOfMemory:
        'Temu komputerowi zabrakło pamięci podczas gry. Przed grą zamknij inne programy, na przykład przeglądarkę.',
      modMissing: (names) =>
        `Brakuje niektórych modów albo mają wersję, której nie akceptuje inny mod: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge nie mógł załadować modów.'
          : names.length > 1
            ? `NeoForge nie mógł załadować modów ${list(names)}.`
            : `NeoForge nie mógł załadować modu ${list(names)}.`,
      modFilesHint:
        'Tak bywa przez uszkodzony plik albo mod dodany ręcznie, który nie pasuje do wersji paczki.',
      wrongJava: (found, needed) =>
        `Gra uruchomiła się z wersją Java ${found}, a paczka potrzebuje wersji Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Gra uruchomiła się ze złą wersją Java. Paczka potrzebuje wersji Java ${needed}.`,
      graphicsDriver: 'Awaria nastąpiła w sterowniku karty graficznej.',
      graphicsDriverNamed: (driver) =>
        `Awaria nastąpiła w sterowniku karty graficznej, w pliku ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'W jednym z modów wystąpił błąd.'
          : names.length > 1
            ? `Awaria nastąpiła w modach ${list(names)}.`
            : `Awaria nastąpiła w modzie ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Mod nie mógł zmienić kodu gry. Tak się dzieje, gdy mod nie pasuje do wersji paczki.'
          : names.length > 1
            ? `Mody ${list(names)} nie mogły zmienić kodu gry. Tak się dzieje, gdy mody nie pasują do wersji paczki.`
            : `Mod ${list(names)} nie mógł zmienić kodu gry. Tak się dzieje, gdy mod nie pasuje do wersji paczki.`,
      unknown: 'Z tego, co zapisała gra, nie wynika, dlaczego tak się stało.',
    },
    javaFix: {
      official:
        'W programie Minecraft Launcher edytuj instalację CosmioCraft, otwórz więcej opcji i wyczyść pole pliku wykonywalnego Java, żeby launcher używał własnej wersji Java.',
      sklauncher:
        'W programie SKlauncher otwórz ustawienia profilu CosmioCraft i przywróć automatyczny wybór wersji Java.',
      other: 'Ustaw w swoim launcherze wersję Java 21 dla instancji CosmioCraft.',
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
      `Ten komputer ma ${computerGb}\u00a0GB pamięci, więc grze można bezpiecznie dać ${gb}\u00a0GB.`,
    memoryRaised: (gb) => `Gra ma teraz ${gb}\u00a0GB, więcej niż w chwili awarii.`,
    memoryAtMost:
      'Gra miała już tyle, ile ten komputer może jej dać. Przed grą zamknij inne programy albo wybierz niższy poziom grafiki.',
    memoryInLauncher: (gb) =>
      `Przydziel grze ${gb}\u00a0GB w ustawieniach launchera, w instancji CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Do tego w ustawieniach gra dostaje ${gb}\u00a0GB z ${computerGb}\u00a0GB pamięci tego komputera.`,
    giveMemory: (gb) => `Przydziel grze ${gb}\u00a0GB`,
    memoryDone: (gb) => `Gotowe. Od następnego uruchomienia gra dostanie ${gb}\u00a0GB.`,
    sendReport:
      'Jeśli to się powtórzy, utwórz poniżej raport o problemie i wyślij go właścicielowi serwera.',
    showDetails: 'Pokaż, co zapisała gra',
    hideDetails: 'Ukryj, co zapisała gra',
    from: (file) => `Z pliku ${file}`,
    tools: 'Narzędzia',
    repairHint:
      'Opcja „Sprawdź i napraw” poniżej przywróci każdy brakujący lub uszkodzony plik paczki.',
    repair: {
      heading: 'Sprawdź i napraw',
      about:
        'Sprawdza wszystkie pliki paczki i instalację w launcherze, a potem przywraca wszystko, czego brakuje lub co jest uszkodzone.',
      start: 'Sprawdź i napraw',
    },
    report: {
      heading: 'Raport o problemie',
      about:
        'Jeden plik z Twoimi logami, raportami awarii i danymi paczki, do wysłania właścicielowi serwera. Token logowania, nazwa użytkownika i nazwy folderów są z niego usuwane.',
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
          'Jeśli awaria następuje podczas ładowania, ta strona od razu wyjaśni dlaczego. Jeśli nic nie wyjaśnia, użyj opcji „Sprawdź i napraw” powyżej: przywraca ona każdy brakujący lub uszkodzony plik paczki. Jeśli to nie pomoże, utwórz raport o problemie i wyślij go właścicielowi serwera.',
      },
      cantJoin: {
        question: 'Nie mogę dołączyć do serwera',
        answer: [
          'Strona „',
          { page: 'home', text: 'Start' },
          '” pokazuje, czy serwer jest online i czy jest nowsza wersja paczki. Jeśli gra pokazuje komunikat o niezgodnych modach lub wersjach, Twoja paczka jest nieaktualna. Jeśli serwer nie odpowiada, może się właśnie restartować.',
        ],
      },
      slow: {
        question: 'Gra działa wolno albo się przycina',
        answer: (gb) => [
          'Wybierz „Niski” lub „Średni” na stronie „',
          { page: 'extras', text: 'Dodatki i grafika' },
          `”. Jeśli gra ma mniej niż ${gb}\u00a0GB pamięci, przydziel jej więcej na stronie „`,
          { page: 'settings', text: 'Ustawienia' },
          '”.',
        ],
      },
      crosshair: {
        question: 'Przy celowniku utknął jakiś symbol',
        answer: (key) =>
          `To blokada obrotu z modu Quark: gdy jest włączona, każdy stawiany blok jest zwrócony w tę samą stronę. Klawisz ${key} ją włącza i wyłącza.`,
        noKey: [
          'To blokada obrotu z modu Quark: gdy jest włączona, każdy stawiany blok jest zwrócony w tę samą stronę. Teraz nie ma przypisanego klawisza. Na stronie „',
          { page: 'controls', text: 'Sterowanie' },
          '” użyj dla niej klawisza paczki, a potem go naciśnij.',
        ],
      },
      looks: {
        question: 'Gra nagle wygląda inaczej',
        answer: (key) =>
          `Klawisz ${key} włącza i wyłącza shadery Iris. Naciśnij ${key} jeszcze raz, żeby wrócić do poprzedniego wyglądu.`,
      },
    },
  },

  server: {
    heading: 'Serwer',
    askAddress: 'Wpisz jego adres jeden raz. Poda Ci go właściciel serwera.',
    addressLabel: 'Adres serwera',
    save: 'Zapisz',
    cancel: 'Anuluj',
    change: 'Zmień',
    checkAgain: 'Sprawdź ponownie',
    checking: 'Sprawdzanie',
    invalid:
      'To nie jest adres serwera. Adres wygląda tak: play.example.com albo 203.0.113.5:25565.',
    saveFailed: 'Nie udało się zapisać adresu. Spróbuj ponownie.',
    checkFailed: 'Nie udało się sprawdzić serwera. Spróbuj ponownie.',
    online: (n) =>
      n === 0
        ? 'Online, nikt nie gra'
        : plural(n, `Online, gra ${n} osoba`, `Online, grają ${n} osoby`, `Online, gra ${n} osób`),
    morePlayers: (n) => `i jeszcze ${n}`,
    problem: {
      'not-found': 'Pod tym adresem nie ma serwera. Sprawdź, czy nie ma w nim literówki.',
      'no-answer': 'Nie odpowiada. Może się właśnie restartować.',
      refused: 'Offline. Komputer jest dostępny, ale serwer nie działa.',
      'bad-reply': 'Coś odpowiedziało, ale to nie jest serwer Minecraft.',
    },
  },
};
