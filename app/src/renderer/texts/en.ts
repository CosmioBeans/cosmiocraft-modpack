// Every text a player sees, in English. Each other language has a file with the same texts, which all.ts lists;
// a text missing in one doesn't compile.
import type {
  ActionProblem,
  GpuVendor,
  GraphicsLevel,
  LauncherId,
  LeftoverKind,
  PackState,
  Platform,
  ServerProblem,
  TaskStep,
} from '../../shared/types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

/** A link to another page of the app, inside a sentence. */
export interface PageLink {
  page: 'home' | 'controls' | 'extras' | 'settings';
  text: string;
}

/** A sentence with links to other pages in it. */
export type Linked = (string | PageLink)[];

const launcher = {
  official: 'the Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'your launcher',
} satisfies Record<LauncherId, string>;

export const en = {
  languageName: 'English',
  /** For numbers, dates and lists, by Intl. */
  locale: 'en',
  startFailed: "CosmioCraft couldn't start. Close it and open it again.",

  nav: {
    label: 'Pages',
    home: 'Home',
    controls: 'Controls',
    extras: 'Extras & graphics',
    settings: 'Settings',
    help: 'Help',
  },

  problems: {
    'game-running':
      'Close Minecraft first. The game writes its own settings when it closes, over any change.',
    'launcher-running':
      'Close the launcher first. It writes its own settings when it closes, over any change.',
    busy: 'Wait until the install or update that is running has finished.',
    'not-installed': "The pack isn't installed in this game folder.",
    offline: "GitHub couldn't be reached. Check the internet connection and try again.",
    damaged: 'A download kept arriving damaged. Try again later.',
    'read-only': "The game folder can't be changed. Check that it isn't read-only.",
    'disk-full': 'The disk is full. Free some space and try again.',
    disk: "A file in the game folder couldn't be changed. Try again.",
    cancelled: 'Stopped. Nothing was changed.',
    'no-minecraft-folder':
      "Minecraft hasn't been started on this computer yet. Open the launcher once, sign in, then try again.",
    'launcher-not-set-up':
      "The Minecraft Launcher hasn't finished setting up. Open it once, sign in, close it, then try again.",
    'launcher-file':
      "The launcher's list of installations couldn't be read or changed. Close the launcher and try again.",
    'missing-requirement': 'An extra you picked needs another one. Pick both, or neither.',
    'not-enough-space': 'The disk is too full for the pack. Free some space and try again.',
    'java-download':
      "Java 21, which NeoForge's installer needs, couldn't be downloaded. Check the internet connection and try again.",
    neoforge:
      "NeoForge's installer failed. Try again, and if it keeps happening, make a problem report on Help.",
    'shared-folder':
      "The game folder also holds Minecraft's own files, so it can't be set aside. Use Check and repair on Help instead.",
    'reinstall-stuck':
      "The reinstall failed, and the old game folder couldn't go back in its place. Nothing is lost: it's listed below.",
    'reinstall-copy-back':
      "The pack is installed fresh, but some of your things couldn't be copied back. They're all still in the old game folder listed below.",
    unknown:
      'Something went wrong. Try again, and if it keeps happening, make a problem report on Help.',
  } satisfies Record<ActionProblem, string>,

  sidebar: {
    packVersion: (version: string) => `Pack ${version}`,
    appVersion: (version: string) => `App ${version}`,
  },

  /** The app's own update, at the foot of the sidebar. */
  appUpdate: {
    ready: (version: string) => `App ${version} is ready.`,
    restart: 'Restart to update',
    /** A Mac app that wasn't moved to Applications can't replace itself. */
    out: (version: string) => `App ${version} is out.`,
    download: 'Download it',
  },

  launcher,

  /** Keys and mouse buttons, as the keys are labelled and the game's Controls screen names them. */
  keyNames: {
    notSet: 'Not set',
    words: {
      space: 'Space',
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
      up: 'Up arrow',
      down: 'Down arrow',
      left: 'Left arrow',
      right: 'Right arrow',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause',
      menu: 'Menu',
      'left.shift': 'Left Shift',
      'right.shift': 'Right Shift',
      'left.control': 'Left Ctrl',
      'right.control': 'Right Ctrl',
      'left.alt': 'Left Alt',
      'right.alt': 'Right Alt',
      // The Windows key, which is Command on a Mac and Super on Linux.
      'left.win': 'Left Win/Cmd',
      'right.win': 'Right Win/Cmd',
      // Keys some keyboards have beyond a US one; the game calls them this too.
      'world.1': 'World 1',
      'world.2': 'World 2',
      'keypad.add': 'Keypad +',
      'keypad.subtract': 'Keypad -',
      'keypad.multiply': 'Keypad *',
      'keypad.divide': 'Keypad /',
      'keypad.decimal': 'Keypad .',
      'keypad.enter': 'Keypad Enter',
      'keypad.equal': 'Keypad =',
    },
    mouse: {
      left: 'Left click',
      right: 'Right click',
      middle: 'Middle click',
      '4': 'Mouse 4 (back)',
      '5': 'Mouse 5 (forward)',
      '6': 'Mouse 6',
      '7': 'Mouse 7',
      '8': 'Mouse 8',
    },
    keypad: (key: string) => `Keypad ${key}`,
    /** A key the game knows only by its number. */
    numbered: (n: string) => `Key ${n}`,
    mouseButton: (n: string) => `Mouse ${n}`,
    /** NeoForge's modifier keys, as a keyboard prints them, before a key: "Ctrl+Z". */
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  /** Minecraft's own controls, by the names its Controls screen uses, for when a pack key shares its key. */
  gameActions: {
    names: {
      'key.forward': 'Walk forwards',
      'key.back': 'Walk backwards',
      'key.left': 'Strafe left',
      'key.right': 'Strafe right',
      'key.jump': 'Jump',
      'key.sneak': 'Sneak',
      'key.sprint': 'Sprint',
      'key.attack': 'Attack/destroy',
      'key.use': 'Use item/place block',
      'key.pickItem': 'Pick block',
      'key.inventory': 'Open/close inventory',
      'key.drop': 'Drop selected item',
      'key.swapOffhand': 'Swap item with offhand',
      'key.chat': 'Open chat',
      'key.command': 'Open command',
      'key.playerlist': 'List players',
      'key.screenshot': 'Take screenshot',
      'key.togglePerspective': 'Toggle perspective',
      'key.smoothCamera': 'Toggle cinematic camera',
      'key.fullscreen': 'Toggle fullscreen',
      'key.spectatorOutlines': 'Highlight players (spectators)',
      'key.advancements': 'Advancements',
      'key.socialInteractions': 'Social interactions screen',
      'key.saveToolbarActivator': 'Save hotbar activator',
      'key.loadToolbarActivator': 'Load hotbar activator',
    },
    hotbar: (slot: string) => `Hotbar slot ${slot}`,
  },

  home: {
    checking: 'Checking your pack',
    failed: "Your pack couldn't be checked",
    failedLead: 'Something went wrong while reading the game folder.',
    tryAgain: 'Try again',
    title: {
      ready: 'Ready to play',
      update: 'Update first',
      'not-installed': 'Not installed yet',
    } satisfies Record<PackState, string>,
    readyLead: (version: string, name: LauncherId | null) =>
      name === 'other'
        ? `CosmioCraft ${version} is installed. To play, start its instance in your launcher.`
        : `CosmioCraft ${version} is installed. To play, open ${launcher[name ?? 'official']}, pick CosmioCraft and press Play.`,
    updateLead: (installed: string, latest: string) =>
      `CosmioCraft ${latest} is out, and you have ${installed}. The server may turn away an older pack.`,
    notInstalledLead:
      "The pack goes into the launcher you already use. It takes a few minutes, and your own worlds and settings aren't touched.",
    setUp: 'Set it up',
    updateNow: 'Update now',
    crashed: 'Your last game crashed.',
    seeWhy: 'See what to do',
    offline: "GitHub couldn't be reached, so there may be a newer pack.",
    noRelease: 'GitHub has no pack release yet.',
    whatsNew: (version: string) => `What's new in ${version}`,
    moreChanges: (n: number) =>
      plural(n, '1 more change on the release page', `${n} more changes on the release page`),
    allReleases: 'All releases',
  },

  controls: {
    title: 'Controls',
    loading: 'Reading your keys',
    failed: "Your keys couldn't be read.",
    tryAgain: 'Try again',
    notInstalled: 'The pack comes with its own key layout. Install it from Home first.',
    noPackData:
      "The pack's key layout couldn't be fetched from GitHub. Check the internet connection and try again.",
    notPlayed: "The game hasn't started with the pack yet. These are the keys it starts with.",
    allPack: "Every key is the pack's.",
    yours: (n: number) =>
      plural(
        n,
        "1 key is your own. The rest are the pack's.",
        `${n} keys are your own. The rest are the pack's.`,
      ),
    clashes: (n: number) =>
      plural(n, '1 key does two things at once.', `${n} keys do two things at once.`),
    reset: "Reset all keys to the pack's layout",
    resetQuestion:
      "Every key goes back to the pack's layout, including the ones you changed. A copy of your old settings goes to the game folder's backups.",
    resetConfirm: 'Reset keys',
    cancel: 'Cancel',
    resetDone: "Done. Every key is the pack's again, from the next time the game starts.",
    groups: 'Key groups',
    allGroups: 'All keys',
    find: 'Find a key',
    findHint: 'A name, or a key like Alt+J',
    count: (n: number) => plural(n, '1 key', `${n} keys`),
    noMatch: (query: string) =>
      `No key matches "${query}". Try part of a name, like "map" or "voice".`,
    notSet: 'Not set',
    packKey: (name: string) => `The pack's key is ${name}.`,
    usePackKey: "Use the pack's key",
    sameKeyAs: (labels: string[]) => `Same key as ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Checking what needs doing',
    steps: {
      'pack-data': 'Fetching the pack',
      checking: 'Checking the files',
      java: 'Downloading Java 21',
      neoforge: 'Installing NeoForge',
      mods: 'Downloading mods',
      settings: 'Setting up keys and settings',
      profile: 'Adding CosmioCraft to the launcher',
      moving: 'Moving old files aside',
      removing: 'Removing files',
    } satisfies Record<TaskStep, string>,
    filesDone: (done: number, total: number) => `${done} of ${total} files`,
    bytesDone: (done: number, total: number) => `${mb(done)} of ${mb(total)} MB`,
    stop: 'Stop',
    download: (files: number, bytes: number) =>
      plural(
        files,
        `1 file to download, ${mb(bytes)} MB.`,
        `${files} files to download, ${mb(bytes)} MB.`,
      ),
    nothingToDownload: 'Every file is already here.',
    javaToo: "NeoForge's installer needs Java 21, so it is downloaded too, about 50 MB.",
    neoForgeToo: 'NeoForge goes into the launcher as well.',
    moveOld: (n: number) =>
      plural(
        n,
        '1 old pack file moves to a backup folder.',
        `${n} old pack files move to a backup folder.`,
      ),
    foreign: (n: number) =>
      plural(
        n,
        'This folder already has 1 mod file. Move it to a backup folder first, so the game loads only the pack.',
        `This folder already has ${n} mod files. Move them to a backup folder first, so the game loads only the pack.`,
      ),
    newExtras: 'The pack has new optional mods. Add any?',
    extras: 'Optional mods',
    needs: (names: string[]) => `Needs ${list(names)}.`,
    noLauncherFolder:
      "Minecraft hasn't been started on this computer yet. Open the launcher once and sign in, then come back.",
    launcherNotSetUp:
      "The Minecraft Launcher hasn't finished setting up. Open it once, sign in and close it, then come back.",
    missing: (names: string[]) =>
      `${list(names)} needs another optional mod. Pick both, or neither.`,
    space: (need: number, free: number) =>
      `The pack needs ${mb(need)} MB on this disk, and ${mb(free)} MB is free.`,
    start: {
      install: 'Install',
      update: 'Update',
      repair: 'Repair',
    },
    cancel: 'Cancel',
    tryAgain: 'Try again',
    installed: (version: string) => `CosmioCraft ${version} is installed.`,
    updated: (version: string) => `Updated to CosmioCraft ${version}.`,
    repaired: (n: number) =>
      n === 0
        ? 'Every pack file was already right. Nothing needed fixing.'
        : plural(
            n,
            'Put back 1 file that was missing or damaged.',
            `Put back ${n} files that were missing or damaged.`,
          ),
    extrasDone: 'Saved. The optional mods change the next time the game starts.',
    theirs: (n: number) =>
      plural(
        n,
        '1 mod of your own was left in place.',
        `${n} mods of your own were left in place.`,
      ),
  },

  setup: {
    steps: { launcher: 'Your launcher', server: 'The server', install: 'Install' },
    stepsLabel: 'Setting up',
    looking: 'Looking for launchers',
    launcherTitle: 'Where do you play Minecraft?',
    launcherLead:
      'CosmioCraft puts the pack into the launcher you already use. You still sign in and press Play there.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Another launcher',
    } satisfies Record<LauncherId, string>,
    foundAt: (folder: string) => `Found. Game folder: ${folder}`,
    found: 'Found on this computer',
    notFound: 'Not on this computer',
    otherDetail:
      'Prism, CurseForge, MultiMC or another: pick its instance folder, and CosmioCraft fills it with the pack.',
    noneFound: {
      before: 'No launcher was found on this computer. Install the Minecraft Launcher from ',
      link: 'minecraft.net',
      after: ", then come back, or pick another launcher's folder.",
    },
    notThere: (name: string) =>
      `${name} isn't on this computer. Install it first, or pick another.`,
    ownProfile:
      'The pack gets its own profile or instance. Your other worlds, packs and settings stay as they are.',
    pickFolder: 'Pick the instance folder',
    pickAnother: 'Pick another folder',
    picked: (folder: string) => `The pack goes into ${folder}`,
    instances: 'Or use an instance found on this computer:',
    folderProblems: {
      'not-found': "That folder isn't there.",
      'not-a-folder': "That's a file, not a folder.",
      'not-absolute': "That isn't a full folder path.",
      empty: 'No folder was picked.',
    },
    needFolder: 'Pick the instance folder first.',
    continue: 'Continue',
    back: 'Back',
    serverTitle: 'The server',
    serverSet: (address: string) => `Home shows whether ${address} is online.`,
    skip: 'Skip for now',
    installTitle: 'Install',
    installLead: 'Pick any optional mods, then install. It takes a few minutes.',
    goHome: 'Go to Home',
  },

  extras: {
    title: 'Extras & graphics',
    loading: 'Reading your video settings',
    failed: "Your video settings couldn't be read.",
    tryAgain: 'Try again',
    notInstalled: 'Install the pack from Home first. Then pick here how much the game draws.',
    graphics: 'Graphics',
    level: 'Graphics level',
    levels: { low: 'Low', medium: 'Medium', high: 'High' } satisfies Record<GraphicsLevel, string>,
    levelNotes: {
      low: 'For older laptops: a short view, flat leaves, no clouds or shadows.',
      medium: "For most computers: the whole of the server's view at a steady frame rate.",
      high: 'For gaming computers: a far view, 3D clouds and every effect on.',
    } satisfies Record<GraphicsLevel, string>,
    ownMix:
      'Your video settings are your own mix. Picking a level replaces the view distance, leaves, particles, shadows, clouds and lighting.',
    suits: (level: string) =>
      `${level} suits this computer. Single settings can still be changed in the game's Video Settings.`,
    apply: 'Apply',
    undo: 'Undo',
    saving: 'Saving',
    saved: 'Saved. It takes effect the next time the game starts.',
    mods: 'Optional mods',
    modsFailed: "The optional mods couldn't be read.",
    modsOffline:
      "The pack's list of optional mods couldn't be fetched from GitHub. Check the internet connection.",
    applyMods: (n: number) => plural(n, 'Apply 1 change', `Apply ${n} changes`),
  },

  settings: {
    title: 'Settings',
    game: 'Game',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, installation "CosmioCraft"',
      sklauncher: 'SKlauncher, profile "CosmioCraft"',
      other: 'Another launcher, with a CosmioCraft instance of its own',
    } satisfies Record<LauncherId, string>,
    noLauncher: 'Not chosen yet. Installing the pack asks for it.',
    gameFolder: 'Game folder',
    noGameFolder: 'None yet. Installing the pack makes one.',
    openFolder: 'Open folder',
    opened: {
      windows: 'Opened in File Explorer.',
      mac: 'Opened in Finder.',
      linux: 'Opened in the file manager.',
    } satisfies Record<Platform, string>,
    memory: 'Memory for the game',
    memoryLoading: 'Reading the launcher',
    gb: (gb: number) => `${gb} GB`,
    memoryRight: (computerGb: number) =>
      `Right for this pack on this computer, which has ${computerGb} GB.`,
    memoryLow: 'Too little for this many mods: the game may stutter or crash.',
    memoryHigh: 'More than the pack needs, and less is left for the rest of the computer.',
    memoryElsewhere: (gb: number, computerGb: number) =>
      `Set it in your launcher, for the CosmioCraft instance. ${gb} GB suits this computer, which has ${computerGb} GB.`,
    memoryNoProfile:
      'The launcher has no CosmioCraft installation yet. Installing the pack makes one.',
    save: 'Save',
    saving: 'Saving',
    undo: 'Undo',
    memorySaved: (gb: number) => `Saved. The game gets ${gb} GB from its next start.`,
    server: 'Server',
    serverAddress: 'Server address',
    noServer: 'Not set yet. Whoever runs the server can tell you what it is.',
    change: 'Change',
    app: 'App',
    language: 'Language',
    version: 'Version',
    fix: 'Fix or remove',
    cleanup: {
      name: 'Clean up old files',
      about:
        'Looks for what earlier installs left behind: downloaded releases, helper scripts, temporary files, the old PowerShell menu and extra launcher installations.',
      look: 'Look for files',
      looking: 'Looking',
      nothing: 'Nothing was left behind.',
      found: (n: number) =>
        plural(
          n,
          'Earlier installs left 1 thing behind.',
          `Earlier installs left ${n} things behind.`,
        ),
      kinds: {
        'release-download': 'Downloaded release',
        'helper-script': 'Helper script',
        'temp-files': 'Temporary files',
        'old-menu': 'Old PowerShell menu',
        'launcher-profile': 'Launcher installation',
        'other-game-folder': 'Another game folder',
      } satisfies Record<LeftoverKind, string>,
      worlds: (n: number) => plural(n, 'holds 1 world', `holds ${n} worlds`),
      folderWarning: 'A ticked game folder goes with its worlds and screenshots.',
      move: {
        windows: 'Move ticked to the Recycle Bin',
        mac: 'Move ticked to the Trash',
        linux: 'Move ticked to the Trash',
      } satisfies Record<Platform, string>,
      moving: 'Removing',
      removed: (n: number) => plural(n, '1 item removed.', `${n} items removed.`),
      failed: (names: string[]) =>
        `${list(names)} couldn't be removed. Close any program using it and try again.`,
    },
    reinstall: {
      name: 'Clean reinstall',
      about:
        "For an install that Check and repair can't fix. The game folder is set aside, the pack goes in fresh, and your worlds, screenshots, settings and keys come back.",
      notInstalled: "The pack isn't installed, so there's nothing to reinstall.",
      sharedFolder:
        "The game folder also holds Minecraft's own files, so it can't be set aside. Check and repair on Help fixes the pack's files.",
      start: 'Reinstall',
      question:
        'Reinstall CosmioCraft from scratch? Every mod downloads again, which takes a few minutes. Close Minecraft and the launcher first.',
      confirm: 'Reinstall',
      cancel: 'Cancel',
      stop: 'Stop',
      done: (version: string) =>
        `CosmioCraft ${version} is installed fresh, with your things back.`,
      checkFirst:
        'The old game folder stays until you have played once and checked that your worlds are all there.',
      oldFolders: (n: number) =>
        plural(
          n,
          'An old game folder from a clean reinstall is still here:',
          `${n} old game folders from clean reinstalls are still here:`,
        ),
      show: 'Show in folder',
      remove: {
        windows: 'Move to the Recycle Bin',
        mac: 'Move to the Trash',
        linux: 'Move to the Trash',
      } satisfies Record<Platform, string>,
      removing: 'Moving',
    },
    uninstall: {
      name: 'Uninstall CosmioCraft',
      about:
        'Takes the pack off this computer: its mods and its launcher installation. Minecraft, your other installations and NeoForge stay.',
      notInstalled: "The pack isn't installed, so there's nothing to uninstall.",
      start: 'Uninstall',
      question:
        'Uninstall CosmioCraft? Your worlds stay in the game folder unless you delete them yourself.',
      folderToo: {
        windows:
          'Send the whole game folder to the Recycle Bin too. Your worlds, screenshots and settings move to Documents first.',
        mac: 'Send the whole game folder to the Trash too. Your worlds, screenshots and settings move to Documents first.',
        linux:
          'Send the whole game folder to the Trash too. Your worlds, screenshots and settings move to Documents first.',
      } satisfies Record<Platform, string>,
      confirm: 'Uninstall',
      cancel: 'Cancel',
      working: 'Uninstalling',
      done: 'CosmioCraft is uninstalled.',
      worldsStay: 'Your worlds are still in the game folder.',
      keptIn: (path: string) => `Your worlds, screenshots and settings are in ${path}.`,
      folderLeft: (path: string) => `The game folder couldn't go, so it's still at ${path}.`,
      modsLeft: (path: string) => `The pack's mods couldn't be removed; they're in ${path}.`,
    },
  },

  help: {
    title: 'Help',
    loading: 'Reading your last game',
    failed: "Your last game couldn't be read.",
    tryAgain: 'Try again',
    notInstalled:
      'Once the pack is installed, this page explains why the game crashed as soon as it happens.',
    neverPlayed:
      "The game hasn't started with the pack yet. If it crashes, this page explains why.",
    normal: 'Your last game closed normally.',
    running: 'The game seems to be running now.',
    unfinished:
      'Your last game stopped without closing: it froze and was closed, or the computer turned off.',
    crashed: 'Your last game crashed',
    today: (time: string) => `Today at ${time}`,
    yesterday: (time: string) => `Yesterday at ${time}`,
    cause: {
      outOfMemory: (gb: number) =>
        `Minecraft ran out of memory: the pack needs more than the ${gb} GB it had.`,
      outOfMemoryUnknown: 'Minecraft ran out of memory: the pack needs more than it had.',
      computerOutOfMemory:
        'This computer ran out of memory while the game was running. Close other programs, such as a web browser, before playing.',
      modMissing: (names: string[]) =>
        `Some mods are missing or have a version another mod refuses: ${list(names)}.`,
      modLoadingFailed: (names: string[]) =>
        names.length === 0
          ? "NeoForge couldn't load the mods."
          : `NeoForge couldn't load ${list(names)}.`,
      modFilesHint:
        "A damaged file, or a mod added by hand that doesn't fit the pack's versions, does this.",
      wrongJava: (found: number, needed: number) =>
        `The game started with Java ${found}, but the pack needs Java ${needed}.`,
      wrongJavaUnknown: (needed: number) =>
        `The game started with the wrong Java. The pack needs Java ${needed}.`,
      graphicsDriver: 'The game crashed inside the graphics driver.',
      graphicsDriverNamed: (driver: string) =>
        `The game crashed inside the graphics driver, in ${driver}.`,
      modError: (names: string[]) =>
        names.length === 0 ? 'A mod hit an error.' : `The game crashed in ${list(names)}.`,
      modChangeFailed: (names: string[]) =>
        names.length === 0
          ? "A mod couldn't change the game's code. This happens when a mod doesn't fit the pack's versions."
          : `${list(names)} couldn't change the game's code. This happens when a mod doesn't fit the pack's versions.`,
      unknown: "What the game wrote doesn't say why.",
    },
    javaFix: {
      official:
        'In the Minecraft Launcher, edit the CosmioCraft installation, open More options and empty the Java executable field, so the launcher uses its own Java.',
      sklauncher:
        "In SKlauncher, open the CosmioCraft profile's settings and set Java back to automatic.",
      other: 'Set your launcher to use Java 21 for the CosmioCraft instance.',
    } satisfies Record<LauncherId, string>,
    driverFix: {
      nvidia: 'Install the newest driver from NVIDIA, then restart the computer.',
      amd: 'Install the newest driver from AMD, then restart the computer.',
      intel: 'Install the newest driver from Intel, then restart the computer.',
      apple: 'Install the newest macOS update from System Settings.',
    } satisfies Record<GpuVendor, string>,
    driverFixUnknown:
      "Install the newest driver for the graphics card from its maker's website, then restart the computer.",
    driverPage: {
      nvidia: "NVIDIA's driver page",
      amd: "AMD's driver page",
      intel: "Intel's driver page",
    },
    memorySuits: (computerGb: number, gb: number) =>
      `This computer has ${computerGb} GB, so the game can safely have ${gb} GB.`,
    memoryRaised: (gb: number) => `The game has ${gb} GB now, more than when it crashed.`,
    memoryAtMost:
      'It already had as much as this computer can spare. Close other programs before playing, or pick a lower graphics level.',
    memoryInLauncher: (gb: number) =>
      `Give it ${gb} GB in your launcher's settings for the CosmioCraft instance.`,
    memoryLess: (gb: number, computerGb: number) =>
      `The game is also set to take ${gb} GB of this computer's ${computerGb} GB.`,
    giveMemory: (gb: number) => `Give the game ${gb} GB`,
    memoryDone: (gb: number) => `Done. The game gets ${gb} GB from its next start.`,
    sendReport:
      'If it happens again, make a problem report below and send it to whoever runs the server.',
    showDetails: 'Show what the game wrote',
    hideDetails: 'Hide what the game wrote',
    from: (file: string) => `From ${file}`,
    tools: 'Tools',
    repairHint: 'Check and repair below puts back any pack file that is missing or damaged.',
    repair: {
      heading: 'Check and repair',
      about:
        'Checks every pack file and the launcher installation, and puts back anything missing or damaged.',
      start: 'Check and repair',
    },
    report: {
      heading: 'Problem report',
      about:
        'One file with your logs, crash reports and pack details, to send to whoever runs the server. Your sign-in token, user name and folder names are taken out.',
      make: 'Make a report',
      making: 'Making the report',
      saved: {
        desktop: 'Saved to your Desktop as',
        downloads: 'Saved to your Downloads folder as',
      },
      show: 'Show in folder',
    },
    common: {
      heading: 'Common problems',
      wontStart: {
        question: "The game won't start",
        answer:
          "If it crashes while loading, this page explains why as soon as it happens. If nothing is explained, use Check and repair above: it puts back any pack file that's missing or damaged. If that doesn't help, make a problem report and send it to whoever runs the server.",
      },
      cantJoin: {
        question: "I can't join the server",
        answer: [
          { page: 'home', text: 'Home' },
          " shows whether the server is online and whether there's a newer pack. A message in the game about mods or versions that don't match means your pack is out of date. If the server isn't answering, it may be restarting.",
        ] satisfies Linked,
      },
      slow: {
        question: "It's slow or it stutters",
        answer: (gb: number): Linked => [
          'Pick Low or Medium on ',
          { page: 'extras', text: 'Extras & graphics' },
          `. If the game has less than ${gb} GB of memory, give it more in `,
          { page: 'settings', text: 'Settings' },
          '.',
        ],
      },
      crosshair: {
        question: 'A symbol is stuck next to my crosshair',
        answer: (key: string) =>
          `That's Quark's rotation lock: while it's on, every block you place faces the same way. ${key} turns it on and off.`,
        noKey: [
          "That's Quark's rotation lock: while it's on, every block you place faces the same way. It has no key now. On ",
          { page: 'controls', text: 'Controls' },
          ", use the pack's key for it, then press that key.",
        ] satisfies Linked,
      },
      looks: {
        question: 'The game suddenly looks different',
        answer: (key: string) =>
          `${key} turns Iris shaders on and off. Press ${key} again to switch back.`,
      },
    },
  },

  server: {
    heading: 'The server',
    askAddress: 'Type its address once. Whoever runs the server can tell you what it is.',
    addressLabel: 'Server address',
    save: 'Save',
    cancel: 'Cancel',
    change: 'Change',
    checkAgain: 'Check again',
    checking: 'Checking',
    invalid: "That isn't a server address. One looks like play.example.com or 203.0.113.5:25565.",
    saveFailed: "The address couldn't be saved. Try again.",
    checkFailed: "The server couldn't be checked. Try again.",
    online: (n: number) =>
      n === 0 ? 'Online, nobody playing' : plural(n, 'Online, 1 playing', `Online, ${n} playing`),
    morePlayers: (n: number) => `and ${n} more`,
    problem: {
      'not-found': "That address doesn't lead to a server. Check it for typos.",
      'no-answer': 'Not answering. It may be restarting.',
      refused: "Offline. The computer is there, but the server isn't running.",
      'bad-reply': 'Something answered, but not a Minecraft server.',
    } satisfies Record<ServerProblem, string>,
  },
};

export type Texts = typeof en;
