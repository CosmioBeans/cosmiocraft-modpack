// `npm run build`: builds the whole app into out/, with the third-party notices of what it bundles.
import { build } from 'vite';
import { writeNotices } from './notices.ts';
import { appRoot, mainConfig, preloadConfig, rendererConfig } from './targets.ts';

await build(mainConfig('production'));
await build(preloadConfig('production'));
await build({ configFile: rendererConfig, mode: 'production', logLevel: 'warn' });
process.stdout.write(`Third-party notices: ${writeNotices(appRoot).join(', ')}\n`);
