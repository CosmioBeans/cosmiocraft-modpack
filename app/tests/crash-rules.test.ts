// The pack's crash rules: reading them, matching the last crash, and the fixes with their undo.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  crashRulesJson,
  matchCrashRules,
  readCrashRules,
  type CrashFacts,
} from '../src/core/help/crash-rules.ts';
import { lastGame } from '../src/core/help/crashes.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import { crashFixes, IRIS_SETTINGS, shadersOff } from '../src/core/service/crash-fix.ts';
import type { GameAccess } from '../src/core/service/game.ts';
import type { SettingsStore } from '../src/core/settings.ts';
import { createTasks } from '../src/core/tasks.ts';
import type { Log } from '../src/core/log.ts';
import type { MemoryInfo, Outcome, Settings } from '../src/shared/types.ts';

const words = (en: string) => ({ en, es: `${en} (es)` });

/** A crash-rules.json as tools/build-release.py writes it. */
const RULES = JSON.stringify({
  format: 1,
  rules: [
    {
      id: 'optifine',
      text: [],
      added_jar: 'optifine',
      named_added_jar: false,
      missing_pinned_jar: false,
      fix: 'move-added-jars',
      title: words('OptiFine'),
      advice: words('Move it'),
    },
    {
      id: 'shaders',
      text: ['net\\.irisshaders', 'intel\\(r\\) u?hd'],
      added_jar: null,
      named_added_jar: false,
      missing_pinned_jar: false,
      fix: 'shaders-off',
      title: words('Shaders'),
      advice: words('Turn them off'),
    },
    {
      id: 'conflict',
      text: ['mod loading'],
      added_jar: null,
      named_added_jar: true,
      missing_pinned_jar: false,
      fix: 'move-added-jars',
      title: words('Conflict'),
      advice: words('Move it'),
    },
    {
      id: 'missing',
      text: ['mod loading'],
      added_jar: null,
      named_added_jar: false,
      missing_pinned_jar: true,
      fix: 'restore-pinned',
      title: words('Missing'),
      advice: words('Restore'),
    },
    {
      id: 'java',
      text: ['UnsupportedClassVersionError'],
      fix: null,
      title: words('Java'),
      advice: words('Use Java 21'),
    },
  ],
});

const facts = (
  text: string,
  addedJars: string[] = [],
  missingPinnedJars: string[] = [],
): CrashFacts => ({
  text,
  addedJars,
  missingPinnedJars,
});

describe('reading the crash rules', () => {
  it('reads every rule the file has', () => {
    const rules = readCrashRules(RULES);
    expect(rules.map((r) => r.id)).toEqual(['optifine', 'shaders', 'conflict', 'missing', 'java']);
    expect(rules[4]).toMatchObject({ fix: null, addedJar: null, namedAddedJar: false });
  });

  it('reads none from a newer format, and none from text that is not JSON', () => {
    expect(readCrashRules(RULES.replace('"format":1', '"format":2'))).toEqual([]);
    expect(readCrashRules('not json')).toEqual([]);
  });

  it('leaves out a rule with a broken pattern, no English, or no condition', () => {
    const rule = (extra: object) => ({
      id: 'x',
      text: ['ok'],
      fix: null,
      title: words('T'),
      advice: words('A'),
      ...extra,
    });
    const file = (rules: object[]) => JSON.stringify({ format: 1, rules });
    expect(readCrashRules(file([rule({ text: ['(unclosed'] })]))).toEqual([]);
    expect(readCrashRules(file([rule({ title: { es: 'solo' } })]))).toEqual([]);
    expect(readCrashRules(file([rule({ text: [] })]))).toEqual([]);
    expect(readCrashRules(file([rule({ added_jar: '[' })]))).toEqual([]);
    // A fix this app doesn't know shows as advice only.
    expect(readCrashRules(file([rule({ fix: 'reinstall-windows' })]))[0]?.fix).toBeNull();
  });

  it('keeps the rules through the cache', () => {
    const rules = readCrashRules(RULES);
    expect(readCrashRules(crashRulesJson(rules))).toEqual(rules);
  });
});

describe('matching the last crash', () => {
  const rules = readCrashRules(RULES);

  it('finds a hand-added jar by its name', () => {
    const match = matchCrashRules(
      rules,
      facts('anything', ['OptiFine_1.21.1_HD_U_J1.jar', 'other.jar']),
    );
    expect(match).toMatchObject({
      id: 'optifine',
      fix: 'move-added-jars',
      jars: ['OptiFine_1.21.1_HD_U_J1.jar'],
    });
    expect(match?.title.es).toBe('OptiFine (es)');
  });

  it('needs every pattern of a rule, ignoring case', () => {
    const iris =
      'at net.irisshaders.iris.Iris.foo\nGraphics card #0 name: Intel(R) UHD Graphics 620';
    expect(matchCrashRules(rules, facts(iris))?.id).toBe('shaders');
    expect(
      matchCrashRules(rules, facts('at net.irisshaders.iris.Iris.foo\nNVIDIA GeForce')),
    ).toBeNull();
  });

  it('names only the hand-added jars the crash names', () => {
    const text = 'Mod loading has failed\nmods/BadMod-1.0.jar needs something';
    const match = matchCrashRules(rules, facts(text, ['badmod-1.0.jar', 'fine.jar']));
    expect(match).toMatchObject({ id: 'conflict', jars: ['badmod-1.0.jar'] });
  });

  it("doesn't count a hand-added jar the crash report's mod list names", () => {
    const list =
      '\tMod List: \n\t\tjourneymap-1.21.1-6.0.0.jar          |JourneyMap    |journeymap    |6.0.0    |Manifest: NOSIGNATURE';
    const added = ['journeymap-1.21.1-6.0.0.jar'];
    expect(matchCrashRules(rules, facts(`Mod loading has failed\n${list}`, added))).toBeNull();
    const frame = '\tat net.minecraft.Foo.bar(Foo.java:1) ~[journeymap-1.21.1-6.0.0.jar%23250!/:?]';
    expect(
      matchCrashRules(rules, facts(`Mod loading has failed\n${frame}\n${list}`, added)),
    ).toMatchObject({
      id: 'conflict',
      jars: added,
    });
  });

  it('finds pack jars that are gone', () => {
    const match = matchCrashRules(rules, facts('Mod loading has failed', [], ['create.jar']));
    expect(match).toMatchObject({ id: 'missing', fix: 'restore-pinned', jars: ['create.jar'] });
  });

  it('takes the first rule that matches, and none when none does', () => {
    const text = 'Mod loading has failed: OptiFine';
    expect(matchCrashRules(rules, facts(text, ['optifine.jar']))?.id).toBe('optifine');
    expect(matchCrashRules(rules, facts('UnsupportedClassVersionError'))?.id).toBe('java');
    expect(matchCrashRules(rules, facts('a quiet crash'))).toBeNull();
    expect(matchCrashRules([], facts('UnsupportedClassVersionError'))).toBeNull();
  });
});

/** A game folder with the pack installed (a.jar, b.jar), an extra jar, and a crash report. */
async function crashedGame(report: string, mods: string[]): Promise<string> {
  const game = await tempFolder();
  await mkdir(join(game, 'mods'));
  await mkdir(join(game, 'crash-reports'));
  for (const mod of mods) await writeFile(join(game, 'mods', mod), mod);
  await writeFile(
    join(game, STATE_FILE),
    JSON.stringify({ pack: 'CosmioCraft', version: '1.2.0', installed: ['a.jar', 'b.jar'] }),
  );
  await writeFile(join(game, 'crash-reports', 'crash-2026-12-10_10.00.00-client.txt'), report);
  return game;
}

describe('the last game with the crash rules', () => {
  it('names the rule and the jars it found', async () => {
    const game = await crashedGame('---- Minecraft Crash Report ----\nboom', [
      'a.jar',
      'b.jar',
      'optifine.jar',
    ]);
    const last = await lastGame(game, Date.now(), readCrashRules(RULES));
    expect(last).toMatchObject({
      state: 'crashed',
      rule: { id: 'optifine', jars: ['optifine.jar'] },
    });
  });

  it('sees a pack jar turned off as missing', async () => {
    const game = await crashedGame('Mod loading has failed', ['a.jar', 'b.jar.disabled']);
    const last = await lastGame(game, Date.now(), readCrashRules(RULES));
    expect(last).toMatchObject({ rule: { id: 'missing', jars: ['b.jar'] } });
  });

  it('has no rule without rules', async () => {
    const game = await crashedGame('boom', ['a.jar', 'b.jar', 'optifine.jar']);
    expect(await lastGame(game, Date.now())).toMatchObject({ state: 'crashed', rule: null });
  });
});

describe('turning shaders off', () => {
  it('changes only the shaders line', () => {
    expect(shadersOff('shaderPack=Foo.zip\nenableShaders=true\n')).toBe(
      'shaderPack=Foo.zip\nenableShaders=false\n',
    );
    expect(shadersOff('shaderPack=Foo.zip')).toBe('shaderPack=Foo.zip\nenableShaders=false\n');
    expect(shadersOff('')).toBe('enableShaders=false\n');
  });
});

const quietLog: Log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as Log;

function rig(gameDir: string, memory: Partial<MemoryInfo> = {}) {
  const settings = {
    current: { gameDir, launcher: 'official' } as Settings,
  } as unknown as SettingsStore;
  const game = { ensureClosed: vi.fn(() => Promise.resolve()) } as unknown as GameAccess;
  const info: MemoryInfo = {
    computerGb: 16,
    gameGb: 4,
    suggestedGb: 6,
    minGb: 2,
    maxGb: 10,
    canSet: true,
    ...memory,
  };
  const setMemory = vi.fn((gb: number): Promise<Outcome<MemoryInfo>> =>
    Promise.resolve({ ok: true, value: { ...info, gameGb: gb } }),
  );
  const fixes = crashFixes({
    settings,
    game,
    tasks: createTasks(vi.fn()),
    memory: { info: () => Promise.resolve(info) },
    setMemory,
    crashRules: () =>
      Promise.resolve(
        readCrashRules(
          JSON.stringify({
            format: 1,
            rules: [
              ...(JSON.parse(RULES) as { rules: object[] }).rules,
              {
                id: 'memory',
                text: ['OutOfMemoryError'],
                fix: 'raise-memory',
                title: words('M'),
                advice: words('M'),
              },
            ],
          }),
        ),
      ),
    now: () => new Date(2026, 11, 10, 12, 0, 0).getTime(),
    log: quietLog,
  });
  return { fixes, setMemory };
}

describe('the crash fixes', () => {
  it('moves the jars the rule found to a backup folder, and back', async () => {
    const game = await crashedGame('boom', ['a.jar', 'b.jar', 'optifine.jar']);
    const { fixes } = rig(game);
    const done = await fixes.handlers['crash:fix']('optifine');
    expect(done).toEqual({
      ok: true,
      value: {
        fix: 'move-added-jars',
        moved: ['optifine.jar'],
        folder: 'added-mods-2026-12-10_12-00-00',
      },
    });
    expect(await readdir(join(game, 'mods'))).toEqual(['a.jar', 'b.jar']);
    expect(await fixes.handlers['crash:undo']('move-added-jars')).toEqual({
      ok: true,
      value: null,
    });
    expect(await readdir(join(game, 'mods'))).toEqual(['a.jar', 'b.jar', 'optifine.jar']);
    // Once undone, there is nothing left to undo.
    expect(await fixes.handlers['crash:undo']('move-added-jars')).toMatchObject({ ok: false });
  });

  it("refuses a rule that doesn't match the last crash", async () => {
    const game = await crashedGame('boom', ['a.jar', 'b.jar']);
    expect(await rig(game).fixes.handlers['crash:fix']('optifine')).toMatchObject({ ok: false });
  });

  it('turns shaders off, and puts the file back as it was', async () => {
    const report = 'at net.irisshaders.iris.Iris\nIntel(R) UHD Graphics 620';
    const game = await crashedGame(report, ['a.jar', 'b.jar']);
    await mkdir(join(game, 'config'));
    await writeFile(join(game, IRIS_SETTINGS), 'shaderPack=Foo.zip\nenableShaders=true\n');
    const { fixes } = rig(game);
    expect(await fixes.handlers['crash:fix']('shaders')).toEqual({
      ok: true,
      value: { fix: 'shaders-off' },
    });
    expect(await readFile(join(game, IRIS_SETTINGS), 'utf8')).toContain('enableShaders=false');
    await fixes.handlers['crash:undo']('shaders-off');
    expect(await readFile(join(game, IRIS_SETTINGS), 'utf8')).toBe(
      'shaderPack=Foo.zip\nenableShaders=true\n',
    );
  });

  it('gives the game more memory, and the earlier amount back', async () => {
    const game = await crashedGame('java.lang.OutOfMemoryError: Java heap space', [
      'a.jar',
      'b.jar',
    ]);
    const { fixes, setMemory } = rig(game);
    expect(await fixes.handlers['crash:fix']('memory')).toEqual({
      ok: true,
      value: { fix: 'raise-memory', fromGb: 4, toGb: 6 },
    });
    await fixes.handlers['crash:undo']('raise-memory');
    expect(setMemory.mock.calls).toEqual([[6], [4]]);
  });

  it('undoes the last repair: its downloads go and the moved files come back', async () => {
    const game = await crashedGame('boom', ['a.jar', 'b.jar']);
    const aside = join(game, 'backups', 'mods-2026-12-10_11-00-00');
    await mkdir(aside, { recursive: true });
    await writeFile(join(aside, 'a.jar'), 'the player version');
    const { fixes } = rig(game);
    fixes.noteRepair({
      gameDir: game,
      added: ['a.jar', 'b.jar'],
      moved: ['a.jar'],
      movedTo: aside,
    });
    expect(await fixes.handlers['crash:undo']('restore-pinned')).toEqual({ ok: true, value: null });
    expect(await readdir(join(game, 'mods'))).toEqual(['a.jar']);
    expect(await readFile(join(game, 'mods', 'a.jar'), 'utf8')).toBe('the player version');
  });
});
