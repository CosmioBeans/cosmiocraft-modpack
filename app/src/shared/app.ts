// Facts about the app and the pack that every part of the app shares.

export const APP_NAME = 'CosmioCraft';

/** The pack's name. Release files are called "<PACK_NAME>-<version>.zip". */
export const PACK_NAME = 'CosmioCraft';

/** Where the pack and the app are released (GitHub OWNER/NAME). */
export const REPOSITORY = 'CosmioBeans/cosmiocraft-modpack';

export const REPOSITORY_PAGE = `https://github.com/${REPOSITORY}`;
export const RELEASES_PAGE = `${REPOSITORY_PAGE}/releases`;

/** Where each graphics card maker offers its newest driver. */
export const DRIVER_PAGES = {
  nvidia: 'https://www.nvidia.com/en-us/drivers/',
  amd: 'https://www.amd.com/en/support/download/drivers.html',
  intel: 'https://www.intel.com/content/www/us/en/support/detect.html',
} as const;

/** Pages the app may open in the player's browser. Anything else is refused. */
const LINK_PREFIXES = [
  `${REPOSITORY_PAGE}/`,
  'https://www.minecraft.net/',
  // A log the player uploaded from Help (core/help/log-upload.ts).
  'https://mclo.gs/',
  ...Object.values(DRIVER_PAGES),
];

/** Where the pack's mods have their pages: the Guide links to them (pack/data.ts, service/guide.ts). */
const MOD_PAGE_PREFIXES = [
  'https://modrinth.com/',
  'https://github.com/',
  'https://www.curseforge.com/',
];

export function isModPage(url: string): boolean {
  return MOD_PAGE_PREFIXES.some((prefix) => url.startsWith(prefix)) && URL.canParse(url);
}

export function isAllowedLink(url: string): boolean {
  return LINK_PREFIXES.some((prefix) => url.startsWith(prefix)) && URL.canParse(url);
}
