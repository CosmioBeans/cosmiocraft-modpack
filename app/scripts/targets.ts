// How the two Node-side parts of the app are built: the main process and the preload.
import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';
import type { InlineConfig } from 'vite';
import { bundledPackages } from './notices.ts';

export const appRoot = fileURLToPath(new URL('..', import.meta.url));
export const rendererConfig = fileURLToPath(new URL('../vite.config.ts', import.meta.url));

/** Electron and Node's own modules come from Electron when the app runs. Everything else is bundled. */
const external = ['electron', /^node:/, ...builtinModules];

type Mode = 'development' | 'production';

function nodeTarget(name: 'main' | 'preload', mode: Mode): InlineConfig {
  // A sandboxed preload must be CommonJS. The main process is an ES module.
  const commonJs = name === 'preload';
  return {
    root: appRoot,
    mode,
    configFile: false,
    logLevel: 'warn',
    plugins: [bundledPackages()],
    build: {
      outDir: `out/${name}`,
      emptyOutDir: true,
      target: 'node24',
      ssr: `src/${name}/index.ts`,
      sourcemap: mode === 'development',
      minify: false,
      rolldownOptions: {
        external,
        output: {
          format: commonJs ? 'cjs' : 'es',
          entryFileNames: commonJs ? 'index.cjs' : 'index.js',
        },
      },
    },
    ssr: { noExternal: true },
  };
}

export const mainConfig = (mode: Mode): InlineConfig => nodeTarget('main', mode);
export const preloadConfig = (mode: Mode): InlineConfig => nodeTarget('preload', mode);
