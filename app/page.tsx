"use client";

import { useState } from "react";
import { Assessment } from "./assessment";
import type { LeadInput } from "@/src/trigger/schema";

const BLANK: LeadInput = {
  company: "",
  website: "",
  industry: "",
  headcount: "",
  contactName: "",
  contactRole: "",
  contactEmail: "",
  budgetHint: "",
  timeline: "",
  notes: "",
};

const SAMPLE: LeadInput = {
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
    "Came in from the pricing page. Currently on spreadsheets, two failed vendor trials " +
    "last year. Asked specifically about SOC 2 and API access.",
};

type Handle = { runId: string; publicAccessToken: string };

export default function Page() {
  const [lead, setLead] = useState<LeadInput>(BLANK);
  const [handle, setHandle] = useState<Handle | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const set = (key: keyof LeadInput) => (value: string) =>
    setLead((prev) => ({ ...prev, [key]: value }));

  async function analyze(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setHandle(null);

    // Strip empties so blank optional fields arrive absent, not as "".
    const payload = Object.fromEntries(
      Object.entries(lead).filter(([, v]) => v.trim() !== ""),
    );

    try {
      const response = await fetch("/api/qualify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not start the run.");
      setHandle({ runId: data.runId, publicAccessToken: data.publicAccessToken });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not start the run.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          <h1 className="wordmark">Lead Qualifier</h1>
          <span className="masthead-note">Evidence-backed inbound triage</span>
        </div>
      </header>

      <main className="desk">
        <form className="panel intake" onSubmit={analyze}>
          <div className="panel-head">
            <h2 className="panel-title">Intake</h2>
            <button
              type="button"
              className="btn btn-quiet"
              style={{ padding: "3px 10px", fontSize: 12 }}
              onClick={() => setLead(SAMPLE)}
              disabled={submitting}
            >
              Load sample
            </button>
          </div>

          <div className="form-body">
            <Field label="Company" required value={lead.company} onChange={set("company")} />
            <Field
              label="Website"
              value={lead.website ?? ""}
              onChange={set("website")}
              placeholder="https://"
            />
            <div className="field-pair">
              <Field label="Industry" value={lead.industry ?? ""} onChange={set("industry")} />
              <Field
                label="Headcount"
                value={lead.headcount ?? ""}
                onChange={set("headcount")}
                placeholder="180"
              />
            </div>
            <div className="field-pair">
              <Field
                label="Contact"
                value={lead.contactName ?? ""}
                onChange={set("contactName")}
              />
              <Field label="Role" value={lead.contactRole ?? ""} onChange={set("contactRole")} />
            </div>
            <Field
              label="Email"
              type="email"
              value={lead.contactEmail ?? ""}
              onChange={set("contactEmail")}
            />
            <Field label="Budget" value={lead.budgetHint ?? ""} onChange={set("budgetHint")} />
            <Field label="Timeline" value={lead.timeline ?? ""} onChange={set("timeline")} />
            <Field
              label="Notes"
              textarea
              value={lead.notes ?? ""}
              onChange={set("notes")}
              placeholder="How they arrived, what they asked for, anything a rep said."
            />
          </div>

          <div className="form-foot">
            <button className="btn" type="submit" disabled={submitting || !lead.company.trim()}>
              {submitting ? "Starting…" : "Analyze"}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                setLead(BLANK);
                setHandle(null);
                setSubmitError(null);
              }}
              disabled={submitting}
            >
              Clear
            </button>
            <span className="form-hint">Notes carry the most signal.</span>
          </div>
        </form>

        <div className="assessment">
          {submitError ? (
            <div className="error-box">
              <h2>Could not start the run</h2>
              <p>{submitError}</p>
            </div>
          ) : handle ? (
            <Assessment runId={handle.runId} accessToken={handle.publicAccessToken} />
          ) : (
            <div className="placeholder">
              <h2>No lead assessed yet.</h2>
              <p>
                Fill in the intake and press Analyze. You get a score and tier, the signals
                behind them with the evidence each was drawn from, the risks, and the one
                thing to do next.
              </p>
              <p>
                Only the company name is required — but the more you give it, the fewer open
                questions come back.
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  textarea,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  textarea?: boolean;
  type?: string;
  placeholder?: string;
}) {
  const id = `f-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} {!required && <span className="opt">optional</span>}
      </label>
      {textarea ? (
        <textarea
          id={id}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          required={required}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
