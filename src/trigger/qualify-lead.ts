import { logger, schemaTask } from "@trigger.dev/sdk";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { LeadInput, Qualification } from "./schema";
import { SYSTEM_PROMPT } from "./prompt";

/**
 * Points at an OpenAI-compatible gateway. Both the base URL and the model are
 * configuration, never hardcoded — gateways differ in which models they expose.
 * See workflows/03-backend-trigger-dev.md.
 *
 * Constructed lazily and NOT at module scope: `new OpenAI()` throws when
 * OPENAI_API_KEY is absent, and Trigger.dev imports every task file to index it
 * at deploy time. A module-level client fails the deploy rather than the run.
 */
let client: OpenAI | undefined;

function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_BASE_URL, // undefined => api.openai.com
    });
  }
  return client;
}

export const qualifyLead = schemaTask({
  id: "qualify-lead",
  schema: LeadInput, // payload validated before run() is entered
  maxDuration: 300,
  retry: { maxAttempts: 3 },
  run: async (lead) => {
    const model = process.env.OPENAI_MODEL;
    if (!model) {
      throw new Error(
        "OPENAI_MODEL is not set. Set it in the Trigger.dev environment variables.",
      );
    }

    logger.info("Qualifying lead", { company: lead.company, model });

    const completion = await getClient().chat.completions.parse({
      model,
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

    // The model declined rather than answering.
    if (choice.message.refusal) {
      logger.error("Model refused to qualify", { refusal: choice.message.refusal });
      throw new Error(`Qualification refused: ${choice.message.refusal}`);
    }

    // Output hit the token ceiling mid-object — the JSON is truncated and unusable.
    if (choice.finish_reason === "length") {
      throw new Error("Response truncated before the qualification was complete");
    }

    // null when the gateway ignored the schema or returned unparseable JSON.
    const result = choice.message.parsed;
    if (!result) {
      throw new Error(
        "Gateway returned no parseable qualification — it may not support " +
          "json_schema structured outputs. See workflows/03-backend-trigger-dev.md.",
      );
    }

    logger.info("Qualified", {
      company: lead.company,
      score: result.score,
      tier: result.tier,
      signals: result.signals.length,
    });

    return result;
  },
});
