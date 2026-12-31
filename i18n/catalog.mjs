import fs from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { integrate } from './anchors.mjs';
import { review } from './review.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const work = resolve('.local/ui-work');
const base = resolve('.local/source/src/app/src');
const target = work + '/src/app/src';
const { parse } = createRequire(work + '/package.json')('@babel/parser');
const read = (file) => fs.readFileSync(file, 'utf8');
const isBuild = process.argv.includes('--apply');
if (isBuild) {
  fs.cpSync(base, target, { recursive: true });
}
const uiField =
  /^(?:title|subtitle|label|compactLabel|description|tooltip|aria-label|alt|placeholder|header|emptyMessage|emptyTitle|emptyDescription|helperText|buttonText|confirmText|cancelText|actionLabel|searchPlaceholder|tooltipText|ariaLabel|dialogTitle|errorMessage|successMessage|loadingMessage|noResultsText|message|textLabel|hint|caption|triggerLabel|confirmLabel|cancelLabel|loadingText|emptyText|badgeText|buttonLabel|helpText|shortDescription)$/;
const trans = fs.existsSync('i18n/zh-CN.json') ? JSON.parse(read('i18n/zh-CN.json')) : {};
const entries = new Map();
let count = 0;
function role(nodes) {
  const path = [...nodes];
  let child = path.pop();
  while (path.length) {
    const p = path.pop();
    if (p.type === 'JSXExpressionContainer') {
      if (path.at(-1)?.type !== 'JSXAttribute') {
        return 'jsx';
      }
    } else if (p.type === 'JSXElement' || p.type === 'JSXFragment') {
      return 'text';
    } else if (
      (p.type === 'ConditionalExpression' && child !== p.test) ||
      (p.type === 'LogicalExpression' && p.right === child) ||
      p.type === 'TSAsExpression'
    ) {
      // Follow a displayed conditional value, never the condition itself.
    } else {
      return fieldRole(p, child);
    }
    child = p;
  }
}
function fieldRole(p, child) {
  if (p.type === 'JSXText') {
    return 'text';
  }
  if (p.type === 'JSXAttribute') {
    return uiField.test(p.name.name) ? '@' + p.name.name : null;
  }
  if (p.type === 'ObjectProperty' && p.value === child) {
    return uiField.test(p.key.name) ? '.' + p.key.name : null;
  }
  if (
    p.type === 'CallExpression' &&
    /^(?:setError|setErrorMessage|alert|confirm|showToast|notify|setMessage|setSuccessMessage|setStatusMessage|setValidationError|setLoadError|setCopyError|setShareError|setScanError|setFormError|setSubmitError|toast)$/.test(
      p.callee.name,
    )
  ) {
    return 'notice';
  } else if (p.type === 'NewExpression' && p.callee.name === 'Error') {
    return 'error';
  } else if (
    p.type === 'VariableDeclarator' &&
    /(?:Label|Text|Message|Title|Description|Tooltip|Placeholder|Heading|Caption)$/.test(p.id.name)
  ) {
    return 'var';
  } else {
    return null;
  }
}
const quote = JSON.stringify;

function messageRole(node, ancestors, file) {
  const type = node.type;
  const path = [...ancestors, node];
  let r = role(path);
  const parent = ancestors.at(-1);
  if (
    parent.type === 'ReturnStatement' &&
    file.endsWith('.tsx') &&
    type === 'StringLiteral' &&
    /^[A-Z]/.test(node.value)
  ) {
    r = 'return';
  }
  if (
    file.endsWith('/Plugins.tsx') &&
    parent.type === 'ObjectProperty' &&
    ancestors.some((n) => n.id?.name === 'TITLE_BY_TAB')
  ) {
    r = 'tab';
  }
  if (file.endsWith('testFixtures.ts')) {
    return;
  }
  if (
    file.endsWith('providerCatalog.ts') &&
    [
      'Model ID is required',
      'Enter a bare OpenAI model ID or a vertex:responses:<model> provider ID.',
    ].includes(node.value)
  ) {
    r = 'validation';
  }
  if (
    parent.type === 'AssignmentPattern' &&
    /^(?:emptyMessage|globalFilterLabel|description|dismissLabel|placeholder|nextLabel|backLabel)$/.test(
      parent.left?.name,
    )
  ) {
    r = 'default';
  }
  if (
    file.endsWith('ResultsTab.tsx') &&
    ['title', 'detail'].includes(
      parent.id?.name ?? parent.left?.name ?? ancestors.at(-2)?.left?.name,
    )
  ) {
    r = 'summary';
  }
  if (file.endsWith('CustomPoliciesSection.tsx') && parent.left?.name === 'errorMessage') {
    r = 'error';
  }
  return r;
}

function localizedValue(key, r, node, ancestors, file) {
  const parent = ancestors.at(-1);
  let value = trans[key];
  const suffix =
    r === 'jsx' &&
    parent.type === 'ConditionalExpression' &&
    (key === 's' || (file.endsWith('CustomPoliciesSection.tsx') && ['y', 'ies'].includes(key)));
  if (suffix) {
    value = '';
  }
  if (key === 'Previous' && file.includes('/Targets/')) {
    value = '上一步';
  }
  if (key === 'Next' && file.startsWith('pages/media/')) {
    value = '下一项';
  }
  if (key === 'Previous' && file.startsWith('pages/media/')) {
    value = '上一项';
  }
  if (key === 'prompt' && file.endsWith('RequestTransformTab.tsx')) {
    value = key;
  }
  if (
    r === 'return' &&
    /^(?:OpenAI|Anthropic|Python|Go|Google Vertex|AWS Bedrock|Azure|JavaScript|OpenRouter|NaN|LiteLLM|WebSocket|Codex Security SDK|Vercel AI Gateway)$/.test(
      key,
    )
  ) {
    value = key;
  }
  if (r === 'notice' && ancestors.at(-1)?.arguments?.[0] !== node) {
    return;
  }
  if (typeof value !== 'string' || value === key) {
    return;
  }
  const slots = (s) => s.match(/\{\{\d+\}\}/g)?.sort() ?? [];
  if ((!value.trim() && !suffix) || quote(slots(value)) !== quote(slots(key))) {
    throw Error('Invalid placeholders ' + key);
  }
  return value;
}

function replacementText(node, src, raw, value, ancestors) {
  const { type, start, end } = node;
  const template = type === 'TemplateLiteral';
  const original = src.slice(start, end);
  const isText = type === 'JSXText';
  const attr = ancestors.at(-1).type === 'JSXAttribute';
  const en = isText
    ? quote(raw.trim().replace(/[^\S\n]*\n\s*/g, ' '))
    : attr
      ? quote(raw)
      : original;
  const pad = isText ? '' : raw.match(/^\s*/)[0];
  const tail = isText ? '' : raw.match(/\s*$/)[0];
  function interpolate(_, i) {
    const expr = src.slice(node.expressions[i].start, node.expressions[i].end);
    if (/\?\s*['"]s['"]\s*:\s*['"]['"]|\?\s*['"]['"]\s*:\s*['"]s['"]/.test(expr)) {
      return '';
    }
    return '"+String(' + expr + ')+"';
  }
  const zh = template
    ? '(' + quote(pad + value + tail).replace(/\{\{(\d+)\}\}/g, interpolate) + ')'
    : quote(pad + value + tail);
  const expr = '(labZh ? ' + zh + ' : ' + en + ')';
  const replacement = isText
    ? original.replace(/\S[\s\S]*\S|\S/, () => '{' + expr + '}')
    : attr
      ? '{' + expr + '}'
      : expr;
  return replacement;
}
function collect(node, ancestors, file, src, edits) {
  const { type, start, end } = node;
  const r = messageRole(node, ancestors, file);
  if (!r) {
    return;
  }
  if (
    ancestors.some(
      (n) =>
        n.type === 'JSXElement' &&
        /^(code|pre|kbd|script|style|CodeBlock|SyntaxHighlighter)$/.test(
          n.openingElement.name.name,
        ),
    )
  ) {
    return;
  }
  const template = type === 'TemplateLiteral';
  const raw = template
    ? node.quasis.map((q, i) => (i ? '{{' + (i - 1) + '}}' : '') + q.value.cooked).join('')
    : node.value;
  const key = raw.trim().replace(/\s+/g, ' ');
  if (!/[a-zA-Z]/.test(key)) {
    return;
  }
  const record = entries.get(key) ?? [];
  record.push([file, r, node.loc.start.line]);
  entries.set(key, record);
  const value = localizedValue(key, r, node, ancestors, file);
  if (value === undefined) {
    return;
  }
  const replacement = replacementText(node, src, raw, value, ancestors);
  edits.push({ start, end, replacement });
  count++;
}

function scan(file) {
  const src = read(base + '/' + file);
  const ast = parse(src, {
    sourceType: 'module',
    plugins: file.endsWith('x') ? ['jsx', 'typescript'] : ['typescript'],
  });
  const edits = [];
  function visit(node, ancestors) {
    if (!node?.type) {
      return;
    }
    const path = [...ancestors, node];
    const { type } = node;
    if (['JSXText', 'StringLiteral', 'TemplateLiteral'].includes(type)) {
      collect(node, ancestors, file, src, edits);
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (['loc', 'extra', 'comments', 'tokens'].includes(k)) {
        continue;
      }
      if (Array.isArray(v)) {
        v.forEach((x) => visit(x, path));
      } else if (v?.type) {
        visit(v, path);
      }
    }
  }
  visit(ast.program, []);
  if (isBuild && edits.length) {
    let s = src;
    for (const e of edits.sort((a, b) => b.start - a.start)) {
      s = s.slice(0, e.start) + e.replacement + s.slice(e.end);
    }
    fs.writeFileSync(target + '/' + file, "import {labZh} from '@app/labLocale';\n" + s);
  }
}
const files = fs
  .readdirSync(base, { recursive: true })
  .filter(
    (f) =>
      /\.tsx?$/.test(f) &&
      !/(?:\.test\.|\.browser\.|\.stories\.|\.d\.ts$|__bench|^tests\/|setupTests)/.test(f),
  )
  .sort();
for (const f of files) {
  scan(f);
}

const all = [...entries.keys()];
fs.writeFileSync('.local/messages.json', quote(Object.fromEntries(entries), null, 1));
fs.writeFileSync(
  '.local/todo.txt',
  all
    .filter((k) => !(k in trans))
    .map((k) => all.indexOf(k) + ' ' + k)
    .join('\n'),
);
console.log({
  files: files.length,
  messages: all.length,
  translated: all.filter((k) => trans[k]).length,
  sites: count,
  obsolete: Object.keys(trans).filter((k) => !entries.has(k)).length,
});

review(base, files, entries, trans);
if (isBuild) {
  integrate(target);
}
