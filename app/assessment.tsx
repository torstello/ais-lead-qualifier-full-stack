"use client";

import { useRealtimeRun } from "@trigger.dev/react-hooks";
import type { CSSProperties } from "react";
import type { qualifyLead } from "@/src/trigger/qualify-lead";
import type { Qualification } from "@/src/trigger/schema";

const TIER_VAR: Record<Qualification["tier"], string> = {
  hot: "var(--tier-hot)",
  warm: "var(--tier-warm)",
  cold: "var(--tier-cold)",
  disqualified: "var(--tier-disqualified)",
};

const TIER_GLOSS: Record<Qualification["tier"], string> = {
  hot: "Route to sales now",
  warm: "Worth a call, gaps to close",
  cold: "Nurture, do not route",
  disqualified: "Do not pursue",
};

export function Assessment({
  runId,
  accessToken,
}: {
  runId: string;
  accessToken: string;
}) {
  const { run, error } = useRealtimeRun<typeof qualifyLead>(runId, { accessToken });

  if (error) {
    return (
      <Failure
        title="Lost contact with the run"
        detail={`${error.message} The run may still be going — check the Trigger.dev dashboard.`}
      />
    );
  }

  if (!run) {
    return <Working label="Connecting" runId={runId} />;
  }

  if (run.status === "FAILED" || run.status === "CRASHED" || run.status === "SYSTEM_FAILURE") {
    const detail =
      typeof run.error === "object" && run.error && "message" in run.error
        ? String((run.error as { message: unknown }).message)
        : "The task threw before it could return a qualification.";
    return <Failure title="Qualification failed" detail={detail} />;
  }

  if (run.status === "CANCELED") {
    return <Failure title="Run canceled" detail="This run was canceled before it finished." />;
  }

  if (!run.output) {
    return <Working label={humanStatus(run.status)} runId={runId} />;
  }

  return <Verdict result={run.output} runId={runId} />;
}

function humanStatus(status: string): string {
  switch (status) {
    case "WAITING_FOR_DEPLOY":
      return "Waiting for deploy";
    case "QUEUED":
    case "PENDING_VERSION":
      return "Queued";
    case "EXECUTING":
      return "Analyzing";
    case "REATTEMPTING":
      return "Retrying";
    default:
      return "Working";
  }
}

function Working({ label, runId }: { label: string; runId: string }) {
  return (
    <div className="placeholder">
      <p className="status-line">
        <span className="pulse" aria-hidden="true" />
        {label}
      </p>
      <h2>Reading the lead.</h2>
      <p>
        Every claim in the assessment is quoted back from what you submitted, so you can
        check the reasoning rather than take the score on trust.
      </p>
      <p className="status-line" style={{ textTransform: "none", letterSpacing: 0 }}>
        run {runId}
      </p>
    </div>
  );
}

function Failure({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="error-box">
      <h2>{title}</h2>
      <p>{detail}</p>
    </div>
  );
}

function Verdict({ result, runId }: { result: Qualification; runId: string }) {
  const tierStyle = { "--tier": TIER_VAR[result.tier] } as CSSProperties;
  const positives = result.signals.filter((s) => s.direction === "positive").length;
  const negatives = result.signals.length - positives;

  return (
    <article className="panel" style={tierStyle}>
      <header className="verdict">
        <div className="score-block">
          <span className="score">{result.score}</span>
          <span className="score-label">score / 100</span>
        </div>

        <div className="verdict-body">
          <span className="tier-chip">{result.tier}</span>
          <p className="summary">{result.summary}</p>
          <p className="score-label" style={{ letterSpacing: "0.06em" }}>
            {TIER_GLOSS[result.tier]}
          </p>
        </div>

        <div className="icp">
          <span className="icp-head">
            ICP fit <b>{result.icpFit.score}</b>
          </span>
          <div
            className="meter"
            role="img"
            aria-label={`ICP fit ${result.icpFit.score} out of 100`}
          >
            <span style={{ width: `${result.icpFit.score}%` }} />
          </div>
          <p className="icp-rationale">{result.icpFit.rationale}</p>
        </div>
      </header>

      <div className="action">
        <span className="action-key">Next step</span>
        <p>{result.recommendedAction}</p>
      </div>

      <section className="section">
        <h3 className="section-head">
          Signals — {positives} for, {negatives} against
        </h3>
        <ul className="signals">
          {result.signals.map((signal, i) => (
            <li
              className="signal"
              key={`${signal.label}-${i}`}
              data-direction={signal.direction}
              data-weight={signal.weight}
            >
              <span className="stripe" aria-hidden="true" />
              <div>
                <p className="signal-label">
                  <span>
                    {signal.direction === "positive" ? "+" : "−"} {signal.label}
                  </span>
                  <span className="signal-weight">{signal.weight}</span>
                </p>
                <p className="evidence">{signal.evidence}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="two-up">
        <section>
          <h3 className="section-head">Risks</h3>
          {result.risks.length ? (
            <ul className="plain-list">
              {result.risks.map((risk, i) => (
                <li key={i}>{risk}</li>
              ))}
            </ul>
          ) : (
            <p className="empty-note">None identified.</p>
          )}
        </section>

        <section>
          <h3 className="section-head">Would change the verdict</h3>
          {result.missingInformation.length ? (
            <ul className="plain-list">
              {result.missingInformation.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="empty-note">Nothing material outstanding.</p>
          )}
        </section>
      </div>

      <footer className="run-meta">
        <span>run {runId}</span>
        <span>
          {result.signals.length} signals · {result.risks.length} risks ·{" "}
          {result.missingInformation.length} open questions
        </span>
      </footer>
    </article>
  );
}
