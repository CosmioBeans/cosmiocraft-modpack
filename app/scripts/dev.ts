// `npm run dev`: runs the app with the screens served by Vite, so a change to a screen shows at once.
// A change to the main process, the preload or the core needs a restart.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { build, createServer } from 'vite';
import { appRoot, mainConfig, preloadConfig, rendererConfig } from './targets.ts';

// From Node, the electron package is the path to Electron's program.
const electronPath = createRequire(import.meta.url)('electron') as string;

await build(mainConfig('development'));
await build(preloadConfig('development'));
const server = await createServer({ configFile: rendererConfig, mode: 'development' });
await server.listen();
const url = server.resolvedUrls?.local[0];
if (url === undefined) throw new Error('The development server has no local address.');

const electron = spawn(electronPath, ['.'], {
  cwd: appRoot,
  stdio: 'inherit',
  env: { ...process.env, COSMIOCRAFT_DEV_URL: url },
});
electron.on('exit', (code) => {
  void server.close().then(() => process.exit(code ?? 0));
});
