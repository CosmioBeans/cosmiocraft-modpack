import styles from './InstallView.module.css';
import { Status } from '../design/Status.tsx';
import { useTexts } from '../texts/index.tsx';
import type { FileCheckView } from '../../shared/types.ts';

/** Files listed before "and N more". */
const SHOWN = 40;

/** Something in the game differs from the pack's list. */
export function checkDiffers(check: FileCheckView): boolean {
  return (
    check.missing.length + check.changed.length + check.disabled.length + check.extra.length > 0 ||
    check.neoForge !== null
  );
}

/** How the game's files stand against the pack's list: one sentence, and what differs under it. */
export function FileCheckResult({ check, live = false }: { check: FileCheckView; live?: boolean }) {
  const t = useTexts();
  const c = t.install.check;
  const rows: { file: string; state: string }[] = [
    ...check.missing.map((file) => ({ file, state: c.missing })),
    ...check.changed.map((file) => ({ file, state: c.changed })),
    ...check.disabled.map((file) => ({ file, state: c.disabled })),
    ...check.extra.map((file) => ({ file, state: c.extra })),
  ];
  const { neoForge } = check;
  const differences = rows.length + (neoForge === null ? 0 : 1);
  const shown = rows.slice(0, SHOWN);
  return (
    <div className={styles.check}>
      <Status tone={differences === 0 ? 'good' : 'warning'} live={live}>
        {differences === 0
          ? c.allMatch(check.intact, check.version)
          : c.differ(differences, check.version)}
      </Status>
      {differences > 0 && (
        <ul className={styles.fileList}>
          {neoForge !== null && (
            <li>
              <span className={styles.fileName}>NeoForge</span>
              <span className={styles.fileState}>
                {neoForge.found === null
                  ? c.neoForgeMissing(neoForge.needed)
                  : c.neoForgeOther(neoForge.found, neoForge.needed)}
              </span>
            </li>
          )}
          {shown.map((row) => (
            <li key={`${row.state}:${row.file}`}>
              <span className={styles.fileName}>{row.file}</span>
              <span className={styles.fileState}>{row.state}</span>
            </li>
          ))}
          {rows.length > shown.length && (
            <li className={styles.fileState}>{c.more(rows.length - shown.length)}</li>
          )}
        </ul>
      )}
    </div>
  );
}
