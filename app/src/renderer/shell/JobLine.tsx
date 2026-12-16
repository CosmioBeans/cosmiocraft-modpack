import styles from './Sidebar.module.css';
import { useNavigation } from './navigation.ts';
import { PageLink } from '../design/Button.tsx';
import { useJobs } from '../jobs/context.ts';
import type { PageId } from '../pages/index.ts';
import type { Texts } from '../texts/en.ts';
import { useTexts } from '../texts/index.tsx';
import type { RunningTask, TaskKind } from '../../shared/types.ts';

/** Where each job is started and followed, when no install on the screens says otherwise. */
const JOB_PAGES: Record<TaskKind, PageId | null> = {
  install: 'setup',
  update: 'home',
  repair: 'help',
  extras: 'extras',
  reinstall: 'settings',
  uninstall: 'settings',
  cleanup: 'settings',
  settings: null,
  check: 'help',
};

/** Jobs whose page follows them through the installs above the pages (jobs/Jobs.tsx). */
const INSTALLS: ReadonlySet<TaskKind> = new Set(['install', 'update', 'extras']);

/** The job's name and, when its step can be counted, how far it is. */
export function jobLine(t: Texts, job: RunningTask): string {
  const name = t.jobs.kinds[job.task];
  if (job.done === null || job.total === null || job.total <= 0) return name;
  return t.jobs.withPercent(name, Math.min(100, Math.floor((job.done / job.total) * 100)));
}

/**
 * The running job, at the foot of the sidebar on every other page, with the way back to it. An install that was
 * already running when the window opened isn't on any page: its line shows on its own page too, without a way.
 */
export function JobLine() {
  const t = useTexts();
  const { current, open } = useNavigation();
  const { running, install } = useJobs();
  if (running === null) return null;
  const installed =
    install.phase.name === 'preparing' || install.phase.name === 'running' ? install.owner : null;
  const page = installed ?? JOB_PAGES[running.task];
  const followed = installed !== null || !INSTALLS.has(running.task);
  if (page === current && followed) return null;
  const line = jobLine(t, running);
  return (
    <div className={styles.update} aria-live="polite">
      {page === null || page === current ? (
        <p>{line}</p>
      ) : (
        <PageLink
          onClick={() => {
            open(page);
          }}
        >
          {line}
        </PageLink>
      )}
    </div>
  );
}
