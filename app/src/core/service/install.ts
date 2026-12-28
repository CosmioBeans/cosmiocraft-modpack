// Installing, updating and repairing the pack, and changing its extras: the first run's questions, a preview of what
// will happen, and the install itself as a task the screens follow.
import type { RepairRecord } from './crash-fix.ts';
import { basename } from 'node:path';
import { ownData, type GameAccess } from './game.ts';
import { packToInstall } from './pack-data.ts';
import { ActionError, attempt } from './problems.ts';
import {
  checkOtherFolder,
  minecraftDir,
  normalizeFolder,
  packGameDir,
  readMmcInstance,
  samePath,
  type UserDirs,
} from '../game/folders.ts';
import {
  findExistingInstall,
  findLaunchers,
  findOtherInstances,
  guessLauncher,
  oldMenuStateFile,
  readOldMenuState,
} from '../game/launchers.ts';
import { checkModsFolder, checkNeoForge } from '../install/file-check.ts';
import { currentExtras } from '../install/plan.ts';
import {
  planInstall,
  runInstall,
  type InstallEnv,
  type InstallPlan,
  type InstallRequest,
} from '../install/installer.ts';
import type { Log } from '../log.ts';
import { comingWith, extraMods, shaderPacksWith } from '../pack/data.ts';
import { readInstalledPack, readInstallerState } from '../pack/installed.ts';
import type { LatestPack, PackSource } from '../pack/source.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import {
  LAUNCHER_IDS,
  type ExistingInstallView,
  type InstallChoice,
  type InstallPreview,
  type InstanceView,
  type PackNeeds,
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
  /** The newest pack as the service last looked it up, for what another launcher's instance needs. */
  newest: () => Promise<LatestPack>;
  /** Windows: %LOCALAPPDATA%, where the PowerShell menu kept its state. Null elsewhere. */
  localAppData: string | null;
  log: Log;
  /** Hears what a repair changed in the mods folder, so a crash fix's undo can put it back. */
  onRepair?: (repair: RepairRecord) => void;
}

type InstallHandlers = Pick<
  Handlers,
  | 'extras:get'
  | 'setup:launchers'
  | 'setup:pick-folder'
  | 'setup:use-existing'
  | 'install:prepare'
  | 'install:run'
  | 'task:stop'
  | 'files:check'
>;

/** Other launchers' instances, with what Prism Launcher's and MultiMC's say about NeoForge. */
async function findInstanceViews(dirs: UserDirs): Promise<InstanceView[]> {
  const instances = await findOtherInstances(dirs);
  return await Promise.all(
    instances.map(async (instance) => ({
      ...instance,
      loader: await readMmcInstance(dirs.platform, instance.gameDir),
    })),
  );
}

/** The Minecraft and NeoForge versions of the newest pack, or of the newest one cached. */
async function packNeeds(newest: () => Promise<LatestPack>): Promise<PackNeeds | null> {
  const latest = await newest().catch(() => null);
  const data = latest?.data ?? latest?.cached ?? null;
  return data === null
    ? null
    : { minecraft: data.release.minecraft, neoForge: data.release.neoForge.version };
}

export function installHandlers(parts: InstallParts): InstallHandlers {
  const { settings, dirs, packSource, game, tasks, env, log } = parts;
  /** The last preview's plan: install:run runs only this, never one the screens describe. */
  let prepared: { plan: InstallPlan; extrasOnly: boolean } | null = null;

  const minecraft = () => minecraftDir(dirs, settings.current.minecraftDir);

  /** What the PowerShell menu remembered, on Windows. */
  const oldMenuState = () =>
    parts.localAppData === null
      ? Promise.resolve(null)
      : readOldMenuState(oldMenuStateFile(parts.localAppData));

  /** Where the pack already is, for Setup to offer. */
  async function findExisting(): Promise<ExistingInstallView> {
    const folder = minecraft();
    const found = await findExistingInstall({
      dirs,
      minecraftDir: folder,
      settingsGameDir: settings.current.gameDir,
      oldMenu: await oldMenuState(),
    });
    switch (found.found) {
      case 'one':
        log.info(`Found the pack in ${found.gameDir} (${found.foundBy})`);
        return found.packVersion === null
          ? { found: 'played', folders: [{ gameDir: found.gameDir, launcher: found.launcher }] }
          : {
              found: 'installed',
              gameDir: found.gameDir,
              launcher: found.launcher,
              version: found.packVersion,
            };
      case 'several':
        return {
          found: 'played',
          folders: await Promise.all(
            found.choices.map(async (gameDir) => ({
              gameDir,
              launcher: await guessLauncher(dirs.platform, gameDir, folder, null),
            })),
          ),
        };
      case 'none':
        return { found: 'none' };
    }
  }

  /** The installed game, for an update, a repair or a change of extras. */
  async function installed() {
    const { gameDir, launcher } = settings.current;
    if (gameDir === null) throw new ActionError('not-installed', 'No game folder');
    const pack = await readInstalledPack(gameDir);
    if (pack === null) throw new ActionError('not-installed', `Nothing installed in ${gameDir}`);
    return { gameDir, launcher: launcher ?? pack.launcher ?? 'official' };
  }

  async function request(choice: InstallChoice, signal: AbortSignal): Promise<InstallRequest> {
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
          pack: await packToInstall(packSource, choice.version, signal),
          launcher: choice.launcher,
          gameDir,
          extras: stringList(choice.extras),
        };
      }
      case 'update': {
        const { gameDir, launcher } = await installed();
        return {
          ...base,
          pack: await packToInstall(packSource, choice.version, signal),
          launcher,
          gameDir,
          extras: null,
        };
      }
      case 'repair':
      case 'extras': {
        const { gameDir, launcher } = await installed();
        const found = await game.find();
        if (found.state !== 'ready' || !ownData(found))
          throw new ActionError('offline', 'No data for the installed pack');
        return {
          ...base,
          pack: found.pack,
          launcher,
          gameDir,
          extras: choice.kind === 'extras' ? stringList(choice.extras) : null,
          ...(choice.kind === 'repair' && choice.moveAdded === true ? { moveAdded: true } : {}),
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
          about: mod.about,
          chosen: now.has(mod.slug.toLowerCase()),
          ask: true,
          requires: mod.requires,
          comesWith: comingWith(found.pack, mod.slug).map((other) => other.name),
          shaderPacks: shaderPacksWith(found.pack, mod.slug),
        })),
      };
    },

    'setup:launchers': async () => {
      const folder = minecraft();
      const [found, instances, existing, needs] = await Promise.all([
        findLaunchers(dirs, folder),
        findInstanceViews(dirs),
        findExisting(),
        packNeeds(parts.newest),
      ]);
      return { minecraftDir: folder, ...found, instances, existing, needs };
    },

    'setup:pick-folder': async () => {
      const picked = await parts.pickFolder();
      if (picked === null) return null;
      const check = await checkOtherFolder(dirs.platform, picked);
      return check.ok
        ? { ok: true, gameDir: check.gameDir, loader: check.instance }
        : { ok: false, problem: check.problem };
    },

    'setup:use-existing': (gameDir) => {
      if (typeof gameDir !== 'string' || gameDir.trim() === '') {
        throw new RequestError('Not a folder');
      }
      return attempt(log, 'Using the existing install', async () => {
        const full = normalizeFolder(dirs.platform, gameDir);
        const record = await readInstalledPack(full);
        if (record === null) throw new ActionError('not-installed', `No pack record in ${full}`);
        const oldMenu = await oldMenuState();
        const menuDir = oldMenu?.gameDir ?? null;
        const fromOldMenu =
          menuDir !== null && samePath(dirs.platform, menuDir, full)
            ? (oldMenu?.launcher ?? null)
            : null;
        const launcher = await guessLauncher(dirs.platform, full, minecraft(), fromOldMenu);
        log.info(`Looking after the pack ${record.version} in ${full} (${launcher})`);
        return await settings.update({ gameDir: full, launcher });
      });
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
          const plan = await planInstall(env, await request(choice, signal), report, signal);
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
              // The preview said Java would be downloaded. When the app can't tell whether the game is closed,
              // the player's word counts (game:confirm-closed).
              downloadJava: true,
              closedConfirmed: game.closedConfirmed(),
            },
            report,
            signal,
          );
          prepared = null;
          if (result.kind === 'repair') {
            // Only the mods folder's files: a shader pack or gun pack is named with its folder.
            const inMods = (file: string) => !file.includes('/');
            parts.onRepair?.({
              gameDir: result.gameDir,
              added: result.added.filter(inMods),
              moved: result.moved.filter(inMods),
              movedTo: result.movedTo,
            });
          }
          await settings.update({ gameDir: result.gameDir, launcher: result.launcher });
          await game.putServer();
          log.info(
            `${result.kind} of ${result.version} done: ${String(result.added.length)} files added`,
          );
          return {
            kind: result.kind,
            version: result.version,
            added: result.added.length,
            alreadyRight: result.alreadyRight,
            moved: result.moved.length,
            removedBackups: result.removedBackups,
            theirs: result.theirs.length - result.movedAdded.length,
            movedAdded: result.movedAdded.length,
            addedTo: result.addedTo === null ? null : basename(result.addedTo),
            check: result.check,
            installedNeoForge: result.installedNeoForge,
            downloadedJava: result.downloadedJava,
            memoryGb: result.memoryGb,
          };
        });
      });
    },

    'files:check': () =>
      attempt(log, 'Checking the pack files', () =>
        tasks.run('check', async (report, signal) => {
          const { launcher } = await installed();
          const found = await game.find();
          if (found.state !== 'ready' || !ownData(found))
            throw new ActionError('offline', 'No data for the installed pack');
          const files = await checkModsFolder(found.gameDir, found.pack, { report, signal, log });
          const neoForge = await checkNeoForge({
            platform: dirs.platform,
            minecraftDir: minecraft(),
            gameDir: found.gameDir,
            launcher,
            needed: found.pack.release.neoForge.version,
          });
          log.info(
            `Pack files against ${files.version}: ${String(files.intact)} intact, ` +
              `${String(files.missing.length)} missing, ${String(files.changed.length)} changed, ` +
              `${String(files.disabled.length)} switched off, ${String(files.extra.length)} not the pack's` +
              (neoForge === null
                ? ''
                : `; NeoForge ${neoForge.found ?? 'none'}, not ${neoForge.needed}`),
          );
          return { ...files, neoForge };
        }),
      ),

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
      about: mod.about,
      chosen: question?.chosenBefore ?? chosen.has(mod.slug.toLowerCase()),
      ask: question?.ask ?? false,
      requires: mod.requires,
      comesWith: comingWith(plan.request.pack, mod.slug).map((other) => other.name),
      shaderPacks: shaderPacksWith(plan.request.pack, mod.slug),
    };
  });
  // Shader packs and gun packs count with the mods.
  const count = (list: 'toGet' | 'keep' | 'toMove') =>
    plan.mods[list].length + plan.packs.reduce((sum, p) => sum + p[list].length, 0);
  return {
    kind: plan.kind,
    version: plan.version,
    installedVersion: plan.installedVersion,
    extras: [...plan.extras],
    extraChoices,
    files: count('toGet') - plan.reuse.size,
    downloadBytes: plan.downloadBytes,
    keep: count('keep'),
    move: count('toMove'),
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
