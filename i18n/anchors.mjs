import fs from 'node:fs';

import { workspace } from '../ui/apply.mjs';

// Keep structural integration points small. Refuse to guess after an upstream change.
export function integrate(root) {
  function replace(file, before, after) {
    const path = root + '/' + file;
    const src = fs.readFileSync(path, 'utf8');
    if (src.split(before).length !== 2) {
      throw Error('Review changed upstream anchor in ' + file + ': ' + before);
    }
    fs.writeFileSync(
      path,
      src.replace(before, () => after),
    );
  }
  for (const file of ['LanguageButton.tsx', 'labLocale.ts']) {
    fs.copyFileSync('i18n/' + file, root + '/' + file);
  }
  for (const file of ['utils/date.ts', 'pages/eval/components/EvalHeader.tsx']) {
    replace(
      file,
      "toLocaleDateString('en-US',",
      "toLocaleDateString(document.documentElement.lang === 'zh-CN' ? 'zh-CN' : 'en-US',",
    );
  }
  const mode = 'pages/eval/components/FilterModeSelector.tsx';
  for (const [en, zh] of Object.entries({
    All: '全部',
    Failures: '失败',
    Passes: '通过',
    Errors: '错误',
    Different: '差异',
    Highlights: '高亮',
    'User-rated': '人工评分',
  })) {
    replace(mode, ": '" + en + "',", ": labZh ? '" + zh + "' : '" + en + "',");
  }
  workspace(root, replace);
}
