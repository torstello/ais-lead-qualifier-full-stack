# Tools — the T in WAT

Executable scripts. The agent runs these instead of improvising shell one-liners.

| Script         | Purpose                                                          |
| -------------- | ---------------------------------------------------------------- |
| `dev.sh`       | Start both dev servers (Next.js + Trigger.dev) in one command     |
| `check.sh`     | Typecheck + lint + build — run before claiming work is done       |
| `test-lead.sh` | POST a sample lead at the local route handler and print the reply |
| `env-check.sh` | Verify required env vars are present without printing their values |
| `try-model.sh` | Run the real schema + prompt against a model, outside Trigger.dev     |

## Rules

- Every script is POSIX `sh`-compatible, `set -eu`, and safe to run from any directory.
- Scripts must **never** echo a secret. `env-check.sh` prints set/missing, never values.
- If you run the same command twice in a session, it belongs here.
- Keep the table above current — an undocumented tool will not get used.

## Adding a tool

```sh
#!/usr/bin/env sh
# one-line description
set -eu
cd "$(dirname "$0")/.."
# ...
```

Then `chmod +x tools/your-tool.sh` and add a row above.
