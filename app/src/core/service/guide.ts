// The pack guide: the mods players have, with what each adds, and the quest book's chapters. It is about the version
// the player has installed, or the newest release before an install. Mods and chapters that the release before it
// didn't have are marked new. The book's texts are in the app's language where the release has them.
import type { PackDataAccess } from './pack-data.ts';
import type { Http } from '../http.ts';
import type { Log } from '../log.ts';
import {
  comesWithExtra,
  isCoreMod,
  isExtraMod,
  type ModEntry,
  type PackData,
} from '../pack/data.ts';
import { readInstalledPack } from '../pack/installed.ts';
import { questBookIn } from '../pack/quests.ts';
import { fetchPackReleaseBefore } from '../pack/releases.ts';
import type { PackSource } from '../pack/source.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import { isModPage, isWikiLink } from '../../shared/app.ts';
import type { Handlers } from '../../shared/ipc.ts';
import {
  LANGUAGES,
  type GuideGroup,
  type GuideMod,
  type GuideState,
  type ReleaseTrouble,
} from '../../shared/types.ts';

export interface GuideParts {
  settings: SettingsStore;
  packData: PackDataAccess;
  packSource: PackSource;
  http: Http;
  /** Opens a page in the player's browser. */
  openLink: (url: string) => Promise<void>;
  log: Log;
}

type GuideHandlers = Pick<Handlers, 'guide:get' | 'guide:open-page' | 'guide:open-wiki'>;

export function guideHandlers(parts: GuideParts): GuideHandlers {
  const { settings, log } = parts;
  /** The release before each version, once looked up: its data, or null when there is none or it can't be had. */
  const earlier = new Map<string, Promise<PackData | null>>();
  /** The data the guide showed last, whose pages it may open. */
  let shown: PackData | null = null;

  interface Shown {
    data: PackData | null;
    installed: boolean;
    trouble: ReleaseTrouble | null;
  }

  async function current(): Promise<Shown> {
    const { gameDir } = settings.current;
    const installed = gameDir === null ? null : await readInstalledPack(gameDir);
    if (installed !== null) {
      const data = await parts.packData.forVersion(installed.version);
      return { data, installed: true, trouble: null };
    }
    const latest = await parts.packSource.loadLatest();
    if (latest.problem === null) return { data: latest.data, installed: false, trouble: null };
    return {
      // What the app knows meanwhile: the newest copy in its cache.
      data: latest.cached,
      installed: false,
      trouble: {
        problem: latest.problem,
        version: latest.release?.version ?? null,
        appMin: latest.appMin,
        retryAt: latest.retryAt,
      },
    };
  }

  function before(version: string): Promise<PackData | null> {
    let found = earlier.get(version);
    if (found === undefined) {
      found = (async () => {
        try {
          const previous = await fetchPackReleaseBefore(parts.http, version);
          if (previous === null) return null;
          return await parts.packSource.load(await parts.packSource.findVersion(previous));
        } catch (error) {
          log.warn(`The pack release before ${version} couldn't be read for the guide`, error);
          // Asked again next time, when GitHub may answer.
          earlier.delete(version);
          return null;
        }
      })();
      earlier.set(version, found);
    }
    return found;
  }

  return {
    'guide:get': async (language): Promise<GuideState> => {
      if (!LANGUAGES.includes(language)) {
        throw new RequestError(`Not a language: ${JSON.stringify(language)}`);
      }
      const found = await current();
      const { data } = found;
      if (data === null) return { state: 'no-pack-data', trouble: found.trouble };
      shown = data;
      const version = data.release.version;
      const previous = await before(version);
      const oldMods =
        previous === null
          ? null
          : new Set(playerMods(previous).map((mod) => mod.slug.toLowerCase()));
      const oldBook = previous?.quests ?? null;
      const oldChapters =
        oldBook === null || oldBook.groups.length === 0
          ? null
          : new Set(oldBook.groups.flatMap((g) => g.chapters.map((c) => c.key)));

      const players = playerMods(data);
      const mods: GuideMod[] = players
        .map((mod) => ({
          slug: mod.slug,
          name: mod.name,
          about: mod.about,
          library: mod.library,
          neededBy: mod.library
            ? players
                .filter((other) => other.requires.includes(mod.slug))
                .map((other) => other.name)
                .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
            : [],
          optional: isExtraMod(mod),
          type: mod.type === 'unknown' ? 'mod' : mod.type,
          comesWith: mod.comesWith.map(
            (slug) =>
              players.find((other) => other.slug.toLowerCase() === slug.toLowerCase())?.name ??
              slug,
          ),
          hasPage: mod.page !== '',
          hasWiki: mod.wiki !== '',
          isNew: oldMods !== null && !oldMods.has(mod.slug.toLowerCase()),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
      const book = data.quests === null ? null : questBookIn(data.quests, language);
      const groups: GuideGroup[] = (book?.groups ?? []).map((group) => ({
        title: group.title,
        chapters: group.chapters.map((chapter) => ({
          ...chapter,
          isNew: oldChapters !== null && !oldChapters.has(chapter.key),
        })),
      }));
      return {
        state: 'ready',
        version,
        installed: found.installed,
        trouble: found.trouble,
        mods,
        groups,
        marksNew: previous !== null,
      };
    },

    'guide:open-page': async (slug) => {
      if (typeof slug !== 'string') throw new RequestError('Not a mod');
      const mod = shown === null ? undefined : playerMods(shown).find((m) => m.slug === slug);
      if (mod === undefined || !isModPage(mod.page)) {
        throw new RequestError(`No page for ${JSON.stringify(slug)}`);
      }
      await parts.openLink(mod.page);
      return undefined;
    },

    'guide:open-wiki': async (slug) => {
      if (typeof slug !== 'string') throw new RequestError('Not a mod');
      const mod = shown === null ? undefined : playerMods(shown).find((m) => m.slug === slug);
      if (mod === undefined || !isWikiLink(mod.wiki)) {
        throw new RequestError(`No wiki for ${JSON.stringify(slug)}`);
      }
      await parts.openLink(mod.wiki);
      return undefined;
    },
  };
}

/** The files a player's game has: every core mod, every extra, and what comes with the extras. */
function playerMods(data: PackData): ModEntry[] {
  return data.mods.mods.filter((mod) => isCoreMod(mod) || isExtraMod(mod) || comesWithExtra(mod));
}
