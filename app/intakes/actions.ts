"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  FIELD_KEYS,
  FIELD_LABELS,
  type CreateIntakeState,
  type FieldKey,
} from "./create-intake-state";

/**
 * Server action for creating an intake.
 *
 * Invariants honored here:
 *  - Validates all 5 fields (required, non-empty) and RETURNS field errors
 *    rather than throwing.
 *  - Persists immediately with enrichmentStatus defaulting to "pending".
 *  - Does NOT call OpenAI / import lib/openai — AI enrichment is decoupled and
 *    happens on the detail view (trigger-on-read), so saving never blocks on AI.
 *  - On success, redirects to the new detail page, which kicks off enrichment.
 */
export async function createIntake(
  _prevState: CreateIntakeState,
  formData: FormData,
): Promise<CreateIntakeState> {
  // Collect + trim the raw values.
  const values = FIELD_KEYS.reduce((acc, key) => {
    const raw = formData.get(key);
    acc[key] = typeof raw === "string" ? raw.trim() : "";
    return acc;
  }, {} as Record<FieldKey, string>);

  // Validate: every field is required and must be non-empty after trimming.
  const fieldErrors: Partial<Record<FieldKey, string>> = {};
  for (const key of FIELD_KEYS) {
    if (values[key].length === 0) {
      fieldErrors[key] = `${FIELD_LABELS[key]} is required.`;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors, values };
  }

  // Persist first. The row is created with enrichmentStatus = "pending"
  // (schema default) — no AI call here.
  let newId: string;
  try {
    const created = await prisma.intake.create({
      data: {
        title: values.title,
        description: values.description,
        budgetRange: values.budgetRange,
        timeline: values.timeline,
        industry: values.industry,
        // enrichmentStatus left to default "pending"; tags/riskChecklist/summary null.
      },
      select: { id: true },
    });
    newId = created.id;
  } catch (error) {
    // Surface a clear, user-visible error path; do not throw past the action.
    const message =
      error instanceof Error ? error.message : "Unknown error.";
    return {
      fieldErrors: {},
      formError: `Could not save intake: ${message}`,
      values,
    };
  }

  // Success: route to the detail page, which triggers enrichment on first load.
  // redirect() throws internally, so it must be called OUTSIDE the try/catch.
  redirect(`/intakes/${newId}`);
}
