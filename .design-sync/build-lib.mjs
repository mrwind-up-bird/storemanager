// The app has no library build. This one gives the design sync a compiled entry,
// real .d.ts files and one stylesheet, all under .design-sync/.cache/lib/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, '.design-sync/.cache/lib');
const require = createRequire(path.join(root, 'package.json'));
// esbuild comes from the staged converter: the app does not depend on it directly.
const { build } = createRequire(path.join(root, '.ds-sync/package.json'))('esbuild');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/components/ui/index.ts')],
  outfile: path.join(out, 'index.js'),
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  logLevel: 'warning',
});

execFileSync(
  path.join(root, 'node_modules/.bin/tsc'),
  [
    'src/components/ui/index.ts', '--declaration', '--emitDeclarationOnly',
    '--outDir', out, '--rootDir', 'src/components/ui', '--jsx', 'react-jsx', '--target', 'ES2022',
    '--module', 'ESNext', '--moduleResolution', 'bundler', '--strict', '--skipLibCheck',
  ],
  { cwd: root, stdio: 'inherit' },
);

const postcss = require('postcss');
const tailwind = require('@tailwindcss/postcss');
const from = path.join(root, 'src/styles/globals.css');
const css = await postcss([tailwind({ base: path.join(root, 'src') })]).process(readFileSync(from, 'utf8'), { from });
writeFileSync(path.join(out, 'styles.css'), css.css);
// The converter takes the nearest named package.json as the package root. Without this one
// that would be the app itself, whose docs/ holds internal runbooks.
writeFileSync(
  path.join(out, 'package.json'),
  JSON.stringify({ name: 'storemanager', version: require('./package.json').version, type: 'module', main: 'index.js', types: 'index.d.ts' }, null, 2),
);
console.log(`built ${path.relative(root, out)}: index.js, *.d.ts, styles.css (${css.css.length} bytes)`);
