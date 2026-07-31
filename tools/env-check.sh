#!/usr/bin/env sh
# Verify required env vars are present. Never prints values.
set -eu
cd "$(dirname "$0")/.."

# .env first, then .env.local overrides it (same precedence as Next.js)
for f in .env .env.local; do
  [ -f "$f" ] && { set -a; . "./$f"; set +a; }
done

missing=0
# OPENAI_BASE_URL is optional — blank means api.openai.com
for var in TRIGGER_SECRET_KEY OPENAI_API_KEY OPENAI_MODEL; do
  eval "val=\${$var:-}"
  if [ -z "$val" ]; then
    printf 'MISSING  %s\n' "$var"
    missing=1
  else
    printf 'set      %s (%s chars)\n' "$var" "${#val}"
  fi
done

if [ "$missing" -ne 0 ]; then
  printf '\nAdd the missing vars to .env.local (see .env.example).\n' >&2
  exit 1
fi

printf '\nAll required env vars present.\n'
