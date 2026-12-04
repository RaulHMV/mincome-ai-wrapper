// Bundles the Lambda into a single file with only the code it uses: no
// devDependencies, no src/ or test/, no .ts files and nothing tree-shaking
// drops.
//
//   npm run build:lambda                # writes the package to dist-lambda/
//   node scripts/bundle-lambda.mjs DIR  # what `sam build` runs (Makefile)
//
// It bundles the output of `nest build` (dist/), not the .ts files: esbuild
// does not emit the decorator metadata (emitDecoratorMetadata) that Nest's
// dependency injection needs, and tsc does.

import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { readdir, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ENTRY = 'dist/lambda.js';
const outdir = resolve(process.argv[2] ?? 'dist-lambda');

// Packages Nest only loads when installed (inside try/catch) that this service
// does not use. If one becomes necessary, install it, don't remove it here.
const OPTIONAL_PACKAGES = [
  '@nestjs/microservices',
  '@nestjs/websockets',
  'class-transformer',
  'class-validator',
  'graphql',
];

if (!existsSync(ENTRY)) {
  console.error(`${ENTRY} does not exist: run "npm run build" first.`);
  process.exit(1);
}

await rm(outdir, { recursive: true, force: true });

const result = await build({
  entryPoints: { lambda: ENTRY },
  outdir,
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  minify: true,
  // Nest reads class names (log contexts, injection tokens); without this the
  // minifier renames them.
  keepNames: true,
  // Readable stack traces in CloudWatch with NODE_OPTIONS=--enable-source-maps.
  sourcemap: true,
  sourcesContent: false,
  // Dependency licenses end up in lambda.js.LEGAL.txt.
  legalComments: 'external',
  external: OPTIONAL_PACKAGES,
  // Some dependencies are ESM and use createRequire(import.meta.url); in CJS
  // import.meta is empty and they crash on load. Replace it with the bundle's
  // own URL.
  banner: {
    js: 'const __importMetaUrl = require("node:url").pathToFileURL(__filename).href;',
  },
  define: { 'import.meta.url': '__importMetaUrl' },
  metafile: true,
  logLevel: 'warning',
});

if (result.errors.length > 0) {
  process.exit(1);
}

let total = 0;
for (const file of await readdir(outdir)) {
  const { size } = await stat(join(outdir, file));
  total += size;
  console.log(`${(size / 1024).toFixed(0).padStart(8)} KB  ${file}`);
}
console.log(`${(total / 1024).toFixed(0).padStart(8)} KB  total in ${outdir}`);
