// Builds the previous site (classic/) as plain files into dist/classic, so it opens at /classic without 3D. Run after `vite build`.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname, from = join(root, 'classic'), out = join(from, 'out'), to = join(root, 'dist/classic');
if (!existsSync(join(from, 'node_modules'))) throw new Error('First run: npm ci --prefix classic');
const { status } = spawnSync('npx', ['next', 'build'], { cwd: from, stdio: 'inherit', env: { ...process.env, CLASSIC_BASE: '/classic', NEXT_TELEMETRY_DISABLED: '1' } });
if (status) process.exit(status);
// Every page as a folder with an index, so /classic/blog works on any host.
const tidy = dir => { for (const f of readdirSync(dir, { withFileTypes: true })) {
  if (f.isDirectory()) { if (f.name !== '_next') tidy(join(dir, f.name)); continue; }
  if (!f.name.endsWith('.html') || f.name === 'index.html' || f.name === '404.html') continue;
  const page = join(dir, f.name.slice(0, -5)); mkdirSync(page, { recursive: true }); renameSync(join(dir, f.name), join(page, 'index.html'));
} };
tidy(out); rmSync(to, { recursive: true, force: true }); cpSync(out, to, { recursive: true });
// Its pages fetch the home page's data from beside the folder, not inside it.
cpSync(join(out, 'index.txt'), `${to}.txt`); rmSync(out, { recursive: true, force: true });
console.log('classic site ready in dist/classic');
