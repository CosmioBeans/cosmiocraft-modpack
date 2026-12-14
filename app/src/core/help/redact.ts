// Takes private things out of text that leaves the computer in a problem report: sign-in tokens and account ids,
// the player's name and id, and the user's name in folder paths and in the environment. Each one becomes a marker,
// so the text still reads and whoever gets it can tell that something was there.

export const MARKERS = {
  /** A sign-in token, session id or account id. */
  hidden: '<hidden>',
  /** The player's Minecraft name. */
  player: '<player>',
  /** The player's Minecraft account id. */
  playerUuid: '<player-uuid>',
  /** The user's home folder. */
  home: '<home>',
  /** A user name on the computer, in a path or the environment. */
  user: '<user>',
} as const;

export interface RedactOptions {
  /** The user's home folder, such as C:\Users\Name or /home/name. */
  homeDir?: string | undefined;
  /** The player's Minecraft name. */
  userName?: string | undefined;
  /** More Minecraft names to take out: every account the logs show signing in. */
  userNames?: readonly string[] | undefined;
  /** The player's Minecraft account id, with or without dashes. */
  userUuid?: string | undefined;
  /** More account ids to take out: every account the logs show signing in. */
  userUuids?: readonly string[] | undefined;
}

// From the earlier app (Redact.cs): launcher arguments that carry the sign-in, in a command line
// ("--accessToken eyJ...") or in ModLauncher's list ("--accessToken, eyJ...").
const SIGN_IN_FLAGS =
  /(--(?:accessToken|uuid|xuid|clientId|session|sessionId)["']?[\s,=:"']+)[^\s,\]"']+/gi;
const USERNAME_FLAG = /(--username["']?[\s,=:"']+)[^\s,\]"']+/gi;

// Named secrets in JSON, properties and logs: "accessToken": "...", access_token=..., token:<token>:<uuid>.
const NAMED_SECRETS =
  /(["']?\b[\w.-]*(?:token|session_?id|password|secret)["']?\s*[:=]\s*["']?)[^\s,}\]"';&]+/gi;

// Minecraft's access tokens are JWTs; one is hidden wherever it shows, even without a name.
const JWT = /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g;
const BEARER = /(\bBearer\s+)[\w.~+/=-]+/gi;

// Minecraft's own line when the player signs in.
const SETTING_USER = /(Setting user:\s*)\S+/g;

// A user's folder in any path: C:\Users\name, C:/Users/name, C:\\Users\\name (escaped), /Users/name (macOS),
// /home/name (Linux). This also covers Windows' short names (NAME~1) and other users' folders.
const USER_FOLDER = /([\\/]+(?:Users|home)[\\/]+)([^\s\\/,;'"()[\]{}<>|:*?]+)/gi;

// The environment and Java properties that name the user or the computer, as JVM crash files list them.
const NAMING_VARIABLES =
  /^(\s*(?:USERNAME|USER|LOGNAME|USERDOMAIN|USERDOMAIN_ROAMINGPROFILE|COMPUTERNAME|HOSTNAME|LOGONSERVER)\s*=\s*)\S.*$/gim;
const USER_NAME_PROPERTY = /(\buser\.name\s*[=:]\s*)\S+/gi;

// An id given as a uuid value, as Simple Voice Chat's player states show them ("uuid=..."): any player's account id.
const UUID_VALUE =
  /(\buuid["']?\s*[=:]\s*["']?)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/gi;

/** Hides sign-in tokens and account ids only. Ported from the earlier app's Redact.Secrets, and extended. */
export function redactSecrets(text: string): string {
  return text
    .replace(SIGN_IN_FLAGS, `$1${MARKERS.hidden}`)
    .replace(NAMED_SECRETS, `$1${MARKERS.hidden}`)
    .replace(JWT, MARKERS.hidden)
    .replace(BEARER, `$1${MARKERS.hidden}`);
}

/** Hides everything private the text may hold: secrets, the player, and the user's name and folders. */
export function redact(text: string, options: RedactOptions = {}): string {
  let result = redactSecrets(text)
    .replace(USERNAME_FLAG, `$1${MARKERS.player}`)
    .replace(SETTING_USER, `$1${MARKERS.player}`);

  // The home folder goes first, as a whole: a home outside the usual places has no pattern of its own.
  const home = homePattern(options.homeDir);
  if (home !== null) result = result.replace(home, MARKERS.home);
  result = result
    .replace(USER_FOLDER, `$1${MARKERS.user}`)
    .replace(NAMING_VARIABLES, `$1${MARKERS.user}`)
    .replace(USER_NAME_PROPERTY, `$1${MARKERS.user}`);

  // The player last, so a player named like the computer's user doesn't change how paths read.
  for (const id of [options.userUuid, ...(options.userUuids ?? [])]) {
    const uuid = uuidPattern(id);
    if (uuid !== null) result = result.replace(uuid, MARKERS.playerUuid);
  }
  result = result.replace(UUID_VALUE, `$1${MARKERS.hidden}`);
  for (const name of [options.userName, ...(options.userNames ?? [])]) {
    const player = wordPattern(name);
    // A marker already in the text stays as it is, even when the name is one of its words.
    if (player !== null)
      result = result.replace(player, (_found, marker?: string) => marker ?? MARKERS.player);
  }
  return result;
}

// The name in Minecraft's sign-in line and in the launcher's arguments: 3 to 16 letters, digits and underscores.
const SIGNED_IN =
  /(?:Setting user:\s*|--username["']?[\s,=:"']+)([A-Za-z0-9_]{3,16})(?![A-Za-z0-9_])/g;

/**
 * The Minecraft names a text shows signing in: Minecraft's "Setting user: <name>" line and the launcher's
 * --username argument. The app never asks the player for their name, so a report finds it here and hides it
 * wherever else it shows, as in chat lines.
 */
export function findPlayerNames(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(SIGNED_IN)) {
    const name = match[1];
    if (name !== undefined) names.add(name);
  }
  return [...names];
}

// The account id in the launcher's arguments, with or without dashes.
const SIGNED_IN_UUID =
  /--uuid["']?[\s,=:"']+([0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12})(?![0-9a-f])/gi;

/** The account ids a text shows signing in: the launcher's --uuid argument. */
export function findPlayerUuids(text: string): string[] {
  const ids = new Set<string>();
  for (const match of text.matchAll(SIGNED_IN_UUID)) {
    const id = match[1];
    if (id !== undefined) ids.add(id.replace(/-/g, '').toLowerCase());
  }
  return [...ids];
}

/**
 * The home folder with either kind of slash, doubled backslashes (escaped in JSON) and %20 for spaces (in file
 * URLs). It must end where a name ends, so /home/ann doesn't match the start of /home/anna.
 */
function homePattern(homeDir: string | undefined): RegExp | null {
  if (homeDir === undefined) return null;
  const parts = homeDir.split(/[\\/]+/).filter((p) => p !== '');
  // A home at the root of a drive would match every path, so it isn't hidden as a whole.
  const named = parts.filter((p) => !/^[A-Za-z]:$/.test(p));
  if (named.length === 0) return null;
  const lead = /^[\\/]/.test(homeDir) ? '[\\\\/]+' : '';
  const body = parts.map((part) => escapeRegExp(part).replace(/ /g, '(?: |%20)')).join('[\\\\/]+');
  return new RegExp(`${lead}${body}(?![^\\\\/\\s"'<>|:;,)\\]}])`, 'gi');
}

function uuidPattern(uuid: string | undefined): RegExp | null {
  const hex = uuid?.replace(/-/g, '').toLowerCase() ?? '';
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;
  const dashed = [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ];
  return new RegExp(`(?<![0-9a-f])(?:${hex}|${dashed.join('-')})(?![0-9a-f])`, 'gi');
}

/**
 * A name as a whole word, in any case, also in a chat line's "<Name>". Minecraft names are 3 to 16 letters, digits
 * and underscores. The markers are matched too (group 1), so a name such as "user" leaves "<user>" alone.
 */
function wordPattern(word: string | undefined): RegExp | null {
  const trimmed = word?.trim() ?? '';
  if (trimmed.length < 3) return null;
  const markers = Object.values(MARKERS).map(escapeRegExp).join('|');
  return new RegExp(`(${markers})|(?<![\\w])${escapeRegExp(trimmed)}(?![\\w])`, 'gi');
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
