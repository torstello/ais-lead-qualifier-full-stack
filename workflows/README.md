# Workflows — the W in WAT

Instructions, not code. Each file is a procedure a human or the agent follows. Nothing in
this folder is deployed or imported.

Read the relevant file **before** doing work in that area.

| File                          | Covers                                                    |
| ----------------------------- | --------------------------------------------------------- |
| `01-project-setup.md`         | Scaffolding the Next.js app and Trigger.dev project        |
| `02-lead-schema.md`           | Defining the input/output contract (do this first)         |
| `03-backend-trigger-dev.md`   | The qualification task + the model call                    |
| `04-frontend-vercel.md`       | The form, the route handler, and Realtime subscription     |
| `05-deploy.md`                | Deploying both halves and wiring env vars                  |

## Conventions

- Numbered in dependency order. `02` before `03` before `04`.
- Each file states its **preconditions** and its **done-when** condition.
- Version-sensitive details are flagged `⚠ VERIFY` — check live docs before trusting them.
- When reality diverges from a workflow file, fix the file in the same change. A stale
  workflow is worse than no workflow.

## Adding a workflow

Create `NN-kebab-name.md` with this shape:

```markdown
# NN — Title

**Preconditions:** what must already be true
**Done when:** the observable end state

## Steps
1. ...

## Gotchas
- ...
```
