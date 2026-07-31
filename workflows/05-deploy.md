# 05 — Deploy

**Preconditions:** 04 complete and working locally end to end.
**Done when:** the Vercel URL runs a full qualification against the deployed Trigger.dev
task.

> Deploys are outward-facing. **Do not run any command in this file unless explicitly
> asked.** Confirm first.

Two independent deploys against one repo. They must be wired to the same Trigger.dev
project or the frontend will trigger into the void.

## Order matters

Deploy the **backend first**. A frontend live before the task exists produces runs that
never execute.

## 1. Trigger.dev (backend)

1. Set env vars in the Trigger.dev dashboard, **Production** environment:
   - `OPENAI_API_KEY`
   - `OPENAI_BASE_URL` — the gateway, including the `/v1` suffix
   - `OPENAI_MODEL` — the exact id the gateway exposes

   This is the only place they belong. Not Vercel, not `.env` in the repo. Set them
   **before** deploying, or the first run fails at the model call.

   > ⚠ **Paste the value only.** These fields store the string literally — they do not
   > parse `.env` syntax. Pasting `OPENAI_API_KEY=sk-… # some comment` stores the whole
   > line as the secret. This happened here: a trailing comment from `.env.example` rode
   > along, and OpenAI rejected the request with `401 Incorrect API key provided` where
   > the masked key ended in `…openai.com.` — the comment's own text. Verify afterwards
   > with `npx trigger.dev@latest env get OPENAI_API_KEY --env prod`.

   **This must be done in the dashboard.** The CLI's `env` command is **read-only** —
   `list`, `get`, and `pull` only. There is no `env set`. Verify from the CLI, write in
   the browser:

   ```bash
   npx trigger.dev@latest env list --env prod          # check what's already there
   npx trigger.dev@latest env pull --env prod          # copy prod vars into a local file
   ```

2. Deploy:

   ```bash
   npx trigger.dev@latest deploy --env prod
   ```

   Deploy **imports every task file** to index it, in a build container without your runtime
   env vars. Any SDK client constructed at module scope that requires a key will fail the
   deploy here — construct clients lazily. See `03-backend-trigger-dev.md`.

3. Copy the **Production** `TRIGGER_SECRET_KEY` from the dashboard. Note it is a different
   key from your dev one — mixing them is the classic "works locally, silently no-ops in
   prod" failure.

## 2. Vercel (frontend)

1. Import the GitHub repo in Vercel. Framework preset: Next.js. Root directory: repo root.

2. Set env vars (Production, and Preview if you use it):
   - `TRIGGER_SECRET_KEY` — the **production** one from step 1.3

   Do **not** set the `OPENAI_*` vars here. Vercel never calls the model.

3. Push to `main`. Vercel builds and deploys.

## 3. Verify

1. Open the Vercel URL, submit a realistic lead.
2. Watch the run appear in the Trigger.dev dashboard, Production environment.
3. Confirm the result renders in the browser, not just in the dashboard — that proves the
   Realtime hop, which is the part most likely to be broken.

## Ongoing

- **Frontend** redeploys automatically on push to `main`.
- **Backend does not.** Changes under `src/trigger/` require `trigger.dev deploy` — pushing
  alone does nothing. This asymmetry is the single most common way the two halves drift out
  of sync. If a schema change lands on Vercel but not Trigger.dev, the frontend renders a
  shape the task never produces.

Deploy both halves together whenever `schema.ts` changes.

## Gotchas

- ⚠ VERIFY the deploy command and whether a GitHub integration now handles it automatically
  — check <https://trigger.dev/docs/deployment>.
- Preview deploys on Vercel will use whichever `TRIGGER_SECRET_KEY` you gave the Preview
  environment. Point them at a Trigger.dev staging environment, not Production, or preview
  traffic pollutes production runs.
- If runs queue but never start, the task is not deployed to the environment that key
  belongs to. Check the environment selector in the dashboard before debugging anything else.
