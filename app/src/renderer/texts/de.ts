// Every text a player sees, in German, as en.ts has them in English.
// Tone: neutral, technical and impersonal. No "du" or "Sie": instructions are infinitives ("Den Launcher schließen"),
// states are plain statements or the passive. Game terms follow Minecraft's de_de.json; UI conventions follow
// Microsoft's German style guide: buttons in the infinitive, German quotes („Spielen“), no "bitte", no exclamation marks.
// Glossary (keep later texts consistent with it, and with the server dashboard's de.js):
//   pack: das Pack, des Packs (the modpack; "Pack-Datei"). Short, and what German players say about a modpack.
//   mod: der Mod, die Mods; optional mods: optionale Mods. Masculine throughout ("einen weiteren Mod").
//   launcher: der Launcher. Minecraft Launcher's profile: die Installation (its own word); SKlauncher's: das Profil;
//     Prism and others: die Instanz, der Instanzordner.
//   game folder: der Spielordner. backup: die Sicherung, der Sicherungsordner. previous: bisherig.
//   world: die Welt. server address: die Serveradresse. screenshots: Screenshots (all three as Minecraft says them).
//   key: die Taste; key layout: die Tastenbelegung (Minecraft's "Key Binds"); a key is "belegt", not set is
//     "Nicht belegt" (Minecraft). Two actions on one key: "doppelt belegt". pack default: der Standard des Packs.
//   video settings: die Grafikeinstellungen; view distance: die Sichtweite; leaves: das Laub; crosshair: das
//     Fadenkreuz (all Minecraft).
//   graphics level: die Grafikstufe: Niedrig, Mittel, Hoch.
//   memory: der Arbeitsspeicher, never bare "Speicher", which could mean the disk. disk: die Festplatte.
//   crash: abstürzen, der Absturz; crash report: der Absturzbericht (Minecraft). problem report: der Fehlerbericht.
//   game session: die Spielsitzung. game log: das Spiellog.
//   update: aktualisieren (verb and buttons), das Update (noun). GitHub release: das Release.
//   Retry: "Wiederholen" on buttons, "erneut versuchen" inside a sentence. Select: auswählen.
//   Pages, as the nav names them inside sentences: Startseite, Pack-Übersicht, Screenshots, Steuerung,
//     Extras & Grafik, Leistung, Einstellungen, Hilfe; "auf der Seite Hilfe".
//   performance check: die Messung (Leistungsmessung); readings: die Messwerte. thread: der Thread. chunks: Chunks
//     (Minecraft). quest: die Quest; quest book: das Questbuch; quest chapter: das Kapitel.
//   The repair tool: „Prüfen und reparieren“, quoted when a sentence names it.
//   Recycle Bin and Trash: der Papierkorb (the German name on Windows and macOS). File Explorer: Datei-Explorer.
//   The launcher's Play button: „Spielen“. server operator: der Serverbetreiber.
//   remove a leftover: entfernen; set a game folder aside: beiseitelegen.
import type { Texts, Translation } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('de', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);
/** The verb for one name or several: "konnte"/"konnten", "erfordert"/"erfordern". */
const verb = (names: string[], one: string, many: string) => (names.length === 1 ? one : many);

// In the accusative, as home.readyLead uses it: "Zum Spielen den Minecraft Launcher öffnen".
const launcher: Texts['launcher'] = {
  official: 'den Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'den Launcher',
};

export const de: Translation = {
  languageName: 'Deutsch',
  locale: 'de',
  startFailed: 'CosmioCraft konnte nicht gestartet werden. Die App schließen und erneut öffnen.',

  nav: {
    label: 'Seiten',
    home: 'Startseite',
    guide: 'Pack-Übersicht',
    screenshots: 'Screenshots',
    controls: 'Steuerung',
    extras: 'Extras & Grafik',
    performance: 'Leistung',
    settings: 'Einstellungen',
    help: 'Hilfe',
  },

  problems: {
    'rate-limited':
      'GitHub begrenzt gerade die Anfragen von dieser Verbindung. Später erneut versuchen; die Grenze fällt innerhalb einer Stunde weg.',
    'needs-newer-app':
      'Diese Pack-Version braucht eine neuere Version der App. Zuerst die App aktualisieren, dann erneut versuchen.',
    'bad-release':
      'Das Release des Packs auf GitHub ist unvollständig oder beschädigt und lässt sich nicht installieren. Später erneut versuchen.',
    'cant-tell':
      'Die App kann nicht erkennen, ob Minecraft läuft. Das Spiel schließen und dann bestätigen, dass es geschlossen ist.',
    'game-running':
      'Minecraft läuft. Zuerst das Spiel schließen: Es überschreibt beim Schließen seine Einstellungen.',
    'launcher-running':
      'Der Launcher läuft. Zuerst den Launcher schließen: Er überschreibt beim Schließen seine Einstellungen.',
    busy: 'Eine Installation oder ein Update läuft. Bis zum Abschluss warten.',
    'not-installed': 'Das Pack ist in diesem Spielordner nicht installiert.',
    offline: 'GitHub ist nicht erreichbar. Internetverbindung prüfen und erneut versuchen.',
    damaged: 'Ein Download kam mehrmals beschädigt an. Später erneut versuchen.',
    'read-only': 'Der Spielordner kann nicht geändert werden. Prüfen, ob er schreibgeschützt ist.',
    'disk-full': 'Die Festplatte ist voll. Speicherplatz freigeben und erneut versuchen.',
    disk: 'Eine Datei im Spielordner konnte nicht geändert werden. Erneut versuchen.',
    cancelled: 'Gestoppt. Es wurde nichts geändert.',
    'no-minecraft-folder':
      'Minecraft wurde auf diesem Computer noch nicht gestartet. Den Launcher einmal öffnen und anmelden, dann erneut versuchen.',
    'launcher-not-set-up':
      'Die Einrichtung des Minecraft Launchers ist unvollständig. Den Launcher einmal öffnen, anmelden und schließen, dann erneut versuchen.',
    'launcher-file':
      'Die Liste der Installationen im Launcher konnte nicht gelesen oder geändert werden. Den Launcher schließen und erneut versuchen.',
    'missing-requirement':
      'Ein ausgewählter optionaler Mod erfordert einen weiteren. Beide auswählen oder keinen.',
    'not-enough-space':
      'Nicht genug Speicherplatz für das Pack. Speicherplatz freigeben und erneut versuchen.',
    'java-download':
      'Java 21, das der NeoForge-Installer benötigt, konnte nicht heruntergeladen werden. Internetverbindung prüfen und erneut versuchen.',
    neoforge:
      'Der NeoForge-Installer ist fehlgeschlagen. Erneut versuchen; bei einem weiteren Fehlschlag auf der Seite Hilfe einen Fehlerbericht erstellen.',
    'shared-folder':
      'Der Spielordner enthält auch die eigenen Dateien von Minecraft und kann nicht beiseitegelegt werden. Stattdessen „Prüfen und reparieren“ auf der Seite Hilfe verwenden.',
    'reinstall-stuck':
      'Die Neuinstallation ist fehlgeschlagen, und der bisherige Spielordner konnte nicht wiederhergestellt werden. Es gingen keine Daten verloren: Der Ordner ist unten aufgeführt.',
    'reinstall-copy-back':
      'Das Pack ist neu installiert, aber einige Dateien konnten nicht zurückkopiert werden. Alle befinden sich weiterhin im bisherigen Spielordner, der unten aufgeführt ist.',
    unknown:
      'Ein unerwarteter Fehler ist aufgetreten. Erneut versuchen; tritt der Fehler weiterhin auf, auf der Seite Hilfe einen Fehlerbericht erstellen.',
  },

  sidebar: {
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `App ${version}`,
  },

  appUpdate: {
    check: 'Nach Updates suchen',
    checkAgain: 'Erneut suchen',
    checking: 'Suche nach App-Updates',
    current: 'Die App ist auf dem neuesten Stand.',
    downloading: (version, percent) => `App ${version} wird heruntergeladen: ${percent} %`,
    downloadingAny: (version) => `App ${version} wird heruntergeladen`,
    failed: {
      offline: 'Suche nach App-Updates fehlgeschlagen: GitHub ist nicht erreichbar.',
      'rate-limited': 'Suche nach App-Updates fehlgeschlagen: GitHub begrenzt gerade die Anfragen.',
      damaged:
        'Das App-Update kam beschädigt an. Bei der nächsten Suche wird es erneut heruntergeladen.',
      disk: 'Das App-Update konnte nicht gespeichert werden. Freien Speicherplatz prüfen.',
      unknown: 'Das App-Update ist fehlgeschlagen. Die App versucht es später erneut.',
    },
    limitedUntil: (time) =>
      `Suche nach App-Updates fehlgeschlagen: GitHub begrenzt die Anfragen bis ${time}.`,
    ready: (version) => `App ${version} ist bereit zur Installation.`,
    restart: 'Zum Aktualisieren neu starten',
    out: (version) => `App ${version} ist verfügbar.`,
    download: 'Herunterladen',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'Das Pack wird installiert',
      update: 'Das Pack wird aktualisiert',
      repair: 'Das Pack wird repariert',
      reinstall: 'Das Pack wird neu installiert',
      extras: 'Die Extras werden geändert',
      uninstall: 'Das Pack wird deinstalliert',
      cleanup: 'Alte Dateien werden aufgeräumt',
      settings: 'Eine Änderung am Spiel wird gespeichert',
      check: 'Pack-Dateien werden geprüft',
    },
    withPercent: (name, percent) => `${name}, ${percent}\u00a0%`,
    closeStops: (job) => `${job}. Wird die App jetzt geschlossen, bricht der Vorgang ab.`,
    closeWaits: (job) =>
      `${job}. Der Vorgang lässt sich nicht mehr abbrechen, die App schließt sich, sobald er fertig ist.`,
    stopAndClose: 'Abbrechen und schließen',
    closeWhenDone: 'Schließen, wenn fertig',
    keepOpen: 'App offen lassen',
    closing: 'Die App schließt sich, sobald der Vorgang fertig ist.',
  },
  broken: {
    title: 'Diese Seite funktioniert nicht mehr',
    about: 'Beim Anzeigen ist ein Fehler aufgetreten. Der Rest der App funktioniert weiter.',
    home: 'Zur Startseite',
    again: 'Erneut anzeigen',
  },
  gameCheck: {
    closed: 'Minecraft ist geschlossen',
    retryNow: 'Die Änderung jetzt erneut versuchen.',
  },
  gamePlace: {
    loading: 'beim Laden',
    titleScreen: 'im Titelbildschirm oder in einem Menü',
    joining: 'beim Betreten einer Welt',
    joiningServer: (server) => `beim Betreten von ${server}`,
    inWorld: 'in einer Welt',
    inServer: (server) => `in einer Welt auf ${server}`,
    singleplayer: 'in einer Einzelspielerwelt',
    closed: 'nach normalem Schließen',
  },

  keyNames: {
    notSet: 'Nicht belegt',
    words: {
      space: 'Leertaste',
      tab: 'Tab',
      enter: 'Eingabe',
      escape: 'Esc',
      backspace: 'Rücktaste',
      insert: 'Einfg',
      delete: 'Entf',
      home: 'Pos 1',
      end: 'Ende',
      'page.up': 'Bild auf',
      'page.down': 'Bild ab',
      // Minecraft says only "Oben", "Links"; "Pfeil" keeps them apart from the controls "Links" and "Rechts".
      up: 'Pfeil oben',
      down: 'Pfeil unten',
      left: 'Pfeil links',
      right: 'Pfeil rechts',
      'caps.lock': 'Feststelltaste',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Rollen',
      'print.screen': 'Druck',
      pause: 'Pause',
      menu: 'Menü',
      'left.shift': 'Umschalt links',
      'right.shift': 'Umschalt rechts',
      'left.control': 'Strg links',
      'right.control': 'Strg rechts',
      // A German keyboard prints Alt and Alt Gr, and Minecraft names them so.
      'left.alt': 'Alt',
      'right.alt': 'Alt Gr',
      // The Windows key, which is Command on a Mac and Super on Linux.
      'left.win': 'Win/Cmd links',
      'right.win': 'Win/Cmd rechts',
      'world.1': 'Welt 1',
      'world.2': 'Welt 2',
      'keypad.add': 'Num +',
      'keypad.subtract': 'Num -',
      'keypad.multiply': 'Num *',
      'keypad.divide': 'Num /',
      // The German keypad prints a comma there.
      'keypad.decimal': 'Num ,',
      'keypad.enter': 'Num Enter',
      'keypad.equal': 'Num =',
    },
    mouse: {
      left: 'Linksklick',
      right: 'Rechtsklick',
      middle: 'Mittelklick',
      '4': 'Maustaste 4 (zurück)',
      '5': 'Maustaste 5 (vorwärts)',
      '6': 'Maustaste 6',
      '7': 'Maustaste 7',
      '8': 'Maustaste 8',
    },
    keypad: (key) => `Num ${key}`,
    numbered: (n) => `Taste ${n}`,
    mouseButton: (n) => `Maustaste ${n}`,
    modifiers: { alt: 'Alt', control: 'Strg', shift: 'Umschalt' },
  },

  gameActions: {
    names: {
      'key.forward': 'Vorwärts',
      'key.back': 'Rückwärts',
      'key.left': 'Links',
      'key.right': 'Rechts',
      'key.jump': 'Springen',
      'key.sneak': 'Schleichen',
      'key.sprint': 'Sprinten',
      'key.attack': 'Angreifen/Abbauen',
      'key.use': 'Benutzen/Platzieren',
      'key.pickItem': 'Block auswählen',
      'key.inventory': 'Inventar öffnen/schließen',
      'key.drop': 'Gegenstand fallen lassen',
      'key.swapOffhand': 'Gegenstand mit Zweithand tauschen',
      'key.chat': 'Chat öffnen',
      'key.command': 'Befehlszeile öffnen',
      'key.playerlist': 'Spieler auflisten',
      'key.screenshot': 'Screenshot aufnehmen',
      'key.togglePerspective': 'Perspektive wechseln',
      'key.smoothCamera': 'Kameraverhalten wechseln',
      'key.fullscreen': 'Vollbild wechseln',
      'key.spectatorOutlines': 'Spieler hervorheben',
      'key.advancements': 'Fortschritte',
      'key.socialInteractions': 'Fenster für soziale Interaktionen',
      'key.saveToolbarActivator': 'Schnellzugriffsleiste speichern',
      'key.loadToolbarActivator': 'Schnellzugriffsleiste laden',
    },
    hotbar: (slot) => `Schnellzugriff ${slot}`,
  },

  home: {
    rateLimited:
      'GitHub begrenzt gerade die Anfragen von dieser Verbindung; möglicherweise ist ein neueres Pack verfügbar. Die App prüft später erneut.',
    rateLimitedUntil: (time) =>
      `GitHub begrenzt die Anfragen von dieser Verbindung bis ${time}; möglicherweise ist ein neueres Pack verfügbar.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} braucht App ${app} oder neuer. Zuerst die App aktualisieren; die Seitenleiste zeigt, wann das Update bereit ist.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} braucht eine neuere Version dieser App. Zuerst die App aktualisieren; die Seitenleiste zeigt, wann das Update bereit ist.`,
    badRelease: (version) =>
      `CosmioCraft ${version} ist auf GitHub, aber seine Dateien sind unvollständig oder beschädigt und lassen sich noch nicht installieren.`,
    badReleaseAny:
      'Das neueste Release des Packs auf GitHub ist unvollständig oder beschädigt und lässt sich noch nicht installieren.',
    cacheDisk:
      'Der Cache-Ordner der App lässt sich nicht beschreiben, daher kann das neueste Pack nicht gelesen werden. Freien Speicherplatz prüfen.',
    checking: 'Pack wird geprüft',
    failed: 'Prüfung des Packs fehlgeschlagen',
    failedLead: 'Der Spielordner konnte nicht gelesen werden.',
    tryAgain: 'Wiederholen',
    title: {
      ready: 'Bereit zum Spielen',
      update: 'Update verfügbar',
      'not-installed': 'Nicht installiert',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} ist installiert. Zum Spielen die CosmioCraft-Instanz im Launcher starten.`
        : `CosmioCraft ${version} ist installiert. Zum Spielen ${launcher[name ?? 'official']} öffnen, CosmioCraft auswählen und auf „Spielen“ klicken.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} ist verfügbar (installiert: ${installed}). Der Server weist ein älteres Pack möglicherweise ab.`,
    notInstalledLead:
      'Das Pack wird in den vorhandenen Minecraft-Launcher installiert. Die Installation dauert einige Minuten; vorhandene Welten und Einstellungen bleiben unverändert.',
    setUp: 'Einrichten',
    updateNow: 'Jetzt aktualisieren',
    crashed: 'Die letzte Spielsitzung ist abgestürzt.',
    seeWhy: 'Details anzeigen',
    offline: 'GitHub ist nicht erreichbar; möglicherweise ist ein neueres Pack verfügbar.',
    noRelease: 'Noch kein Release des Packs auf GitHub.',
    whatsNew: (version) => `Änderungen in ${version}`,
    allReleases: 'Alle Releases',
    releasePage: 'Release-Seite',
    noNotes: 'Dieses Release hat keine Versionshinweise.',
    serverTitle: 'Server auf einer anderen Version',
    serverLead: (server, installed) =>
      `Der Server läuft mit CosmioCraft ${server}; auf diesem Computer ist ${installed} installiert. Der Server kann eine andere Version ablehnen.`,
    versions: { installed: 'Installiert', newest: 'Neuestes Release', server: 'Server' },
    installVersion: (version) => `${version} installieren`,
    serverReason: (version) => `Der Server läuft mit ${version}.`,
    serverNotPublished: (version) =>
      `Der Server meldet CosmioCraft ${version}. Diese Version ist kein veröffentlichtes Release, daher wird nichts dafür installiert.`,
    back: (version) => `Zurück zu ${version}`,
    backReason: (version) => `${version} ist die Version vor dem letzten Update.`,
    cancel: 'Abbrechen',
    changes: {
      heading: (from, to) => `Von ${from} zu ${to}`,
      added: (names) => `Neue Mods: ${list(names)}`,
      removed: (names) => `Entfernte Mods: ${list(names)}`,
      updated: (names) => `Aktualisierte Mods: ${list(names)}`,
      chaptersAdded: (titles) => `Neue Quest-Kapitel: ${list(titles)}`,
      chaptersRemoved: (titles) => `Entfernte Quest-Kapitel: ${list(titles)}`,
      keysAdded: (labels) => `Neue Tasten: ${list(labels)}`,
      more: (n) => `${n} weitere`,
      none: 'Mods, Quest-Kapitel und Tasten bleiben gleich.',
    },
  },

  controls: {
    title: 'Steuerung',
    loading: 'Tastenbelegung wird gelesen',
    failed: 'Die Tastenbelegung konnte nicht gelesen werden.',
    tryAgain: 'Wiederholen',
    notInstalled:
      'Das Pack bringt eine eigene Tastenbelegung mit. Zuerst das Pack auf der Startseite installieren.',
    noPackData:
      'Die Tastenbelegung des Packs konnte nicht von GitHub heruntergeladen werden. Internetverbindung prüfen und erneut versuchen.',
    notPlayed: 'Das Spiel wurde noch nicht mit dem Pack gestartet. Dies sind die Standardtasten.',
    allPack: 'Alle Tasten entsprechen der Belegung des Packs.',
    yours: (n) =>
      plural(
        n,
        '1 Taste weicht von der Belegung des Packs ab.',
        `${n} Tasten weichen von der Belegung des Packs ab.`,
      ),
    clashes: (n) => plural(n, '1 Taste ist doppelt belegt.', `${n} Tasten sind doppelt belegt.`),
    reset: 'Alle Tasten auf die Belegung des Packs zurücksetzen',
    resetQuestion:
      'Alle Tasten werden auf die Belegung des Packs zurückgesetzt, auch geänderte. Eine Kopie der aktuellen Einstellungen wird bei den Sicherungen im Spielordner abgelegt.',
    resetConfirm: 'Tasten zurücksetzen',
    cancel: 'Abbrechen',
    resetDone:
      'Tasten auf die Belegung des Packs zurückgesetzt. Die Änderung wirkt ab dem nächsten Spielstart.',
    groups: 'Tastengruppen',
    allGroups: 'Alle Tasten',
    find: 'Taste suchen',
    findHint: 'Name oder Taste, z. B. Alt+J',
    count: (n) => plural(n, '1 Taste', `${n} Tasten`),
    noMatch: (query) => `Keine Taste passt zu „${query}“.`,
    notSet: 'Nicht belegt',
    packKey: (name) => `Standard des Packs: ${name}.`,
    usePackKey: 'Standard des Packs verwenden',
    sameKeyAs: (labels) => `Gleiche Taste wie ${labels.join(', ')}.`,
    changeHint: 'Eine Taste auswählen, um sie zu ändern. Das Spiel muss geschlossen sein.',
    changeKey: (label, key) => `${label}: ${key}. Ändern`,
    recording: (label) => `Neue Taste für ${label}`,
    pressKey: 'Taste drücken oder hier klicken',
    noKey: 'Keine Taste',
    keyUnusable: 'Diese Taste kann das Spiel nicht verwenden.',
    keySet: 'Taste geändert. Die Änderung gilt ab dem nächsten Spielstart.',
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `Ältere Sicherungen des Mods-Ordners wurden in den Papierkorb verschoben: ${list(names)}.`,
      mac: (names) =>
        `Ältere Sicherungen des Mods-Ordners wurden in den Papierkorb verschoben: ${list(names)}.`,
      linux: (names) =>
        `Ältere Sicherungen des Mods-Ordners wurden in den Papierkorb verschoben: ${list(names)}.`,
    },
    preparing: 'Erforderliche Änderungen werden geprüft',
    steps: {
      'pack-data': 'Pack-Daten werden heruntergeladen',
      checking: 'Dateien werden geprüft',
      java: 'Java 21 wird heruntergeladen',
      neoforge: 'NeoForge wird installiert',
      mods: 'Mods werden heruntergeladen',
      settings: 'Tasten und Einstellungen werden übernommen',
      profile: 'CosmioCraft wird zum Launcher hinzugefügt',
      moving: 'Alte Dateien werden verschoben',
      removing: 'Dateien werden entfernt',
    },
    filesDone: (done, total) => `${done} von ${total} Dateien`,
    bytesDone: (done, total) => `${mb(done)} von ${mb(total)} MB`,
    stop: 'Stoppen',
    download: (files, bytes) =>
      plural(
        files,
        `1 Datei zum Herunterladen (${mb(bytes)} MB).`,
        `${files} Dateien zum Herunterladen (${mb(bytes)} MB).`,
      ),
    nothingToDownload: 'Alle Dateien sind vorhanden.',
    javaToo:
      'Der NeoForge-Installer benötigt Java 21; es wird ebenfalls heruntergeladen (etwa 50 MB).',
    neoForgeToo: 'NeoForge wird ebenfalls zum Launcher hinzugefügt.',
    moveOld: (n) =>
      plural(
        n,
        '1 alte Pack-Datei wird in einen Sicherungsordner verschoben.',
        `${n} alte Pack-Dateien werden in einen Sicherungsordner verschoben.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'In diesem Ordner liegt 1 weitere Mod-Datei. Diese in einen Sicherungsordner verschieben, damit das Spiel nur das Pack lädt.',
        `In diesem Ordner liegen ${n} weitere Mod-Dateien. Diese in einen Sicherungsordner verschieben, damit das Spiel nur das Pack lädt.`,
      ),
    newExtras: 'Neue optionale Mods',
    extras: 'Optionale Mods',
    needs: (names) => `Erfordert ${list(names)}.`,
    comesWith: (names) => `Bringt ${list(names)} mit.`,
    noLauncherFolder:
      'Minecraft wurde auf diesem Computer noch nicht gestartet. Den Launcher einmal öffnen und anmelden, dann hierher zurückkehren.',
    launcherNotSetUp:
      'Die Einrichtung des Minecraft Launchers ist unvollständig. Den Launcher einmal öffnen, anmelden und schließen, dann hierher zurückkehren.',
    missing: (names) =>
      `${list(names)} ${verb(names, 'erfordert', 'erfordern')} einen weiteren optionalen Mod. Beide auswählen oder keinen.`,
    space: (need, free) =>
      `Das Pack benötigt ${mb(need)} MB auf dieser Festplatte; frei sind ${mb(free)} MB.`,
    start: {
      install: 'Installieren',
      update: 'Aktualisieren',
      repair: 'Reparieren',
    },
    cancel: 'Abbrechen',
    tryAgain: 'Wiederholen',
    installed: (version) => `CosmioCraft ${version} ist installiert.`,
    updated: (version) => `Auf CosmioCraft ${version} aktualisiert.`,
    repaired: (n) =>
      n === 0
        ? 'Alle Pack-Dateien sind intakt. Keine Reparatur erforderlich.'
        : plural(
            n,
            '1 fehlende oder beschädigte Datei wiederhergestellt.',
            `${n} fehlende oder beschädigte Dateien wiederhergestellt.`,
          ),
    extrasDone: 'Gespeichert. Die optionalen Mods ändern sich ab dem nächsten Spielstart.',
    theirs: (n) =>
      plural(
        n,
        '1 Mod, der nicht zum Pack gehört, wurde beibehalten.',
        `${n} Mods, die nicht zum Pack gehören, wurden beibehalten.`,
      ),
    check: {
      allMatch: (n, version) =>
        plural(
          n,
          `Die Pack-Datei stimmt mit CosmioCraft ${version} überein.`,
          `Alle ${n} Pack-Dateien stimmen mit CosmioCraft ${version} überein.`,
        ),
      differ: (n, version) =>
        plural(
          n,
          `1 Abweichung von CosmioCraft ${version}:`,
          `${n} Abweichungen von CosmioCraft ${version}:`,
        ),
      missing: 'Fehlt',
      changed: 'Geändert: beschädigt oder ein anderer Build',
      disabled: 'Deaktiviert',
      extra: 'Nicht im Pack',
      neoForgeOther: (found, needed) => `Version ${found}; das Pack braucht ${needed}`,
      neoForgeMissing: (needed) => `Version ${needed} ist nicht installiert`,
      more: (n) => `und ${n} weitere`,
    },
    movedAdded: (n, folder) =>
      plural(
        n,
        `1 Mod, der nicht zum Pack gehört, wurde nach backups/${folder} im Spielordner verschoben.`,
        `${n} Mods, die nicht zum Pack gehören, wurden nach backups/${folder} im Spielordner verschoben.`,
      ),
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version} ist auf diesem Computer bereits installiert.`,
      folder: (folder) => `Spielordner: ${folder}`,
      launcher: (name) => `Launcher: ${name}`,
      use: 'Diese Installation verwenden',
      orAgain: 'Die App kümmert sich dann dort darum, wo sie ist. Oder unten neu einrichten.',
      played: 'Ordner, in denen das Pack gespielt wurde',
      playedNote:
        'Bei einer Installation in einen davon bleiben seine Welten und Einstellungen erhalten.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) => `Diese Instanz hat NeoForge ${version}, das das Pack braucht.`,
      missing: (neoForge, minecraft) =>
        `Diese Instanz hat kein NeoForge. Zuerst im Launcher NeoForge ${neoForge} für Minecraft ${minecraft} hinzufügen.`,
      wrong: (has, neoForge) =>
        `Diese Instanz hat NeoForge ${has}, das Pack braucht aber NeoForge ${neoForge}. Zuerst im Launcher ändern.`,
      needs: (neoForge, minecraft) =>
        `Die Instanz braucht Minecraft ${minecraft} mit NeoForge ${neoForge}.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, ohne NeoForge`,
    },
    steps: { launcher: 'Launcher', server: 'Server', install: 'Installation' },
    stepsLabel: 'Einrichtungsschritte',
    looking: 'Launcher werden gesucht',
    launcherTitle: 'Minecraft-Launcher',
    launcherLead:
      'CosmioCraft installiert das Pack in einen vorhandenen Launcher. Anmeldung und Spielstart erfolgen weiterhin dort.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Anderer Launcher',
    },
    foundAt: (folder) => `Gefunden. Spielordner: ${folder}`,
    found: 'Auf diesem Computer gefunden',
    notFound: 'Auf diesem Computer nicht gefunden',
    otherDetail:
      'Prism, CurseForge, MultiMC oder ein anderer Launcher: dessen Instanzordner auswählen; CosmioCraft installiert das Pack dort.',
    noneFound: {
      before: 'Auf diesem Computer wurde kein Launcher gefunden. Den Minecraft Launcher von ',
      link: 'minecraft.net',
      after:
        ' installieren und dann hierher zurückkehren oder den Ordner eines anderen Launchers auswählen.',
    },
    notThere: (name) =>
      `${name} ist auf diesem Computer nicht installiert. Zuerst installieren oder einen anderen Launcher auswählen.`,
    ownProfile:
      'Das Pack erhält ein eigenes Profil oder eine eigene Instanz. Andere Welten, Packs und Einstellungen bleiben unverändert.',
    pickFolder: 'Instanzordner auswählen',
    pickAnother: 'Anderen Ordner auswählen',
    picked: (folder) => `Installationsort: ${folder}`,
    select: 'Auswählen',
    instances: 'Auf diesem Computer gefundene Instanzen',
    folderProblems: {
      'not-found': 'Der Ordner existiert nicht.',
      'not-a-folder': 'Der Pfad ist eine Datei, kein Ordner.',
      'not-absolute': 'Der Pfad ist kein vollständiger Ordnerpfad.',
      empty: 'Kein Ordner ausgewählt.',
    },
    needFolder: 'Zuerst den Instanzordner auswählen.',
    continue: 'Weiter',
    back: 'Zurück',
    serverTitle: 'Server',
    serverSet: (address) => `Die Startseite zeigt den Status von ${address}.`,
    skip: 'Überspringen',
    installTitle: 'Installation',
    installLead:
      'Optionale Mods auswählen, dann installieren. Die Installation dauert einige Minuten.',
    goHome: 'Zur Startseite',
  },

  extras: {
    title: 'Extras & Grafik',
    loading: 'Grafikeinstellungen werden gelesen',
    failed: 'Die Grafikeinstellungen konnten nicht gelesen werden.',
    tryAgain: 'Wiederholen',
    notInstalled:
      'Zuerst das Pack auf der Startseite installieren. Danach werden hier die Grafikstufen eingestellt.',
    graphics: 'Grafik',
    level: 'Grafikstufe',
    levels: { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' },
    levelNotes: {
      low: 'Für ältere Laptops: kurze Sichtweite, schnelles Laub, keine Wolken und keine Schatten.',
      medium: 'Für die meisten Computer: die volle Sichtweite des Servers bei stabiler Bildrate.',
      high: 'Für Gaming-Computer: große Sichtweite, 3D-Wolken und alle Effekte.',
    },
    ownMix:
      'Es sind eigene Grafikeinstellungen aktiv. Die Auswahl einer Stufe ersetzt Sichtweite, Laub, Partikel, Schatten, Wolken und Beleuchtung.',
    suits: (level) =>
      `Empfohlen für diesen Computer: ${level}. Einzelne Einstellungen bleiben in den Grafikeinstellungen des Spiels anpassbar.`,
    apply: 'Übernehmen',
    undo: 'Rückgängig',
    saving: 'Wird gespeichert',
    saved: 'Gespeichert. Wirksam ab dem nächsten Spielstart.',
    mods: 'Optionale Mods',
    modsFailed: 'Die optionalen Mods konnten nicht gelesen werden.',
    modsOffline:
      'Die Liste der optionalen Mods des Packs konnte nicht von GitHub heruntergeladen werden. Internetverbindung prüfen.',
    applyMods: (n) => plural(n, '1 Änderung übernehmen', `${n} Änderungen übernehmen`),
  },

  settings: {
    title: 'Einstellungen',
    game: 'Spiel',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, Installation „CosmioCraft“',
      sklauncher: 'SKlauncher, Profil „CosmioCraft“',
      other: 'Anderer Launcher, mit einer eigenen CosmioCraft-Instanz',
    },
    noLauncher: 'Nicht ausgewählt. Die Installation des Packs fragt danach.',
    gameFolder: 'Spielordner',
    noGameFolder: 'Keiner. Die Installation des Packs legt einen an.',
    openFolder: 'Ordner öffnen',
    opened: {
      windows: 'Im Datei-Explorer geöffnet.',
      mac: 'Im Finder geöffnet.',
      linux: 'Im Dateimanager geöffnet.',
    },
    memory: 'Arbeitsspeicher für das Spiel',
    memoryLoading: 'Launcher-Einstellungen werden gelesen',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Empfohlen für dieses Pack auf diesem Computer (${computerGb} GB installiert).`,
    memoryLow: 'Zu wenig für dieses Pack: Das Spiel kann ruckeln oder abstürzen.',
    memoryHigh: 'Mehr, als das Pack benötigt; für andere Programme bleibt weniger Arbeitsspeicher.',
    memoryElsewhere: (gb, computerGb) =>
      `Wird im Launcher für die CosmioCraft-Instanz eingestellt. Empfohlen: ${gb} GB (dieser Computer hat ${computerGb} GB).`,
    memoryNoProfile:
      'Im Launcher gibt es noch keine CosmioCraft-Installation. Die Installation des Packs legt eine an.',
    save: 'Speichern',
    saving: 'Wird gespeichert',
    undo: 'Rückgängig',
    memorySaved: (gb) => `Gespeichert. Das Spiel verwendet ab dem nächsten Start ${gb} GB.`,
    server: 'Server',
    serverAddress: 'Serveradresse',
    noServer: 'Nicht festgelegt. Die Adresse teilt der Serverbetreiber mit.',
    change: 'Ändern',
    app: 'App',
    language: 'Sprache',
    version: 'Version',
    fix: 'Wartung',
    cleanup: {
      listTitle: 'Gefundene Reste',
      name: 'Alte Dateien aufräumen',
      about:
        'Sucht nach Dateien früherer Installationen: heruntergeladene Releases, Hilfsskripte, temporäre Dateien, das alte PowerShell-Menü und zusätzliche Launcher-Installationen.',
      look: 'Suchen',
      looking: 'Wird gesucht',
      nothing: 'Keine übrig gebliebenen Dateien gefunden.',
      found: (n) =>
        plural(
          n,
          '1 übrig gebliebenes Element gefunden.',
          `${n} übrig gebliebene Elemente gefunden.`,
        ),
      kinds: {
        'release-download': 'Heruntergeladenes Release',
        'helper-script': 'Hilfsskript',
        'temp-files': 'Temporäre Dateien',
        'old-menu': 'Altes PowerShell-Menü',
        'launcher-profile': 'Launcher-Installation',
        'other-game-folder': 'Anderer Spielordner',
      },
      worlds: (n) => plural(n, 'enthält 1 Welt', `enthält ${n} Welten`),
      folderWarning:
        'Beim Entfernen eines ausgewählten Spielordners werden auch seine Welten und Screenshots entfernt.',
      move: {
        windows: 'Auswahl in den Papierkorb verschieben',
        mac: 'Auswahl in den Papierkorb verschieben',
        linux: 'Auswahl in den Papierkorb verschieben',
      },
      moving: 'Wird entfernt',
      removed: (n) => plural(n, '1 Element entfernt.', `${n} Elemente entfernt.`),
      failed: (names) =>
        `${list(names)} ${verb(names, 'konnte', 'konnten')} nicht entfernt werden. Alle Programme schließen, die darauf zugreifen, und erneut versuchen.`,
    },
    reinstall: {
      name: 'Saubere Neuinstallation',
      about:
        'Für eine Installation, die „Prüfen und reparieren“ nicht reparieren kann. Der Spielordner wird beiseitegelegt, das Pack wird neu installiert, und Welten, Screenshots, Einstellungen und Tasten werden wiederhergestellt.',
      notInstalled: 'Das Pack ist nicht installiert.',
      sharedFolder:
        'Der Spielordner enthält auch die eigenen Dateien von Minecraft und kann nicht beiseitegelegt werden. „Prüfen und reparieren“ auf der Seite Hilfe repariert die Dateien des Packs.',
      start: 'Neu installieren',
      question:
        'CosmioCraft komplett neu installieren? Alle Mods werden erneut heruntergeladen; das dauert einige Minuten. Vorher Minecraft und den Launcher schließen.',
      confirm: 'Neu installieren',
      cancel: 'Abbrechen',
      stop: 'Stoppen',
      done: (version) =>
        `CosmioCraft ${version} ist neu installiert; Welten, Screenshots, Einstellungen und Tasten sind wiederhergestellt.`,
      checkFirst:
        'Der bisherige Spielordner bleibt erhalten. Ihn erst entfernen, nachdem das Spiel einmal gestartet und die Welten geprüft wurden.',
      oldFolders: (n) =>
        plural(
          n,
          'Ein bisheriger Spielordner aus einer sauberen Neuinstallation ist noch vorhanden:',
          `${n} bisherige Spielordner aus sauberen Neuinstallationen sind noch vorhanden:`,
        ),
      show: 'Im Ordner anzeigen',
      remove: {
        windows: 'In den Papierkorb verschieben',
        mac: 'In den Papierkorb verschieben',
        linux: 'In den Papierkorb verschieben',
      },
      removing: 'Wird verschoben',
    },
    uninstall: {
      name: 'CosmioCraft deinstallieren',
      about:
        'Entfernt das Pack von diesem Computer: seine Mods und seine Installation im Launcher. Minecraft, andere Installationen und NeoForge bleiben erhalten.',
      notInstalled: 'Das Pack ist nicht installiert.',
      start: 'Deinstallieren',
      question:
        'CosmioCraft deinstallieren? Die Welten bleiben im Spielordner, sofern sie nicht manuell gelöscht werden.',
      setAside: {
        windows: (count) =>
          count === 1
            ? 'Der bei einer sauberen Neuinstallation beiseitegelegte Ordner wird ebenfalls in den Papierkorb verschoben.'
            : `Die ${String(count)} bei sauberen Neuinstallationen beiseitegelegten Ordner werden ebenfalls in den Papierkorb verschoben.`,
        mac: (count) =>
          count === 1
            ? 'Der bei einer sauberen Neuinstallation beiseitegelegte Ordner wird ebenfalls in den Papierkorb verschoben.'
            : `Die ${String(count)} bei sauberen Neuinstallationen beiseitegelegten Ordner werden ebenfalls in den Papierkorb verschoben.`,
        linux: (count) =>
          count === 1
            ? 'Der bei einer sauberen Neuinstallation beiseitegelegte Ordner wird ebenfalls in den Papierkorb verschoben.'
            : `Die ${String(count)} bei sauberen Neuinstallationen beiseitegelegten Ordner werden ebenfalls in den Papierkorb verschoben.`,
      },
      folderToo: {
        windows:
          'Auch den gesamten Spielordner in den Papierkorb verschieben. Welten, Screenshots und Einstellungen werden vorher in den Ordner „Dokumente“ verschoben.',
        mac: 'Auch den gesamten Spielordner in den Papierkorb verschieben. Welten, Screenshots und Einstellungen werden vorher in den Ordner „Dokumente“ verschoben.',
        linux:
          'Auch den gesamten Spielordner in den Papierkorb verschieben. Welten, Screenshots und Einstellungen werden vorher in den Ordner „Dokumente“ verschoben.',
      },
      confirm: 'Deinstallieren',
      cancel: 'Abbrechen',
      working: 'Wird deinstalliert',
      done: 'CosmioCraft ist deinstalliert.',
      worldsStay: 'Die Welten bleiben im Spielordner.',
      keptIn: (path) => `Welten, Screenshots und Einstellungen wurden nach ${path} verschoben.`,
      folderLeft: (path) =>
        `Der Spielordner konnte nicht entfernt werden und befindet sich weiterhin in ${path}.`,
      modsLeft: (path) =>
        `Die Mods des Packs konnten nicht entfernt werden; sie befinden sich weiterhin in ${path}.`,
      setAsideLeft: (paths) =>
        `Ein bei einer sauberen Neuinstallation beiseitegelegter Ordner konnte nicht entfernt werden und ist weiterhin vorhanden: ${paths.join(', ')}.`,
    },
    appData: {
      name: 'App-Daten',
      about:
        'Einstellungen, Downloads, Leistungsmessungen und das Protokoll, die nach dem Löschen der App bleiben. Das installierte Pack und die Welten sind nicht betroffen.',
      start: 'Löschen',
      question: 'Die Daten der App löschen? Die App wird geschlossen.',
      confirm: 'Löschen und schließen',
      cancel: 'Abbrechen',
      working: 'Wird geschlossen',
    },
  },

  help: {
    title: 'Hilfe',
    loading: 'Letzte Spielsitzung wird gelesen',
    failed: 'Die letzte Spielsitzung konnte nicht gelesen werden.',
    tryAgain: 'Wiederholen',
    notInstalled:
      'Nach der Installation des Packs zeigt diese Seite die Ursache jedes Spielabsturzes.',
    neverPlayed:
      'Das Spiel wurde noch nicht mit dem Pack gestartet. Diese Seite zeigt die Ursache jedes Absturzes.',
    normal: 'Die letzte Spielsitzung wurde normal beendet.',
    running: 'Das Spiel läuft offenbar gerade.',
    unfinished:
      'Die letzte Spielsitzung endete, ohne dass das Spiel geschlossen wurde: Es hat sich aufgehängt und wurde beendet, oder der Computer wurde ausgeschaltet.',
    crashed: 'Die letzte Spielsitzung ist abgestürzt',
    stoppedAt: (place) => `Das Spiel endete ${place}.`,
    today: (time) => `Heute um ${time}`,
    yesterday: (time) => `Gestern um ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft hatte zu wenig Arbeitsspeicher: Das Pack benötigt mehr als die zugewiesenen ${gb} GB.`,
      outOfMemoryUnknown:
        'Minecraft hatte zu wenig Arbeitsspeicher: Das Pack benötigt mehr als zugewiesen.',
      computerOutOfMemory:
        'Dem Computer ist während des Spiels der Arbeitsspeicher ausgegangen. Vor dem Spielen andere Programme schließen, zum Beispiel Webbrowser.',
      modMissing: (names) =>
        `Mods fehlen oder haben eine Version, die ein anderer Mod ablehnt: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge konnte die Mods nicht laden.'
          : `NeoForge konnte ${list(names)} nicht laden.`,
      modFilesHint:
        'Typische Ursachen: eine beschädigte Datei oder ein manuell hinzugefügter Mod, der nicht zu den Versionen des Packs passt.',
      wrongJava: (found, needed) =>
        `Das Spiel wurde mit Java ${found} gestartet; das Pack benötigt Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Das Spiel wurde mit einer inkompatiblen Java-Version gestartet. Das Pack benötigt Java ${needed}.`,
      graphicsDriver: 'Das Spiel ist im Grafiktreiber abgestürzt.',
      graphicsDriverNamed: (driver) => `Das Spiel ist im Grafiktreiber abgestürzt (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'Bei einem Mod ist ein Fehler aufgetreten.'
          : `Das Spiel ist in ${list(names)} abgestürzt.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Ein Mod konnte den Spielcode nicht ändern. Das tritt auf, wenn ein Mod nicht zu den Versionen des Packs passt.'
          : `${list(names)} ${verb(names, 'konnte', 'konnten')} den Spielcode nicht ändern. Das tritt auf, wenn ein Mod nicht zu den Versionen des Packs passt.`,
      unknown: 'Das Spiellog nennt keine Ursache.',
    },
    javaFix: {
      official:
        'Im Minecraft Launcher die Installation CosmioCraft bearbeiten, „Weitere Optionen“ öffnen und das Feld für die ausführbare Java-Datei leeren, damit der Launcher sein mitgeliefertes Java verwendet.',
      sklauncher:
        'In SKlauncher die Einstellungen des Profils CosmioCraft öffnen und Java auf automatisch stellen.',
      other: 'Den Launcher so einstellen, dass er für die CosmioCraft-Instanz Java 21 verwendet.',
    },
    driverFix: {
      nvidia: 'Den neuesten Treiber von NVIDIA installieren und dann den Computer neu starten.',
      amd: 'Den neuesten Treiber von AMD installieren und dann den Computer neu starten.',
      intel: 'Den neuesten Treiber von Intel installieren und dann den Computer neu starten.',
      apple: 'Das neueste macOS-Update in den Systemeinstellungen installieren.',
    },
    driverFixUnknown:
      'Den neuesten Grafiktreiber von der Website des Herstellers installieren und dann den Computer neu starten.',
    driverPage: {
      nvidia: 'Treiberseite von NVIDIA',
      amd: 'Treiberseite von AMD',
      intel: 'Treiberseite von Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Dieser Computer hat ${computerGb} GB; das Spiel kann ${gb} GB verwenden.`,
    memoryRaised: (gb) => `Das Spiel hat jetzt ${gb} GB, mehr als zum Zeitpunkt des Absturzes.`,
    memoryAtMost:
      'Das Spiel hatte bereits das Maximum, das dieser Computer erübrigen kann. Vor dem Spielen andere Programme schließen oder eine niedrigere Grafikstufe auswählen.',
    memoryInLauncher: (gb) =>
      `In den Launcher-Einstellungen der CosmioCraft-Instanz ${gb} GB zuweisen.`,
    memoryLess: (gb, computerGb) =>
      `Das Spiel ist außerdem so eingestellt, dass es ${gb} GB der ${computerGb} GB dieses Computers verwendet.`,
    giveMemory: (gb) => `Dem Spiel ${gb} GB zuweisen`,
    memoryDone: (gb) => `Gespeichert. Das Spiel verwendet ab dem nächsten Start ${gb} GB.`,
    sendReport:
      'Falls das Problem erneut auftritt, unten einen Fehlerbericht erstellen und an den Serverbetreiber senden.',
    showDetails: 'Auszug aus dem Spiellog anzeigen',
    hideDetails: 'Auszug aus dem Spiellog ausblenden',
    from: (file) => `Aus ${file}`,
    tools: 'Werkzeuge',
    repairHint:
      '„Prüfen und reparieren“ unten stellt jede fehlende oder beschädigte Pack-Datei wieder her.',
    rule: {
      jars: 'Dateien',
      moveJars: (n) =>
        plural(
          n,
          'In einen Sicherungsordner verschieben',
          `${n} Dateien in einen Sicherungsordner verschieben`,
        ),
      shadersOff: 'Shader ausschalten',
      shadersAreOff: 'Die Shader sind ausgeschaltet.',
      moved: (n, folder) =>
        plural(
          n,
          `1 Datei nach backups/${folder} im Spielordner verschoben.`,
          `${n} Dateien nach backups/${folder} im Spielordner verschoben.`,
        ),
      restored: 'Die Dateien des Packs sind wiederhergestellt.',
      undo: 'Rückgängig machen',
      undone: 'Die Änderung ist rückgängig gemacht.',
    },
    upload: {
      heading: 'Log hochladen',
      about:
        'Bereinigt das Spiellog und zeigt es an, bevor etwas hochgeladen wird. Spielernamen, der Benutzerordner, Adressen, Tokens und Sitzungs-IDs werden entfernt.',
      prepare: 'Log bereinigen',
      cleaning: 'Log wird bereinigt',
      none: 'Noch kein Spiellog: Das Spiel wurde noch nicht mit dem Pack gestartet.',
      notice:
        'Das Hochladen legt diesen Text auf mclo.gs ab, einem externen Dienst, und erstellt einen Link, mit dem jeder, der ihn hat, den Text öffnen kann.',
      preview: (file) => `Bereinigt: ${file}`,
      lines: (n) => plural(n, '1 Zeile.', `${n} Zeilen.`),
      linesCut: (n) =>
        `${n} Zeilen. Das Log ist länger, als mclo.gs speichert; sein Anfang und sein Ende sind enthalten.`,
      send: 'Auf mclo.gs hochladen',
      sending: 'Wird hochgeladen',
      cancel: 'Abbrechen',
      sent: 'Log hochgeladen.',
      sentNote: 'Der Link öffnet das Log auf mclo.gs. Jeder mit dem Link kann es lesen.',
    },
    startTime: {
      last: (seconds, version) => `Letzter Start: ${seconds} s (Version ${version}).`,
      lastNoVersion: (seconds) => `Letzter Start: ${seconds} s.`,
      previous: (seconds, version) => `Version ${version}: ${seconds} s.`,
      none: 'Startdauer: nicht in den Spiellogs.',
    },
    repair: {
      heading: 'Prüfen und reparieren',
      about:
        'Prüft jede Pack-Datei und die Installation im Launcher und stellt alles wieder her, was fehlt oder beschädigt ist.',
      check: 'Dateien prüfen',
      checking: 'Dateien werden geprüft',
      restore: 'Pack-Dateien wiederherstellen',
      restoreNote:
        'Fehlende und geänderte Dateien werden neu heruntergeladen. Mods, die nicht zum Pack gehören, kommen in einen Sicherungsordner im Spielordner.',
      neoForgeElsewhere:
        'NeoForge wird in den Einstellungen der Instanz im Launcher gewählt: dort die Version einstellen, die das Pack braucht.',
    },
    report: {
      heading: 'Fehlerbericht',
      about:
        'Eine einzelne Datei mit Logs, Absturzberichten und Pack-Details für den Serverbetreiber. Anmeldetokens, Benutzernamen und Ordnernamen werden entfernt.',
      make: 'Bericht erstellen',
      making: 'Bericht wird erstellt',
      saved: {
        desktop: 'Auf dem Desktop gespeichert:',
        downloads: 'Im Ordner „Downloads“ gespeichert:',
      },
      show: 'Im Ordner anzeigen',
    },
    common: {
      heading: 'Häufige Probleme',
      wontStart: {
        question: 'Das Spiel startet nicht',
        answer:
          'Ein Absturz beim Laden wird auf dieser Seite erklärt, sobald er auftritt. Ohne Erklärung oben „Prüfen und reparieren“ verwenden, um fehlende oder beschädigte Pack-Dateien wiederherzustellen. Besteht das Problem weiter, einen Fehlerbericht erstellen und an den Serverbetreiber senden.',
      },
      cantJoin: {
        question: 'Keine Verbindung zum Server',
        answer: [
          'Die ',
          { page: 'home', text: 'Startseite' },
          ' zeigt den Serverstatus und ob ein neueres Pack verfügbar ist. Eine Meldung im Spiel über abweichende Mods oder Versionen weist auf ein veraltetes Pack hin. Ein Server, der nicht antwortet, startet möglicherweise gerade neu.',
        ],
      },
      slow: {
        question: 'Niedrige Bildrate oder Ruckeln',
        answer: (gb) => [
          'Eine Messung auf der Seite ',
          { page: 'performance', text: 'Leistung' },
          ' nennt die Komponente, die die Bildrate begrenzt. Unter ',
          { page: 'extras', text: 'Extras & Grafik' },
          ` Niedrig oder Mittel auswählen. Hat das Spiel weniger als ${gb} GB Arbeitsspeicher, diesen unter `,
          { page: 'settings', text: 'Einstellungen' },
          ' erhöhen.',
        ],
      },
      crosshair: {
        question: 'Symbol neben dem Fadenkreuz',
        answer: (key) =>
          `Die Rotationssperre von Quark ist aktiv: Jeder platzierte Block zeigt in dieselbe Richtung. ${key} schaltet sie ein und aus.`,
        noKey: [
          'Die Rotationssperre von Quark ist aktiv: Jeder platzierte Block zeigt in dieselbe Richtung. Ihr ist keine Taste zugewiesen. Unter ',
          { page: 'controls', text: 'Steuerung' },
          ' dafür den Standard des Packs verwenden und dann diese Taste drücken.',
        ],
      },
      looks: {
        question: 'Das Spiel sieht anders aus',
        answer: (key) =>
          `${key} schaltet die Shader von Iris ein und aus. Erneut ${key} drücken, um zurückzuschalten.`,
      },
    },
  },

  guide: {
    cached: (version) => `CosmioCraft ${version}, wie die App es zuletzt heruntergeladen hat.`,
    title: 'Pack-Übersicht',
    loading: 'Pack-Daten werden gelesen',
    offline:
      'Die Pack-Daten konnten nicht von GitHub heruntergeladen werden. Internetverbindung prüfen und erneut versuchen.',
    tryAgain: 'Wiederholen',
    installed: (version) => `CosmioCraft ${version}, die installierte Version.`,
    latest: (version) =>
      `CosmioCraft ${version}, das neueste Release. Das Pack ist noch nicht installiert.`,
    view: 'Ansicht',
    views: { mods: 'Mods', chapters: 'Quest-Kapitel' },
    mods: 'Mods',
    modCount: (n) => plural(n, '1 Mod', `${n} Mods`),
    libraries: 'Bibliotheken',
    find: 'Mod suchen',
    // The mods' descriptions are in English, so the example is an English word.
    findHint: 'Name oder was er hinzufügt, z. B. backpack',
    noMatch: (words) => `Kein Mod passt zu „${words}“.`,
    newIn: (version) => `Neu in ${version}`,
    otherMods: 'Weitere Mods',
    optional: 'Optional: wird auf der Seite Extras & Grafik ein- und ausgeschaltet.',
    library: 'Bibliothek: Andere Mods benötigen sie; sie fügt selbst nichts hinzu.',
    shaderPack: 'Shaderpaket: wird im Spiel im Shaderpaket-Menü von Iris ausgewählt.',
    gunPack: 'Waffenpaket für Timeless and Classics Zero, auf dem Server und in jedem Spiel.',
    comesWith: (names) => `Wird mit ${list(names)} installiert, auf der Seite Extras & Grafik.`,
    page: 'Mod-Seite',
    chapters: 'Quest-Kapitel',
    chapterCount: (chapters, quests) =>
      `${plural(chapters, '1 Kapitel', `${chapters} Kapitel`)}, ${plural(quests, '1 Quest', `${quests} Quests`)}`,
    questCount: (n) => plural(n, '1 Quest', `${n} Quests`),
    bookNote: [
      'Das Questbuch wird im Spiel mit seiner Taste geöffnet; sie steht unter ',
      { page: 'controls', text: 'Steuerung' },
      '. Der Server speichert den Quest-Fortschritt.',
    ],
    noBook: 'Diese Pack-Version hat kein Questbuch.',
    ungrouped: 'Kapitel',
    neededBy: (names) => `Benötigt von ${names.join(', ')}.`,
    findQuest: 'Quest suchen',
    findQuestHint: 'Titel oder Aufgabe, z. B. Moon',
    questMatches: (n) => plural(n, '1 Quest passt', `${n} Quests passen`),
    noQuestMatch: (words) => `Keine Quest passt zu „${words}“.`,
    questOptional: 'Optional',
    questRepeatable: 'Wiederholbar',
    questTasks: 'Aufgaben',
    questAfter: (titles) => `Setzt voraus: ${titles.map((title) => `„${title}“`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `${what} × ${count} besorgen` : `${what} besorgen`),
      kill: (what, count) => (count > 1 ? `${what} × ${count} besiegen` : `${what} besiegen`),
      advancement: (what) => `Fortschritt: ${what}`,
      structure: (what) => `Finden: ${what}`,
      biome: (what) => `Biom besuchen: ${what}`,
      dimension: (what) => `Reisen nach: ${what}`,
      stat: (what, count) => `Statistik ${what}: ${count}`,
      checkmark: (what) => `Im Buch abhaken: ${what}`,
      tick: 'Im Buch abhaken',
      other: 'Eine Aufgabe, die der Guide nicht beschreibt',
    },
  },

  screenshots: {
    title: 'Screenshots',
    loading: 'Screenshots werden gelesen',
    failed: 'Die Screenshots konnten nicht gelesen werden.',
    tryAgain: 'Wiederholen',
    notInstalled:
      'Zuerst das Pack auf der Startseite installieren. Danach werden hier die Screenshots des Spiels aufgeführt.',
    count: (n) => plural(n, '1 Bild', `${n} Bilder`),
    openFolder: 'Ordner öffnen',
    empty: 'Noch keine Screenshots. F2 nimmt im Spiel einen auf.',
    emptyKey: (key) => `Noch keine Screenshots. ${key} nimmt im Spiel einen auf.`,
    picture: (when) => `Screenshot vom ${when}`,
    position: (n, total) => `${n} von ${total}`,
    previous: 'Vorheriges',
    next: 'Nächstes',
    all: 'Alle Screenshots',
    copy: 'Bild kopieren',
    copied: 'In die Zwischenablage kopiert.',
    open: 'Öffnen',
    show: 'Im Ordner anzeigen',
    trash: {
      windows: 'In den Papierkorb verschieben',
      mac: 'In den Papierkorb verschieben',
      linux: 'In den Papierkorb verschieben',
    },
    trashed: {
      windows: 'In den Papierkorb verschoben.',
      mac: 'In den Papierkorb verschoben.',
      linux: 'In den Papierkorb verschoben.',
    },
    unreadable: 'Dieses Bild konnte nicht gelesen werden.',
    megabytes: (amount) => `${amount} MB`,
    kilobytes: (amount) => `${amount} KB`,
    keys: 'Die Pfeiltasten wechseln zum vorherigen und nächsten Bild; Esc kehrt zu allen Bildern zurück.',
  },

  performance: {
    title: 'Leistung',
    loading: 'Spielstatus wird gelesen',
    failed: 'Die Leistungsmessung konnte nicht gelesen werden.',
    tryAgain: 'Wiederholen',
    notInstalled:
      'Zuerst das Pack auf der Startseite installieren. Eine Leistungsmessung zeichnet das Spiel auf, während es läuft.',
    lead: 'Eine Leistungsmessung zeichnet Prozessor, Grafikkarte und Arbeitsspeicher auf, während wie gewohnt gespielt wird, und nennt dann, was die Bildrate begrenzt und welche Änderung hilft.',
    kind: 'Art',
    kinds: {
      play: 'Normales Spiel',
      fixed: 'Fester Test',
    },
    fixedLead:
      'Der feste Test dauert eine Minute im Spiel. Die Ansicht dreht sich ohne maximale Bildrate und ohne VSync um den Spieler, sodass sich Ergebnisse vom selben Ort vergleichen lassen, etwa vor und nach einer Änderung der Einstellungen.',
    fixedRunning:
      'Das Spiel läuft. Der feste Test beginnt, sobald das Spielfenster im Vordergrund ist und kein Menü geöffnet ist. Bewegung, Schaden oder ein geöffnetes Menü bricht ihn ab.',
    fixedWaiting:
      'Warten auf das Spielfenster. Der Test beginnt, sobald es im Vordergrund ist und kein Menü geöffnet ist.',
    fixedNote:
      'Bewegung, Schaden oder ein geöffnetes Menü im Spiel bricht den Test ohne Ergebnis ab.',
    length: 'Dauer',
    minutes: (n) => plural(n, '1 Minute', `${n} Minuten`),
    gameRunning:
      'Das Spiel läuft. Während der Messung wie gewohnt an einem belebten Ort spielen, etwa in einer Basis, einem Dorf oder einem Kampf. Die App kann im Hintergrund bleiben.',
    gameClosed: 'Zuerst das Spiel starten: Die Messung zeichnet es auf, während es läuft.',
    gameUnknown:
      'Die App kann nicht feststellen, ob das Spiel läuft. Falls nicht, zuerst das Spiel starten.',
    start: 'Messung starten',
    starting: 'Wird gestartet',
    problems: {
      'game-not-running':
        'Das Spiel läuft nicht mit dem Pack. Zuerst das Spiel starten, dann die Messung.',
      'cant-measure':
        'Dieser Computer hat nicht gemeldet, wie das Spiel läuft, daher konnte die Messung nichts aufzeichnen. Das Log der App enthält die Details.',
      'not-installed': 'Das Pack ist in diesem Spielordner nicht installiert.',
      busy: 'Eine Messung läuft bereits.',
      'too-short':
        'Die Messung endete, bevor eine halbe Minute an Messwerten vorlag, und hat daher kein Ergebnis.',
      'test-needs-mod':
        'Das laufende Spiel hat den festen Test nicht. Er ist in der neuesten Version des CosmioCraft-Mods enthalten: das Pack aktualisieren und das Spiel neu starten.',
      'test-stopped':
        'Der feste Test hat kein Ergebnis: Das Spielfenster war nicht im Vordergrund, ein Menü wurde geöffnet oder der Spieler hat sich bewegt oder Schaden genommen.',
    },
    recording: 'Wird aufgezeichnet',
    elapsed: (done, total) => `${done} von ${total}`,
    recordingNote:
      'Das Ergebnis erscheint am Ende der Messung. Wird das Spiel geschlossen, endet sie vorzeitig mit dem bis dahin Aufgezeichneten.',
    now: 'Aktuell',
    stop: 'Messung stoppen',
    stopping: 'Wird gestoppt',
    thread: 'Prozessor (der am stärksten ausgelastete Thread des Spiels)',
    graphics: 'Grafikkarte',
    gameMemory: 'Vom Spiel belegter Arbeitsspeicher',
    renderThread: 'Prozessor (der Render-Thread des Spiels)',
    javaHeap: 'Vom Spiel belegter Arbeitsspeicher (Java-Heap)',
    frameRate: 'Bildrate',
    fps: (fps) => `${fps} FPS`,
    fpsRange: (average, lowest) => `Durchschnitt ${average}, Minimum ${lowest}`,
    computerMemory: 'Belegter Arbeitsspeicher des Computers',
    notRead: 'Von diesem Computer nicht gemeldet',
    readFailed: 'Konnte nicht gelesen werden',
    graphicsEstimated: 'Grafikkarte (aus den Bildern des Spiels geschätzt)',
    diskReads: 'Von der Festplatte zurückgelesener Arbeitsspeicher',
    mbPerSecond: (mb) => `${mb} MB/s`,
    clock: 'Prozessortakt (Anteil des Nenntakts)',
    waiting: 'Erster Messwert in Kürze',
    gb: (amount) => `${amount} GB`,
    gbOf: (used, total) => `${used} von ${total} GB`,
    limits: {
      processor: 'Der Prozessor begrenzt die Bildrate',
      graphics: 'Die Grafikkarte begrenzt die Bildrate',
      'processor-or-graphics': 'Der Prozessor oder die Grafikkarte begrenzt die Bildrate',
      'computer-memory': 'Dem Computer wird der Arbeitsspeicher knapp',
      freezes: 'Das Spiel blieb stehen',
      'frame-limit': 'Das Spiel erreicht die höchste Bildrate, die seine Einstellungen zulassen',
      none: 'Keine Komponente lief an ihrer Grenze',
    },
    why: {
      processor: (share) =>
        `Während ${share} der Messdauer hat der am stärksten ausgelastete Thread des Spiels einen Prozessorkern voll ausgelastet: Das Spiel hat auf den Prozessor gewartet.`,
      graphicsAverage: (average) =>
        `Die Grafikkarte war im Durchschnitt zu ${average} ausgelastet.`,
      graphics: (share) =>
        `Während ${share} der Messdauer war die Grafikkarte zu 90\u00a0% oder mehr ausgelastet: Das Spiel hat auf sie gewartet.`,
      threadAverage: (average) =>
        `Der am stärksten ausgelastete Thread des Spiels hat einen Prozessorkern im Durchschnitt zu ${average} ausgelastet.`,
      processorOrGraphics: (share) =>
        `Während ${share} der Messdauer hat der am stärksten ausgelastete Thread des Spiels einen Prozessorkern voll ausgelastet. Dieser Computer meldet nicht, wie stark seine Grafikkarte ausgelastet ist, und aus Sicht des Prozessors sieht eine ausgelastete Grafikkarte genauso aus.`,
      memory: (share) =>
        `Während ${share} der Messdauer hatte der Computer kaum noch freien Arbeitsspeicher. Er lagert dann Arbeitsspeicher auf die Festplatte aus, wodurch das Spiel ruckelt.`,
      none: 'Keine Komponente blieb lange an ihrer Grenze. Die Bildrate wurde durch die maximale Bildrate oder VSync in den Grafikeinstellungen bestimmt, oder der Computer hatte Leistung übrig.',
      noneMeasured:
        'Keine Komponente blieb lange an ihrer Grenze, und es wurde kein langes Standbild aufgezeichnet.',
      frameLimit: (share, fps) =>
        `Während ${share} der Messdauer lief das Spiel mit den ${fps} FPS, die in den Grafikeinstellungen als maximale Bildrate festgelegt sind.`,
      vsync: (share, fps) =>
        `Während ${share} der Messdauer lief das Spiel mit den ${fps} FPS des Bildschirms: VSync in den Grafikeinstellungen lässt nicht mehr zu.`,
      freezes: (count, total, longest) =>
        plural(
          count,
          `Das Bild stand einmal still, für ${longest} s.`,
          `Das Bild stand ${count}-mal still, insgesamt ${total} s, am längsten ${longest} s.`,
        ),
      slowest: (low, ms) =>
        `Das langsamste 1\u00a0% der Bilder lief mit ${low} FPS; das langsamste Bild dauerte ${ms} ms.`,
      fixedTest: (average, low) =>
        `Der feste Test erreichte im Durchschnitt ${average} FPS; das langsamste 1\u00a0% der Bilder lief mit ${low} FPS.`,
      fixedBefore: (average, when) =>
        `Der vorherige feste Test vom selben Ort, ${when}, erreichte im Durchschnitt ${average} FPS.`,
      renderProcessor: (share) =>
        `Während ${share} der Messdauer hat der Render-Thread des Spiels einen Prozessorkern voll ausgelastet: Das Spiel hat auf den Prozessor gewartet.`,
      renderThreadAverage: (average) =>
        `Der Render-Thread des Spiels hat einen Prozessorkern im Durchschnitt zu ${average} ausgelastet.`,
      renderProcessorOrGraphics: (share) =>
        `Während ${share} der Messdauer hat der Render-Thread des Spiels einen Prozessorkern voll ausgelastet. Dieser Computer meldet nicht, wie stark seine Grafikkarte ausgelastet ist, und aus Sicht des Prozessors sieht eine ausgelastete Grafikkarte genauso aus.`,
      frameRate: (average, lowest) =>
        `Die Bildrate lag im Durchschnitt bei ${average} FPS; die langsamsten 2 Sekunden liefen mit ${lowest} FPS.`,
    },
    freezeCauses: {
      memory: 'Arbeitsspeicher des Computers voll',
      paused: 'Computer im Energiesparmodus oder angehalten',
      'garbage-collection': 'Speicherbereinigung von Java',
      window: 'Fenstersystem',
      'graphics-driver': 'Grafiktreiber',
      waiting: 'Warten auf eine andere Aufgabe',
      loading: 'Laden der Welt',
      game: 'Code des Spiels',
    },
    freezeWhy: {
      memory:
        'Der Computer hatte fast keinen freien Arbeitsspeicher und lagerte ihn auf die Festplatte aus. Werden andere Programme geschlossen, bleibt mehr für das Spiel.',
      paused:
        'Der ganze Computer stand still, wie beim Wechsel in den Energiesparmodus. Wann das geschieht, legen die Energieeinstellungen des Systems fest.',
      'garbage-collection':
        'Der größte Teil dieser Zeit entfiel auf das Aufräumen des Spielspeichers durch Java.',
      window:
        'Den größten Teil dieser Zeit wartete das Spiel auf das Fenstersystem, etwa wenn ein Fenster verschoben wird oder sich ein Bildschirm ändert.',
      'graphics-driver':
        'Den größten Teil dieser Zeit wartete das Spiel auf den Grafiktreiber. Ein neuerer Treiber vom Hersteller der Grafikkarte kann helfen.',
      waiting:
        'Den größten Teil dieser Zeit wartete das Spiel auf eine andere seiner eigenen Aufgaben.',
      loading: 'Den größten Teil dieser Zeit lud das Spiel die Welt.',
      game: 'Den größten Teil dieser Zeit war das Spiel mit seinem eigenen Code beschäftigt.',
    },
    freezeMod: (mod) => `Damit höchstwahrscheinlich beschäftigter Mod: ${mod}.`,
    freezes: 'Standbilder',
    freezesTotal: (count, seconds) =>
      plural(count, `1, ${seconds} s`, `${count}, insgesamt ${seconds} s`),
    noFreezes: 'Keine',
    freezeLength: (seconds) => `${seconds} s`,
    found: {
      title: 'Außerdem festgestellt',
      freezes: (count, total, cause) =>
        plural(
          count,
          `1 Standbild von ${total} s, Ursache: ${cause}`,
          `${count} Standbilder, insgesamt ${total} s, Hauptursache: ${cause}`,
        ),
      slow: (seconds) =>
        `${seconds} s deutlich unter der üblichen Bildrate, ohne dass eine Komponente an ihrer Grenze war`,
      slowPart: (seconds, part) =>
        `${seconds} s deutlich unter der üblichen Bildrate, Hauptursache: ${part}`,
      slowParts: {
        processor: 'Prozessor',
        graphics: 'Grafikkarte',
        'computer-memory': 'Arbeitsspeicher des Computers',
        'garbage-collection': 'Speicherbereinigung von Java',
      },
      memoryLeft: (gb) => `Freier Arbeitsspeicher des Computers auf ${gb} GB gesunken`,
      strongerCard: (used, other) =>
        `Das Spiel läuft auf ${used}, nicht auf ${other}. Die Grafikeinstellungen des Systems legen die Karte für jedes Programm fest.`,
      battery: 'Der Computer lief im Akkubetrieb, was Prozessor und Grafikkarte verlangsamt',
      clock: (percent) =>
        `Prozessor unter Last auf ${percent} seines Nenntakts gesunken: Wärme oder ein Energiesparmodus`,
      serverTick: (ms) =>
        `Server-Ticks von durchschnittlich bis zu ${ms} ms: Über 50 ms läuft die Welt selbst langsamer`,
    },
    fixLevel: {
      low: 'Die Grafikstufe Niedrig verkürzt die Sichtweite auf 6 Chunks und schaltet Wolken, Schatten und weiche Beleuchtung aus, sodass pro Bild weniger zu tun ist.',
      medium:
        'Die Grafikstufe Mittel verkürzt die Sichtweite auf 10 Chunks und zeichnet flache Wolken, sodass pro Bild weniger zu tun ist.',
      high: 'Die Grafikstufe Hoch zeichnet pro Bild mehr.',
    },
    fixClose: 'Zuerst das Spiel schließen: Die Änderung wirkt ab dem nächsten Spielstart.',
    alreadyLow:
      'Die Grafikstufe ist bereits Niedrig. Werden andere Programme geschlossen, die Prozessor oder Grafikkarte nutzen, bleibt mehr für das Spiel.',
    shaders: [
      'Sind Shader aktiv, hilft es am meisten, sie im Spiel auszuschalten. Die Taste steht unter ',
      { page: 'controls', text: 'Steuerung' },
      '.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `Das Spiel hat ${gameGb} GB der ${computerGb} GB dieses Computers.`,
    memoryLeaves: (gb) => `Mit ${gb} GB bleibt mehr für das System und andere Programme.`,
    memoryFull: (gameGb) =>
      `Das Spiel hat seine ${gameGb} GB fast vollständig belegt, sodass Java oft aufräumen musste.`,
    memoryMore: (gb) => `${gb} GB passen zu diesem Computer und lassen Java mehr Platz.`,
    closePrograms:
      'Werden andere Programme geschlossen, etwa ein Webbrowser, bleibt mehr Arbeitsspeicher für das Spiel.',
    apply: (level) => `Stufe ${level} übernehmen`,
    giveMemory: (gb) => `Dem Spiel ${gb} GB zuweisen`,
    applied: 'Gespeichert. Wirksam ab dem nächsten Spielstart.',
    newCheck: 'Neue Messung',
    readings: 'Messwerte',
    readingsCount: (minutes, seconds) =>
      plural(seconds, `${minutes}, jede Sekunde`, `${minutes}, alle ${seconds} Sekunden`),
    lengthSeconds: (minutes, seconds) => `${minutes} min ${seconds} s`,
    average: (average, peak) => `Durchschnitt ${average}, Spitze ${peak}`,
    at: (time, value) => `bei ${time}: ${value}`,
    noFigures: 'keine Werte vom Spiel',
    gaps: {
      'not-focused': 'Spiel im Hintergrund',
      'screen-open': 'Menü geöffnet',
      'no-world': 'nicht in einer Welt',
    },
    saveReport: 'Bericht speichern',
    saving: 'Wird gespeichert',
    saved: {
      desktop: 'Auf dem Desktop gespeichert:',
      downloads: 'Im Ordner „Downloads“ gespeichert:',
    },
    showReport: 'Im Ordner anzeigen',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} bis ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `Grafikstufe ${level}`,
    customLevel: 'eigene Grafikeinstellungen',
    memoryOf: (gameGb, computerGb) => `${gameGb} GB von ${computerGb} GB`,
    computerMemoryOnly: (gb) => `${gb} GB Arbeitsspeicher`,
    threads: (n) => plural(n, '1 Prozessor-Thread', `${n} Prozessor-Threads`),
    endedEarly: 'vorzeitig beendet',
    renderDistance: (chunks) => plural(chunks, 'Sichtweite 1 Chunk', `Sichtweite ${chunks} Chunks`),
    cap: {
      limit: (fps) => `maximal ${fps} FPS`,
      vsync: (fps) => `VSync mit ${fps} FPS`,
    },
    noCap: 'keine maximale Bildrate',
    shadersOn: 'Shader aktiv',
    earlier: 'Frühere Messungen',
    show: 'Anzeigen',
    back: 'Zurück',
    view: 'Anzeigen',
    views: { sessions: 'Spielsitzungen', check: 'Leistungsmessung' },
    sessions: {
      failed: 'Die Spielsitzungen konnten nicht gelesen werden.',
      title: 'Letzte Sitzungen',
      note: 'Die Werte zur Bildrate berücksichtigen nur die Zeit in einer Welt, mit dem Spielfenster im Vordergrund und ohne geöffnetes Menü. Der Arbeitsspeicher ist der Java-Heap.',
      empty:
        'Noch keine Spielsitzungen erfasst. Der CosmioCraft-Mod des Packs erfasst jede Sitzung vom Spielstart bis zum Beenden.',
      columns: {
        session: 'Sitzung',
        fps: 'FPS im Durchschnitt',
        low: '1\u00a0% Low FPS',
        slowest: 'Langsamstes Bild',
        freezes: 'Standbilder',
        memory: 'Spitzenwert Arbeitsspeicher',
        join: 'Beitrittsdauer',
        tick: 'Server-Tick',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? 'unter 1 min'
            : `${minutes} min`
          : `${hours} h ${minutes} min`,
      saveNewest: 'Neueste Sitzung speichern',
      running: 'Läuft gerade',
      stopped: (place) => `Beendet ${place}`,
      stoppedUnknown: 'Nicht normal beendet',
      ms: (ms) => `${ms} ms`,
      seconds: (seconds) => `${seconds} s`,
      gbOf: (used, max) => `${used} von ${max} GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds} s)`),
    },
    live: {
      waiting: 'Die Werte des Spiels erscheinen, sobald es fertig geladen ist.',
      withoutMod:
        'Das laufende Spiel sendet keine Werte: Es läuft ohne den CosmioCraft-Mod des Packs.',
      slowest: (fps, ms) => `${fps} FPS, langsamstes Bild ${ms} ms`,
      ago: (time, value) => `vor ${time}: ${value}`,
      noFrames: 'Keine Bilder gezählt',
      gameMemory: 'Arbeitsspeicher des Spiels',
      renderThread: 'Render-Thread',
      ofCore: (percent) => `${percent} eines Kerns`,
      processor: 'Prozessor',
      ofAll: (percent) => `${percent} aller Kerne`,
      serverTick: 'Server-Tick',
      notCounted: {
        'not-focused': 'Bilder werden nicht gezählt, solange das Spielfenster im Hintergrund ist.',
        'screen-open':
          'Bilder werden nicht gezählt, solange ein Menü oder Bildschirm geöffnet ist.',
        'no-world': 'Bilder werden nur in einer Welt gezählt.',
      },
    },
  },

  server: {
    heading: 'Server',
    askAddress: 'Die Serveradresse eingeben. Der Serverbetreiber teilt sie mit.',
    addressLabel: 'Serveradresse',
    save: 'Speichern',
    cancel: 'Abbrechen',
    change: 'Ändern',
    checkAgain: 'Erneut prüfen',
    checking: 'Wird geprüft',
    invalid: 'Keine gültige Serveradresse. Beispiele: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'Die Adresse konnte nicht gespeichert werden. Erneut versuchen.',
    checkFailed: 'Der Serverstatus konnte nicht geprüft werden. Erneut versuchen.',
    online: (n) =>
      n === 0 ? 'Online, keine Spieler' : plural(n, 'Online, 1 Spieler', `Online, ${n} Spieler`),
    morePlayers: (n) => `und ${n} weitere`,
    problem: {
      'not-found': 'Die Adresse führt zu keinem Server. Auf Tippfehler prüfen.',
      'no-answer': 'Keine Antwort. Der Server startet möglicherweise gerade neu.',
      refused: 'Offline. Der Host ist erreichbar, aber der Server läuft nicht.',
      'bad-reply': 'Die Adresse hat geantwortet, aber nicht als Minecraft-Server.',
    },
    maintenance: 'Wartungsarbeiten. Bis zu ihrem Ende ist Beitreten eventuell nicht möglich.',
    restart: (when) => `Geplanter Neustart: ${when}`,
    day: (day) => `Tag ${day} in der Welt`,
    voice: {
      checking: 'Sprachchat: wird geprüft',
      failed: 'Sprachchat: Die Einstellungen konnten nicht gelesen werden.',
      notInstalled: 'Sprachchat: Simple Voice Chat ist nicht installiert.',
      disabled: 'Sprachchat: in seinen Einstellungen ausgeschaltet.',
      connected: 'Sprachchat: in der letzten Spielsitzung verbunden.',
      noAnswer: 'Sprachchat: keine Antwort vom Server in der letzten Spielsitzung.',
      noAnswerHint:
        'Meist bedeutet das, dass der UDP-Sprachport des Servers geschlossen ist. Nur der Serverbetreiber kann ihn öffnen.',
      notTried: 'Sprachchat: keine Verbindung in der letzten Spielsitzung.',
      pushToTalk: (key) => `Sprechtaste: ${key}`,
      noKey: 'Sprechtaste: nicht belegt',
      voiceActivated: 'Sprachaktiviert',
    },
  },
};
