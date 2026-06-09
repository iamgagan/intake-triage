// Shared, non-server-action module for the create-intake form state.
//
// NOTE: This deliberately lives OUTSIDE the "use server" actions.ts file.
// A "use server" module may only export async functions; any plain value or
// type exported from it is stripped on the client (it resolves to `undefined`),
// which breaks `useActionState`'s initial state during prerender. Keeping the
// constant + types here lets both the client form and the server action import
// them safely.

// The 5 fields a user supplies on the create form. AI fields (summary, tags,
// riskChecklist) are intentionally NOT part of this input — they are populated
// later by the trigger-on-read enrichment mechanism.
export const FIELD_KEYS = [
  "title",
  "description",
  "budgetRange",
  "timeline",
  "industry",
] as const;

export type FieldKey = (typeof FIELD_KEYS)[number];

export type CreateIntakeState = {
  // Per-field validation messages, keyed by field name. Empty object = no errors.
  fieldErrors: Partial<Record<FieldKey, string>>;
  // A non-field-specific error (e.g. the DB write failed).
  formError?: string;
  // Echo back the submitted values so the form can repopulate on error.
  values: Record<FieldKey, string>;
};

export const FIELD_LABELS: Record<FieldKey, string> = {
  title: "Title",
  description: "Description",
  budgetRange: "Budget range",
  timeline: "Timeline",
  industry: "Industry",
};

export const initialCreateIntakeState: CreateIntakeState = {
  fieldErrors: {},
  values: {
    title: "",
    description: "",
    budgetRange: "",
    timeline: "",
    industry: "",
  },
};
