import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const pkg = 'node_modules/promptfoo';
const built = '.local/ui-work/dist/src/app';
const version = JSON.parse(fs.readFileSync(pkg + '/package.json')).version;
const tag = execFileSync('git', ['-C', '.local/source', 'describe', '--tags', '--exact-match'], {
  encoding: 'utf8',
}).trim();
if (version !== tag || !fs.existsSync(built + '/index.html')) {
  throw Error('Mismatched source, build or CLI');
}
const dest = path.resolve('.local/ui-' + version);
// Publish the hashed assets before the entry HTML. Open tabs can still load old chunks.
if (fs.existsSync(dest + '/dist/src/entrypoint.js')) {
  const app = dest + '/dist/src/app';
  fs.cpSync(built, app, {
    recursive: true,
    filter: (src) => !src.endsWith('.map') && path.basename(src) !== 'index.html',
  });
  fs.copyFileSync(built + '/index.html', app + '/index.html.next');
  fs.renameSync(app + '/index.html.next', app + '/index.html');
  console.log('Updated ' + app);
  process.exit(0);
}
const next = dest + '.next';
if (fs.existsSync(next)) {
  fs.rmSync(next, { recursive: true });
}
fs.cpSync(pkg, next, { recursive: true, filter: (src) => src !== pkg + '/dist/src/app' });
fs.cpSync(built, next + '/dist/src/app', {
  recursive: true,
  filter: (src) => !src.endsWith('.map'),
});
if (fs.existsSync(dest)) {
  throw Error('Existing incomplete runtime. Review ' + dest);
}
fs.renameSync(next, dest);
console.log('Staged ' + dest);
