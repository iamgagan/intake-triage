"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { createIntake } from "@/app/intakes/actions";
import {
  initialCreateIntakeState,
  type CreateIntakeState,
} from "@/app/intakes/create-intake-state";

/**
 * Submit button. Lives as its own component so it can read useFormStatus(),
 * which is only available to descendants of the <form>. Shows the LOADING /
 * submitting state while the action is pending.
 */
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn" disabled={pending}>
      {pending ? "Saving…" : "Create intake"}
    </button>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="muted"
      style={{ color: "var(--danger)", marginTop: 6, marginBottom: 0 }}
    >
      {message}
    </p>
  );
}

export default function NewIntakePage() {
  const [state, formAction] = useActionState<CreateIntakeState, FormData>(
    createIntake,
    initialCreateIntakeState,
  );

  return (
    <div className="stack">
      <h1>New intake</h1>

      {state.formError ? (
        <div className="ui-state ui-state--error" role="alert">
          <p className="ui-state__message">{state.formError}</p>
        </div>
      ) : null}

      <form action={formAction} className="card stack" noValidate>
        <div className="field">
          <label htmlFor="title">Title</label>
          <input
            id="title"
            name="title"
            type="text"
            defaultValue={state.values.title}
            placeholder="Short summary of the request"
            aria-invalid={Boolean(state.fieldErrors.title)}
          />
          <FieldError message={state.fieldErrors.title} />
        </div>

        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            rows={5}
            defaultValue={state.values.description}
            placeholder="What does the client need? Context, scope, goals…"
            aria-invalid={Boolean(state.fieldErrors.description)}
          />
          <FieldError message={state.fieldErrors.description} />
        </div>

        <div className="field">
          <label htmlFor="budgetRange">Budget range</label>
          <input
            id="budgetRange"
            name="budgetRange"
            type="text"
            defaultValue={state.values.budgetRange}
            placeholder="e.g. $10k–$25k"
            aria-invalid={Boolean(state.fieldErrors.budgetRange)}
          />
          <FieldError message={state.fieldErrors.budgetRange} />
        </div>

        <div className="field">
          <label htmlFor="timeline">Timeline</label>
          <input
            id="timeline"
            name="timeline"
            type="text"
            defaultValue={state.values.timeline}
            placeholder="e.g. 6–8 weeks, or by Q3"
            aria-invalid={Boolean(state.fieldErrors.timeline)}
          />
          <FieldError message={state.fieldErrors.timeline} />
        </div>

        <div className="field">
          <label htmlFor="industry">Industry</label>
          <input
            id="industry"
            name="industry"
            type="text"
            defaultValue={state.values.industry}
            placeholder="e.g. Healthcare, Fintech, Retail"
            aria-invalid={Boolean(state.fieldErrors.industry)}
          />
          <FieldError message={state.fieldErrors.industry} />
        </div>

        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <SubmitButton />
          <Link href="/intakes" className="btn btn--secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
