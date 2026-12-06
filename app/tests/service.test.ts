import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import type { Http } from '../src/core/http.ts';
import { createService, type ServiceParts } from '../src/core/service.ts';
import { SettingsStore } from '../src/core/settings.ts';
import { CHANNELS } from '../src/shared/ipc.ts';

async function service(overrides: Partial<ServiceParts> = {}) {
  const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
  const getText = vi.fn<Http['getText']>(() => Promise.resolve('[]'));
  const http: Http = { getText };
  const openLink = vi.fn(() => Promise.resolve());
  const parts: ServiceParts = {
    appInfo: { version: '0.2.0', platform: 'windows', systemLanguage: 'en' },
    settings,
    http,
    log: { info: vi.fn(), warn: vi.fn() },
    openLink,
    ...overrides,
  };
  return { handlers: createService(parts), getText, openLink };
}

describe('the service', () => {
  it('answers every request the screens can send', async () => {
    const { handlers } = await service();
    for (const channel of CHANNELS) expect(typeof handlers[channel]).toBe('function');
  });

  it('checks every argument, because the screens are not trusted', async () => {
    const { handlers, openLink } = await service();
    const anyArgs = handlers as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    await expect(anyArgs['settings:set-language']?.('fr')).rejects.toThrow();
    await expect(anyArgs['settings:set-server-address']?.(42)).rejects.toThrow();
    await expect(handlers['settings:set-server-address']('not an address')).rejects.toThrow();
    await expect(handlers['link:open']('https://example.com/phish')).rejects.toThrow();
    await expect(handlers['link:open']('file:///C:/Windows')).rejects.toThrow();
    expect(openLink).not.toHaveBeenCalled();
  });

  it('saves a language and a server address, and forgets the address', async () => {
    const { handlers } = await service();
    expect((await handlers['settings:set-language']('es')).language).toBe('es');
    const saved = await handlers['settings:set-server-address']('  play.example.com ');
    expect(saved.serverAddress).toBe('play.example.com');
    expect((await handlers['settings:set-server-address'](null)).serverAddress).toBeNull();
  });

  it("opens the pack's pages", async () => {
    const { handlers, openLink } = await service();
    const page = 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases';
    await handlers['link:open'](page + '/tag/v1.0.2');
    expect(openLink).toHaveBeenCalledWith(page + '/tag/v1.0.2');
  });

  it('asks GitHub at most every ten minutes', async () => {
    let now = 0;
    const { handlers, getText } = await service({ now: () => now });
    await handlers['pack:status']();
    await handlers['pack:status']();
    expect(getText).toHaveBeenCalledTimes(1);
    now = 11 * 60 * 1000;
    await handlers['pack:status']();
    expect(getText).toHaveBeenCalledTimes(2);
  });

  it('checks the saved server address', async () => {
    const checkServer = vi.fn(() => Promise.resolve({ state: 'no-address' as const }));
    const { handlers } = await service({ checkServer });
    await handlers['settings:set-server-address']('play.example.com');
    await handlers['server:status']();
    expect(checkServer).toHaveBeenCalledWith('play.example.com');
  });
});
