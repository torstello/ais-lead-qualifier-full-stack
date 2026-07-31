# AI Lead Qualifier — CLAUDE.md

## What this project is

A full-stack AI lead qualifier. The user fills out a form describing a lead, clicks
**Analyze**, and an AI workflow scores and qualifies that lead. The result streams back
into the frontend.

- **Backend / workflow** → Trigger.dev (task orchestration, retries, observability)
- **Frontend** → Next.js on Vercel, deployed via GitHub
- **AI** → an OpenAI-compatible gateway (`openai` SDK), called inside the Trigger.dev task

## The WAT framework

This repo is built *using* the WAT framework. WAT is how we build; the lead qualifier is
what we build.

| Letter | Meaning                 | Lives in     |
| ------ | ----------------------- | ------------ |
| **W**  | Workflow / instructions | `workflows/` |
| **A**  | Agent — Claude (you)    | *no folder*  |
| **T**  | Tools / scripts         | `tools/`     |

- `workflows/` holds numbered, human-readable procedures. Read the relevant one **before**
  doing work in that area. They are the source of truth for how a step is done.
- `tools/` holds executable scripts. Prefer running an existing tool over improvising a
  shell one-liner. If you find yourself repeating a command, add it to `tools/`.
- The **agent has no folder** — that is you, executing workflows using tools.

### Naming collision — read this

"Workflow" means two different things in this repo. Keep them apart:

- **WAT workflow** = an instruction file in `workflows/`. Never deployed.
- **Trigger.dev task** = the runtime lead-qualification job in `src/trigger/`. This is what
  the product docs call "the workflow".

Never put Trigger.dev task code in `workflows/`.

## Repository layout

```
CLAUDE.md               ← you are here
workflows/              ← WAT: instructions (how to build/operate)
tools/                  ← WAT: scripts
prompts.log             ← every user prompt, appended by a UserPromptSubmit hook

app/                    ← Next.js App Router (deployed to Vercel)
  page.tsx              ← the lead form + result view
  api/qualify/route.ts  ← server route that triggers the task (holds the secret key)
src/trigger/
  qualify-lead.ts       ← the Trigger.dev task: model call + scoring
  schema.ts             ← Zod schemas — the input/output contract
  prompt.ts             ← the system prompt / rubric
  example.ts            ← CLI-generated hello-world; safe to delete
trigger.config.ts       ← Trigger.dev project config
```

Import Trigger.dev from `@trigger.dev/sdk` (v4 root), **not** `@trigger.dev/sdk/v3`. The
CLI's generated `example.ts` uses the old subpath; ours does not.

Single repo, single Next.js app. Vercel builds `app/`; the Trigger.dev CLI deploys
`src/trigger/` from the same repo. No monorepo tooling — do not introduce one without asking.

## How the two halves talk

This is the part that is easy to get wrong. Three hops:

1. **Browser → Vercel.** The form POSTs to `/api/qualify` (a Next.js route handler).
2. **Vercel → Trigger.dev.** The route handler calls `tasks.trigger()` with
   `TRIGGER_SECRET_KEY`, then returns `{ runId, publicAccessToken }` to the browser.
3. **Trigger.dev → Browser.** The frontend subscribes with `useRealtimeRun(runId, ...)`
   using the **public** token, and renders status and output as the run progresses.

```
[Form] --POST--> [/api/qualify on Vercel] --tasks.trigger()--> [Trigger.dev task]
   ^                   (secret key, server-only)                       |
   |                                                                   |
   +------- useRealtimeRun(runId, publicAccessToken) <-----------------+
```

**Rules that follow from this:**

- `TRIGGER_SECRET_KEY` and `OPENAI_API_KEY` are **server-only**. Never `NEXT_PUBLIC_*`,
  never imported into a client component, never sent to the browser.
- The browser only ever holds a scoped **public access token** for one run.
- The route handler must not wait for the task to finish. It triggers and returns
  immediately — qualification takes seconds to tens of seconds and would blow the
  serverless function timeout.
- `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and `OPENAI_MODEL` live in **Trigger.dev's** env
  vars, not Vercel's. The model call happens inside the task, not in the Next.js route.

## Calling the model inside the task

The task calls an **OpenAI-compatible gateway** via the `openai` SDK. This was a deliberate
choice — see *Provider* below. Do not reintroduce `@anthropic-ai/sdk`.

- **Nothing is hardcoded.** `OPENAI_BASE_URL` and `OPENAI_MODEL` are read from the
  environment. Gateways differ in which models they expose and under what ids, so a
  hardcoded model id is a deploy-time landmine.
- **Structured output:** define the shape as a Zod schema, then call
  `client.chat.completions.parse()` with
  `response_format: zodResponseFormat(Schema, "name")`. Do not prompt for JSON and
  hand-parse it.
- **Use `chat/completions`, not the Responses API.** Most gateways implement
  `/v1/chat/completions`; far fewer implement `/v1/responses`.
- **Construct the client lazily, never at module scope.** `new OpenAI()` throws without a
  key, and Trigger.dev imports task files to index them at deploy time — a module-level
  client fails the *deploy*. See `workflows/03-backend-trigger-dev.md`.
- **Three failure modes to handle, all non-exceptions:** `message.refusal` (model declined),
  `finish_reason === "length"` (truncated mid-JSON), and `message.parsed === null` (gateway
  ignored the schema). All three are handled in `qualify-lead.ts` and throw so Trigger.dev
  retries.

Full detail: `workflows/03-backend-trigger-dev.md`.

### Provider

Originally built against `claude-opus-5`, switched to an OpenAI-compatible gateway on
request. One upside worth knowing: OpenAI's `zodResponseFormat` emits `enum`, `minimum`,
and `maximum` intact, whereas Anthropic's `zodOutputFormat` demoted them to a description
string. The schema constraints in `schema.ts` are therefore actually enforced now.

## Qualification output contract

The task returns one object matching the Zod schema in `src/trigger/schema.ts`. The
frontend renders that shape and nothing else. If you change the schema, update the
frontend in the same change — they are one contract.

Default rubric (assumption — see *Open questions*):

| Field               | Type                                       |
| ------------------- | ------------------------------------------ |
| `score`             | 0–100                                      |
| `tier`              | `hot` \| `warm` \| `cold` \| `disqualified` |
| `icpFit`            | sub-score + one-line rationale             |
| `signals`           | array of `{ label, evidence, weight }`     |
| `risks`             | array of strings                           |
| `recommendedAction` | one concrete next step                     |
| `summary`           | 2–3 sentences for a human skimming a list  |

## Working rules

- **Read the matching `workflows/` file before starting work in that area.** They contain
  version-specific details that are easy to get wrong from memory.
- **Verify SDK surfaces against live docs before writing integration code.** Trigger.dev
  and the OpenAI SDK both move, and gateways vary in what they implement. If a symbol named in a workflow file does not exist, the
  workflow file is stale — fix it as part of your change and say so.
- **Never commit secrets.** `.env.local` is gitignored; `.env.example` documents the keys.
- **Deploys are outward-facing.** Do not run `trigger.dev deploy`, `vercel --prod`, or push
  to `main` unless explicitly asked.
- Every user prompt is appended to `prompts.log` by a `UserPromptSubmit` hook configured in
  `.claude/settings.local.json`. Leave it alone.

## Environment variables

| Variable                      | Where               | Notes                              |
| ----------------------------- | ------------------- | ---------------------------------- |
| `TRIGGER_SECRET_KEY`          | Vercel + local      | Server-only. Triggers runs.        |
| `OPENAI_API_KEY`              | **Trigger.dev**     | Server-only. Used inside the task. |
| `OPENAI_BASE_URL`             | **Trigger.dev**     | Gateway URL, including `/v1`.       |
| `OPENAI_MODEL`                | **Trigger.dev**     | Exact id as the gateway exposes it. |
| `NEXT_PUBLIC_TRIGGER_API_URL` | Vercel (optional)   | Only if self-hosting Trigger.dev.  |

## Project identifiers

| Thing                   | Value                                   |
| ----------------------- | --------------------------------------- |
| Trigger.dev project ref | `proj_ikmgaioarfcsslwrhgri`             |

The project ref is **not a secret** — it belongs in `trigger.config.ts`, which is committed.
The secret is `TRIGGER_SECRET_KEY`, which never enters the repo.

## Open questions (assumptions in force until answered)

1. **Scoring rubric.** The table above is a sensible default (ICP fit + buying signals +
   risk flags). Replace it with the real rubric when you have one — it is the single
   highest-leverage thing to get right.
2. **Lead input fields.** Assumed: company, website, industry, headcount, contact name,
   role, email, budget hint, timeline, free-text notes.
3. **Persistence.** None. Results are ephemeral and live only in the Trigger.dev run. Add a
   database only if asked.
4. **Auth.** None. The form is open. Add auth before anything real ships.
