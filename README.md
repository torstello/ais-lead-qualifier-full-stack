# AI Lead Qualifier

Paste what you know about an inbound lead. Get back a score, a tier, and — the point of the
thing — the **evidence** behind every claim, quoted from what you submitted.

The output is an assessment you can argue with, not a number you have to trust:

| | |
| --- | --- |
| `score` / `tier` | 0–100, and one of `hot` · `warm` · `cold` · `disqualified` |
| `icpFit` | sub-score with a one-line rationale |
| `signals` | each with quoted `evidence`, a `weight`, and a `direction` |
| `risks` | what could go wrong |
| `missingInformation` | what would most change the verdict |
| `recommendedAction` | one concrete next step |

---

## How it works

Three hops. The important part is that the browser never holds a secret and the API route
never waits for the model.

```
[Form]  --POST-->  [/api/qualify on Vercel]  --tasks.trigger()-->  [Trigger.dev task]
   ^                    (secret key, server-side)                          |
   |                                                                       |
   +--------- useRealtimeRun(runId, publicAccessToken) <-------------------+
```

1. The form POSTs to `/api/qualify`, a Next.js route handler.
2. That handler triggers the Trigger.dev task and **returns immediately** with a `runId`
   and a token scoped to that single run. It does not await the result — qualification
   takes 5–15 seconds and would exceed the serverless function timeout.
3. The browser subscribes over Trigger.dev Realtime and renders the verdict when it lands.

The model call happens **inside the task**, never in the Next.js app. Vercel therefore
holds only `TRIGGER_SECRET_KEY`; the model credentials live in Trigger.dev.

### Stack

| Layer | Choice |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, deployed to Vercel |
| Backend | Trigger.dev v4 — retries, timeouts, run history, Realtime |
| Model | OpenAI SDK; model id is configuration, not code |
| Contract | Zod schema shared by form, model call, and result view |

`src/trigger/schema.ts` is the single source of truth. The form validates against it, the
model is constrained by it via `zodResponseFormat`, and the result view is typed from it.
Change it there and nowhere else.

---

## Running it locally

**Prerequisites:** Node 22+, a Trigger.dev account, an OpenAI API key.

```bash
npm install
cp .env.example .env.local     # then fill it in — see below
npx trigger.dev@latest login
./tools/dev.sh                 # starts Next.js AND the Trigger.dev worker
```

Open <http://localhost:3000>. **Both** processes are required — without the worker,
triggered runs queue and never execute. `tools/dev.sh` starts them together.

### Environment variables

| Variable | Where it belongs | Notes |
| --- | --- | --- |
| `TRIGGER_SECRET_KEY` | local `.env.local`, and Vercel | Server-side only |
| `OPENAI_API_KEY` | local, and **Trigger.dev** | Not Vercel — Vercel never calls the model |
| `OPENAI_MODEL` | local, and **Trigger.dev** | e.g. `gpt-5.6-luna` |
| `OPENAI_BASE_URL` | optional | Blank for `api.openai.com`; set only for an OpenAI-compatible gateway, including the `/v1` suffix |

> **Use the `tr_dev_…` key locally.** Trigger.dev issues one secret key per *environment*
> — switch the environment selector in the dashboard to see each. With the `tr_prod_…` key
> in `.env.local`, form submissions bypass your local worker and execute as real
> production runs.

Check your setup without printing any secrets:

```bash
./tools/env-check.sh
```

---

## Iterating on the rubric

The rubric in `src/trigger/prompt.ts` is what actually determines output quality — more
than the model choice. It currently contains `<<< PLACEHOLDER >>>` markers for the ICP and
the hard disqualifiers; replace them with your real business rules.

To iterate without going through the UI or Trigger.dev:

```bash
./tools/try-model.sh                  # uses OPENAI_MODEL
./tools/try-model.sh gpt-5.4-mini     # or compare another model
```

This runs the real `schema.ts` and `prompt.ts` against a sample lead and prints the full
assessment in about ten seconds. Model choice makes a visible difference here — weaker
models tend to return every signal as positive with no risks and no open questions, which
is the failure mode this rubric is written to avoid.

---

## Deploying

Two independent deploys from one repo. **Backend first** — a frontend live before the task
exists produces runs that never execute.

```bash
# 1. Set OPENAI_API_KEY and OPENAI_MODEL in the Trigger.dev dashboard (Production),
#    then:
npx trigger.dev@latest deploy --env prod

# 2. Import the repo in Vercel, set TRIGGER_SECRET_KEY (production), push to main.
```

> When pasting values into a hosting dashboard, paste **only the value** — no `NAME=`
> prefix and no trailing comment. Those fields store the string literally, so a stray
> comment silently becomes part of your secret.

Note the asymmetry: Vercel redeploys automatically on push, **Trigger.dev does not**.
Changes under `src/trigger/` need an explicit `deploy`. Deploy both together whenever
`schema.ts` changes, or the frontend will render a shape the task never produces.

Full procedure, including failure modes: [`workflows/05-deploy.md`](workflows/05-deploy.md).

---

## Repository layout

This repo is built using the **WAT** framework — Workflow, Agent, Tools. `workflows/` holds
the instructions, `tools/` holds the scripts, and the agent (Claude) has no folder because
it is the thing executing them.

```
workflows/            numbered build & deploy procedures — read before working in an area
tools/                executable scripts (dev, check, env-check, try-model, test-lead)
app/                  Next.js App Router — form, result view, and the trigger route
src/trigger/          the Trigger.dev task, the shared Zod schema, and the rubric
CLAUDE.md             conventions and invariants, for humans and agents alike
```

`workflows/` documents the traps hit while building this, each of which cost real debugging
time: a model-provider client constructed at module scope fails the *deploy* rather than the
run; setting `turbopack.root` from `import.meta.dirname` breaks the React client manifest;
and the OpenAI SDK's Zod helper preserves `enum` constraints where Anthropic's does not.

## Scripts

| Command | Does |
| --- | --- |
| `./tools/dev.sh` | Both dev servers together |
| `./tools/check.sh` | Typecheck, lint, production build |
| `./tools/env-check.sh` | Verify env vars are set, without printing values |
| `./tools/try-model.sh` | Run the real prompt + schema against any model |
| `./tools/test-lead.sh` | POST a sample lead at the local route handler |
