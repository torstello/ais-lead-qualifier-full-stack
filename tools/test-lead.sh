#!/usr/bin/env sh
# POST a sample lead to the local route handler and print the response.
# Usage: ./tools/test-lead.sh [path-to-lead.json]
# Requires: npm run dev AND npx trigger.dev@latest dev both running.
set -eu
cd "$(dirname "$0")/.."

URL="${QUALIFY_URL:-http://localhost:3000/api/qualify}"
PAYLOAD_FILE="${1:-}"

if [ -n "$PAYLOAD_FILE" ]; then
  PAYLOAD=$(cat "$PAYLOAD_FILE")
else
  PAYLOAD='{
    "company": "Northwind Logistics",
    "website": "https://northwind-logistics.example",
    "industry": "Freight & logistics",
    "headcount": "180",
    "contactName": "Dana Ruiz",
    "contactRole": "VP Operations",
    "contactEmail": "dana@northwind-logistics.example",
    "budgetHint": "Has budget approved for this quarter",
    "timeline": "Wants to pilot within 6 weeks",
    "notes": "Came in from the pricing page. Currently on spreadsheets, two failed vendor trials last year. Asked specifically about SOC 2 and API access."
  }'
fi

printf 'POST %s\n\n' "$URL"

curl -sS -X POST "$URL" \
  -H 'Content-Type: application/json' \
  -d "$PAYLOAD" | { command -v jq >/dev/null 2>&1 && jq . || cat; }

printf '\n\nWatch the run in the Trigger.dev dashboard, or in the task-runner terminal.\n'
