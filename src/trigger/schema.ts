import { z } from "zod";

/**
 * The contract between the form, the model call, and the result view.
 * Change it here and nowhere else — see workflows/02-lead-schema.md.
 */

export const LeadInput = z.object({
  company: z.string().min(1, "Company is required"),
  website: z.string().optional(),
  industry: z.string().optional(),
  headcount: z.string().optional(), // free text: "10-50", "~200"
  contactName: z.string().optional(),
  contactRole: z.string().optional(),
  contactEmail: z.string().optional(),
  budgetHint: z.string().optional(),
  timeline: z.string().optional(),
  notes: z.string().optional(), // free-text dump — often the richest signal
});
export type LeadInput = z.infer<typeof LeadInput>;

export const TIERS = ["hot", "warm", "cold", "disqualified"] as const;
export const WEIGHTS = ["strong", "moderate", "weak"] as const;
export const DIRECTIONS = ["positive", "negative"] as const;

export const Signal = z.object({
  label: z.string(),
  /** Must quote or paraphrase the submitted input — no invented facts. */
  evidence: z.string(),
  weight: z.enum(WEIGHTS),
  direction: z.enum(DIRECTIONS),
});
export type Signal = z.infer<typeof Signal>;

export const Qualification = z.object({
  score: z.number().int().min(0).max(100),
  tier: z.enum(TIERS),
  icpFit: z.object({
    score: z.number().int().min(0).max(100),
    rationale: z.string(),
  }),
  signals: z.array(Signal),
  risks: z.array(z.string()),
  /** What extra information would most change the verdict. */
  missingInformation: z.array(z.string()),
  recommendedAction: z.string(),
  summary: z.string(),
});
export type Qualification = z.infer<typeof Qualification>;
