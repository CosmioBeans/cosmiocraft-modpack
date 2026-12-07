// Every text a player sees, in German, as en.ts has them in English.
// Address: du (lowercase), as Minecraft's own German does. Game terms follow Minecraft's de_de.json; UI conventions
// follow Microsoft's German style guide: buttons in the infinitive, German quotes („Spielen“), no "bitte", no exclamation marks.
// Glossary (keep later texts consistent with it):
//   pack: das Pack, des Packs (the modpack; "Pack-Datei"). Short, and what German players say about a modpack.
//   mod: der Mod, die Mods; optional mods: optionale Mods. Masculine throughout ("einen anderen Mod").
//   launcher: der Launcher. Minecraft Launcher's profile: die Installation (its own word); SKlauncher's: das Profil;
//     Prism and others: die Instanz, der Instanzordner.
//   game folder: der Spielordner (friendlier than the launcher's "Spielverzeichnis"). backup: die Sicherung,
//     der Sicherungsordner.
//   world: die Welt. server address: die Serveradresse. screenshots: Screenshots (all three as Minecraft says them).
//   key: die Taste; key layout: die Tastenbelegung (Minecraft's "Key Binds"); a key is "belegt", not set is
//     "Nicht belegt" (Minecraft). Two actions on one key: "doppelt belegt".
//   video settings: die Grafikeinstellungen; view distance: die Sichtweite; leaves: das Laub; crosshair: das
//     Fadenkreuz (all Minecraft).
//   graphics level: die Grafikstufe: Niedrig, Mittel, Hoch.
//   memory: der Arbeitsspeicher, never bare "Speicher", which could mean the disk. disk: die Festplatte.
//   crash: abstürzen, der Absturz; crash report: der Absturzbericht (Minecraft). problem report: der Fehlerbericht.
//   update: aktualisieren (verb and buttons), das Update (noun). GitHub release: das Release.
//   Pages, as the nav names them inside sentences: Startseite, Steuerung, Extras & Grafik, Einstellungen, Hilfe.
//   The repair tool: „Prüfen und reparieren“, quoted when a sentence names it.
//   Recycle Bin and Trash: der Papierkorb (the German name on Windows and macOS). File Explorer: Datei-Explorer.
//   The launcher's Play button: „Spielen“. whoever runs the server: die Person, die den Server betreibt.
//   remove a leftover: entfernen; set a game folder aside: beiseitelegen.
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('de', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);
/** The verb for one name or several: "konnte"/"konnten", "braucht"/"brauchen". */
const verb = (names: string[], one: string, many: string) => (names.length === 1 ? one : many);

// In the accusative, as home.readyLead opens it: "Öffne den Minecraft Launcher".
const launcher: Texts['launcher'] = {
  official: 'den Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'deinen Launcher',
};

export const de: Texts = {
  languageName: 'Deutsch',
  locale: 'de',
  startFailed: 'CosmioCraft konnte nicht starten. Schließe die App und öffne sie neu.',

  nav: {
    label: 'Seiten',
    home: 'Startseite',
    controls: 'Steuerung',
    extras: 'Extras & Grafik',
    settings: 'Einstellungen',
    help: 'Hilfe',
  },

  problems: {
    'game-running':
      'Schließe zuerst Minecraft. Das Spiel speichert beim Schließen seine eigenen Einstellungen und überschreibt damit jede Änderung.',
    'launcher-running':
      'Schließe zuerst den Launcher. Er speichert beim Schließen seine eigenen Einstellungen und überschreibt damit jede Änderung.',
    busy: 'Warte, bis die laufende Installation oder das laufende Update fertig ist.',
    'not-installed': 'Das Pack ist in diesem Spielordner nicht installiert.',
    offline: 'GitHub ist nicht erreichbar. Prüfe die Internetverbindung und versuche es noch mal.',
    damaged: 'Ein Download kam immer wieder beschädigt an. Versuche es später noch mal.',
    'read-only': 'Der Spielordner kann nicht geändert werden. Prüfe, ob er schreibgeschützt ist.',
    'disk-full': 'Die Festplatte ist voll. Mach etwas Platz frei und versuche es noch mal.',
    disk: 'Eine Datei im Spielordner konnte nicht geändert werden. Versuche es noch mal.',
    cancelled: 'Abgebrochen. Es wurde nichts geändert.',
    'no-minecraft-folder':
      'Minecraft wurde auf diesem Computer noch nie gestartet. Öffne den Launcher einmal, melde dich an und versuche es dann noch mal.',
    'launcher-not-set-up':
      'Der Minecraft Launcher ist noch nicht fertig eingerichtet. Öffne ihn einmal, melde dich an, schließe ihn und versuche es dann noch mal.',
    'launcher-file':
      'Die Liste der Installationen im Launcher konnte nicht gelesen oder geändert werden. Schließe den Launcher und versuche es noch mal.',
    'missing-requirement':
      'Ein Extra, das du gewählt hast, braucht ein anderes. Wähle beide oder keins.',
    'not-enough-space':
      'Auf der Festplatte ist nicht genug Platz für das Pack. Mach etwas Platz frei und versuche es noch mal.',
    'java-download':
      'Java 21, das der Installer von NeoForge braucht, konnte nicht heruntergeladen werden. Prüfe die Internetverbindung und versuche es noch mal.',
    neoforge:
      'Der Installer von NeoForge ist fehlgeschlagen. Versuche es noch mal. Wenn es wieder passiert, erstelle unter Hilfe einen Fehlerbericht.',
    'shared-folder':
      'Im Spielordner liegen auch die eigenen Dateien von Minecraft, deshalb kann er nicht beiseitegelegt werden. Nutze stattdessen „Prüfen und reparieren“ unter Hilfe.',
    'reinstall-stuck':
      'Die Neuinstallation ist fehlgeschlagen, und der alte Spielordner konnte nicht an seinen Platz zurück. Es ist nichts verloren: Er steht unten in der Liste.',
    'reinstall-copy-back':
      'Das Pack ist frisch installiert, aber einige deiner Sachen konnten nicht zurückkopiert werden. Sie liegen alle noch im alten Spielordner, der unten steht.',
    unknown:
      'Etwas ist schiefgelaufen. Versuche es noch mal. Wenn es wieder passiert, erstelle unter Hilfe einen Fehlerbericht.',
  },

  sidebar: {
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `App ${version}`,
  },

  appUpdate: {
    ready: (version) => `App ${version} ist bereit.`,
    restart: 'Zum Aktualisieren neu starten',
    out: (version) => `App ${version} ist da.`,
    download: 'Herunterladen',
  },

  launcher,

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
    checking: 'Dein Pack wird geprüft',
    failed: 'Dein Pack konnte nicht geprüft werden',
    failedLead: 'Beim Lesen des Spielordners ist etwas schiefgelaufen.',
    tryAgain: 'Noch mal versuchen',
    title: {
      ready: 'Bereit zum Spielen',
      update: 'Erst aktualisieren',
      'not-installed': 'Noch nicht installiert',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} ist installiert. Starte zum Spielen die CosmioCraft-Instanz in deinem Launcher.`
        : `CosmioCraft ${version} ist installiert. Öffne zum Spielen ${launcher[name ?? 'official']}, wähle CosmioCraft und klicke auf „Spielen“.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} ist da, und du hast ${installed}. Der Server lässt ein älteres Pack vielleicht nicht mehr rein.`,
    notInstalledLead:
      'Das Pack kommt in den Launcher, den du schon benutzt. Das dauert ein paar Minuten, und deine eigenen Welten und Einstellungen bleiben, wie sie sind.',
    setUp: 'Einrichten',
    updateNow: 'Jetzt aktualisieren',
    crashed: 'Dein letztes Spiel ist abgestürzt.',
    seeWhy: 'Lösung ansehen',
    offline: 'GitHub ist nicht erreichbar. Vielleicht gibt es ein neueres Pack.',
    noRelease: 'Auf GitHub gibt es noch kein Release des Packs.',
    whatsNew: (version) => `Neu in ${version}`,
    moreChanges: (n) =>
      plural(
        n,
        '1 weitere Änderung auf der Release-Seite',
        `${n} weitere Änderungen auf der Release-Seite`,
      ),
    allReleases: 'Alle Releases',
  },

  controls: {
    title: 'Steuerung',
    loading: 'Deine Tasten werden gelesen',
    failed: 'Deine Tasten konnten nicht gelesen werden.',
    tryAgain: 'Noch mal versuchen',
    notInstalled:
      'Das Pack bringt seine eigene Tastenbelegung mit. Installiere es zuerst auf der Startseite.',
    noPackData:
      'Die Tastenbelegung des Packs konnte nicht von GitHub geladen werden. Prüfe die Internetverbindung und versuche es noch mal.',
    notPlayed: 'Das Spiel wurde noch nicht mit dem Pack gestartet. Mit diesen Tasten startet es.',
    allPack: 'Alle Tasten sind so belegt wie im Pack.',
    yours: (n) =>
      plural(
        n,
        '1 Taste hast du selbst belegt. Alle anderen sind wie im Pack.',
        `${n} Tasten hast du selbst belegt. Alle anderen sind wie im Pack.`,
      ),
    clashes: (n) => plural(n, '1 Taste ist doppelt belegt.', `${n} Tasten sind doppelt belegt.`),
    reset: 'Alle Tasten auf die Belegung des Packs zurücksetzen',
    resetQuestion:
      'Jede Taste wird wieder so belegt wie im Pack, auch die, die du geändert hast. Eine Kopie deiner alten Einstellungen kommt zu den Sicherungen im Spielordner.',
    resetConfirm: 'Tasten zurücksetzen',
    cancel: 'Abbrechen',
    resetDone: 'Fertig. Ab dem nächsten Spielstart sind alle Tasten wieder so belegt wie im Pack.',
    groups: 'Tastengruppen',
    allGroups: 'Alle Tasten',
    find: 'Taste suchen',
    findHint: 'Ein Name oder eine Taste wie Alt+J',
    count: (n) => plural(n, '1 Taste', `${n} Tasten`),
    // The pack's key names are in English, so the examples stay English too.
    noMatch: (query) =>
      `Keine Taste passt zu „${query}“. Versuche einen Teil eines Namens, etwa „map“ oder „voice“.`,
    notSet: 'Nicht belegt',
    packKey: (name) => `Pack-Taste: ${name}`,
    usePackKey: 'Pack-Taste nutzen',
    sameKeyAs: (labels) => `Gleiche Taste wie ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Es wird geprüft, was zu tun ist',
    steps: {
      'pack-data': 'Pack wird geladen',
      checking: 'Dateien werden geprüft',
      java: 'Java 21 wird heruntergeladen',
      neoforge: 'NeoForge wird installiert',
      mods: 'Mods werden heruntergeladen',
      settings: 'Tasten und Einstellungen werden eingerichtet',
      profile: 'CosmioCraft wird zum Launcher hinzugefügt',
      moving: 'Alte Dateien werden beiseitegelegt',
      removing: 'Dateien werden entfernt',
    },
    filesDone: (done, total) => `${done} von ${total} Dateien`,
    bytesDone: (done, total) => `${mb(done)} von ${mb(total)} MB`,
    stop: 'Stoppen',
    download: (files, bytes) =>
      plural(
        files,
        `1 Datei zum Herunterladen, ${mb(bytes)} MB.`,
        `${files} Dateien zum Herunterladen, ${mb(bytes)} MB.`,
      ),
    nothingToDownload: 'Alle Dateien sind schon da.',
    javaToo:
      'Der Installer von NeoForge braucht Java 21, deshalb wird es auch heruntergeladen, etwa 50 MB.',
    neoForgeToo: 'NeoForge kommt auch in den Launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 alte Pack-Datei kommt in einen Sicherungsordner.',
        `${n} alte Pack-Dateien kommen in einen Sicherungsordner.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'In diesem Ordner liegt schon 1 Mod-Datei. Verschiebe sie zuerst in einen Sicherungsordner, damit das Spiel nur das Pack lädt.',
        `In diesem Ordner liegen schon ${n} Mod-Dateien. Verschiebe sie zuerst in einen Sicherungsordner, damit das Spiel nur das Pack lädt.`,
      ),
    newExtras: 'Das Pack hat neue optionale Mods. Möchtest du welche dazunehmen?',
    extras: 'Optionale Mods',
    needs: (names) => `Braucht ${list(names)}.`,
    noLauncherFolder:
      'Minecraft wurde auf diesem Computer noch nie gestartet. Öffne den Launcher einmal, melde dich an und komm dann zurück.',
    launcherNotSetUp:
      'Der Minecraft Launcher ist noch nicht fertig eingerichtet. Öffne ihn einmal, melde dich an, schließe ihn und komm dann zurück.',
    missing: (names) =>
      `${list(names)} ${verb(names, 'braucht', 'brauchen')} noch einen anderen optionalen Mod. Wähle beide oder keinen.`,
    space: (need, free) =>
      `Das Pack braucht ${mb(need)} MB auf dieser Festplatte, und frei sind ${mb(free)} MB.`,
    start: {
      install: 'Installieren',
      update: 'Aktualisieren',
      repair: 'Reparieren',
    },
    cancel: 'Abbrechen',
    tryAgain: 'Noch mal versuchen',
    installed: (version) => `CosmioCraft ${version} ist installiert.`,
    updated: (version) => `Auf CosmioCraft ${version} aktualisiert.`,
    repaired: (n) =>
      n === 0
        ? 'Alle Pack-Dateien waren schon in Ordnung. Es gab nichts zu reparieren.'
        : plural(
            n,
            '1 fehlende oder beschädigte Datei wurde ersetzt.',
            `${n} fehlende oder beschädigte Dateien wurden ersetzt.`,
          ),
    extrasDone: 'Gespeichert. Die optionalen Mods ändern sich beim nächsten Spielstart.',
    theirs: (n) =>
      plural(n, '1 Mod von dir bleibt, wo er ist.', `${n} Mods von dir bleiben, wo sie sind.`),
  },

  setup: {
    steps: { launcher: 'Dein Launcher', server: 'Der Server', install: 'Installieren' },
    stepsLabel: 'Einrichtung',
    looking: 'Launcher werden gesucht',
    launcherTitle: 'Wo spielst du Minecraft?',
    launcherLead:
      'CosmioCraft bringt das Pack in den Launcher, den du schon benutzt. Dort meldest du dich weiterhin an und klickst auf „Spielen“.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Anderer Launcher',
    },
    foundAt: (folder) => `Gefunden. Spielordner: ${folder}`,
    found: 'Auf diesem Computer gefunden',
    notFound: 'Nicht auf diesem Computer',
    otherDetail:
      'Prism, CurseForge, MultiMC oder ein anderer: Wähle seinen Instanzordner, und CosmioCraft füllt ihn mit dem Pack.',
    noneFound: {
      before:
        'Auf diesem Computer wurde kein Launcher gefunden. Installiere den Minecraft Launcher von ',
      link: 'minecraft.net',
      after: ' und komm dann zurück, oder wähle den Ordner eines anderen Launchers.',
    },
    notThere: (name) =>
      `${name} ist nicht auf diesem Computer. Installiere ihn zuerst oder wähle einen anderen.`,
    ownProfile:
      'Das Pack bekommt ein eigenes Profil oder eine eigene Instanz. Deine anderen Welten, Packs und Einstellungen bleiben, wie sie sind.',
    pickFolder: 'Instanzordner wählen',
    pickAnother: 'Anderen Ordner wählen',
    picked: (folder) => `Das Pack kommt in diesen Ordner: ${folder}`,
    instances: 'Oder nimm eine Instanz, die auf diesem Computer gefunden wurde:',
    folderProblems: {
      'not-found': 'Diesen Ordner gibt es nicht.',
      'not-a-folder': 'Das ist eine Datei, kein Ordner.',
      'not-absolute': 'Das ist kein vollständiger Ordnerpfad.',
      empty: 'Es wurde kein Ordner gewählt.',
    },
    needFolder: 'Wähle zuerst den Instanzordner.',
    continue: 'Weiter',
    back: 'Zurück',
    serverTitle: 'Der Server',
    serverSet: (address) => `Die Startseite zeigt, ob ${address} online ist.`,
    skip: 'Überspringen',
    installTitle: 'Installieren',
    installLead:
      'Wähle optionale Mods, wenn du welche willst, und installiere dann. Das dauert ein paar Minuten.',
    goHome: 'Zur Startseite',
  },

  extras: {
    title: 'Extras & Grafik',
    loading: 'Deine Grafikeinstellungen werden gelesen',
    failed: 'Deine Grafikeinstellungen konnten nicht gelesen werden.',
    tryAgain: 'Noch mal versuchen',
    notInstalled:
      'Installiere zuerst das Pack auf der Startseite. Dann wählst du hier, wie viel das Spiel darstellt.',
    graphics: 'Grafik',
    level: 'Grafikstufe',
    levels: { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' },
    levelNotes: {
      low: 'Für ältere Laptops: kurze Sichtweite, einfaches Laub, keine Wolken und keine Schatten.',
      medium: 'Für die meisten Computer: die volle Sichtweite des Servers bei stabiler Bildrate.',
      high: 'Für Gaming-PCs: große Sichtweite, 3D-Wolken und alle Effekte an.',
    },
    ownMix:
      'Deine Grafikeinstellungen sind deine eigene Mischung. Wenn du eine Stufe wählst, werden Sichtweite, Laub, Partikel, Schatten, Wolken und Beleuchtung ersetzt.',
    suits: (level) =>
      `${level} passt zu diesem Computer. Einzelne Einstellungen kannst du weiterhin in den Grafikeinstellungen des Spiels ändern.`,
    apply: 'Übernehmen',
    undo: 'Rückgängig',
    saving: 'Wird gespeichert',
    saved: 'Gespeichert. Das wirkt ab dem nächsten Spielstart.',
    mods: 'Optionale Mods',
    modsFailed: 'Die optionalen Mods konnten nicht gelesen werden.',
    modsOffline:
      'Die Liste der optionalen Mods konnte nicht von GitHub geladen werden. Prüfe die Internetverbindung.',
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
    noLauncher: 'Noch nicht gewählt. Beim Installieren des Packs wirst du danach gefragt.',
    gameFolder: 'Spielordner',
    noGameFolder: 'Noch keiner. Beim Installieren des Packs wird einer angelegt.',
    openFolder: 'Ordner öffnen',
    opened: {
      windows: 'Im Datei-Explorer geöffnet.',
      mac: 'Im Finder geöffnet.',
      linux: 'Im Dateimanager geöffnet.',
    },
    memory: 'Arbeitsspeicher für das Spiel',
    memoryLoading: 'Launcher wird gelesen',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Passend für dieses Pack auf diesem Computer, der ${computerGb} GB hat.`,
    memoryLow: 'Zu wenig für so viele Mods: Das Spiel kann ruckeln oder abstürzen.',
    memoryHigh: 'Mehr, als das Pack braucht, und für den Rest des Computers bleibt weniger übrig.',
    memoryElsewhere: (gb, computerGb) =>
      `Stell den Arbeitsspeicher in deinem Launcher bei der CosmioCraft-Instanz ein. ${gb} GB passen zu diesem Computer, der ${computerGb} GB hat.`,
    memoryNoProfile:
      'Im Launcher gibt es noch keine CosmioCraft-Installation. Beim Installieren des Packs wird eine angelegt.',
    save: 'Speichern',
    saving: 'Wird gespeichert',
    undo: 'Rückgängig',
    memorySaved: (gb) => `Gespeichert. Ab dem nächsten Start bekommt das Spiel ${gb} GB.`,
    server: 'Server',
    serverAddress: 'Serveradresse',
    noServer:
      'Noch nicht festgelegt. Die Person, die den Server betreibt, kann dir die Adresse sagen.',
    change: 'Ändern',
    app: 'App',
    language: 'Sprache',
    version: 'Version',
    fix: 'Reparieren oder entfernen',
    cleanup: {
      name: 'Alte Dateien aufräumen',
      about:
        'Sucht nach Resten früherer Installationen: heruntergeladene Releases, Hilfsskripte, temporäre Dateien, das alte PowerShell-Menü und zusätzliche Launcher-Installationen.',
      look: 'Dateien suchen',
      looking: 'Wird gesucht',
      nothing: 'Es wurden keine Reste gefunden.',
      found: (n) =>
        plural(
          n,
          'Von früheren Installationen ist 1 Rest übrig.',
          `Von früheren Installationen sind ${n} Reste übrig.`,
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
        'Ein ausgewählter Spielordner wird mit seinen Welten und Screenshots entfernt.',
      move: {
        windows: 'Auswahl in den Papierkorb',
        mac: 'Auswahl in den Papierkorb',
        linux: 'Auswahl in den Papierkorb',
      },
      moving: 'Wird entfernt',
      removed: (n) => plural(n, '1 Element entfernt.', `${n} Elemente entfernt.`),
      failed: (names) =>
        `${list(names)} ${verb(names, 'konnte', 'konnten')} nicht entfernt werden. Schließe alle Programme, die darauf zugreifen, und versuche es noch mal.`,
    },
    reinstall: {
      name: 'Saubere Neuinstallation',
      about:
        'Für eine Installation, die „Prüfen und reparieren“ nicht reparieren kann. Der Spielordner wird beiseitegelegt, das Pack wird frisch installiert, und deine Welten, Screenshots, Einstellungen und Tasten kommen zurück.',
      notInstalled: 'Das Pack ist nicht installiert, also gibt es nichts neu zu installieren.',
      sharedFolder:
        'Im Spielordner liegen auch die eigenen Dateien von Minecraft, deshalb kann er nicht beiseitegelegt werden. „Prüfen und reparieren“ unter Hilfe repariert die Dateien des Packs.',
      start: 'Neu installieren',
      question:
        'CosmioCraft komplett neu installieren? Alle Mods werden noch mal heruntergeladen, das dauert ein paar Minuten. Schließe vorher Minecraft und den Launcher.',
      confirm: 'Neu installieren',
      cancel: 'Abbrechen',
      stop: 'Stoppen',
      done: (version) =>
        `CosmioCraft ${version} ist frisch installiert, und deine Sachen sind wieder da.`,
      checkFirst:
        'Der alte Spielordner bleibt, bis du einmal gespielt und geprüft hast, dass alle deine Welten da sind.',
      oldFolders: (n) =>
        plural(
          n,
          'Ein alter Spielordner von einer sauberen Neuinstallation ist noch da:',
          `${n} alte Spielordner von sauberen Neuinstallationen sind noch da:`,
        ),
      show: 'Im Ordner anzeigen',
      remove: {
        windows: 'In den Papierkorb',
        mac: 'In den Papierkorb',
        linux: 'In den Papierkorb',
      },
      removing: 'Wird verschoben',
    },
    uninstall: {
      name: 'CosmioCraft deinstallieren',
      about:
        'Entfernt das Pack von diesem Computer: seine Mods und seine Installation im Launcher. Minecraft, deine anderen Installationen und NeoForge bleiben.',
      notInstalled: 'Das Pack ist nicht installiert, also gibt es nichts zu deinstallieren.',
      start: 'Deinstallieren',
      question:
        'CosmioCraft deinstallieren? Deine Welten bleiben im Spielordner, außer du löschst sie selbst.',
      folderToo: {
        windows:
          'Auch den ganzen Spielordner in den Papierkorb verschieben. Deine Welten, Screenshots und Einstellungen kommen vorher in den Ordner „Dokumente“.',
        mac: 'Auch den ganzen Spielordner in den Papierkorb verschieben. Deine Welten, Screenshots und Einstellungen kommen vorher in den Ordner „Dokumente“.',
        linux:
          'Auch den ganzen Spielordner in den Papierkorb verschieben. Deine Welten, Screenshots und Einstellungen kommen vorher in den Ordner „Dokumente“.',
      },
      confirm: 'Deinstallieren',
      cancel: 'Abbrechen',
      working: 'Wird deinstalliert',
      done: 'CosmioCraft ist deinstalliert.',
      worldsStay: 'Deine Welten sind noch im Spielordner.',
      keptIn: (path) => `Deine Welten, Screenshots und Einstellungen sind in ${path}.`,
      folderLeft: (path) =>
        `Der Spielordner konnte nicht entfernt werden. Er liegt weiterhin in ${path}.`,
      modsLeft: (path) =>
        `Die Mods des Packs konnten nicht entfernt werden. Sie liegen in ${path}.`,
    },
  },

  help: {
    title: 'Hilfe',
    loading: 'Dein letztes Spiel wird gelesen',
    failed: 'Dein letztes Spiel konnte nicht gelesen werden.',
    tryAgain: 'Noch mal versuchen',
    notInstalled:
      'Sobald das Pack installiert ist, erklärt diese Seite nach einem Absturz sofort, warum das Spiel abgestürzt ist.',
    neverPlayed:
      'Das Spiel wurde noch nicht mit dem Pack gestartet. Wenn es abstürzt, erklärt diese Seite, warum.',
    normal: 'Dein letztes Spiel wurde normal beendet.',
    running: 'Das Spiel scheint gerade zu laufen.',
    unfinished:
      'Dein letztes Spiel wurde nicht richtig beendet: Es hat sich aufgehängt und wurde geschlossen, oder der Computer ist ausgegangen.',
    crashed: 'Dein letztes Spiel ist abgestürzt',
    today: (time) => `Heute um ${time}`,
    yesterday: (time) => `Gestern um ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft hatte zu wenig Arbeitsspeicher: Das Pack braucht mehr als die ${gb} GB, die es hatte.`,
      outOfMemoryUnknown:
        'Minecraft hatte zu wenig Arbeitsspeicher: Das Pack braucht mehr, als es hatte.',
      computerOutOfMemory:
        'Dem Computer ist während des Spiels der Arbeitsspeicher ausgegangen. Schließe vor dem Spielen andere Programme, zum Beispiel den Webbrowser.',
      modMissing: (names) =>
        `Einige Mods fehlen oder haben eine Version, die ein anderer Mod ablehnt: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge konnte die Mods nicht laden.'
          : `NeoForge konnte ${list(names)} nicht laden.`,
      modFilesHint:
        'Das passiert bei einer beschädigten Datei oder bei einem von Hand hinzugefügten Mod, der nicht zu den Versionen des Packs passt.',
      wrongJava: (found, needed) =>
        `Das Spiel wurde mit Java ${found} gestartet, aber das Pack braucht Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Das Spiel wurde mit der falschen Java-Version gestartet. Das Pack braucht Java ${needed}.`,
      graphicsDriver: 'Das Spiel ist im Grafiktreiber abgestürzt.',
      graphicsDriverNamed: (driver) => `Das Spiel ist im Grafiktreiber abgestürzt, in ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'Ein Mod hatte einen Fehler.'
          : `Das Spiel ist in ${list(names)} abgestürzt.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Ein Mod konnte den Code des Spiels nicht ändern. Das passiert, wenn ein Mod nicht zu den Versionen des Packs passt.'
          : `${list(names)} ${verb(names, 'konnte', 'konnten')} den Code des Spiels nicht ändern. Das passiert, wenn ein Mod nicht zu den Versionen des Packs passt.`,
      unknown: 'Was das Spiel geschrieben hat, verrät den Grund nicht.',
    },
    javaFix: {
      official:
        'Bearbeite im Minecraft Launcher die Installation CosmioCraft, öffne „Weitere Optionen“ und leere das Feld für die ausführbare Java-Datei, damit der Launcher sein eigenes Java nimmt.',
      sklauncher:
        'Öffne in SKlauncher die Einstellungen des Profils CosmioCraft und stelle Java wieder auf automatisch.',
      other: 'Stell deinen Launcher so ein, dass er für die CosmioCraft-Instanz Java 21 nimmt.',
    },
    driverFix: {
      nvidia: 'Installiere den neuesten Treiber von NVIDIA und starte dann den Computer neu.',
      amd: 'Installiere den neuesten Treiber von AMD und starte dann den Computer neu.',
      intel: 'Installiere den neuesten Treiber von Intel und starte dann den Computer neu.',
      apple: 'Installiere das neueste macOS-Update in den Systemeinstellungen.',
    },
    driverFixUnknown:
      'Installiere den neuesten Treiber für die Grafikkarte von der Website ihres Herstellers und starte dann den Computer neu.',
    driverPage: {
      nvidia: 'Treiberseite von NVIDIA',
      amd: 'Treiberseite von AMD',
      intel: 'Treiberseite von Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Dieser Computer hat ${computerGb} GB, also kann das Spiel ohne Probleme ${gb} GB bekommen.`,
    memoryRaised: (gb) => `Das Spiel hat jetzt ${gb} GB, mehr als beim Absturz.`,
    memoryAtMost:
      'Es hatte schon so viel, wie dieser Computer übrig hat. Schließe vor dem Spielen andere Programme oder wähle eine niedrigere Grafikstufe.',
    memoryInLauncher: (gb) =>
      `Gib dem Spiel in den Einstellungen deines Launchers bei der CosmioCraft-Instanz ${gb} GB.`,
    memoryLess: (gb, computerGb) =>
      `Außerdem ist das Spiel so eingestellt, dass es ${gb} GB von den ${computerGb} GB dieses Computers nimmt.`,
    giveMemory: (gb) => `Dem Spiel ${gb} GB geben`,
    memoryDone: (gb) => `Fertig. Ab dem nächsten Start bekommt das Spiel ${gb} GB.`,
    sendReport:
      'Wenn es wieder passiert, erstelle unten einen Fehlerbericht und schick ihn an die Person, die den Server betreibt.',
    showDetails: 'Ausgabe des Spiels anzeigen',
    hideDetails: 'Ausgabe des Spiels ausblenden',
    from: (file) => `Aus ${file}`,
    tools: 'Werkzeuge',
    repairHint:
      '„Prüfen und reparieren“ unten ersetzt jede Pack-Datei, die fehlt oder beschädigt ist.',
    repair: {
      heading: 'Prüfen und reparieren',
      about:
        'Prüft jede Pack-Datei und die Installation im Launcher und ersetzt alles, was fehlt oder beschädigt ist.',
      start: 'Prüfen und reparieren',
    },
    report: {
      heading: 'Fehlerbericht',
      about:
        'Eine Datei mit deinen Logs, Absturzberichten und Pack-Details, die du an die Person schickst, die den Server betreibt. Dein Anmeldetoken, dein Benutzername und deine Ordnernamen werden entfernt.',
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
          'Wenn es beim Laden abstürzt, erklärt diese Seite sofort, warum. Wenn hier nichts steht, nutze oben „Prüfen und reparieren“: Es ersetzt jede Pack-Datei, die fehlt oder beschädigt ist. Wenn das nicht hilft, erstelle einen Fehlerbericht und schick ihn an die Person, die den Server betreibt.',
      },
      cantJoin: {
        question: 'Ich komme nicht auf den Server',
        answer: [
          'Die ',
          { page: 'home', text: 'Startseite' },
          ' zeigt, ob der Server online ist und ob es ein neueres Pack gibt. Eine Meldung im Spiel über Mods oder Versionen, die nicht passen, heißt, dass dein Pack veraltet ist. Wenn der Server nicht antwortet, startet er vielleicht gerade neu.',
        ],
      },
      slow: {
        question: 'Es ist langsam oder ruckelt',
        answer: (gb) => [
          'Wähle Niedrig oder Mittel unter ',
          { page: 'extras', text: 'Extras & Grafik' },
          `. Wenn das Spiel weniger als ${gb} GB Arbeitsspeicher hat, gib ihm unter `,
          { page: 'settings', text: 'Einstellungen' },
          ' mehr.',
        ],
      },
      crosshair: {
        question: 'Neben meinem Fadenkreuz klebt ein Symbol',
        answer: (key) =>
          `Das ist die Rotationssperre von Quark: Solange sie an ist, zeigt jeder Block, den du platzierst, in dieselbe Richtung. ${key} schaltet sie ein und aus.`,
        noKey: [
          'Das ist die Rotationssperre von Quark: Solange sie an ist, zeigt jeder Block, den du platzierst, in dieselbe Richtung. Sie hat gerade keine Taste. Wähle dafür unter ',
          { page: 'controls', text: 'Steuerung' },
          ' „Pack-Taste nutzen“ und drück dann diese Taste.',
        ],
      },
      looks: {
        question: 'Das Spiel sieht plötzlich anders aus',
        answer: (key) =>
          `${key} schaltet die Shader von Iris ein und aus. Drück noch mal ${key}, um zurückzuschalten.`,
      },
    },
  },

  server: {
    heading: 'Der Server',
    askAddress:
      'Gib einmal seine Adresse ein. Die Person, die den Server betreibt, kann sie dir sagen.',
    addressLabel: 'Serveradresse',
    save: 'Speichern',
    cancel: 'Abbrechen',
    change: 'Ändern',
    checkAgain: 'Noch mal prüfen',
    checking: 'Wird geprüft',
    invalid:
      'Das ist keine Serveradresse. Eine Serveradresse sieht etwa so aus: play.example.com oder 203.0.113.5:25565.',
    saveFailed: 'Die Adresse konnte nicht gespeichert werden. Versuche es noch mal.',
    checkFailed: 'Der Server konnte nicht geprüft werden. Versuche es noch mal.',
    online: (n) =>
      n === 0 ? 'Online, niemand spielt' : plural(n, 'Online, 1 Spieler', `Online, ${n} Spieler`),
    morePlayers: (n) => `und noch ${n}`,
    problem: {
      'not-found': 'Unter dieser Adresse gibt es keinen Server. Prüfe sie auf Tippfehler.',
      'no-answer': 'Antwortet nicht. Vielleicht startet er gerade neu.',
      refused: 'Offline. Der Computer ist erreichbar, aber der Server läuft nicht.',
      'bad-reply': 'Etwas hat geantwortet, aber kein Minecraft-Server.',
    },
  },
};
