/**
 * Run the REAL schema + prompt against a model, outside Trigger.dev.
 * Usage: ./tools/try-model.sh [model-id]
 */
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { Qualification, type LeadInput } from "../src/trigger/schema";
import { SYSTEM_PROMPT } from "../src/trigger/prompt";

const model = process.argv[2] ?? process.env.OPENAI_MODEL;
if (!model) throw new Error("No model: pass one as an argument or set OPENAI_MODEL");

const lead: LeadInput = {
  company: "Northwind Logistics",
  website: "https://northwind-logistics.example",
  industry: "Freight & logistics",
  headcount: "180",
  contactName: "Dana Ruiz",
  contactRole: "VP Operations",
  contactEmail: "dana@northwind-logistics.example",
  budgetHint: "Has budget approved for this quarter",
  timeline: "Wants to pilot within 6 weeks",
  notes:
    "Came in from the pricing page. Currently on spreadsheets, two failed vendor " +
    "trials last year. Asked specifically about SOC 2 and API access.",
};

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL || undefined,
});

async function main() {
 const started = Date.now();
const completion = await openai.chat.completions.parse({
  model,
  messages: [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `Qualify this lead.\n\n${JSON.stringify(lead, null, 2)}` },
  ],
  response_format: zodResponseFormat(Qualification, "qualification"),
});
const elapsed = ((Date.now() - started) / 1000).toFixed(1);

const choice = completion.choices[0]!;
if (choice.message.refusal) throw new Error(`Refused: ${choice.message.refusal}`);
if (choice.finish_reason === "length") throw new Error("Truncated");
const r = choice.message.parsed;
if (!r) throw new Error("No parseable output — model ignored the schema");

console.log(`\nmodel=${model}  ${elapsed}s  tokens=${completion.usage?.total_tokens}`);
console.log(`score=${r.score} tier=${r.tier} icpFit=${r.icpFit.score}`);
console.log(`\nsummary: ${r.summary}`);
console.log(`\naction:  ${r.recommendedAction}`);
console.log(`\nsignals (${r.signals.length}):`);
for (const s of r.signals) {
  console.log(`  [${s.direction === "positive" ? "+" : "-"}${s.weight}] ${s.label}`);
  console.log(`      evidence: ${s.evidence}`);
}
console.log(`\nrisks: ${r.risks.join(" | ") || "(none)"}`);
console.log(`missing: ${r.missingInformation.join(" | ") || "(none)"}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
