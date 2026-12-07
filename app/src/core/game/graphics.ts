// Three graphics levels, each a set of options.txt values. The names and formats are Minecraft 1.21.1's; Sodium,
// which the pack runs, keeps reading these vanilla options. Only these options change, so everything else the
// player set (brightness, FOV, frame rate limit, GUI size) stays. The game must be closed meanwhile, or it writes
// its own options over these when it quits.
import { addVersionIfNew, getOption, readOptions, saveLinesFile, setOption } from './options.ts';
import { GRAPHICS_LEVELS, type GraphicsLevel } from '../../shared/types.ts';

export { GRAPHICS_LEVELS, type GraphicsLevel };

const OPTION_NAMES = [
  'renderDistance',
  'simulationDistance',
  'graphicsMode',
  'particles',
  'entityShadows',
  'biomeBlendRadius',
  'mipmapLevels',
  'entityDistanceScaling',
  'renderClouds',
  'ao',
] as const;

export type GraphicsOption = (typeof OPTION_NAMES)[number];
export type GraphicsValues = Readonly<Record<GraphicsOption, string>>;

// Values are written as Minecraft writes them: graphicsMode 0 fast, 1 fancy, 2 fabulous; particles 0 all,
// 1 decreased, 2 minimal; renderClouds is JSON text, "true" fancy, "fast" or "false"; distances are in chunks.
const LEVELS: Readonly<Record<GraphicsLevel, GraphicsValues>> = {
  // Older laptops: often a graphics chip that shares memory with the processor, and 8 GB or less.
  low: {
    // A short view: chunk building and the memory for loaded chunks are what such laptops run out of first.
    renderDistance: '6',
    // Only counts in single player: the fewest chunks the built-in server ticks.
    simulationDistance: '5',
    // Fast: opaque leaves are the biggest single saving in forests.
    graphicsMode: '0',
    // Decreased, not minimal: effects such as potions and critical hits still show.
    particles: '1',
    // Off: every shadow is another drawing per mob and item.
    entityShadows: 'false',
    // Off: blending grass and water colours across biomes slows chunk building.
    biomeBlendRadius: '0',
    // Two levels: on a short view the smallest copies are seldom used, and fewer are built when textures load.
    mipmapLevels: '2',
    // Mobs and items show at three quarters of the usual distance.
    entityDistanceScaling: '0.75',
    // Off: clouds are drawn over the whole sky every frame.
    renderClouds: '"false"',
    // Smooth lighting off: flatter light, less work each time a chunk is built.
    ao: 'false',
  },
  // Most computers: a good view at a steady frame rate.
  medium: {
    // The pack's server sends 10 chunks, so this shows all of it.
    renderDistance: '10',
    // Single player only: the same 8 chunks as the pack's server.
    simulationDistance: '8',
    // Fancy: see-through leaves and the full look of the game.
    graphicsMode: '1',
    particles: '0',
    entityShadows: 'true',
    // The game's own 5 by 5 blend.
    biomeBlendRadius: '2',
    // All four levels, the game's own, so far ground doesn't shimmer.
    mipmapLevels: '4',
    entityDistanceScaling: '1.0',
    // Fast, flat clouds: from the ground they look much the same, for less work than 3D ones.
    renderClouds: '"fast"',
    ao: 'true',
  },
  // Gaming computers: a far view and every effect.
  high: {
    // Far: in single player, and on servers that send more than the pack's own 10 chunks.
    renderDistance: '16',
    // The game's own 12 chunks of farms and machines working in single player.
    simulationDistance: '12',
    // Fancy, not fabulous: fabulous costs much for a little, and Iris shaders can't run with it.
    graphicsMode: '1',
    particles: '0',
    entityShadows: 'true',
    // 7 by 7: smoother colour changes between biomes.
    biomeBlendRadius: '3',
    mipmapLevels: '4',
    // Mobs and items show from half as far again, to match the far view.
    entityDistanceScaling: '1.5',
    // 3D clouds.
    renderClouds: '"true"',
    ao: 'true',
  },
};

/** What Minecraft uses for an option options.txt doesn't have yet. */
const GAME_DEFAULTS: GraphicsValues = {
  renderDistance: '12',
  simulationDistance: '12',
  graphicsMode: '1',
  particles: '0',
  entityShadows: 'true',
  biomeBlendRadius: '2',
  mipmapLevels: '4',
  entityDistanceScaling: '1.0',
  renderClouds: '"true"',
  ao: 'true',
};

/** The options.txt values of a level. */
export function graphicsValues(level: GraphicsLevel): GraphicsValues {
  return LEVELS[level];
}

/** Compares values as Minecraft reads them: "1" and "1.0" are the same number, and quotes don't matter. */
function normalize(value: string): string {
  const text = value
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .toLowerCase();
  const number = Number(text);
  return text !== '' && Number.isFinite(number) ? String(number) : text;
}

/** The level options.txt is at, or null when the player changed single settings. */
export function matchGraphicsLevel(optionLines: readonly string[]): GraphicsLevel | null {
  return (
    GRAPHICS_LEVELS.find((level) =>
      OPTION_NAMES.every(
        (name) =>
          normalize(getOption(optionLines, name) ?? GAME_DEFAULTS[name]) ===
          normalize(LEVELS[level][name]),
      ),
    ) ?? null
  );
}

/** Sets a level's values in options.txt lines; the other lines stay. The number of lines that changed. */
export function setGraphicsLevel(optionLines: string[], level: GraphicsLevel): number {
  return OPTION_NAMES.filter((name) => setOption(optionLines, name, LEVELS[level][name])).length;
}

/** The level a game folder is at, or null. */
export async function readGraphicsLevel(gameDir: string): Promise<GraphicsLevel | null> {
  return matchGraphicsLevel((await readOptions(gameDir)).lines);
}

/**
 * Sets a level in a game folder's options.txt. `optionsVersion` (options_version in pack/keybinds.json) starts the
 * file if the game hasn't made one yet. The number of options that changed.
 */
export async function applyGraphicsLevel(
  gameDir: string,
  level: GraphicsLevel,
  optionsVersion: number,
): Promise<number> {
  const file = await readOptions(gameDir);
  addVersionIfNew(file, optionsVersion);
  const changed = setGraphicsLevel(file.lines, level);
  if (changed > 0) await saveLinesFile(file);
  return changed;
}

/** The computer, as Node's os.totalmem() and os.availableParallelism() give it. */
export interface ComputerSize {
  totalMemoryBytes: number;
  /** Logical cores (threads). */
  cpuCores: number;
}

/**
 * A level to start from. Memory says most: the game itself needs 4 to 6 GB, so a computer with 8 GB or less has
 * little left for a long view. Threads tell an older laptop (4 or fewer) from a gaming computer (12 or more).
 */
export function suggestGraphicsLevel(computer: ComputerSize): GraphicsLevel {
  // Rounded to the nearest GB: a 16 GB computer reports a little under 16.
  const gb = Math.round(computer.totalMemoryBytes / 1024 ** 3);
  if (gb <= 8 || computer.cpuCores <= 4) return 'low';
  if (gb >= 16 && computer.cpuCores >= 12) return 'high';
  return 'medium';
}
