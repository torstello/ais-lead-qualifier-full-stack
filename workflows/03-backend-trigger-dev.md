# 03 — Backend: the Trigger.dev task

**Preconditions:** 02 complete (`schema.ts` exists).
**Done when:** `npx trigger.dev@latest dev` shows `qualify-lead` registered, and a test run
from the dashboard returns a valid `Qualification` object.

**Status: built.** `src/trigger/qualify-lead.ts`, `schema.ts`, and `prompt.ts` exist and
typecheck. Two things are still outstanding: the rubric in `prompt.ts` is a placeholder, and
`OPENAI_BASE_URL` / `OPENAI_MODEL` have no values yet.

## Steps

1. `src/trigger/qualify-lead.ts` — uses `schemaTask`, which validates the payload against
   the Zod schema *before* `run()` is entered, so there is no manual `.parse()` call:

   ```ts
   import { logger, schemaTask } from "@trigger.dev/sdk";
   import OpenAI from "openai";
   import { zodResponseFormat } from "openai/helpers/zod";
   import { LeadInput, Qualification } from "./schema";

   const openai = new OpenAI({
     apiKey: process.env.OPENAI_API_KEY,
     baseURL: process.env.OPENAI_BASE_URL, // undefined => api.openai.com
   });

   export const qualifyLead = schemaTask({
     id: "qualify-lead",
     schema: LeadInput,
     maxDuration: 300,
     retry: { maxAttempts: 3 },
     run: async (lead) => {
       const completion = await openai.chat.completions.parse({
         model: process.env.OPENAI_MODEL!,
         messages: [
           { role: "system", content: SYSTEM_PROMPT },
           {
             role: "user",
             content: `Qualify this lead.\n\n${JSON.stringify(lead, null, 2)}`,
           },
         ],
         response_format: zodResponseFormat(Qualification, "qualification"),
       });

       const choice = completion.choices[0];
       if (!choice) throw new Error("Gateway returned no choices");
       if (choice.message.refusal) throw new Error(`Refused: ${choice.message.refusal}`);
       if (choice.finish_reason === "length") throw new Error("Response truncated");

       const result = choice.message.parsed;
       if (!result) throw new Error("Gateway returned no parseable qualification");

       logger.info("Qualified", { score: result.score, tier: result.tier });
       return result;
     },
   });
   ```

2. Write `SYSTEM_PROMPT` in the same file (or `src/trigger/prompt.ts` once it grows). It
   must state the rubric explicitly — score bands, what counts as ICP fit, what
   disqualifies. **The rubric is the product.** A vague prompt produces a confident,
   useless score.

   Cover at minimum:
   - Who the ideal customer is (the thing the model cannot infer).
   - What each score band means (`80–100 = hot`, and so on).
   - Hard disqualifiers.
   - "Ground every signal in the submitted input. Do not invent facts about the company.
     If a field is blank, say so in `missingInformation` rather than guessing."
   - "Be decisive. A confident `cold` is more useful than a hedged `warm`."

3. Test from the Trigger.dev dashboard with a realistic payload before wiring the frontend.
   Debugging a bad prompt through a form is miserable.

## ⚠ Never construct the OpenAI client at module scope

`new OpenAI()` **throws** when `OPENAI_API_KEY` is absent:

```
Missing credentials. Please pass an `apiKey` ... or set the `OPENAI_API_KEY` environment variable.
```

Trigger.dev **imports every task file to index it** during `deploy`, in a build container
that does not have your runtime env vars. A module-level client therefore fails the
*deploy*, not the run:

```
x Error: There was an error importing task files
x Missing credentials ... in src/trigger/qualify-lead.ts
```

Construct it lazily inside a `getClient()` helper instead (as `qualify-lead.ts` does). The
singleton still gives connection reuse across runs in the same process.

This bit us for real — the first prod deploy failed on exactly this. Note it is
provider-specific: the Anthropic SDK constructs happily without a key and only fails at
request time, so the pattern was safe before the gateway switch and is not now. Any other
client you add (a database, a vector store) deserves the same check.

## Gateway compatibility — the three things that break

The gateway, not the SDK, is the variable here. All three failure modes return HTTP 200:

| Symptom | Cause | Fix |
| --- | --- | --- |
| `message.parsed` is `null` | Gateway ignored `response_format` — it does not implement `json_schema` structured outputs | Check gateway docs. Fall back to `{ type: "json_object" }` plus a hand-parse, or pick a model that supports it |
| 404 on the request | Gateway does not implement `/v1/chat/completions`, or `OPENAI_BASE_URL` is missing the `/v1` suffix | Include `/v1` in the base URL |
| `model_not_found` | Gateway exposes a different id than you set | List the gateway's models and copy the exact id into `OPENAI_MODEL` |

Do **not** switch to the Responses API (`client.responses.parse()`) to work around any of
these — far fewer gateways implement `/v1/responses` than `/v1/chat/completions`.

## Structured output: enums are enforced

`zodResponseFormat` (openai 7.3.0, zod 4.4.3) emits `enum`, `minimum`, and `maximum`
**intact** — verified by inspecting its output. The constraints in `schema.ts` are real, not
advisory.

This differs from the Anthropic SDK, which the project originally used: its
`zodOutputFormat` demoted `enum` and numeric ranges into a description string. If you ever
move back, re-read that caveat in the git history — the mitigations were load-bearing there.

Restating the allowed values in `prompt.ts` is now belt-and-braces rather than essential.
Keep it: it costs nothing and helps weaker models comply first time.

## Gotchas

- Set `maxDuration` generously. A reasoning model on a rich lead can take a while, and the
  default may cut the run off mid-call.
- Retries re-run the whole task, including a fresh model call. That is fine and idempotent
  here (no writes), but it costs tokens — do not raise `maxAttempts` without reason.
- Log the score and tier, never the full lead. Lead data is customer PII.
