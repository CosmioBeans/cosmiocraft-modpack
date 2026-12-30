// Every text a player sees, in English. Each other language has a file with the same texts, which all.ts lists.
// Spanish must have every text; in the other languages a missing text shows in English (see Translation).
import type {
  ActionProblem,
  CheckLimit,
  CheckProblem,
  FreezeCause,
  GpuVendor,
  GraphicsLevel,
  LauncherId,
  LeftoverKind,
  NotCounted,
  PackState,
  Platform,
  ServerProblem,
  SlowPart,
  TaskStep,
} from '../../shared/types.ts';
import type { AppUpdateProblem } from '../../shared/update.ts';
import type { WorldKey } from '../../shared/worlds.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

/** A link to another page of the app, inside a sentence. */
export interface PageLink {
  page: 'home' | 'controls' | 'extras' | 'settings' | 'performance';
  text: string;
}

/** A sentence with links to other pages in it. */
export type Linked = (string | PageLink)[];

const launcher = {
  official: 'the Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'the launcher',
} satisfies Record<LauncherId, string>;

/** The same names at the start of a sentence. */
const launcherOpens = {
  official: 'The Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'The launcher',
} satisfies Record<LauncherId, string>;

export const en = {
  languageName: 'English',
  /** For numbers, dates and lists, by Intl. */
  locale: 'en',
  startFailed: 'CosmioCraft could not start. Close the app and open it again.',

  nav: {
    label: 'Pages',
    home: 'Home',
    guide: 'Pack Guide',
    screenshots: 'Screenshots',
    controls: 'Controls',
    extras: 'Extras & Graphics',
    performance: 'Performance',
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
    'rate-limited':
      'GitHub is limiting requests from this connection for now. Retry later; the limit lifts within an hour.',
    'needs-newer-app':
      'This pack version needs a newer version of the app. Update the app first, then retry.',
    'bad-release':
      'The pack release on GitHub is incomplete or damaged, so it cannot be installed. Retry later.',
    'cant-tell':
      'The app cannot tell whether Minecraft is running. Close the game, then confirm that it is closed.',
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
    'launcher-start':
      "The launcher could not be started from the app. Open it from the system's own menu.",
    'missing-requirement': 'A selected optional mod requires another one. Select both, or neither.',
    'not-enough-space': 'Not enough disk space for the pack. Free some space and retry.',
    'java-download':
      'Java 21, required by the NeoForge installer, could not be downloaded. Check the internet connection and retry.',
    neoforge:
      'The NeoForge installer failed. Retry; if it fails again, create a problem report on the Help page.',
    'shared-folder':
      "The game folder also contains Minecraft's own files and cannot be set aside. Use Check and Repair on the Help page instead.",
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
    check: 'Check for Updates',
    checkAgain: 'Check Again',
    checking: 'Checking for App Updates',
    current: 'The app is up to date.',
    downloading: (version: string, percent: number) => `Downloading App ${version}: ${percent}%`,
    downloadingAny: (version: string) => `Downloading App ${version}`,
    failed: {
      offline: 'App update check failed: GitHub is unreachable.',
      'rate-limited': 'App update check failed: GitHub is limiting requests for now.',
      damaged: 'The app update arrived damaged. It is downloaded again at the next check.',
      unsigned:
        "The newer app version on GitHub is not signed with the pack's key. It was not installed.",
      disk: 'The app update could not be saved. Check the free disk space.',
      unknown: 'The app update failed. The app tries again later.',
    } satisfies Record<AppUpdateProblem, string>,
    limitedUntil: (time: string) =>
      `App update check failed: GitHub is limiting requests until ${time}.`,
    ready: (version: string) => `App ${version} is ready to install.`,
    restart: 'Restart to Update',
    /** A Mac app that wasn't moved to Applications can't replace itself. */
    out: (version: string) => `App ${version} is available.`,
    download: 'Download',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page: string) => `${page} - CosmioCraft`,
  /** The menu of the app's icon in the system's tray. */
  tray: {
    open: 'Open CosmioCraft',
    quit: 'Quit',
  },
  /** The system's notices about the server. */
  notices: {
    back: {
      title: 'The Server Is Online',
      body: (address: string, players: number) =>
        players === 0
          ? `${address} answers again. Nobody is online yet.`
          : `${address} answers again. ${players === 1 ? '1 player is' : `${players} players are`} online.`,
    },
    joined: {
      /** The first players by name, and how many more; without names, all of them are counted. */
      title: (names: readonly string[], others: number) => {
        if (names.length === 0) {
          return others === 1
            ? 'A Player Joined the Server'
            : `${others} Players Joined the Server`;
        }
        if (others > 0) return `${names.join(', ')} and ${others} More Joined the Server`;
        const last = names.at(-1) ?? '';
        if (names.length === 1) return `${last} Joined the Server`;
        return `${names.slice(0, -1).join(', ')} and ${last} Joined the Server`;
      },
      body: (address: string, players: number) =>
        `${players === 1 ? '1 player is' : `${players} players are`} online at ${address}.`,
    },
  },
  jobs: {
    kinds: {
      install: 'Installing the Pack',
      update: 'Updating the Pack',
      repair: 'Repairing the Pack',
      reinstall: 'Reinstalling the Pack',
      extras: 'Changing the Extras',
      uninstall: 'Uninstalling the Pack',
      cleanup: 'Cleaning Up Old Files',
      settings: 'Saving a Change to the Game',
      check: 'Checking the Pack Files',
    },
    withPercent: (name: string, percent: number) => `${name}, ${percent}%`,
    closeStops: (job: string) => `${job}. Closing the app now stops it.`,
    closeWaits: (job: string) =>
      `${job}. It can no longer stop, so the app closes once it is done.`,
    stopAndClose: 'Stop and Close',
    closeWhenDone: 'Close When It Is Done',
    keepOpen: 'Keep the App Open',
    closing: 'The app closes as soon as this is done.',
  },
  broken: {
    title: 'This Page Stopped Working',
    about: 'An error occurred while showing this page. The rest of the app still works.',
    home: 'Go to Home',
    again: 'Retry',
  },
  gameCheck: {
    closed: 'Minecraft Is Closed',
    retryNow: 'Retry the change now.',
  },
  /**
   * Where the game was when it stopped, as the pack's CosmioCraft mod noted it, after "Stopped" (texts/place.ts
   * picks one).
   */
  gamePlace: {
    loading: 'while loading',
    titleScreen: 'at the title screen or a menu',
    joining: 'while joining a world',
    joiningServer: (server: string) => `while joining ${server}`,
    inWorld: 'in a world',
    inServer: (server: string) => `in a world on ${server}`,
    singleplayer: 'in a singleplayer world',
    closed: 'after closing normally',
  },

  /** Keys and mouse buttons, as the keys are labeled and the game's Controls screen names them. */
  keyNames: {
    notSet: 'Not Set',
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
      up: 'Up Arrow',
      down: 'Down Arrow',
      left: 'Left Arrow',
      right: 'Right Arrow',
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
      left: 'Left Click',
      right: 'Right Click',
      middle: 'Middle Click',
      '4': 'Mouse 4 (Back)',
      '5': 'Mouse 5 (Forward)',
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
      'key.forward': 'Walk Forwards',
      'key.back': 'Walk Backwards',
      'key.left': 'Strafe Left',
      'key.right': 'Strafe Right',
      'key.jump': 'Jump',
      'key.sneak': 'Sneak',
      'key.sprint': 'Sprint',
      'key.attack': 'Attack/Destroy',
      'key.use': 'Use Item/Place Block',
      'key.pickItem': 'Pick Block',
      'key.inventory': 'Open/Close Inventory',
      'key.drop': 'Drop Selected Item',
      'key.swapOffhand': 'Swap Item with Offhand',
      'key.chat': 'Open Chat',
      'key.command': 'Open Command',
      'key.playerlist': 'List Players',
      'key.screenshot': 'Take Screenshot',
      'key.togglePerspective': 'Toggle Perspective',
      'key.smoothCamera': 'Toggle Cinematic Camera',
      'key.fullscreen': 'Toggle Fullscreen',
      'key.spectatorOutlines': 'Highlight Players (Spectators)',
      'key.advancements': 'Advancements',
      'key.socialInteractions': 'Social Interactions Screen',
      'key.saveToolbarActivator': 'Save Hotbar Activator',
      'key.loadToolbarActivator': 'Load Hotbar Activator',
    },
    hotbar: (slot: string) => `Hotbar Slot ${slot}`,
  },

  home: {
    checking: 'Checking the Pack',
    failed: 'Pack Check Failed',
    failedLead: 'The game folder could not be read.',
    tryAgain: 'Retry',
    title: {
      ready: 'Ready to Play',
      update: 'Update Available',
      'not-installed': 'Not Installed',
    } satisfies Record<PackState, string>,
    readyLead: (version: string, name: LauncherId | null) =>
      name === 'other'
        ? `CosmioCraft ${version} is installed. To play, start its instance in the launcher.`
        : `CosmioCraft ${version} is installed. To play, open ${launcher[name ?? 'official']}, select CosmioCraft and press Play.`,
    /** With the button that opens the launcher. */
    openLead: (version: string, name: LauncherId | null) =>
      `CosmioCraft ${version} is installed. ${launcherOpens[name ?? 'official']} opens with CosmioCraft selected; Play starts the game.`,
    openLauncher: 'Open the Launcher',
    openingLauncher: 'Opening the Launcher',
    updateLead: (installed: string, latest: string) =>
      `CosmioCraft ${latest} is available (installed: ${installed}). The server may refuse an older pack.`,
    notInstalledLead:
      'The pack installs into the existing Minecraft launcher. Installation takes a few minutes; existing worlds and settings are not changed.',
    setUp: 'Set Up',
    updateNow: 'Update Now',
    crashed: 'The last game session crashed.',
    seeWhy: 'View Details',
    offline: 'GitHub is unreachable; a newer pack may be available.',
    noRelease: 'No pack release on GitHub yet.',
    rateLimited:
      'GitHub is limiting requests from this connection for now; a newer pack may be available. The app checks again later.',
    rateLimitedUntil: (time: string) =>
      `GitHub is limiting requests from this connection until ${time}; a newer pack may be available.`,
    needsNewerApp: (version: string, app: string) =>
      `CosmioCraft ${version} needs app ${app} or later. Update the app first; the sidebar shows when the update is ready.`,
    needsNewerAppAny: (version: string) =>
      `CosmioCraft ${version} needs a newer version of this app. Update the app first; the sidebar shows when the update is ready.`,
    badRelease: (version: string) =>
      `CosmioCraft ${version} is on GitHub, but its files are incomplete or damaged, so it cannot be installed yet.`,
    badReleaseAny:
      'The newest pack release on GitHub is incomplete or damaged, so it cannot be installed yet.',
    cacheDisk:
      "The app's cache folder cannot be written, so the newest pack cannot be read. Check the free disk space.",
    whatsNew: (version: string) => `Changes in ${version}`,
    allReleases: 'All Releases',
    releasePage: 'Release Page',
    noNotes: 'This release has no notes.',
    serverTitle: 'Server on Another Version',
    serverLead: (server: string, installed: string) =>
      `The server runs CosmioCraft ${server}; this computer has ${installed}. The server may refuse a different version.`,
    versions: { installed: 'Installed', newest: 'Newest Release', server: 'Server' },
    installVersion: (version: string) => `Install ${version}`,
    serverReason: (version: string) => `The server runs ${version}.`,
    serverNotPublished: (version: string) =>
      `The server reports CosmioCraft ${version}, which is not a published release, so nothing is installed for it.`,
    back: (version: string) => `Back to ${version}`,
    backReason: (version: string) => `${version} is the version before the last update.`,
    cancel: 'Cancel',
    changes: {
      heading: (from: string, to: string) => `From ${from} to ${to}`,
      added: (names: string[]) => `Mods Added: ${list(names)}`,
      removed: (names: string[]) => `Mods Removed: ${list(names)}`,
      updated: (names: string[]) => `Mods Updated: ${list(names)}`,
      chaptersAdded: (titles: string[]) => `New Quest Chapters: ${list(titles)}`,
      chaptersRemoved: (titles: string[]) => `Quest Chapters Removed: ${list(titles)}`,
      keysAdded: (labels: string[]) => `New Keys: ${list(labels)}`,
      more: (n: number) => `${n} more`,
      none: 'The mods, quest chapters and keys stay the same.',
    },
  },

  controls: {
    title: 'Controls',
    loading: 'Reading Key Bindings',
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
    reset: 'Reset All Keys to the Pack Layout',
    resetQuestion:
      'All keys return to the pack layout, including changed ones. A copy of the current settings is saved to backups in the game folder.',
    resetConfirm: 'Reset Keys',
    cancel: 'Cancel',
    resetDone: 'Keys reset to the pack layout. The change takes effect at the next game start.',
    groups: 'Key Groups',
    allGroups: 'All Keys',
    find: 'Find a Key',
    findHint: 'Name or Key, e.g. Alt+Y',
    noMatch: (query: string) => `No key matches "${query}".`,
    notSet: 'Not Set',
    packKey: (name: string) => `Pack Default: ${name}.`,
    usePackKey: 'Use Pack Default',
    sameKeyAs: (labels: string[]) => `Same key as ${labels.join(', ')}.`,
    changeHint: 'Select a key to change it. The game must be closed.',
    /** The key's button, for screen readers: the action and its key now. */
    changeKey: (label: string, key: string) => `${label}: ${key}. Change`,
    recording: (label: string) => `New Key for ${label}`,
    pressKey: 'Press a Key or Click Here',
    noKey: 'No Key',
    keyUnusable: 'The game cannot use that key.',
    keySet: 'Key changed. The change takes effect at the next game start.',
    /** The keys on one sheet of paper: its two buttons, where a saved one is, and the sheet's own texts. */
    sheet: {
      print: 'Print Keys',
      save: 'Save as PDF',
      saving: 'Saving',
      saved: {
        desktop: 'Saved to the Desktop as',
        downloads: 'Saved to the Downloads folder as',
      },
      show: 'Show in Folder',
      title: 'CosmioCraft Keys',
      listed: (n: number) => plural(n, '1 Key', `${n} Keys`),
      leftOut: (n: number) =>
        plural(
          n,
          '1 action has no key and is not listed.',
          `${n} actions have no key and are not listed.`,
        ),
    },
  },

  install: {
    removedBackups: {
      windows: (names: string[]) =>
        `Older backups of the mods folder were moved to the Recycle Bin: ${list(names)}.`,
      mac: (names: string[]) =>
        `Older backups of the mods folder were moved to the Trash: ${list(names)}.`,
      linux: (names: string[]) =>
        `Older backups of the mods folder were moved to the Trash: ${list(names)}.`,
    },
    preparing: 'Checking Required Changes',
    steps: {
      'pack-data': 'Downloading Pack Data',
      checking: 'Checking Files',
      java: 'Downloading Java 21',
      neoforge: 'Installing NeoForge',
      mods: 'Downloading Mods',
      settings: 'Applying Keys and Settings',
      profile: 'Adding CosmioCraft to the Launcher',
      moving: 'Moving Old Files',
      removing: 'Removing Files',
    } satisfies Record<TaskStep, string>,
    filesDone: (done: number, total: number) => `${done} of ${total} Files`,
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
    newExtras: 'New Optional Mods',
    extras: 'Optional Mods',
    needs: (names: string[]) => `Requires ${list(names)}.`,
    comesWith: (names: string[]) => `Comes with ${list(names)}.`,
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
    check: {
      allMatch: (n: number, version: string) =>
        plural(
          n,
          `The pack file matches CosmioCraft ${version}.`,
          `All ${n} pack files match CosmioCraft ${version}.`,
        ),
      differ: (n: number, version: string) =>
        plural(
          n,
          `1 difference from CosmioCraft ${version}:`,
          `${n} differences from CosmioCraft ${version}:`,
        ),
      missing: 'Missing',
      changed: 'Changed: Damaged or Another Build',
      disabled: 'Turned Off',
      extra: 'Not in the Pack',
      neoForgeOther: (found: string, needed: string) =>
        `Version ${found}; the Pack Needs ${needed}`,
      neoForgeMissing: (needed: string) => `Version ${needed} Is Not Installed`,
      more: (n: number) => `and ${n} more`,
    },
    movedAdded: (n: number, folder: string) =>
      plural(
        n,
        `1 mod that is not part of the pack was moved to backups/${folder} in the game folder.`,
        `${n} mods that are not part of the pack were moved to backups/${folder} in the game folder.`,
      ),
  },

  setup: {
    existing: {
      installed: (version: string) =>
        `CosmioCraft ${version} is already installed on this computer.`,
      folder: (folder: string) => `Game Folder: ${folder}`,
      launcher: (name: string) => `Launcher: ${name}`,
      use: 'Use This Installation',
      orAgain:
        'The app then manages it in its current folder. To set it up again, use the steps below.',
      played: 'Folders the Pack Was Played In',
      playedNote: 'Installing into one of them keeps its worlds and settings.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version: string) => `This instance has NeoForge ${version}, which the pack needs.`,
      missing: (neoForge: string, minecraft: string) =>
        `This instance has no NeoForge. In the launcher, add NeoForge ${neoForge} for Minecraft ${minecraft} to it first.`,
      wrong: (has: string, neoForge: string) =>
        `This instance has NeoForge ${has}, but the pack needs NeoForge ${neoForge}. Change it in the launcher first.`,
      needs: (neoForge: string, minecraft: string) =>
        `The instance needs Minecraft ${minecraft} with NeoForge ${neoForge}.`,
      listVersion: (launcher: string, version: string) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher: string) => `${launcher}, Without NeoForge`,
    },
    steps: { launcher: 'Launcher', server: 'Server', install: 'Install' },
    stepsLabel: 'Setup Steps',
    settingsSetAside: (file: string) =>
      `The app's settings file could not be read and was kept as ${file}. The setup starts again.`,
    looking: 'Searching for Launchers',
    launcherTitle: 'Minecraft Launcher',
    launcherLead:
      'CosmioCraft installs the pack into an existing launcher. Signing in and starting the game stay in that launcher.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Another Launcher',
    } satisfies Record<LauncherId, string>,
    foundAt: (folder: string) => `Found. Game Folder: ${folder}`,
    found: 'Found on This Computer',
    notFound: 'Not Found on This Computer',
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
    pickFolder: 'Select the Instance Folder',
    pickAnother: 'Select Another Folder',
    picked: (folder: string) => `Install Location: ${folder}`,
    select: 'Select',
    instances: 'Instances Found on This Computer',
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
    skipNote: 'The pack also plays without a server. The address can be entered later on Home.',
    installTitle: 'Install',
    installLead: 'Select optional mods, then install. Installation takes a few minutes.',
    goHome: 'Go to Home',
    firstStart: 'The first start of the game takes longer than later ones.',
  },

  extras: {
    title: 'Extras & Graphics',
    loading: 'Reading Video Settings',
    failed: 'Video settings could not be read.',
    tryAgain: 'Retry',
    notInstalled: 'Install the pack from Home first. Graphics levels are set here afterwards.',
    graphics: 'Graphics',
    level: 'Graphics Level',
    levels: { low: 'Low', medium: 'Medium', high: 'High' } satisfies Record<GraphicsLevel, string>,
    levelNotes: {
      low: 'For older laptops: short view distance, fast leaves, light effects, no clouds or shadows.',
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
    mods: 'Optional Mods',
    modsFailed: 'Optional mods could not be read.',
    /** The shader packs that come with an extra, each with a picture of the same place. */
    shaders: {
      title: 'Shader Packs',
      count: (n: number) => plural(n, '1 Shader Pack', `${n} Shader Packs`),
      note: (extra: string) =>
        `Installed with ${extra}. Each picture shows the same place in the Overworld with that shader pack at its own settings. A shader pack is chosen in the game, in Iris's shader pack menu.`,
      choose: 'Shader Pack',
      off: 'No Shader Pack',
      offDetail: 'The game as the pack draws it.',
      noPicture: 'No picture of this shader pack yet.',
    },
    modsOffline:
      "The pack's optional mod list could not be downloaded from GitHub. Check the internet connection.",
    applyMods: (n: number) => plural(n, 'Apply 1 Change', `Apply ${n} Changes`),
  },

  settings: {
    title: 'Settings',
    game: 'Game',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, Installation "CosmioCraft"',
      sklauncher: 'SKlauncher, Profile "CosmioCraft"',
      other: 'Another Launcher, with a Dedicated CosmioCraft Instance',
    } satisfies Record<LauncherId, string>,
    noLauncher: 'Not selected. Installing the pack asks for it.',
    gameFolder: 'Game Folder',
    noGameFolder: 'None. Installing the pack creates one.',
    openFolder: 'Open Folder',
    opened: {
      windows: 'Opened in File Explorer.',
      mac: 'Opened in Finder.',
      linux: 'Opened in the file manager.',
    } satisfies Record<Platform, string>,
    memory: 'Game Memory',
    memoryLoading: 'Reading Launcher Settings',
    gb: (gb: number) => `${gb} GB`,
    memoryRight: (computerGb: number) =>
      `Recommended for this pack on this computer (${computerGb} GB installed).`,
    memoryLow: 'Too little for this pack: the game may stutter or crash.',
    memoryHigh: 'More than the pack needs; less memory remains for other programs.',
    memoryElsewhere: (gb: number, computerGb: number) =>
      `Set in the launcher, for the CosmioCraft instance. Recommended: ${gb} GB (this computer has ${computerGb} GB).`,
    memoryNoProfile:
      'The launcher has no CosmioCraft installation yet. Installing the pack creates one.',
    save: 'Save',
    saving: 'Saving',
    undo: 'Undo',
    memorySaved: (gb: number) => `Saved. The game uses ${gb} GB from its next start.`,
    server: 'Server',
    serverAddress: 'Server Address',
    notices: 'Server Notices',
    noticesDetail: {
      windows:
        'A system notice when the server is online again or a player joins, except while the game runs on this computer. With notices on, the app stays in the notification area after its window closes; its icon there has Quit.',
      mac: 'A system notice when the server is online again or a player joins, except while the game runs on this computer. With notices on, the app stays open in the Dock after its window closes.',
      linux:
        'A system notice when the server is online again or a player joins, except while the game runs on this computer. With notices on, the app stays in the system tray after its window closes; its icon there has Quit.',
    } satisfies Record<Platform, string>,
    change: 'Change',
    app: 'App',
    language: 'Language',
    version: 'Version',
    fix: 'Maintenance',
    cleanup: {
      listTitle: 'Leftovers Found',
      name: 'Clean Up Old Files',
      about:
        'Searches for files left by earlier installs: downloaded releases, helper scripts, temporary files, the old PowerShell menu and extra launcher installations.',
      look: 'Search',
      looking: 'Searching',
      nothing: 'No leftovers found.',
      found: (n: number) => plural(n, '1 leftover found.', `${n} leftovers found.`),
      kinds: {
        'release-download': 'Downloaded Release',
        'helper-script': 'Helper Script',
        'temp-files': 'Temporary Files',
        'old-menu': 'Old PowerShell Menu',
        'launcher-profile': 'Launcher Installation',
        'other-game-folder': 'Another Game Folder',
      } satisfies Record<LeftoverKind, string>,
      worlds: (n: number) => plural(n, 'contains 1 world', `contains ${n} worlds`),
      folderWarning: 'Removing a selected game folder also removes its worlds and screenshots.',
      move: {
        windows: 'Move Selected to the Recycle Bin',
        mac: 'Move Selected to the Trash',
        linux: 'Move Selected to the Trash',
      } satisfies Record<Platform, string>,
      moving: 'Moving',
      removed: (n: number) => plural(n, '1 item removed.', `${n} items removed.`),
      failed: (names: string[]) =>
        plural(
          names.length,
          `${list(names)} could not be removed. Close any program using it and retry.`,
          `${list(names)} could not be removed. Close any program using them and retry.`,
        ),
    },
    reinstall: {
      name: 'Clean Reinstall',
      about:
        'For an installation that Check and Repair cannot fix. The game folder is set aside, the pack is installed fresh, and worlds, screenshots, settings and keys are restored.',
      notInstalled: 'The pack is not installed.',
      sharedFolder:
        "The game folder also contains Minecraft's own files and cannot be set aside. Check and Repair on the Help page fixes the pack's files.",
      start: 'Reinstall',
      question:
        'Reinstall CosmioCraft from scratch? All mods are downloaded again, and Java 21 (about 50 MB) if NeoForge needs it, which takes a few minutes. Close Minecraft and the launcher first.',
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
      show: 'Show in Folder',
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
      setAside: {
        windows: (count: number) =>
          count === 1
            ? 'The folder set aside by a clean reinstall also goes to the Recycle Bin.'
            : `The ${String(count)} folders set aside by clean reinstalls also go to the Recycle Bin.`,
        mac: (count: number) =>
          count === 1
            ? 'The folder set aside by a clean reinstall also goes to the Trash.'
            : `The ${String(count)} folders set aside by clean reinstalls also go to the Trash.`,
        linux: (count: number) =>
          count === 1
            ? 'The folder set aside by a clean reinstall also goes to the Trash.'
            : `The ${String(count)} folders set aside by clean reinstalls also go to the Trash.`,
      } satisfies Record<Platform, (count: number) => string>,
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
      setAsideLeft: (paths: string[]) =>
        `A folder set aside by a clean reinstall could not be removed and remains: ${paths.join(', ')}.`,
    },
    /** macOS and Linux only: Windows removes the app's data with the app. */
    appData: {
      name: 'App Data',
      about:
        'Settings, downloads, performance checks and the log, which remain after the app is deleted. The installed pack and the worlds are not affected.',
      start: 'Delete',
      question: 'Delete the data of the app? The app closes.',
      confirm: 'Delete and Close',
      cancel: 'Cancel',
      working: 'Closing',
    },
  },

  help: {
    title: 'Help',
    loading: 'Reading the Last Game Session',
    failed: 'The last game session could not be read.',
    tryAgain: 'Retry',
    notInstalled: 'After the pack is installed, this page shows the cause of any game crash.',
    neverPlayed:
      'The game has not been started with the pack yet. This page shows the cause of any crash.',
    normal: 'The last game session ended normally.',
    running: 'The game appears to be running.',
    unfinished:
      'The last game session ended without closing: the game froze and was terminated, or the computer shut down.',
    crashed: 'The Last Game Session Crashed',
    /** From the pack's CosmioCraft mod: where the game was when it crashed or stopped (texts/place.ts). */
    stoppedAt: (place: string) => `The game stopped ${place}.`,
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
        "Typical Causes: A damaged file, or a manually added mod that does not match the pack's versions.",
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
      nvidia: 'Install the newest driver from NVIDIA, then restart the computer.',
      amd: 'Install the newest driver from AMD, then restart the computer.',
      intel: 'Install the newest driver from Intel, then restart the computer.',
      apple: 'Install the newest macOS update from System Settings.',
    } satisfies Record<GpuVendor, string>,
    driverFixUnknown:
      "Install the newest graphics driver from the manufacturer's website, then restart the computer.",
    driverPage: {
      nvidia: "NVIDIA's Driver Page",
      amd: "AMD's Driver Page",
      intel: "Intel's Driver Page",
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
    giveMemory: (gb: number) => `Assign ${gb} GB to the Game`,
    memoryDone: (gb: number) => `Saved. The game uses ${gb} GB from its next start.`,
    sendReport:
      'If the problem recurs, create a problem report below and send it to the server operator.',
    showDetails: 'Show Game Log Excerpt',
    hideDetails: 'Hide Game Log Excerpt',
    from: (file: string) => `From ${file}`,
    tools: 'Tools',
    repairHint: 'Check and Repair below restores any missing or damaged pack file.',
    /** A crash the pack's crash rules know, and its fix. */
    rule: {
      jars: 'Files',
      moveJars: (n: number) =>
        plural(n, 'Move to a Backup Folder', `Move ${n} Files to a Backup Folder`),
      shadersOff: 'Turn Shaders Off',
      shadersAreOff: 'Shaders are off.',
      moved: (n: number, folder: string) =>
        plural(
          n,
          `1 file moved to backups/${folder} in the game folder.`,
          `${n} files moved to backups/${folder} in the game folder.`,
        ),
      restored: "The pack's files are restored.",
      undo: 'Undo',
      undone: 'The change is undone.',
    },
    /** Sending the cleaned game log to mclo.gs (pages/help/LogUpload.tsx). */
    upload: {
      heading: 'Upload Log',
      about:
        'Cleans the game log and shows it before anything is uploaded. Player names, the user folder, addresses, tokens and session ids are removed.',
      prepare: 'Clean Log',
      cleaning: 'Cleaning the Log',
      none: 'No game log yet: the game has not been started with the pack.',
      notice:
        'The upload puts this text on mclo.gs, an outside service, and creates a link that anyone with it can open.',
      preview: (file: string) => `Cleaned ${file}`,
      lines: (n: number) => plural(n, '1 line.', `${n} lines.`),
      linesCut: (n: number) =>
        `${n} lines. The log is longer than mclo.gs keeps; its start and end are included.`,
      send: 'Upload to mclo.gs',
      sending: 'Uploading',
      cancel: 'Cancel',
      sent: 'Log uploaded.',
      sentNote: 'The link opens the log on mclo.gs. Anyone with the link can read it.',
    },
    /** How long the game took to start, from its logs. */
    startTime: {
      last: (seconds: string, version: string) => `Last Start: ${seconds} s (version ${version}).`,
      lastNoVersion: (seconds: string) => `Last Start: ${seconds} s.`,
      previous: (seconds: string, version: string) => `Version ${version}: ${seconds} s.`,
      /**
       * A pack version's recent starts and server joins: `start` and `join` are the two texts under this one, or
       * null for a time no session has.
       */
      version: (version: string, start: string | null, join: string | null) =>
        `Version ${version}: ${[start, join].filter((part) => part !== null).join(', ')}.`,
      /** The median of a version's starts, and how many starts it is of. */
      versionStart: (seconds: string, count: number) =>
        `start ${seconds} s (${plural(count, '1 start', `median of ${count} starts`)})`,
      versionJoin: (seconds: string, count: number) =>
        `server join ${seconds} s (${plural(count, '1 join', `median of ${count} joins`)})`,
      none: 'Start Time: Not in the game logs.',
    },
    repair: {
      heading: 'Check and Repair',
      about:
        'Verifies every pack file and the launcher installation, and restores anything missing or damaged.',
      check: 'Check Files',
      checking: 'Checking Files',
      restore: "Restore the Pack's Files",
      restoreNote:
        'Missing and changed files are downloaded again. Mods that are not part of the pack move to a backup folder in the game folder.',
      neoForgeElsewhere:
        "The launcher's instance settings choose NeoForge: set the version the pack needs there.",
    },
    report: {
      heading: 'Problem Report',
      about:
        'A single file with logs, crash reports and pack details, for the server operator. Sign-in tokens, user names and folder names are removed.',
      make: 'Create Report',
      making: 'Creating Report',
      saved: {
        desktop: 'Saved to the Desktop as',
        downloads: 'Saved to the Downloads folder as',
      },
      show: 'Show in Folder',
    },
    common: {
      heading: 'Common Problems',
      wontStart: {
        question: 'Game Does Not Start',
        answer:
          'A crash during loading is explained on this page as soon as it occurs. Without an explanation, use Check and Repair above to restore missing or damaged pack files. If the problem persists, create a problem report and send it to the server operator.',
      },
      cantJoin: {
        question: 'Cannot Join the Server',
        answer: [
          { page: 'home', text: 'Home' },
          ' shows the server status and whether a newer pack is available. An in-game message about mismatched mods or versions indicates an outdated pack. A server that does not respond may be restarting.',
        ] satisfies Linked,
      },
      slow: {
        question: 'Low Frame Rate or Stuttering',
        answer: (gb: number): Linked => [
          'A check on ',
          { page: 'performance', text: 'Performance' },
          ' names the part that limits the frame rate. Select Low or Medium on ',
          { page: 'extras', text: 'Extras & Graphics' },
          `. If the game has less than ${gb} GB of memory, increase it in `,
          { page: 'settings', text: 'Settings' },
          '.',
        ],
      },
      crosshair: {
        question: 'Symbol Next to the Crosshair',
        answer: (key: string) =>
          `Quark's rotation lock is on: every placed block faces the same direction. ${key} toggles it.`,
        noKey: [
          "Quark's rotation lock is on: every placed block faces the same direction. It has no key assigned. On ",
          { page: 'controls', text: 'Controls' },
          ', use the pack default for it, then press that key.',
        ] satisfies Linked,
      },
      looks: {
        question: 'Game Looks Different',
        answer: (key: string) => `${key} toggles Iris shaders.`,
      },
    },
  },

  guide: {
    title: 'Pack Guide',
    loading: "Reading the Pack's Data",
    offline:
      "The pack's data could not be downloaded from GitHub. Check the internet connection and retry.",
    tryAgain: 'Retry',
    installed: (version: string) => `CosmioCraft ${version}, as installed.`,
    latest: (version: string) =>
      `CosmioCraft ${version}, the newest release. The pack is not installed yet.`,
    cached: (version: string) => `CosmioCraft ${version}, as the app last downloaded it.`,
    view: 'View',
    views: { mods: 'Mods', chapters: 'Quest Chapters', worlds: 'Worlds' },
    /** The pack's worlds: each with a picture of its sky as the pack draws it, the way in and its quest chapter. */
    worlds: {
      title: 'Worlds',
      count: (n: number) => plural(n, '1 World', `${n} Worlds`),
      note: 'Each world as the pack draws it, with the way in and the quest chapter that leads there.',
      chapter: (title: string) => `Quest Chapter: ${title}`,
      list: {
        overworld: {
          name: 'The Overworld',
          way: 'Every player starts here, and every other world is reached from it.',
        },
        nether: {
          name: 'The Nether',
          way: 'An obsidian frame, 4 blocks by 5, lit with flint and steel.',
        },
        end: {
          name: 'The End',
          way: 'A thrown eye of ender flies toward the nearest stronghold. Eyes of ender fill the portal frame in its portal room.',
        },
        aether: {
          name: 'The Aether',
          way: 'A portal frame of glowstone, the same shape as a Nether portal, with water poured into it.',
        },
        twilight_forest: {
          name: 'The Twilight Forest',
          way: 'A pool of water in the Overworld, two blocks by two and one deep, with flowers or other plants all around its edge. A diamond thrown into the water opens the portal.',
        },
        undergarden: {
          name: 'The Undergarden',
          way: 'A frame of stone bricks or deepslate bricks, built like a Nether portal and lit with the Catalyst.',
        },
        bumblezone: {
          name: 'The Bumblezone',
          way: 'An ender pearl thrown at a bee nest or a beehive.',
        },
        otherside: {
          name: 'The Otherside',
          way: 'The Heart of the Deep, which the Warden drops, used on the portal frame in the middle of an ancient city.',
        },
        moon: {
          name: 'The Moon',
          way: 'By rocket. The rocket station assembles the rocket, and the Space Atlas in it sets the destination. The Moon needs 2 science in the atlas.',
        },
        mars: {
          name: 'Mars',
          way: 'By rocket, with 5 science in the Space Atlas.',
        },
        venus: {
          name: 'Venus',
          way: 'By rocket, with 6 science in the Space Atlas. Its air is dense and searing.',
        },
        mercury: {
          name: 'Mercury',
          way: 'By rocket, with 6 science in the Space Atlas. It is scorching by day and frozen by night.',
        },
      } satisfies Record<WorldKey, { name: string; way: string }>,
    },
    mods: 'Mods',
    libraries: 'Libraries',
    find: 'Find a Mod',
    findHint: 'Name or What It Adds, e.g. Backpack',
    noMatch: (words: string) => `No mod matches "${words}".`,
    newIn: (version: string) => `New in ${version}`,
    otherMods: 'Other Mods',
    optional: 'Optional: Turned on and off on Extras & Graphics.',
    library: 'Library: Other mods need it; it adds nothing of its own.',
    shaderPack: "Shader Pack: Chosen in Iris's shader pack menu in the game.",
    gunPack: 'Gun pack for Timeless and Classics Zero, on the server and in every game.',
    comesWith: (names: string[]) => `Installed with ${list(names)}, from Extras & Graphics.`,
    page: 'Mod Page',
    wiki: 'Wiki',
    chapters: 'Quest Chapters',
    chapterCount: (chapters: number, quests: number) =>
      `${plural(chapters, '1 Chapter', `${chapters} Chapters`)}, ${plural(quests, '1 Quest', `${quests} Quests`)}`,
    questCount: (n: number) => plural(n, '1 Quest', `${n} Quests`),
    bookNote: [
      'The quest book opens in the game with its key on ',
      { page: 'controls', text: 'Controls' },
      '. The server keeps quest progress.',
    ] satisfies Linked,
    noBook: 'This pack version has no quest book.',
    ungrouped: 'Chapters',
    neededBy: (names: string[]) => `Needed by ${names.join(', ')}.`,
    findQuest: 'Find a Quest',
    findQuestHint: 'Title or Task, e.g. Moon',
    questMatches: (n: number) => plural(n, '1 Quest Matches', `${n} Quests Match`),
    noQuestMatch: (words: string) => `No quest matches "${words}".`,
    questOptional: 'Optional',
    questRepeatable: 'Repeatable',
    questTasks: 'Tasks',
    questAfter: (titles: string[]) => `Requires ${titles.map((title) => `"${title}"`).join(', ')}`,
    /** What a task asks for. The names come from the quest book, in English. */
    task: {
      item: (what: string, count: number) => (count > 1 ? `Get ${what} × ${count}` : `Get ${what}`),
      kill: (what: string, count: number) =>
        count > 1 ? `Defeat ${what} × ${count}` : `Defeat ${what}`,
      advancement: (what: string) => `Advancement: ${what}`,
      structure: (what: string) => `Find: ${what}`,
      biome: (what: string) => `Visit the Biome: ${what}`,
      dimension: (what: string) => `Travel to: ${what}`,
      stat: (what: string, count: number) => `Statistic ${what}: ${count}`,
      checkmark: (what: string) => `Check Off in the Book: ${what}`,
      tick: 'Check Off in the Book',
      other: 'A Task the Guide Does Not Describe',
    },
  },

  screenshots: {
    title: 'Screenshots',
    loading: 'Reading Screenshots',
    failed: 'The screenshots could not be read.',
    tryAgain: 'Retry',
    notInstalled:
      "Install the pack from Home first. The game's screenshots are listed here afterwards.",
    openFolder: 'Open Folder',
    empty: 'No screenshots yet. F2 in the game saves one.',
    emptyKey: (key: string) => `No screenshots yet. ${key} in the game saves one.`,
    picture: (when: string) => `Screenshot, ${when}`,
    position: (n: number, total: number) => `${n} of ${total}`,
    previous: 'Previous',
    next: 'Next',
    all: 'All Screenshots',
    copy: 'Copy',
    copied: 'Copied to the clipboard.',
    open: 'Open',
    show: 'Show in Folder',
    trash: {
      windows: 'Move to the Recycle Bin',
      mac: 'Move to the Trash',
      linux: 'Move to the Trash',
    } satisfies Record<Platform, string>,
    trashed: {
      windows: 'Moved to the Recycle Bin.',
      mac: 'Moved to the Trash.',
      linux: 'Moved to the Trash.',
    } satisfies Record<Platform, string>,
    unreadable: 'This screenshot could not be read.',
    megabytes: (amount: string) => `${amount} MB`,
    kilobytes: (amount: string) => `${amount} KB`,
    keys: 'The arrow keys go to the previous and next screenshot; Esc goes back to all of them.',
  },

  performance: {
    title: 'Performance',
    loading: 'Reading Game Data',
    failed: 'The performance check could not be read.',
    tryAgain: 'Retry',
    notInstalled:
      'Install the pack from Home first. A performance check records the game while it runs.',
    lead: 'A performance check records the processor, graphics card and memory while the game is played as usual, then names what limits the frame rate and the change that helps.',
    kind: 'Kind',
    kinds: { play: 'Normal Play', fixed: 'Fixed Test' },
    /** The mod's fixed test: the same minute every time, to compare settings with. */
    fixedLead:
      'The fixed test takes one minute in the game. The view turns around the player without a frame rate limit or vertical sync, so results from the same place can be compared, such as before and after a change of settings.',
    fixedRunning:
      'The game is running. The fixed test starts once the game window is in focus with no menu open. Moving, taking damage or opening a menu stops it.',
    fixedWaiting:
      'Waiting for the game window. The test starts once it is in focus with no menu open.',
    fixedNote:
      'Moving, taking damage or opening a menu in the game stops the test without a result.',
    length: 'Length',
    minutes: (n: number) => plural(n, '1 Minute', `${n} Minutes`),
    gameRunning:
      'The game is running. During the check, play as usual in a busy place: a base, a village, a fight. The app can stay behind the game.',
    gameClosed: 'Start the game first: the check records it while it runs.',
    gameUnknown: 'The app cannot tell whether the game is running. Start it first if it is not.',
    start: 'Start Check',
    starting: 'Starting',
    problems: {
      'game-not-running': 'The game is not running with the pack. Start it, then start the check.',
      'cant-measure':
        "This computer did not report how the game is running, so the check could not record it. The app's log has the details.",
      'not-installed': 'The pack is not installed in this game folder.',
      busy: 'A check is already recording.',
      'too-short': 'The check ended before it had half a minute of readings, so it has no result.',
      'test-needs-mod':
        "The running game does not have the fixed test. It is in the newest version of the pack's CosmioCraft mod: update the pack, then start the game again.",
      'test-stopped':
        'The fixed test has no result: the game window was not in focus, a menu opened, or the player moved or took damage.',
    } satisfies Record<CheckProblem, string>,
    recording: 'Recording',
    elapsed: (done: string, total: string) => `${done} of ${total}`,
    recordingNote:
      'The result appears when the check ends. Closing the game ends it early, with what was recorded.',
    now: 'Now',
    stop: 'Stop Check',
    stopping: 'Stopping',
    thread: "Processor (The Game's Busiest Thread)",
    graphics: 'Graphics Card',
    gameMemory: 'Game Memory in Use',
    renderThread: "Processor (The Game's Render Thread)",
    javaHeap: 'Game Memory in Use (Java Heap)',
    frameRate: 'Frame Rate',
    fps: (fps: string) => `${fps} FPS`,
    fpsRange: (average: string, lowest: string) => `Average ${average}, Lowest ${lowest}`,
    computerMemory: 'Computer Memory in Use',
    notRead: 'Not Reported by This Computer',
    readFailed: 'Could Not Be Read',
    graphicsEstimated: "Graphics Card (Estimated from the Game's Frames)",
    diskReads: 'Memory Read Back from the Disk',
    mbPerSecond: (mb: string) => `${mb} MB/s`,
    clock: 'Processor Speed (Share of Its Rated Speed)',
    waiting: 'First Reading in a Moment',
    gb: (amount: string) => `${amount} GB`,
    gbOf: (used: string, total: string) => `${used} of ${total} GB`,
    limits: {
      processor: 'The Processor Limits the Frame Rate',
      graphics: 'The Graphics Card Limits the Frame Rate',
      'processor-or-graphics': 'The Processor or the Graphics Card Limits the Frame Rate',
      'computer-memory': 'The Computer Runs Short of Memory',
      freezes: 'The Game Froze',
      'frame-limit': 'The Game Reaches the Highest Frame Rate Its Settings Allow',
      none: 'Nothing Ran at Its Limit',
    } satisfies Record<CheckLimit, string>,
    why: {
      processor: (share: string) =>
        `For ${share} of the check, the game's busiest thread kept a processor core fully busy: the game waited on the processor.`,
      graphicsAverage: (average: string) => `The graphics card averaged ${average}.`,
      graphics: (share: string) =>
        `For ${share} of the check, the graphics card was at 90% or more: the game waited on it.`,
      threadAverage: (average: string) =>
        `The game's busiest thread averaged ${average} of a processor core.`,
      processorOrGraphics: (share: string) =>
        `For ${share} of the check, the game's busiest thread kept a processor core fully busy. This computer does not report how busy its graphics card is, and a busy graphics card looks the same from the processor's side.`,
      memory: (share: string) =>
        `For ${share} of the check, the computer had little memory left. It then moves memory to the disk, which makes the game stutter.`,
      none: 'No part stayed at its limit for long. The frame rate was set by the frame rate limit or vertical sync in the Video Settings, or the computer had frames to spare.',
      /** The game told its settings, and neither a limit nor vertical sync was reached. */
      noneMeasured: 'No part stayed at its limit for long, and no long freeze was recorded.',
      frameLimit: (share: string, fps: string) =>
        `For ${share} of the check, the game ran at the ${fps} FPS set as the frame rate limit in the Video Settings.`,
      vsync: (share: string, fps: string) =>
        `For ${share} of the check, the game ran at the ${fps} FPS of the display: vertical sync in the Video Settings allows no more.`,
      freezes: (count: number, total: string, longest: string) =>
        plural(
          count,
          `The picture stood still once, for ${longest} s.`,
          `The picture stood still ${count} times for ${total} s in total, the longest for ${longest} s.`,
        ),
      slowest: (low: string, ms: string) =>
        `The slowest 1% of frames ran at ${low} FPS; the slowest frame took ${ms} ms.`,
      fixedTest: (average: string, low: string) =>
        `The fixed test averaged ${average} FPS; the slowest 1% of frames ran at ${low} FPS.`,
      fixedBefore: (average: string, when: string) =>
        `The fixed test before it from the same place, ${when}, averaged ${average} FPS.`,
      /** With the pack's CosmioCraft mod, the check reads the render thread and the frame rate. */
      renderProcessor: (share: string) =>
        `For ${share} of the check, the game's render thread kept a processor core fully busy: the game waited on the processor.`,
      renderThreadAverage: (average: string) =>
        `The game's render thread averaged ${average} of a processor core.`,
      renderProcessorOrGraphics: (share: string) =>
        `For ${share} of the check, the game's render thread kept a processor core fully busy. This computer does not report how busy its graphics card is, and a busy graphics card looks the same from the processor's side.`,
      frameRate: (average: string, lowest: string) =>
        `The frame rate averaged ${average} FPS; the slowest 2 seconds ran at ${lowest} FPS.`,
    },
    /** What held the picture still, in the list of freezes. */
    freezeCauses: {
      memory: 'Computer Out of Memory',
      paused: 'Computer Asleep or Paused',
      'garbage-collection': 'Java Memory Cleanup',
      window: 'Window System',
      'graphics-driver': 'Graphics Driver',
      waiting: 'Waiting for Another Task',
      loading: 'World Loading',
      game: 'Game Code',
    } satisfies Record<FreezeCause, string>,
    /** The same, as a sentence of the result, with what helps. */
    freezeWhy: {
      memory:
        'The computer had almost no free memory and moved memory to the disk. Closing other programs leaves more for the game.',
      paused:
        'The whole computer stood still, as when it goes to sleep. The power settings of the system set when it does.',
      'garbage-collection': "Most of that time went to Java's cleanup of the game's memory.",
      window:
        "Most of that time, the game waited for the system's windows, as when a window is moved or a display changes.",
      'graphics-driver':
        'Most of that time, the game waited for the graphics driver. A newer driver from the maker of the graphics card can help.',
      waiting: 'Most of that time, the game waited for another of its own tasks.',
      loading: 'Most of that time, the game was loading the world.',
      game: 'Most of that time, the game was busy with its own code.',
    } satisfies Record<FreezeCause, string>,
    freezeMod: (mod: string) => `The mod it was most likely busy with: ${mod}.`,
    freezes: 'Freezes',
    freezesTotal: (count: number, seconds: string) =>
      plural(count, `1, ${seconds} s`, `${count}, ${seconds} s in Total`),
    noFreezes: 'None',
    freezeLength: (seconds: string) => `${seconds} s`,
    /** What else the check noticed, under the result. */
    found: {
      title: 'Also Found',
      freezes: (count: number, total: string, cause: string) =>
        plural(
          count,
          `1 freeze of ${total} s, cause: ${cause}.`,
          `${count} freezes, ${total} s in total, main cause: ${cause}.`,
        ),
      slow: (seconds: number) =>
        `${seconds} s well under the usual frame rate, with no part at its limit.`,
      slowPart: (seconds: number, part: string) =>
        `${seconds} s well under the usual frame rate, mostly due to: ${part}.`,
      slowParts: {
        processor: 'processor',
        graphics: 'graphics card',
        'computer-memory': 'computer memory',
        'garbage-collection': 'Java memory cleanup',
      } satisfies Record<SlowPart, string>,
      memoryLeft: (gb: string) => `Computer memory down to ${gb} GB free.`,
      strongerCard: (used: string, other: string) =>
        `The game runs on ${used}, not on the ${other}. The graphics settings of the system choose the card for each program.`,
      battery: 'The computer ran on its battery, which slows the processor and the graphics card.',
      clock: (percent: string) =>
        `Processor down to ${percent} of its rated speed under load: heat or a power saving mode.`,
      serverTick: (ms: string) =>
        `Server ticks up to ${ms} ms on average: over 50 ms, the world itself runs slow.`,
    },
    fixLevel: {
      low: 'The Low graphics level shortens the view distance to 6 chunks, reduces weather and air effects and turns off clouds, shadows and smooth lighting, which leaves less to do each frame.',
      medium:
        'The Medium graphics level shortens the view distance to 10 chunks and draws flat clouds, which leaves less to do each frame.',
      high: 'The High graphics level draws more each frame.',
    } satisfies Record<GraphicsLevel, string>,
    fixClose: 'Close the game first: the change takes effect at its next start.',
    alreadyLow:
      'The graphics level is already Low. Closing other programs that use the processor or the graphics card leaves more for the game.',
    /** What earlier checks of this computer averaged at another graphics level; more is in whole frames. */
    otherLevel: (level: string, fps: string, checks: number, more: number) =>
      `At ${level}, ${plural(checks, 'an earlier check', `${checks} earlier checks`)} on this computer averaged ${fps} FPS, ${
        more > 0 ? `${more} more than` : more < 0 ? `${-more} fewer than` : 'the same as'
      } this check.`,
    shaders: [
      'If shaders are on, turning them off in the game helps most. The key is on ',
      { page: 'controls', text: 'Controls' },
      '.',
    ] satisfies Linked,
    memoryHas: (gameGb: number, computerGb: number) =>
      `The game has ${gameGb} GB of this computer's ${computerGb} GB.`,
    memoryLeaves: (gb: number) => `${gb} GB leaves more for the system and other programs.`,
    memoryFull: (gameGb: number) =>
      `The game used nearly all of its ${gameGb} GB, so Java had to clean up often.`,
    memoryMore: (gb: number) => `${gb} GB suits this computer and leaves Java more room.`,
    closePrograms:
      'Closing other programs, such as a web browser, leaves more memory for the game.',
    apply: (level: string) => `Apply ${level}`,
    giveMemory: (gb: number) => `Assign ${gb} GB to the Game`,
    applied: 'Saved. Takes effect at the next game start.',
    newCheck: 'New Check',
    readings: 'Readings',
    readingsCount: (minutes: string, seconds: number) =>
      plural(seconds, `${minutes}, Every Second`, `${minutes}, Every ${seconds} Seconds`),
    lengthSeconds: (minutes: number, seconds: number) => `${minutes} min ${seconds} s`,
    average: (average: string, peak: string) => `Average ${average}, Peak ${peak}`,
    at: (time: string, value: string) => `At ${time}: ${value}`,
    noFigures: 'No Figures from the Game',
    /** Why a moment of the frame rate's chart is empty. */
    gaps: {
      'not-focused': 'Game in the Background',
      'screen-open': 'Menu Open',
      'no-world': 'Not in a World',
    } satisfies Record<NotCounted, string>,
    saveReport: 'Save Report',
    saving: 'Saving',
    saved: {
      desktop: 'Saved to the Desktop as',
      downloads: 'Saved to the Downloads folder as',
    },
    showReport: 'Show in Folder',
    /** Joins the facts of a check into one line. */
    separator: ', ',
    /** Joins whole sentences into one paragraph. */
    sentences: (parts: string[]) => parts.join(' '),
    /** The line under the readings: when the check ran, then its facts. */
    foot: (span: string, facts: string) => `${span}. ${facts}.`,
    span: (from: string, to: string) => `${from} to ${to}`,
    pack: (version: string) => `CosmioCraft ${version}`,
    level: (level: string) => `graphics level ${level}`,
    customLevel: 'custom video settings',
    memoryOf: (gameGb: number, computerGb: number) => `${gameGb} GB of ${computerGb} GB`,
    computerMemoryOnly: (gb: number) => `${gb} GB of memory`,
    threads: (n: number) => plural(n, '1 processor thread', `${n} processor threads`),
    endedEarly: 'ended early',
    renderDistance: (chunks: number) =>
      plural(chunks, 'render distance 1 chunk', `render distance ${chunks} chunks`),
    cap: {
      limit: (fps: string) => `limit ${fps} FPS`,
      vsync: (fps: string) => `vertical sync at ${fps} FPS`,
    },
    noCap: 'no frame rate limit',
    shadersOn: 'shaders on',
    earlier: 'Earlier Checks',
    show: 'Show',
    back: 'Back',
    view: 'View',
    views: { sessions: 'Game Sessions', check: 'Performance Check' },
    /** The sessions the pack's CosmioCraft mod records in the game folder. */
    sessions: {
      failed: 'The game sessions could not be read.',
      title: 'Recent Sessions',
      note: 'Frame figures count only the time in a world with the game window in focus and no menu open. Memory is the Java heap.',
      empty:
        "No game sessions recorded yet. The pack's CosmioCraft mod records each session from game start to exit.",
      columns: {
        session: 'Session',
        fps: 'Average FPS',
        low: '1% Low FPS',
        slowest: 'Slowest Frame',
        freezes: 'Freezes',
        memory: 'Memory Peak',
        join: 'Join Time',
        tick: 'Server Tick',
        report: 'Report',
      },
      save: 'Save',
      /** The kept sessions' start and server-join times by pack version: column heads, and what a median is of. */
      times: {
        version: 'Pack Version',
        start: 'Game Start, Median',
        join: 'Server Join, Median',
        starts: (count: number) => plural(count, '1 Start', `${count} Starts`),
        joins: (count: number) => plural(count, '1 Join', `${count} Joins`),
      },
      /** A session's length: under a minute, minutes, or hours and minutes. */
      length: (hours: number, minutes: number) =>
        hours === 0
          ? minutes === 0
            ? 'Under 1 min'
            : `${minutes} min`
          : `${hours} h ${minutes} min`,
      running: 'Running Now',
      /** A session that didn't close normally: it crashed, froze or was ended. */
      stopped: (place: string) => `Stopped ${place}`,
      stoppedUnknown: 'Did Not Close Normally',
      ms: (ms: string) => `${ms} ms`,
      seconds: (seconds: string) => `${seconds} s`,
      gbOf: (used: string, max: string) => `${used} of ${max} GB`,
      freezes: (count: number, seconds: string) => (count === 0 ? '0' : `${count} (${seconds} s)`),
    },
    /** The running game's figures, which the pack's CosmioCraft mod sends every 2 s while this view is open. */
    live: {
      waiting: "The game's figures start once it has finished loading.",
      withoutMod: "The running game sends no figures: it runs without the pack's CosmioCraft mod.",
      slowest: (fps: string, ms: string) => `${fps} FPS, Slowest Frame ${ms} ms`,
      ago: (time: string, value: string) => `${time} Ago: ${value}`,
      noFrames: 'No Frames Counted',
      gameMemory: 'Game Memory',
      renderThread: 'Render Thread',
      ofCore: (percent: string) => `${percent} of One Core`,
      processor: 'Processor',
      ofAll: (percent: string) => `${percent} of All Cores`,
      serverTick: 'Server Tick',
      notCounted: {
        'not-focused': 'Frames are not counted while the game window is in the background.',
        'screen-open': 'Frames are not counted while a menu or screen is open.',
        'no-world': 'Frames are counted only in a world.',
      },
    },
  },

  server: {
    heading: 'Server',
    askAddress: 'Enter the server address. The server operator provides it.',
    noAddress: 'No server address set. The server operator provides it.',
    setAddress: 'Enter Address',
    addressLabel: 'Server Address',
    save: 'Save',
    cancel: 'Cancel',
    change: 'Change',
    checkAgain: 'Check Again',
    checking: 'Checking',
    invalid: 'Not a valid server address. Examples: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'The address could not be saved. Retry.',
    checkFailed: 'The server status could not be checked. Retry.',
    /** With the server's player limit where it gives one: "Online, 2 of 10 Players". */
    online: (n: number, max: number) =>
      n === 0
        ? 'Online, No Players'
        : max > 0
          ? `Online, ${n} of ${max} Players`
          : plural(n, 'Online, 1 Player', `Online, ${n} Players`),
    morePlayers: (n: number) => `and ${n} more`,
    problem: {
      'not-found': 'The address does not lead to a server. Check it for typos.',
      'no-answer': 'No response. The server may be restarting.',
      refused: 'Offline. The host is reachable, but the server is stopped.',
      'bad-reply': 'The address answered, but not as a Minecraft server.',
    } satisfies Record<ServerProblem, string>,
    maintenance: 'Under maintenance. Joining may not work until it ends.',
    restart: (when: string) => `Planned Restart: ${when}`,
    day: (day: number) => `Day ${day} in the World`,
    /** The world's firsts and Common Works, from a server that shares them in its status. */
    milestones: {
      heading: 'Milestones',
      none: 'No firsts or goals yet.',
      firsts: 'Server Firsts',
      /** A world the app has no name for, by the name its id gives. */
      dimension: (world: string) => `First in ${world}`,
      advancement: (title: string) => `First to Earn ${title}`,
      chapter: (title: string) => `First to Complete ${title}`,
      works: 'Common Works',
      score: (score: string, next: string | null) =>
        next === null ? `${score}, All Passed` : `${score} of ${next}`,
    },
    /** The first arrival in each of the pack's worlds, by dimension id. */
    firstIn: {
      'minecraft:overworld': 'First in the Overworld',
      'minecraft:the_nether': 'First in the Nether',
      'minecraft:the_end': 'First in the End',
      'aether:the_aether': 'First in the Aether',
      'twilightforest:twilight_forest': 'First in the Twilight Forest',
      'undergarden:undergarden': 'First in the Undergarden',
      'the_bumblezone:the_bumblezone': 'First in the Bumblezone',
      'deeperdarker:otherside': 'First in the Otherside',
      'northstar:moon': 'First on the Moon',
      'northstar:mars': 'First on Mars',
      'northstar:venus': 'First on Venus',
      'northstar:mercury': 'First on Mercury',
      'northstar:earth_orbit': 'First in Earth Orbit',
      'northstar:mars_orbit': 'First in Mars Orbit',
      'northstar:venus_orbit': 'First in Venus Orbit',
      'northstar:mercury_orbit': 'First in Mercury Orbit',
    } as Record<string, string>,
    /** Simple Voice Chat in the game, as the app can see it from the game folder. */
    voice: {
      checking: 'Voice Chat: Checking',
      failed: 'Voice Chat: The settings could not be read.',
      notInstalled: 'Voice Chat: Simple Voice Chat is not installed.',
      disabled: 'Voice Chat: Turned off in its settings.',
      connected: 'Voice Chat: Connected in the last game session.',
      noAnswer: 'Voice Chat: No answer from the server in the last game session.',
      noAnswerHint:
        "This usually means the server's UDP voice port is closed. Only the server operator can open it.",
      notTried: 'Voice Chat: No connection in the last game session.',
      pushToTalk: (key: string) => `Push to Talk: ${key}`,
      noKey: 'Push to Talk: No Key Set',
      voiceActivated: 'Activated by Voice',
    },
  },
};

export type Texts = typeof en;

/** Some of a text tree: each text it has has en.ts's shape. */
export type SomeTexts<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]?: SomeTexts<T[K]> }
      : T;

/**
 * A language file other than English and Spanish. New texts come in English and Spanish first; until a language
 * has a text, all.ts shows the English one in its place. Every text a file has is checked against en.ts.
 */
export type Translation = SomeTexts<Texts>;
