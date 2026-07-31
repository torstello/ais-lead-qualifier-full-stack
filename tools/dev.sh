#!/usr/bin/env sh
# Start both dev servers: Next.js and the Trigger.dev task runner.
# Both are required — without the task runner, triggered runs queue forever.
set -eu
cd "$(dirname "$0")/.."

./tools/env-check.sh

cleanup() { kill 0 2>/dev/null || true; }
trap cleanup EXIT INT TERM

printf 'Starting Next.js on :3000 and the Trigger.dev task runner...\n\n'

npm run dev &
npx trigger.dev@latest dev &

wait
