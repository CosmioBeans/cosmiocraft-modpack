// Installing, updating and repairing the pack, and changing its extras: the first run's questions, a preview of what
// will happen, and the install itself as a task the screens follow.
import type { GameAccess } from './game.ts';
import { ActionError, attempt } from './problems.ts';
import { checkOtherFolder, minecraftDir, packGameDir, type UserDirs } from '../game/folders.ts';
import { findLaunchers, findOtherInstances } from '../game/launchers.ts';
import { currentExtras } from '../install/plan.ts';
import {
  planInstall,
  runInstall,
  type InstallEnv,
  type InstallPlan,
  type InstallRequest,
} from '../install/installer.ts';
import type { Log } from '../log.ts';
import { extraMods, type PackData } from '../pack/data.ts';
import { putServerInGame } from '../game/server-list.ts';
import { readInstalledPack, readInstallerState } from '../pack/installed.ts';
import type { PackSource } from '../pack/source.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import {
  LAUNCHER_IDS,
  type InstallChoice,
  type InstallPreview,
  type PlanProblemView,
} from '../../shared/types.ts';

export interface InstallParts {
  settings: SettingsStore;
  dirs: UserDirs;
  packSource: PackSource;
  game: GameAccess;
  tasks: Tasks;
  env: InstallEnv;
  /** Asks the player for a folder; null when they close the dialog. */
  pickFolder: () => Promise<string | null>;
  log: Log;
}

type InstallHandlers = Pick<
  Handlers,
  | 'extras:get'
  | 'setup:launchers'
  | 'setup:pick-folder'
  | 'install:prepare'
  | 'install:run'
  | 'task:stop'
>;

export function installHandlers(parts: InstallParts): InstallHandlers {
  const { settings, dirs, packSource, game, tasks, env, log } = parts;
  /** The last preview's plan: install:run runs only this, never one the screens describe. */
  let prepared: { plan: InstallPlan; extrasOnly: boolean } | null = null;

  const minecraft = () => minecraftDir(dirs, settings.current.minecraftDir);

  /** The newest pack, or the newest cached one when GitHub can't be reached. */
  async function latestPack(): Promise<PackData> {
    const latest = await packSource.loadLatest();
    if (latest.data === null) throw new ActionError('offline', 'No pack data at all');
    return latest.data;
  }

  /** The installed game, for an update, a repair or a change of extras. */
  async function installed() {
    const { gameDir, launcher } = settings.current;
    if (gameDir === null) throw new ActionError('not-installed', 'No game folder');
    const pack = await readInstalledPack(gameDir);
    if (pack === null) throw new ActionError('not-installed', `Nothing installed in ${gameDir}`);
    return { gameDir, launcher: launcher ?? pack.launcher ?? 'official' };
  }

  async function request(choice: InstallChoice): Promise<InstallRequest> {
    const base = { dirs, minecraftDir: minecraft() };
    switch (choice.kind) {
      case 'install': {
        if (!LAUNCHER_IDS.includes(choice.launcher)) {
          throw new RequestError(`Not a launcher: ${JSON.stringify(choice.launcher)}`);
        }
        let gameDir: string;
        if (choice.launcher === 'other') {
          // The folder came from the screens, so it is checked again here.
          const check = await checkOtherFolder(dirs.platform, choice.gameDir ?? '');
          if (!check.ok) throw new RequestError(`Not a game folder: ${check.problem}`);
          gameDir = check.gameDir;
        } else {
          gameDir = packGameDir(dirs.platform, base.minecraftDir, { launcher: choice.launcher });
        }
        return {
          ...base,
          pack: await latestPack(),
          launcher: choice.launcher,
          gameDir,
          extras: stringList(choice.extras),
        };
      }
      case 'update': {
        const { gameDir, launcher } = await installed();
        return { ...base, pack: await latestPack(), launcher, gameDir, extras: null };
      }
      case 'repair':
      case 'extras': {
        const { gameDir, launcher } = await installed();
        const found = await game.find();
        if (found.state !== 'ready')
          throw new ActionError('offline', 'No data for the installed pack');
        return {
          ...base,
          pack: found.pack,
          launcher,
          gameDir,
          extras: choice.kind === 'extras' ? stringList(choice.extras) : null,
        };
      }
    }
  }

  return {
    'extras:get': async () => {
      const found = await game.find();
      if (found.state !== 'ready') return { state: found.state };
      const now = new Set(
        currentExtras(await readInstallerState(found.gameDir, log), found.pack).map((slug) =>
          slug.toLowerCase(),
        ),
      );
      return {
        state: 'ready',
        extras: extraMods(found.pack).map((mod) => ({
          slug: mod.slug,
          name: mod.name,
          note: mod.notes,
          chosen: now.has(mod.slug.toLowerCase()),
          ask: true,
          requires: mod.requires,
        })),
      };
    },

    'setup:launchers': async () => {
      const folder = minecraft();
      const [found, instances] = await Promise.all([
        findLaunchers(dirs, folder),
        findOtherInstances(dirs),
      ]);
      return { minecraftDir: folder, ...found, instances };
    },

    'setup:pick-folder': async () => {
      const picked = await parts.pickFolder();
      if (picked === null) return null;
      const check = await checkOtherFolder(dirs.platform, picked);
      return check.ok
        ? { ok: true, gameDir: check.gameDir }
        : { ok: false, problem: check.problem };
    },

    'install:prepare': (choice) => {
      if (
        typeof choice !== 'object' ||
        !['install', 'update', 'repair', 'extras'].includes(choice.kind)
      ) {
        throw new RequestError(`Not an install choice: ${JSON.stringify(choice)}`);
      }
      return attempt(log, `Preparing to ${choice.kind}`, () =>
        tasks.run(choice.kind === 'extras' ? 'extras' : choice.kind, async (report, signal) => {
          const plan = await planInstall(env, await request(choice), report, signal);
          prepared = { plan, extrasOnly: choice.kind === 'extras' };
          return preview(plan);
        }),
      );
    },

    'install:run': async (answers) => {
      if (typeof answers !== 'object') {
        throw new RequestError(`Not install answers: ${JSON.stringify(answers)}`);
      }
      const extras = answers.extras === undefined ? undefined : stringList(answers.extras);
      const moveForeign = answers.moveForeign === true;
      return await attempt(log, 'Installing', async () => {
        if (prepared === null) throw new ActionError('unknown', 'Nothing was prepared');
        const { plan, extrasOnly } = prepared;
        return await tasks.run(extrasOnly ? 'extras' : plan.kind, async (report, signal) => {
          const result = await runInstall(
            env,
            plan,
            {
              ...(extras === undefined ? {} : { extras }),
              moveForeign,
              // The preview said Java would be downloaded; the app couldn't tell means closed, as elsewhere.
              downloadJava: true,
              closedConfirmed: true,
            },
            report,
            signal,
          );
          prepared = null;
          await settings.update({ gameDir: result.gameDir, launcher: result.launcher });
          await putServerInGame(result.gameDir, settings.current.serverAddress, log);
          log.info(
            `${result.kind} of ${result.version} done: ${String(result.added.length)} files added`,
          );
          return {
            kind: result.kind,
            version: result.version,
            added: result.added.length,
            alreadyRight: result.alreadyRight,
            moved: result.moved.length,
            theirs: result.theirs.length,
            installedNeoForge: result.installedNeoForge,
            downloadedJava: result.downloadedJava,
            memoryGb: result.memoryGb,
          };
        });
      });
    },

    'task:stop': () => {
      tasks.stop();
      return Promise.resolve(undefined);
    },
  };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) {
    throw new RequestError(`Not a list of extras: ${JSON.stringify(value)}`);
  }
  return value as string[];
}

function preview(plan: InstallPlan): InstallPreview {
  const chosen = new Set(plan.extras.map((slug) => slug.toLowerCase()));
  const asked = new Map(plan.questions.extras.map((c) => [c.mod.slug.toLowerCase(), c]));
  const extraChoices = extraMods(plan.request.pack).map((mod) => {
    const question = asked.get(mod.slug.toLowerCase());
    return {
      slug: mod.slug,
      name: mod.name,
      note: mod.notes,
      chosen: question?.chosenBefore ?? chosen.has(mod.slug.toLowerCase()),
      ask: question?.ask ?? false,
      requires: mod.requires,
    };
  });
  return {
    kind: plan.kind,
    version: plan.version,
    installedVersion: plan.installedVersion,
    extras: [...plan.extras],
    extraChoices,
    files: plan.mods.toGet.length,
    downloadBytes: plan.downloadBytes,
    keep: plan.mods.keep.length,
    move: plan.mods.toMove.length,
    downloadJava: plan.questions.downloadJava,
    neoForge: plan.needNeoForge,
    foreign: plan.questions.foreign.length,
    problems: plan.problems.map(problemView),
  };
}

function problemView(problem: InstallPlan['problems'][number]): PlanProblemView {
  switch (problem.problem) {
    case 'no-minecraft-folder':
    case 'launcher-not-set-up':
      return { problem: problem.problem };
    case 'missing-requirement':
      return { problem: 'missing-requirement', missing: [...problem.missing] };
    case 'not-enough-space':
      return {
        problem: 'not-enough-space',
        needBytes: problem.space.needBytes,
        freeBytes: problem.space.freeBytes,
      };
  }
}
