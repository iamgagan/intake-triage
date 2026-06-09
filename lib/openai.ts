import "server-only";

import OpenAI from "openai";
import type { Enrichment } from "./types";
import { validateEnrichment } from "./enrichment";

// OpenRouter is OpenAI-API-compatible — we reuse the openai SDK and point it
// at OpenRouter's base URL. Model uses OpenRouter's "provider/model" slug form.
const MODEL = "openai/gpt-4o-mini";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

type EnrichmentInput = {
  title: string;
  description: string;
  budgetRange: string;
  timeline: string;
  industry: string;
};

/**
 * Generate AI enrichment for an intake. Runs SERVER-SIDE ONLY.
 *
 * The client is constructed inside the function (never at module scope) so
 * that importing this module never requires a key. A missing or empty
 * OPENROUTER_API_KEY throws a clear Error, which the caller maps to the
 * "failed" enrichment status.
 *
 * Throws on a missing key or malformed model output. Never returns a
 * partially-valid Enrichment.
 */
export async function generateEnrichment(
  input: EnrichmentInput
): Promise<Enrichment> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || apiKey.trim() === "") {
    throw new Error(
      "OPENROUTER_API_KEY is missing or empty. Cannot generate enrichment."
    );
  }

  const client = new OpenAI({ apiKey, baseURL: OPENROUTER_BASE_URL });

  const systemPrompt = [
    "You are an intake-triage assistant for an internal project-request tool.",
    "Given a project intake, produce a concise enrichment as strict JSON.",
    "Return ONLY a JSON object with this exact shape:",
    "{",
    '  "summary": string,        // 2-3 sentences summarizing the request',
    '  "tags": string[],         // EXACTLY 3 short topical tags',
    '  "riskChecklist": [        // a list of risks to watch',
    '    { "risk": string, "severity": "low" | "medium" | "high" }',
    "  ]",
    "}",
    "Do not include any prose outside the JSON object.",
  ].join("\n");

  const userPrompt = [
    `Title: ${input.title}`,
    `Description: ${input.description}`,
    `Budget range: ${input.budgetRange}`,
    `Timeline: ${input.timeline}`,
    `Industry: ${input.industry}`,
  ].join("\n");

  const completion = await client.chat.completions.create({
    model: MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("OpenAI returned malformed JSON.");
  }

  return validateEnrichment(parsed);
}
