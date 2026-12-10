import { describe, expect, it, vi } from 'vitest';
import { BusyError, createTasks, markCommitted } from '../src/core/tasks.ts';
import type { Emit } from '../src/shared/ipc.ts';
import type { RunningTask, TaskProgress } from '../src/shared/types.ts';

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
    const progress = emit.mock.calls
      .filter(([event]) => event === 'task:progress')
      .map(([, p]) => p as TaskProgress);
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

  it('tell the screens which job runs, from start to end', async () => {
    const emit = vi.fn<Emit>();
    const tasks = createTasks(emit);
    await tasks.run('update', (report) => {
      expect(tasks.state).toEqual({
        task: 'update',
        step: null,
        done: null,
        total: null,
        stoppable: true,
      });
      report('mods', 1, 4);
      return Promise.resolve();
    });
    const states = emit.mock.calls
      .filter(([event]) => event === 'task:state')
      .map(([, s]) => s as RunningTask | null);
    expect(states).toEqual([
      { task: 'update', step: null, done: null, total: null, stoppable: true },
      { task: 'update', step: 'mods', done: 1, total: 4, stoppable: true },
      null,
    ]);
    expect(tasks.state).toBeNull();
  });

  it('stop no more once a job is past its point of no return', async () => {
    const emit = vi.fn<Emit>();
    const tasks = createTasks(emit);
    const aborted = await tasks.run('install', (report, signal) => {
      markCommitted(signal);
      expect(tasks.state?.stoppable).toBe(false);
      report('settings');
      tasks.stop();
      return Promise.resolve(signal.aborted);
    });
    expect(aborted).toBe(false);
    const progress = emit.mock.calls.find(([event]) => event === 'task:progress')?.[1];
    expect(progress).toMatchObject({ step: 'settings', stoppable: false });
  });

  it('never offer to stop a quick change', async () => {
    const tasks = createTasks(vi.fn<Emit>());
    await tasks.run('uninstall', () => {
      expect(tasks.state?.stoppable).toBe(false);
      return Promise.resolve();
    });
  });

  it('say when no job runs any more', async () => {
    const tasks = createTasks(vi.fn<Emit>());
    await expect(tasks.idle()).resolves.toBeUndefined();
    let finish: () => void = () => undefined;
    const job = tasks.run('repair', () => new Promise<void>((resolve) => (finish = resolve)));
    let idle = false;
    const waiting = tasks.idle().then(() => {
      idle = true;
    });
    await Promise.resolve();
    expect(idle).toBe(false);
    finish();
    await job;
    await waiting;
    expect(idle).toBe(true);
  });
});
