// Post-build step: generate dist/sw.js from scripts/sw.template.js with a
// per-build cache id (git short SHA + UTC timestamp) so every deploy gets
// fresh service-worker cache names and the activate handler can purge all
// caches from previous builds. Runs automatically via the npm "postbuild"
// lifecycle hook after "vite build".
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

let sha = 'dev';
try {
  sha = execSync('git rev-parse --short HEAD', {
    cwd: root,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .toString()
    .trim();
} catch {
  // Not a git checkout (e.g. CI source export): fall back to timestamp only.
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const buildId = `${sha}-${stamp}Z`;

const template = readFileSync(join(root, 'scripts', 'sw.template.js'), 'utf8');
if (!template.includes('__BUILD_ID__')) {
  throw new Error('sw.template.js is missing the __BUILD_ID__ placeholder');
}
const output = template.replaceAll('__BUILD_ID__', buildId);

const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'sw.js'), output);
console.log(`[generate-sw] dist/sw.js written with build id ${buildId}`);
