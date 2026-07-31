#!/usr/bin/env sh
# Run the real schema + prompt against a model. Usage: ./tools/try-model.sh [model-id]
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
npx tsx tools/try-model.ts "$@"
