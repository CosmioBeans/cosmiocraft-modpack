// What the core tells the screens. Problems are codes, never sentences: the screens word them in each language.

export type Language = 'en' | 'es';
export const LANGUAGES: readonly Language[] = ['en', 'es'];

/** The launcher the pack is played with, by the ids cosmiocraft-installer.json uses. */
export type LauncherId = 'official' | 'sklauncher' | 'other';
export const LAUNCHER_IDS: readonly LauncherId[] = ['official', 'sklauncher', 'other'];

export type Platform = 'windows' | 'mac' | 'linux';

export interface AppInfo {
  version: string;
  platform: Platform;
  /** The computer's own language, used until the player picks one. */
  systemLanguage: Language;
}

export interface Settings {
  /** The player's choice, or null to follow the computer. */
  language: Language | null;
  /** As the player typed it, for example "play.example.com" or "203.0.113.5:25566". */
  serverAddress: string | null;
  launcher: LauncherId | null;
  /** The folder the pack is installed in. */
  gameDir: string | null;
  /** A Minecraft folder other than the usual one, or null for the usual one. */
  minecraftDir: string | null;
}

export interface Release {
  version: string;
  /** The release's page on GitHub. */
  page: string;
  /** The first paragraph of the release notes, or "" if they start with a list. */
  summary: string;
  /** The changes listed for players, as plain text. */
  forPlayers: string[];
}

export interface InstalledPack {
  version: string;
  gameDir: string;
  launcher: LauncherId | null;
}

export type PackState = 'not-installed' | 'update' | 'ready';

export interface PackStatus {
  state: PackState;
  installed: InstalledPack | null;
  /** The newest pack release, or null with the reason in latestProblem. */
  latest: Release | null;
  latestProblem: 'offline' | 'no-release' | null;
}

export type ServerProblem = 'not-found' | 'no-answer' | 'refused' | 'bad-reply';

export type ServerStatus =
  | { state: 'no-address' }
  | {
      state: 'online';
      address: string;
      playersOnline: number;
      playersMax: number;
      /** Names the server shares. A server may share some of them, or none. */
      players: string[];
      /** The server's message, as plain text. */
      motd: string;
    }
  | { state: 'offline'; address: string; problem: ServerProblem };
