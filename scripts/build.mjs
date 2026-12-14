// Builds the JavaScript in dist/: ESM for bundlers and <script type="module">, an IIFE global for plain <script> tags.
// The types come after, from tsc (npm run build runs both).
import { readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('..', import.meta.url);
const cwd = fileURLToPath(root);
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const banner = `/*! mouse-spike-guard v${version} | MIT License */`;
const common = { bundle: true, target: 'es2017', charset: 'utf8', legalComments: 'inline', absWorkingDir: cwd };

rmSync(new URL('dist', root), { recursive: true, force: true });

// auto.js imports index.js instead of carrying its own copy, so both entry points share one module
const indexExternal = {
  name: 'index-external',
  setup(b) {
    b.onResolve({ filter: /^\.\/index\.js$/ }, () => ({ path: './index.js', external: true }));
  },
};

await Promise.all([
  build({ ...common, entryPoints: ['src/index.ts'], format: 'esm', outfile: 'dist/index.js', banner: { js: banner } }),
  build({ ...common, entryPoints: ['src/auto.ts'], format: 'esm', outfile: 'dist/auto.js', banner: { js: banner }, plugins: [indexExternal] }),
  build({
    ...common,
    entryPoints: ['src/index.ts'],
    format: 'iife',
    globalName: 'MouseSpikeGuard',
    outfile: 'dist/mouse-spike-guard.js',
    banner: { js: `${banner}\n/* Defines the global MouseSpikeGuard; call MouseSpikeGuard.install() to start guarding. */` },
  }),
  build({
    ...common,
    entryPoints: ['src/auto.ts'],
    format: 'iife',
    globalName: 'MouseSpikeGuard',
    outfile: 'dist/mouse-spike-guard.auto.js',
    banner: { js: `${banner}\n/* Guards as soon as it loads; MouseSpikeGuard.guard.stats shows what it dropped. */` },
  }),
]);
