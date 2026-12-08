import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const rootDir = process.cwd();
const outDir = path.resolve(rootDir, 'dist-server');
const outfile = path.join(outDir, 'server.mjs');

fs.mkdirSync(outDir, { recursive: true });

const result = await build({
  entryPoints: [path.resolve(rootDir, 'server.ts')],
  outfile,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  packages: 'external',
  sourcemap: true,
  logLevel: 'info',
  metafile: true,
});

const outputs = Object.keys(result.metafile?.outputs ?? {});
const mjsStat = fs.statSync(outfile);
console.log(
  `[build-server] Compiled ${outfile} (${mjsStat.size} bytes, outputs: ${outputs.length})`
);
