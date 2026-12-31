import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

// Fingerprint reviewed source and the locations of each UI message, not line numbers.
export function review(base, files, entries, trans) {
  const version = execFileSync(
    'git',
    ['-C', '.local/source', 'describe', '--tags', '--exact-match'],
    { encoding: 'utf8' },
  ).trim();
  const sha = (input) => createHash('sha256').update(input).digest('hex');
  const reviewFile = 'i18n/reviewed.json';
  const snapshot = {
    version,
    files: Object.fromEntries(files.map((f) => [f, sha(fs.readFileSync(base + '/' + f))])),
    sites: Object.fromEntries(
      [...entries].map(([key, refs]) => [
        sha(key).slice(0, 24),
        sha(JSON.stringify(refs.map(([f, r]) => [f, r]))).slice(0, 24),
      ]),
    ),
  };
  const prior = fs.existsSync(reviewFile)
    ? JSON.parse(fs.readFileSync(reviewFile))
    : { files: {}, sites: {} };
  const missing = [...entries.keys()].filter((key) => !Object.hasOwn(trans, key));
  const obsolete = Object.keys(trans).filter((key) => !entries.has(key));
  const affected = [...entries].filter(([key]) => {
    const id = sha(key).slice(0, 24);
    return prior.sites[id] !== snapshot.sites[id];
  });
  const changedFiles = [...new Set([...Object.keys(prior.files), ...files])].filter(
    (f) => prior.files[f] !== snapshot.files[f],
  );
  const diff = { version, prior: prior.version, missing, obsolete, changedFiles, affected };
  fs.writeFileSync('.local/translation-diff.json', JSON.stringify(diff, null, 2));
  for (const [key, value] of Object.entries(trans)) {
    const vars = (s) =>
      s
        .match(/\{\{[^{}]+\}\}/g)
        ?.sort()
        .join('|') ?? '';
    if (!value.trim() || vars(key) !== vars(value)) {
      throw Error('Placeholder mismatch: ' + key);
    }
    for (const token of key.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/g) ?? []) {
      if (!value.includes(token)) {
        throw Error('Missing constant: ' + token + ' in ' + key);
      }
    }
  }
  if (missing.length || obsolete.length) {
    throw Error('Translation keys changed. See .local/translation-diff.json');
  }
  if (process.argv.includes('--record-reviewed')) {
    fs.writeFileSync(reviewFile, JSON.stringify(snapshot, null, 2) + '\n');
  } else if (changedFiles.length || affected.length || prior.version !== version) {
    throw Error(
      'Upstream changed. Review .local/translation-diff.json before updating reviewed.json.',
    );
  }
  const localized = [...entries.keys()].filter((k) => trans[k] !== k).length;
  console.log({ version, localized, preserved: entries.size - localized });
}
