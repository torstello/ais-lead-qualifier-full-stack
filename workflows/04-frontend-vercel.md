# 04 — Frontend: form, route handler, Realtime

**Status: built.** `app/page.tsx` (form), `app/assessment.tsx` (Realtime + result),
`app/api/qualify/route.ts` (trigger), `app/globals.css` (tokens). Typechecks, lints, builds,
and renders locally.

**Preconditions:** 03 complete and testable from the Trigger.dev dashboard.
**Done when:** submitting the local form shows a live status and then the rendered
qualification, end to end.

## The shape

Two files do the work:

- `app/api/qualify/route.ts` — **server**. Holds `TRIGGER_SECRET_KEY`. Triggers, returns
  `{ runId, publicAccessToken }`. Never awaits the result.
- `app/page.tsx` — **client**. Posts the form, then subscribes to the run.

## Steps

1. **Route handler** — `app/api/qualify/route.ts`:

   ```ts
   import { tasks } from "@trigger.dev/sdk/v3";
   import { NextResponse } from "next/server";
   import type { qualifyLead } from "@/src/trigger/qualify-lead";
   import { LeadInput } from "@/src/trigger/schema";

   export async function POST(request: Request) {
     const parsed = LeadInput.safeParse(await request.json());
     if (!parsed.success) {
       return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
     }

     const handle = await tasks.trigger<typeof qualifyLead>(
       "qualify-lead",
       parsed.data,
     );

     // runId + a token scoped to this single run — safe to hand to the browser
     return NextResponse.json({
       runId: handle.id,
       publicAccessToken: handle.publicAccessToken,
     });
   }
   ```

   Note the `import type` on the task: it gives payload/result typing without pulling task
   code into the Next.js bundle.

2. **Form + subscription** — `app/page.tsx` (client component). Post the form, store
   `{ runId, publicAccessToken }` in state, then subscribe:

   ```tsx
   "use client";
   import { useRealtimeRun } from "@trigger.dev/react-hooks";

   function Result({ runId, accessToken }: { runId: string; accessToken: string }) {
     const { run, error } = useRealtimeRun(runId, { accessToken });

     if (error) return <ErrorView error={error} />;
     if (!run) return <p>Starting…</p>;
     if (run.status === "FAILED") return <ErrorView error={run.error} />;
     if (!run.output) return <p>Analyzing… ({run.status})</p>;

     return <QualificationView result={run.output} />;
   }
   ```

   `run.output` is the `Qualification` object from 02. Type it against that schema — do not
   redefine the shape here.

3. **Render the result properly.** The whole point is a human glancing at it and knowing
   what to do:
   - Tier as the headline, colour-coded, with the score next to it.
   - `summary` immediately under it.
   - `recommendedAction` prominent — that is the actionable bit.
   - `signals` as a list, positive and negative visually separated, each showing `evidence`.
   - `risks` and `missingInformation` in a lower-weight section.

## Rules

- **Never** put `TRIGGER_SECRET_KEY` or `OPENAI_API_KEY` in a client component or a
  `NEXT_PUBLIC_*` var. The browser gets the run-scoped public token and nothing else.
- **Never** await the run in the route handler. It triggers and returns; the browser watches
  via Realtime. Awaiting will hit the Vercel function timeout on any non-trivial lead.
- Handle all three terminal states: success, `FAILED`, and the subscription erroring. A form
  that spins forever on failure is the most likely bug here.
- Disable the submit button while a run is in flight.

## ⚠ Do not set `turbopack.root` from `import.meta.dirname`

`next dev` warns that it inferred the workspace root from a stray `package-lock.json` in a
parent directory. The obvious fix breaks the app:

```ts
// DO NOT — import.meta.dirname is undefined in this config's load context
turbopack: { root: path.resolve(import.meta.dirname) }
```

The root silently resolves to the *parent*, and every render then 500s with:

```
Could not find the module "[project]/…/app/page.tsx#default" in the React Client Manifest.
```

Recovering needs a config revert **plus** `rm -rf .next` and a dev-server restart — the
stale manifest survives a plain restart. The warning itself is cosmetic; leave it, or pass
a literal absolute path you have verified.

## Design system

Tokens live in `app/globals.css` and nothing reads a raw colour. Both themes are defined
three times over — base, `@media (prefers-color-scheme: dark)`, and `:root[data-theme]` for
each — so an explicit toggle beats the OS preference in both directions.

- **Neutrals** carry a green bias (drafting-room grey), so they read as chosen.
- **`--accent`** (viridian) is interactive-only and never conveys state.
- **Tier colours** are a separate temperature ramp (`hot` ember → `cold` steel), because the
  tiers genuinely are one. Semantic colour is kept distinct from the accent.
- **Signal stripes** encode polarity as colour and weight as thickness, so a scan reveals
  the balance of positive/negative before any text is read.
- **Type** has three roles: `Newsreader` (serif) for the written assessment, `Archivo` for
  the operating surface, `IBM Plex Mono` for scores, field keys, and evidence quotes —
  verbatim material gets a verbatim register.

Fonts come from `next/font/google`, which self-hosts them at build time (3 woff2 files
served from `/_next/static/media/`). No CDN link, so no silent fallback.

## Gotchas

- ⚠ VERIFY `useRealtimeRun`'s signature and the `publicAccessToken` field on the trigger
  handle against <https://trigger.dev/docs/realtime> — this is the fastest-moving surface in
  the stack.
- Realtime needs the token passed explicitly, or a `TriggerAuthContext` provider wrapping
  the tree. Pick one and be consistent.
- `run.output` is `undefined` until the run completes — guard before rendering.
