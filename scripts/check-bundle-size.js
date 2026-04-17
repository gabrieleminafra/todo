import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET = 153_600; // 150 KB in bytes
const DIST_DIR = join(import.meta.dirname, '..', 'apps', 'web', 'dist', 'assets');

let files;
try {
  files = readdirSync(DIST_DIR).filter(f => f.endsWith('.js') || f.endsWith('.css'));
} catch {
  console.error(`Error: ${DIST_DIR} not found. Run "pnpm build" first.`);
  process.exit(1);
}

if (files.length === 0) {
  console.error(`Error: no .js or .css files found in ${DIST_DIR}. Build may be broken.`);
  process.exit(1);
}

let total = 0;
for (const file of files) {
  const gz = gzipSync(readFileSync(join(DIST_DIR, file)));
  const kb = (gz.length / 1024).toFixed(2);
  total += gz.length;
  console.log(`  ${file}: ${kb} KB gz`);
}

const totalKB = (total / 1024).toFixed(2);
console.log(`\nTotal: ${totalKB} KB gzipped`);

if (total > BUDGET) {
  console.error(`\nBUDGET EXCEEDED: ${totalKB} KB > 150 KB`);
  process.exit(1);
}

console.log('Bundle is within budget.');
