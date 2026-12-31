#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
version=$(node -p "require('./node_modules/promptfoo/package.json').version")
mkdir -p .local
src=.local/source
if [ ! -d "$src/.git" ]; then
  git clone --depth 1 --branch "$version" --single-branch --filter=blob:none --sparse https://github.com/promptfoo/promptfoo.git "$src"
fi
if [ "$(git -C "$src" describe --tags --exact-match)" != "$version" ]; then
  echo "Use an isolated lab with matching source and package versions." >&2
  exit 1
fi
git -C "$src" sparse-checkout add src site/docs/usage site/docs/providers site/docs/configuration vendor scripts tools/biome
if [ -n "$(git -C "$src" status --porcelain -- src scripts package-lock.json package.json)" ]; then
  echo "Review local edits in $src before preparing." >&2
  exit 1
fi
work=$(mktemp -d "$PWD/.local/ui-prepare.XXXXXX")
cp -R "$src/src" "$src/scripts" "$src/package.json" "$src/package-lock.json" "$src/.npmrc" "$src/tsconfig.json" "$src/vendor" "$work/"
mkdir -p "$work/site"
cp "$src/site/package.json" "$work/site/"
(cd "$work" && npm ci --workspace src/app --include-workspace-root --ignore-scripts --no-fund --no-audit --prefer-offline)
if [ -d .local/ui-work ]; then
  mv .local/ui-work "$work.previous"
fi
mv "$work" .local/ui-work
