import { tasks } from "@trigger.dev/sdk";
import { NextResponse } from "next/server";
import type { qualifyLead } from "@/src/trigger/qualify-lead";
import { LeadInput } from "@/src/trigger/schema";

/**
 * Triggers the qualification task and returns immediately.
 *
 * It must NOT await the run: qualification takes seconds to tens of seconds and
 * would exceed the serverless function timeout. The browser subscribes to the
 * result with useRealtimeRun using the run-scoped public token returned here.
 *
 * `import type` on the task keeps payload/result typing without pulling task
 * code into the Next.js bundle.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body is not valid JSON." }, { status: 400 });
  }

  const parsed = LeadInput.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid lead." },
      { status: 400 },
    );
  }

  if (!process.env.TRIGGER_SECRET_KEY) {
    return NextResponse.json(
      { error: "TRIGGER_SECRET_KEY is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const handle = await tasks.trigger<typeof qualifyLead>("qualify-lead", parsed.data);
    return NextResponse.json({
      runId: handle.id,
      // Scoped to this one run — safe to hand to the browser.
      publicAccessToken: handle.publicAccessToken,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Could not start the run. ${message}` }, { status: 502 });
  }
}
