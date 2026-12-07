import { describe, expect, it, vi } from 'vitest';
import { BusyError, createTasks } from '../src/core/tasks.ts';
import type { Emit } from '../src/shared/ipc.ts';
import type { TaskProgress } from '../src/shared/types.ts';

describe('long jobs', () => {
  it('run one at a time', async () => {
    const tasks = createTasks(vi.fn<Emit>());
    let finish: () => void = () => undefined;
    const first = tasks.run('install', () => new Promise<void>((resolve) => (finish = resolve)));
    expect(tasks.current).toBe('install');
    await expect(tasks.run('repair', () => Promise.resolve())).rejects.toBeInstanceOf(BusyError);
    finish();
    await first;
    expect(tasks.current).toBeNull();
    await expect(tasks.run('repair', () => Promise.resolve('done'))).resolves.toBe('done');
  });

  it('free the way after a job fails', async () => {
    const tasks = createTasks(vi.fn<Emit>());
    await expect(tasks.run('update', () => Promise.reject(new Error('no')))).rejects.toThrow('no');
    expect(tasks.current).toBeNull();
  });

  it('send progress, thinned out within a step', async () => {
    const emit = vi.fn<Emit>();
    let clock = 0;
    const tasks = createTasks(emit, () => clock);
    await tasks.run('install', (report) => {
      report('mods', 0, 100);
      clock += 10;
      report('mods', 1, 100);
      clock += 200;
      report('mods', 50, 100);
      report('mods', 100, 100);
      report('settings');
      return Promise.resolve();
    });
    const progress = emit.mock.calls.map(([, p]) => p as TaskProgress);
    expect(progress.map((p) => [p.step, p.done])).toEqual([
      ['mods', 0],
      ['mods', 50],
      ['mods', 100],
      ['settings', null],
    ]);
  });

  it('pass on a request to stop', async () => {
    const tasks = createTasks(vi.fn<Emit>());
    const job = tasks.run('install', (_, signal) => {
      tasks.stop();
      return Promise.resolve(signal.aborted);
    });
    await expect(job).resolves.toBe(true);
  });
});
