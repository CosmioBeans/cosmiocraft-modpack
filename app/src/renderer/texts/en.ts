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
  other: 'the launcher',
} satisfies Record<LauncherId, string>;

export const en = {
  languageName: 'English',
  /** For numbers, dates and lists, by Intl. */
  locale: 'en',
  startFailed: 'CosmioCraft could not start. Close the app and open it again.',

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
      'Minecraft is running. Close it first: the game overwrites its settings when it closes.',
    'launcher-running':
      'The launcher is running. Close it first: it overwrites its settings when it closes.',
    busy: 'An install or update is in progress. Wait until it finishes.',
    'not-installed': 'The pack is not installed in this game folder.',
    offline: 'GitHub is unreachable. Check the internet connection and retry.',
    damaged: 'A download arrived damaged several times. Retry later.',
    'read-only': 'The game folder cannot be modified. Check that it is not read-only.',
    'disk-full': 'The disk is full. Free some space and retry.',
    disk: 'A file in the game folder could not be modified. Retry.',
    cancelled: 'Stopped. No changes were made.',
    'no-minecraft-folder':
      'Minecraft has not been started on this computer yet. Open the launcher once and sign in, then retry.',
    'launcher-not-set-up':
      'The Minecraft Launcher setup is incomplete. Open it once, sign in and close it, then retry.',
    'launcher-file':
      "The launcher's installation list could not be read or modified. Close the launcher and retry.",
    'missing-requirement': 'A selected optional mod requires another one. Select both, or neither.',
    'not-enough-space': 'Not enough disk space for the pack. Free some space and retry.',
    'java-download':
      'Java 21, required by the NeoForge installer, could not be downloaded. Check the internet connection and retry.',
    neoforge:
      'The NeoForge installer failed. Retry; if it fails again, create a problem report on the Help page.',
    'shared-folder':
      "The game folder also contains Minecraft's own files and cannot be set aside. Use Check and repair on the Help page instead.",
    'reinstall-stuck':
      'The reinstall failed, and the previous game folder could not be restored. No data is lost: the folder is listed below.',
    'reinstall-copy-back':
      'The pack is reinstalled, but some files could not be copied back. All of them remain in the previous game folder listed below.',
    unknown:
      'An unexpected error occurred. Retry; if it persists, create a problem report on the Help page.',
  } satisfies Record<ActionProblem, string>,

  sidebar: {
    packVersion: (version: string) => `Pack ${version}`,
    appVersion: (version: string) => `App ${version}`,
  },

  /** The app's own update, at the foot of the sidebar. */
  appUpdate: {
    ready: (version: string) => `App ${version} is ready to install.`,
    restart: 'Restart to update',
    /** A Mac app that wasn't moved to Applications can't replace itself. */
    out: (version: string) => `App ${version} is available.`,
    download: 'Download',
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
    checking: 'Checking the pack',
    failed: 'Pack check failed',
    failedLead: 'The game folder could not be read.',
    tryAgain: 'Retry',
    title: {
      ready: 'Ready to play',
      update: 'Update available',
      'not-installed': 'Not installed',
    } satisfies Record<PackState, string>,
    readyLead: (version: string, name: LauncherId | null) =>
      name === 'other'
        ? `CosmioCraft ${version} is installed. To play, start its instance in the launcher.`
        : `CosmioCraft ${version} is installed. To play, open ${launcher[name ?? 'official']}, select CosmioCraft and press Play.`,
    updateLead: (installed: string, latest: string) =>
      `CosmioCraft ${latest} is available (installed: ${installed}). The server may refuse an older pack.`,
    notInstalledLead:
      'The pack installs into the existing Minecraft launcher. Installation takes a few minutes; existing worlds and settings are not changed.',
    setUp: 'Set up',
    updateNow: 'Update now',
    crashed: 'The last game session crashed.',
    seeWhy: 'View details',
    offline: 'GitHub is unreachable; a newer pack may be available.',
    noRelease: 'No pack release on GitHub yet.',
    whatsNew: (version: string) => `Changes in ${version}`,
    moreChanges: (n: number) =>
      plural(n, '1 more change on the release page', `${n} more changes on the release page`),
    allReleases: 'All releases',
  },

  controls: {
    title: 'Controls',
    loading: 'Reading key bindings',
    failed: 'Key bindings could not be read.',
    tryAgain: 'Retry',
    notInstalled: 'The pack includes its own key layout. Install the pack from Home first.',
    noPackData:
      "The pack's key layout could not be downloaded from GitHub. Check the internet connection and retry.",
    notPlayed: 'The game has not been started with the pack yet. These are the default keys.',
    allPack: 'All keys match the pack layout.',
    yours: (n: number) =>
      plural(n, '1 key differs from the pack layout.', `${n} keys differ from the pack layout.`),
    clashes: (n: number) =>
      plural(n, '1 key is bound to two actions.', `${n} keys are bound to two actions each.`),
    reset: 'Reset all keys to the pack layout',
    resetQuestion:
      'All keys return to the pack layout, including changed ones. A copy of the current settings is saved in the game folder backups.',
    resetConfirm: 'Reset keys',
    cancel: 'Cancel',
    resetDone: 'Keys reset to the pack layout. The change takes effect at the next game start.',
    groups: 'Key groups',
    allGroups: 'All keys',
    find: 'Find a key',
    findHint: 'Name or key, e.g. Alt+J',
    count: (n: number) => plural(n, '1 key', `${n} keys`),
    noMatch: (query: string) => `No key matches "${query}".`,
    notSet: 'Not set',
    packKey: (name: string) => `Pack default: ${name}.`,
    usePackKey: 'Use pack default',
    sameKeyAs: (labels: string[]) => `Same key as ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Checking required changes',
    steps: {
      'pack-data': 'Downloading pack data',
      checking: 'Checking files',
      java: 'Downloading Java 21',
      neoforge: 'Installing NeoForge',
      mods: 'Downloading mods',
      settings: 'Applying keys and settings',
      profile: 'Adding CosmioCraft to the launcher',
      moving: 'Moving old files',
      removing: 'Removing files',
    } satisfies Record<TaskStep, string>,
    filesDone: (done: number, total: number) => `${done} of ${total} files`,
    bytesDone: (done: number, total: number) => `${mb(done)} of ${mb(total)} MB`,
    stop: 'Stop',
    download: (files: number, bytes: number) =>
      plural(
        files,
        `1 file to download (${mb(bytes)} MB).`,
        `${files} files to download (${mb(bytes)} MB).`,
      ),
    nothingToDownload: 'All files are present.',
    javaToo: 'The NeoForge installer requires Java 21, which is downloaded as well (about 50 MB).',
    neoForgeToo: 'NeoForge is added to the launcher as well.',
    moveOld: (n: number) =>
      plural(
        n,
        '1 old pack file is moved to a backup folder.',
        `${n} old pack files are moved to a backup folder.`,
      ),
    foreign: (n: number) =>
      plural(
        n,
        'Move the 1 other mod file in this folder to a backup folder, so the game loads only the pack.',
        `Move the ${n} other mod files in this folder to a backup folder, so the game loads only the pack.`,
      ),
    newExtras: 'New optional mods',
    extras: 'Optional mods',
    needs: (names: string[]) => `Requires ${list(names)}.`,
    noLauncherFolder:
      'Minecraft has not been started on this computer yet. Open the launcher once and sign in, then return here.',
    launcherNotSetUp:
      'The Minecraft Launcher setup is incomplete. Open it once, sign in and close it, then return here.',
    missing: (names: string[]) =>
      `${list(names)} requires another optional mod. Select both, or neither.`,
    space: (need: number, free: number) =>
      `The pack requires ${mb(need)} MB on this disk; ${mb(free)} MB is free.`,
    start: {
      install: 'Install',
      update: 'Update',
      repair: 'Repair',
    },
    cancel: 'Cancel',
    tryAgain: 'Retry',
    installed: (version: string) => `CosmioCraft ${version} is installed.`,
    updated: (version: string) => `Updated to CosmioCraft ${version}.`,
    repaired: (n: number) =>
      n === 0
        ? 'All pack files are intact. No repair was needed.'
        : plural(
            n,
            'Restored 1 missing or damaged file.',
            `Restored ${n} missing or damaged files.`,
          ),
    extrasDone: 'Saved. The optional mods change at the next game start.',
    theirs: (n: number) =>
      plural(
        n,
        '1 mod that is not part of the pack was left in place.',
        `${n} mods that are not part of the pack were left in place.`,
      ),
  },

  setup: {
    steps: { launcher: 'Launcher', server: 'Server', install: 'Install' },
    stepsLabel: 'Setup steps',
    looking: 'Searching for launchers',
    launcherTitle: 'Minecraft launcher',
    launcherLead:
      'CosmioCraft installs the pack into an existing launcher. Signing in and starting the game stay in that launcher.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Another launcher',
    } satisfies Record<LauncherId, string>,
    foundAt: (folder: string) => `Found. Game folder: ${folder}`,
    found: 'Found on this computer',
    notFound: 'Not found on this computer',
    otherDetail:
      'Prism, CurseForge, MultiMC or another launcher: select its instance folder, and CosmioCraft installs the pack there.',
    noneFound: {
      before: 'No launcher was found on this computer. Install the Minecraft Launcher from ',
      link: 'minecraft.net',
      after: ', then return here, or select the folder of another launcher.',
    },
    notThere: (name: string) =>
      `${name} is not installed on this computer. Install it first, or select another launcher.`,
    ownProfile:
      'The pack gets its own profile or instance. Other worlds, packs and settings are not changed.',
    pickFolder: 'Select the instance folder',
    pickAnother: 'Select another folder',
    picked: (folder: string) => `Install location: ${folder}`,
    instances: 'Instances found on this computer:',
    folderProblems: {
      'not-found': 'The folder does not exist.',
      'not-a-folder': 'The path is a file, not a folder.',
      'not-absolute': 'The path is not a full folder path.',
      empty: 'No folder selected.',
    },
    needFolder: 'Select the instance folder first.',
    continue: 'Continue',
    back: 'Back',
    serverTitle: 'Server',
    serverSet: (address: string) => `Home shows the status of ${address}.`,
    skip: 'Skip',
    installTitle: 'Install',
    installLead: 'Select optional mods, then install. Installation takes a few minutes.',
    goHome: 'Go to Home',
  },

  extras: {
    title: 'Extras & graphics',
    loading: 'Reading video settings',
    failed: 'Video settings could not be read.',
    tryAgain: 'Retry',
    notInstalled: 'Install the pack from Home first. Graphics levels are set here afterwards.',
    graphics: 'Graphics',
    level: 'Graphics level',
    levels: { low: 'Low', medium: 'Medium', high: 'High' } satisfies Record<GraphicsLevel, string>,
    levelNotes: {
      low: 'For older laptops: short view distance, fast leaves, no clouds or shadows.',
      medium: "For most computers: the server's full view distance at a stable frame rate.",
      high: 'For gaming computers: long view distance, 3D clouds and all effects.',
    } satisfies Record<GraphicsLevel, string>,
    ownMix:
      'Custom video settings are in use. Selecting a level replaces view distance, leaves, particles, shadows, clouds and lighting.',
    suits: (level: string) =>
      `Recommended for this computer: ${level}. Individual settings remain adjustable in the game's Video Settings.`,
    apply: 'Apply',
    undo: 'Undo',
    saving: 'Saving',
    saved: 'Saved. Takes effect at the next game start.',
    mods: 'Optional mods',
    modsFailed: 'Optional mods could not be read.',
    modsOffline:
      "The pack's optional mod list could not be downloaded from GitHub. Check the internet connection.",
    applyMods: (n: number) => plural(n, 'Apply 1 change', `Apply ${n} changes`),
  },

  settings: {
    title: 'Settings',
    game: 'Game',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, installation "CosmioCraft"',
      sklauncher: 'SKlauncher, profile "CosmioCraft"',
      other: 'Another launcher, with a dedicated CosmioCraft instance',
    } satisfies Record<LauncherId, string>,
    noLauncher: 'Not selected. The pack installation asks for it.',
    gameFolder: 'Game folder',
    noGameFolder: 'None. The pack installation creates one.',
    openFolder: 'Open folder',
    opened: {
      windows: 'Opened in File Explorer.',
      mac: 'Opened in Finder.',
      linux: 'Opened in the file manager.',
    } satisfies Record<Platform, string>,
    memory: 'Game memory',
    memoryLoading: 'Reading launcher settings',
    gb: (gb: number) => `${gb} GB`,
    memoryRight: (computerGb: number) =>
      `Recommended for this pack on this computer (${computerGb} GB installed).`,
    memoryLow: 'Too little for this pack: the game may stutter or crash.',
    memoryHigh: 'More than the pack needs; less memory remains for other programs.',
    memoryElsewhere: (gb: number, computerGb: number) =>
      `Set in the launcher, for the CosmioCraft instance. Recommended: ${gb} GB (this computer has ${computerGb} GB).`,
    memoryNoProfile:
      'The launcher has no CosmioCraft installation yet. The pack installation creates one.',
    save: 'Save',
    saving: 'Saving',
    undo: 'Undo',
    memorySaved: (gb: number) => `Saved. The game uses ${gb} GB from its next start.`,
    server: 'Server',
    serverAddress: 'Server address',
    noServer: 'Not set. The server operator provides the address.',
    change: 'Change',
    app: 'App',
    language: 'Language',
    version: 'Version',
    fix: 'Maintenance',
    cleanup: {
      name: 'Clean up old files',
      about:
        'Searches for files left by earlier installs: downloaded releases, helper scripts, temporary files, the old PowerShell menu and extra launcher installations.',
      look: 'Search',
      looking: 'Searching',
      nothing: 'No leftover files found.',
      found: (n: number) => plural(n, '1 leftover item found.', `${n} leftover items found.`),
      kinds: {
        'release-download': 'Downloaded release',
        'helper-script': 'Helper script',
        'temp-files': 'Temporary files',
        'old-menu': 'Old PowerShell menu',
        'launcher-profile': 'Launcher installation',
        'other-game-folder': 'Another game folder',
      } satisfies Record<LeftoverKind, string>,
      worlds: (n: number) => plural(n, 'contains 1 world', `contains ${n} worlds`),
      folderWarning: 'Removing a selected game folder also removes its worlds and screenshots.',
      move: {
        windows: 'Move selected to the Recycle Bin',
        mac: 'Move selected to the Trash',
        linux: 'Move selected to the Trash',
      } satisfies Record<Platform, string>,
      moving: 'Removing',
      removed: (n: number) => plural(n, '1 item removed.', `${n} items removed.`),
      failed: (names: string[]) =>
        `${list(names)} could not be removed. Close any program using it and retry.`,
    },
    reinstall: {
      name: 'Clean reinstall',
      about:
        'For an installation that Check and repair cannot fix. The game folder is set aside, the pack is installed fresh, and worlds, screenshots, settings and keys are restored.',
      notInstalled: 'The pack is not installed.',
      sharedFolder:
        "The game folder also contains Minecraft's own files and cannot be set aside. Check and repair on the Help page fixes the pack's files.",
      start: 'Reinstall',
      question:
        'Reinstall CosmioCraft from scratch? All mods are downloaded again, which takes a few minutes. Close Minecraft and the launcher first.',
      confirm: 'Reinstall',
      cancel: 'Cancel',
      stop: 'Stop',
      done: (version: string) =>
        `CosmioCraft ${version} is reinstalled; worlds, screenshots, settings and keys are restored.`,
      checkFirst:
        'The previous game folder is kept. Remove it after starting the game once and checking the worlds.',
      oldFolders: (n: number) =>
        plural(
          n,
          'A previous game folder from a clean reinstall remains:',
          `${n} previous game folders from clean reinstalls remain:`,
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
        'Removes the pack from this computer: its mods and its launcher installation. Minecraft, other installations and NeoForge remain.',
      notInstalled: 'The pack is not installed.',
      start: 'Uninstall',
      question: 'Uninstall CosmioCraft? Worlds remain in the game folder unless deleted manually.',
      folderToo: {
        windows:
          'Also move the whole game folder to the Recycle Bin. Worlds, screenshots and settings are moved to Documents first.',
        mac: 'Also move the whole game folder to the Trash. Worlds, screenshots and settings are moved to Documents first.',
        linux:
          'Also move the whole game folder to the Trash. Worlds, screenshots and settings are moved to Documents first.',
      } satisfies Record<Platform, string>,
      confirm: 'Uninstall',
      cancel: 'Cancel',
      working: 'Uninstalling',
      done: 'CosmioCraft is uninstalled.',
      worldsStay: 'Worlds remain in the game folder.',
      keptIn: (path: string) => `Worlds, screenshots and settings were moved to ${path}.`,
      folderLeft: (path: string) => `The game folder could not be removed and remains at ${path}.`,
      modsLeft: (path: string) => `The pack's mods could not be removed; they remain in ${path}.`,
    },
  },

  help: {
    title: 'Help',
    loading: 'Reading the last game session',
    failed: 'The last game session could not be read.',
    tryAgain: 'Retry',
    notInstalled: 'After the pack is installed, this page shows the cause of any game crash.',
    neverPlayed:
      'The game has not been started with the pack yet. This page shows the cause of any crash.',
    normal: 'The last game session ended normally.',
    running: 'The game appears to be running.',
    unfinished:
      'The last game session ended without closing: the game froze and was terminated, or the computer shut down.',
    crashed: 'The last game session crashed',
    today: (time: string) => `Today at ${time}`,
    yesterday: (time: string) => `Yesterday at ${time}`,
    cause: {
      outOfMemory: (gb: number) =>
        `Minecraft ran out of memory: the pack needs more than the ${gb} GB assigned.`,
      outOfMemoryUnknown: 'Minecraft ran out of memory: the pack needs more than was assigned.',
      computerOutOfMemory:
        'The computer ran out of memory while the game was running. Close other programs, such as web browsers, before playing.',
      modMissing: (names: string[]) =>
        `Mods are missing or have a version another mod rejects: ${list(names)}.`,
      modLoadingFailed: (names: string[]) =>
        names.length === 0
          ? 'NeoForge could not load the mods.'
          : `NeoForge could not load ${list(names)}.`,
      modFilesHint:
        "Typical causes: a damaged file, or a manually added mod that does not match the pack's versions.",
      wrongJava: (found: number, needed: number) =>
        `The game started with Java ${found}; the pack requires Java ${needed}.`,
      wrongJavaUnknown: (needed: number) =>
        `The game started with an incompatible Java version. The pack requires Java ${needed}.`,
      graphicsDriver: 'The game crashed in the graphics driver.',
      graphicsDriverNamed: (driver: string) =>
        `The game crashed in the graphics driver (${driver}).`,
      modError: (names: string[]) =>
        names.length === 0 ? 'A mod encountered an error.' : `The game crashed in ${list(names)}.`,
      modChangeFailed: (names: string[]) =>
        names.length === 0
          ? "A mod could not modify the game code. This occurs when a mod does not match the pack's versions."
          : `${list(names)} could not modify the game code. This occurs when a mod does not match the pack's versions.`,
      unknown: 'The game log does not state a cause.',
    },
    javaFix: {
      official:
        'In the Minecraft Launcher, edit the CosmioCraft installation, open More options and clear the Java executable field, so the launcher uses its bundled Java.',
      sklauncher: 'In SKlauncher, open the CosmioCraft profile settings and set Java to automatic.',
      other: 'Configure the launcher to use Java 21 for the CosmioCraft instance.',
    } satisfies Record<LauncherId, string>,
    driverFix: {
      nvidia: 'Install the latest driver from NVIDIA, then restart the computer.',
      amd: 'Install the latest driver from AMD, then restart the computer.',
      intel: 'Install the latest driver from Intel, then restart the computer.',
      apple: 'Install the latest macOS update from System Settings.',
    } satisfies Record<GpuVendor, string>,
    driverFixUnknown:
      "Install the latest graphics driver from the manufacturer's website, then restart the computer.",
    driverPage: {
      nvidia: "NVIDIA's driver page",
      amd: "AMD's driver page",
      intel: "Intel's driver page",
    },
    memorySuits: (computerGb: number, gb: number) =>
      `This computer has ${computerGb} GB; the game can use ${gb} GB.`,
    memoryRaised: (gb: number) => `The game now has ${gb} GB, more than at the time of the crash.`,
    memoryAtMost:
      'The game already had the maximum this computer can spare. Close other programs before playing, or select a lower graphics level.',
    memoryInLauncher: (gb: number) =>
      `Assign ${gb} GB in the launcher settings for the CosmioCraft instance.`,
    memoryLess: (gb: number, computerGb: number) =>
      `The game is also set to use ${gb} GB of this computer's ${computerGb} GB.`,
    giveMemory: (gb: number) => `Assign ${gb} GB to the game`,
    memoryDone: (gb: number) => `Saved. The game uses ${gb} GB from its next start.`,
    sendReport:
      'If the problem recurs, create a problem report below and send it to the server operator.',
    showDetails: 'Show game log excerpt',
    hideDetails: 'Hide game log excerpt',
    from: (file: string) => `From ${file}`,
    tools: 'Tools',
    repairHint: 'Check and repair below restores any missing or damaged pack file.',
    repair: {
      heading: 'Check and repair',
      about:
        'Verifies every pack file and the launcher installation, and restores anything missing or damaged.',
      start: 'Check and repair',
    },
    report: {
      heading: 'Problem report',
      about:
        'A single file with logs, crash reports and pack details, for the server operator. Sign-in tokens, user names and folder names are removed.',
      make: 'Create report',
      making: 'Creating report',
      saved: {
        desktop: 'Saved to the Desktop as',
        downloads: 'Saved to the Downloads folder as',
      },
      show: 'Show in folder',
    },
    common: {
      heading: 'Common problems',
      wontStart: {
        question: 'Game does not start',
        answer:
          'A crash during loading is explained on this page as soon as it occurs. Without an explanation, use Check and repair above to restore missing or damaged pack files. If the problem persists, create a problem report and send it to the server operator.',
      },
      cantJoin: {
        question: 'Cannot join the server',
        answer: [
          { page: 'home', text: 'Home' },
          ' shows the server status and whether a newer pack is available. An in-game message about mismatched mods or versions indicates an outdated pack. A server that does not respond may be restarting.',
        ] satisfies Linked,
      },
      slow: {
        question: 'Low frame rate or stuttering',
        answer: (gb: number): Linked => [
          'Select Low or Medium on ',
          { page: 'extras', text: 'Extras & graphics' },
          `. If the game has less than ${gb} GB of memory, increase it in `,
          { page: 'settings', text: 'Settings' },
          '.',
        ],
      },
      crosshair: {
        question: 'Symbol next to the crosshair',
        answer: (key: string) =>
          `Quark's rotation lock is on: every placed block faces the same direction. ${key} toggles it.`,
        noKey: [
          "Quark's rotation lock is on: every placed block faces the same direction. It has no key assigned. On ",
          { page: 'controls', text: 'Controls' },
          ', use the pack default for it, then press that key.',
        ] satisfies Linked,
      },
      looks: {
        question: 'Game looks different',
        answer: (key: string) => `${key} toggles Iris shaders. Press ${key} again to switch back.`,
      },
    },
  },

  server: {
    heading: 'Server',
    askAddress: 'Enter the server address. The server operator provides it.',
    addressLabel: 'Server address',
    save: 'Save',
    cancel: 'Cancel',
    change: 'Change',
    checkAgain: 'Check again',
    checking: 'Checking',
    invalid: 'Not a valid server address. Examples: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'The address could not be saved. Retry.',
    checkFailed: 'The server status could not be checked. Retry.',
    online: (n: number) =>
      n === 0 ? 'Online, no players' : plural(n, 'Online, 1 player', `Online, ${n} players`),
    morePlayers: (n: number) => `and ${n} more`,
    problem: {
      'not-found': 'The address does not lead to a server. Check it for typos.',
      'no-answer': 'No response. The server may be restarting.',
      refused: 'Offline. The host is reachable, but the server is not running.',
      'bad-reply': 'The address answered, but not as a Minecraft server.',
    } satisfies Record<ServerProblem, string>,
  },
};

export type Texts = typeof en;
