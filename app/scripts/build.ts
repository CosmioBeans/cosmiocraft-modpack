// `npm run build`: builds the whole app into out/.
import { build } from 'vite';
import { mainConfig, preloadConfig, rendererConfig } from './targets.ts';

await build(mainConfig('production'));
await build(preloadConfig('production'));
await build({ configFile: rendererConfig, mode: 'production', logLevel: 'warn' });
