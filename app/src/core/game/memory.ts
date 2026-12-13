// How much memory the game gets: -Xmx in the Java arguments of the launcher's CosmioCraft installation.
import { totalmem } from 'node:os';

export const MIN_GB = 2;
export const MAX_GB = 32;

/** The Java arguments a new installation gets after -Xmx: the Minecraft Launcher's own defaults. */
export const DEFAULT_JAVA_ARGS =
  '-XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 ' +
  '-XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M';

const BYTES_PER_GB = 1024 ** 3;

/** -Xmx with a size in bytes, K, M or G. The size must end there: -Xmx4Gb is not a size. */
const XMX = /-Xmx(\d+)([KkMmGg]?)(?![0-9A-Za-z])/;

/** Memory in whole GB, rounded to the nearest, so a computer that reports 15.9 GB counts as 16. */
export function totalGb(bytes: number): number {
  return roundHalfEven(bytes / BYTES_PER_GB);
}

/** This computer's memory in whole GB. */
export function computerMemoryGb(): number {
  return totalGb(totalmem());
}

/**
 * What the pack should get: 6 GB on computers with at least 16 GB, 5 GB with at least 12 GB, else 4 GB. The pack keeps
 * about 2.7 GB in use after a full collection (3 GB with Distant Horizons), so 4 GB is the least it runs well with.
 */
export function suggestGb(totalGb: number): number {
  if (totalGb >= 16) return 6;
  if (totalGb >= 12) return 5;
  return 4;
}

/** The most the player may choose: the computer's memory minus 2 GB for the system, within 2 to 32. */
export function maxGb(totalGb: number): number {
  return Math.min(MAX_GB, Math.max(MIN_GB, totalGb - 2));
}

export function clampGb(gb: number): number {
  if (!Number.isFinite(gb)) return MIN_GB;
  return Math.min(MAX_GB, Math.max(MIN_GB, Math.round(gb)));
}

/** Where the memory question starts: what the installation has now, else the suggestion, within the limits. */
export function defaultChoiceGb(currentGb: number | null, totalGb: number): number {
  return Math.min(maxGb(totalGb), Math.max(MIN_GB, currentGb ?? suggestGb(totalGb)));
}

/** The -Xmx size in whole GB, at least 1, or null if the arguments have none. */
export function readXmxGb(javaArgs: string | null | undefined): number | null {
  if (javaArgs === null || javaArgs === undefined) return null;
  const match = XMX.exec(javaArgs);
  if (match === null) return null;
  const size = Number(match[1]);
  const unit = (match[2] ?? '').toUpperCase();
  const gb =
    unit === 'G'
      ? size
      : unit === 'M'
        ? size / 1024
        : unit === 'K'
          ? size / 1024 ** 2
          : size / BYTES_PER_GB;
  return Math.max(1, roundHalfEven(gb));
}

/** The Java arguments with -Xmx set to `gb`. Every other argument the player has is kept. */
export function withXmxGb(javaArgs: string | null | undefined, gb: number): string {
  const xmx = `-Xmx${Math.round(gb)}G`;
  const args = (javaArgs ?? '').trim();
  if (XMX.test(args)) return args.replace(new RegExp(XMX.source, 'g'), xmx);
  if (args !== '') return `${xmx} ${args}`;
  return `${xmx} ${DEFAULT_JAVA_ARGS}`;
}

/** Rounds halves to the even number, as the earlier Windows app did: 2.5 is 2, 3.5 is 4. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const rest = value - floor;
  if (rest > 0.5) return floor + 1;
  if (rest < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}
