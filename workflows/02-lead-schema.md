# 02 — Lead schema (the contract)

**Preconditions:** 01 complete.
**Done when:** `src/trigger/schema.ts` exports `LeadInput` and `Qualification`, and both the
task and the form import from it.

Do this **before** writing the task or the form. One schema file is the contract between
three parties: the form, the model call, and the result view. Duplicating the shape in
three places is how this project rots.

## Steps

1. Create `src/trigger/schema.ts`:

   ```ts
   import { z } from "zod";

   export const LeadInput = z.object({
     company: z.string().min(1),
     website: z.string().optional(),
     industry: z.string().optional(),
     headcount: z.string().optional(),        // free text: "10-50", "~200"
     contactName: z.string().optional(),
     contactRole: z.string().optional(),
     contactEmail: z.string().optional(),
     budgetHint: z.string().optional(),
     timeline: z.string().optional(),
     notes: z.string().optional(),            // free-text dump — often the richest signal
   });
   export type LeadInput = z.infer<typeof LeadInput>;

   export const Signal = z.object({
     label: z.string(),
     evidence: z.string(),                    // must quote or cite the input
     weight: z.enum(["strong", "moderate", "weak"]),
     direction: z.enum(["positive", "negative"]),
   });

   export const Qualification = z.object({
     score: z.number().int().min(0).max(100),
     tier: z.enum(["hot", "warm", "cold", "disqualified"]),
     icpFit: z.object({
       score: z.number().int().min(0).max(100),
       rationale: z.string(),
     }),
     signals: z.array(Signal),
     risks: z.array(z.string()),
     missingInformation: z.array(z.string()), // what would most change the verdict
     recommendedAction: z.string(),
     summary: z.string(),
   });
   export type Qualification = z.infer<typeof Qualification>;
   ```

2. Import it everywhere. The form validates against `LeadInput`; the task's model call
   uses `Qualification` as its output format; the result view types against `Qualification`.

## Gotchas

- **Structured-output constraints are enforced.** `zodResponseFormat` (openai 7.3.0) emits
  `enum`, `minimum`, and `maximum` intact, so `z.enum(TIERS)` and `.min(0).max(100)` are
  real constraints on the model, not hints. Recursive schemas are still unsupported.
  (The Anthropic SDK this project originally used demoted both to a description string —
  see `03-backend-trigger-dev.md`.)

- Every object needs `additionalProperties: false`, which `zodResponseFormat` handles. Do
  not hand-write the JSON schema.
- `missingInformation` is deliberate: a qualifier that says "I'd need to know X" is far more
  useful than one that confidently scores a near-empty form.
- `evidence` on each signal forces the model to ground its claims in the submitted input
  rather than inventing facts about the company.
