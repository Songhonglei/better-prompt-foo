import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { review } from './review.mjs';

test('an upgrade cannot silently reuse stale translations', () => {
  const sandbox = fs.mkdtempSync(path.join(tmpdir(), 'promptfoo-i18n-'));
  const original = process.cwd();
  try {
    fs.mkdirSync(path.join(sandbox, '.local'));
    fs.symlinkSync(path.resolve('.local/source'), path.join(sandbox, '.local/source'), 'dir');
    process.chdir(sandbox);
    fs.mkdirSync('i18n');
    fs.writeFileSync('App.tsx', '<span>Example</span>');
    const en = 'Check {{0}} for PROMPTFOO_DISABLE_TELEMETRY';
    const zh = '检查 {{0}} 中的 PROMPTFOO_DISABLE_TELEMETRY';
    const refs = new Map([[en, [['App.tsx', 'text', 1]]]]);
    const check = (translation) => review('.', ['App.tsx'], refs, translation);
    assert.throws(() => check({}), /Translation keys changed/);
    assert.throws(() => check({ [en]: zh.replace('{{0}}', '') }), /Placeholder mismatch/);
    assert.throws(() => check({ [en]: '检查 {{0}}' }), /Missing constant/);
    process.argv.push('--record-reviewed');
    try {
      check({ [en]: zh });
    } finally {
      process.argv.pop();
    }
    check({ [en]: zh });
    refs.get(en).push(['App.tsx', '@label', 9]);
    assert.throws(() => check({ [en]: zh }), /Upstream changed/);
    refs.get(en).pop();
    fs.appendFileSync('App.tsx', '\n// new upstream context');
    assert.throws(() => check({ [en]: zh }), /Upstream changed/);
  } finally {
    process.chdir(original);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
