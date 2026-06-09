// Pure enrichment logic — validation, defensive parsing, and aggregation.
//
// This module has NO side effects and does NOT import "server-only" or the
// OpenAI SDK, so it is safe to unit-test directly. lib/openai.ts (server-only)
// reuses validateEnrichment; the detail page reuses the parsers; the dashboard
// reuses the aggregations.

import type { Enrichment, RiskItem } from "./types";

const VALID_SEVERITIES = new Set<RiskItem["severity"]>(["low", "medium", "high"]);

export const ENRICHMENT_STATUSES = ["pending", "done", "failed"] as const;
export type EnrichmentStatus = (typeof ENRICHMENT_STATUSES)[number];

/**
 * Strictly validate untrusted model output into an Enrichment.
 * Throws on anything malformed — never returns a partially-valid object.
 * Unknown extra fields are ignored.
 */
export function validateEnrichment(value: unknown): Enrichment {
  if (typeof value !== "object" || value === null) {
    throw new Error("Enrichment output is not an object.");
  }

  const obj = value as Record<string, unknown>;

  if (typeof obj.summary !== "string" || obj.summary.trim() === "") {
    throw new Error("Enrichment output has an invalid 'summary'.");
  }

  if (!Array.isArray(obj.tags) || obj.tags.length !== 3) {
    throw new Error("Enrichment output must have exactly 3 tags.");
  }
  const tags = obj.tags.map((t) => {
    if (typeof t !== "string" || t.trim() === "") {
      throw new Error("Enrichment 'tags' must be non-empty strings.");
    }
    return t;
  });

  if (!Array.isArray(obj.riskChecklist) || obj.riskChecklist.length === 0) {
    throw new Error("Enrichment output must have a non-empty riskChecklist.");
  }
  const riskChecklist: RiskItem[] = obj.riskChecklist.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("Each risk item must be an object.");
    }
    const ri = item as Record<string, unknown>;
    if (typeof ri.risk !== "string" || ri.risk.trim() === "") {
      throw new Error("Each risk item must have a non-empty 'risk' string.");
    }
    if (
      typeof ri.severity !== "string" ||
      !VALID_SEVERITIES.has(ri.severity as RiskItem["severity"])
    ) {
      throw new Error(
        "Each risk item 'severity' must be 'low', 'medium', or 'high'."
      );
    }
    return { risk: ri.risk, severity: ri.severity as RiskItem["severity"] };
  });

  return { summary: obj.summary, tags, riskChecklist };
}

/**
 * Parse the JSON-string `tags` column defensively. A "done" row should always
 * hold valid JSON, but malformed data degrades to [] instead of throwing.
 */
export function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((t): t is string => typeof t === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Parse the JSON-string `riskChecklist` column defensively, dropping any items
 * that don't match the RiskItem shape. Never throws.
 */
export function parseRiskChecklist(raw: string | null | undefined): RiskItem[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is RiskItem =>
        item != null &&
        typeof item === "object" &&
        typeof (item as RiskItem).risk === "string" &&
        VALID_SEVERITIES.has((item as RiskItem).severity)
    );
  } catch {
    return [];
  }
}

export type StatusCounts = {
  pending: number;
  done: number;
  failed: number;
  total: number;
};

/**
 * Tally intakes by enrichment status. Unknown statuses count toward `total`
 * only (no bucket), so the buckets always sum to <= total.
 */
export function countByStatus(
  intakes: ReadonlyArray<{ enrichmentStatus: string }>
): StatusCounts {
  const counts: StatusCounts = { pending: 0, done: 0, failed: 0, total: 0 };
  for (const { enrichmentStatus } of intakes) {
    counts.total += 1;
    if (
      enrichmentStatus === "pending" ||
      enrichmentStatus === "done" ||
      enrichmentStatus === "failed"
    ) {
      counts[enrichmentStatus] += 1;
    }
  }
  return counts;
}

export type TagCount = { tag: string; count: number };

/**
 * Count, per tag, how many intakes carry that tag. Tags are deduped within a
 * single intake (a tag counts once per intake, never twice). Malformed/missing
 * tag JSON is ignored. Sorted by count desc, then tag asc for stable output.
 */
export function countByTag(
  intakes: ReadonlyArray<{ tags: string | null }>
): TagCount[] {
  const tally = new Map<string, number>();
  for (const { tags } of intakes) {
    for (const tag of new Set(parseTags(tags))) {
      tally.set(tag, (tally.get(tag) ?? 0) + 1);
    }
  }
  return [...tally.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
