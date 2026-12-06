// Every text a player sees, in English. es.ts has the same texts in Spanish; a missing one doesn't compile.
import type { LauncherId, PackState, ServerProblem } from '../../shared/types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const launcher = {
  official: 'the Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'your launcher',
} satisfies Record<LauncherId, string>;

export const en = {
  languageName: 'English',
  startFailed: "CosmioCraft couldn't start. Close it and open it again.",

  nav: {
    label: 'Pages',
    home: 'Home',
  },

  sidebar: {
    language: 'Language',
    packVersion: (version: string) => `Pack ${version}`,
    appVersion: (version: string) => `App ${version}`,
  },

  launcher,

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
    notInstalledLead: "CosmioCraft isn't on this computer yet.",
    offline: "GitHub couldn't be reached, so there may be a newer pack.",
    noRelease: 'GitHub has no pack release yet.',
    whatsNew: (version: string) => `What's new in ${version}`,
    moreChanges: (n: number) =>
      plural(n, '1 more change on the release page', `${n} more changes on the release page`),
    allReleases: 'All releases',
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
