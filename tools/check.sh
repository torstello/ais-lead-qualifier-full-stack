#!/usr/bin/env sh
# Typecheck, lint, and build. Run before claiming work is done.
set -eu
cd "$(dirname "$0")/.."

printf '== typecheck ==\n'
npx tsc --noEmit

printf '\n== lint ==\n'
npm run lint

printf '\n== build ==\n'
npm run build

printf '\nAll checks passed.\n'
