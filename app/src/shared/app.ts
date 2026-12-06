// Facts about the app and the pack that every part of the app shares.

export const APP_NAME = 'CosmioCraft';

/** The pack's name. Release files are called "<PACK_NAME>-<version>.zip". */
export const PACK_NAME = 'CosmioCraft';

/** Where the pack and the app are released (GitHub OWNER/NAME). */
export const REPOSITORY = 'CosmioBeans/cosmiocraft-modpack';

export const REPOSITORY_PAGE = `https://github.com/${REPOSITORY}`;
export const RELEASES_PAGE = `${REPOSITORY_PAGE}/releases`;

/** Pages the app may open in the player's browser. Anything else is refused. */
const LINK_PREFIXES = [`${REPOSITORY_PAGE}/`, 'https://www.minecraft.net/'];

export function isAllowedLink(url: string): boolean {
  return LINK_PREFIXES.some((prefix) => url.startsWith(prefix)) && URL.canParse(url);
}
