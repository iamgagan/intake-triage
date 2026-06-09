import { describe, expect, it } from "bun:test";

import {
  countByStatus,
  countByTag,
  parseRiskChecklist,
  parseTags,
  validateEnrichment,
} from "../lib/enrichment";
import type { Enrichment } from "../lib/types";

const validEnrichment: Enrichment = {
  summary: "A two sentence summary. It describes the request.",
  tags: ["web", "internal", "urgent"],
  riskChecklist: [
    { risk: "Unclear scope", severity: "high" },
    { risk: "Tight timeline", severity: "medium" },
  ],
};

describe("validateEnrichment", () => {
  it("accepts a well-formed object and returns the normalized shape", () => {
    expect(validateEnrichment(structuredClone(validEnrichment))).toEqual(
      validEnrichment
    );
  });

  it("strips unknown extra fields", () => {
    const result = validateEnrichment({
      ...validEnrichment,
      hallucinatedField: "ignore me",
      tags: ["a", "b", "c"],
    });
    expect(Object.keys(result).sort()).toEqual([
      "riskChecklist",
      "summary",
      "tags",
    ]);
  });

  // Rows wrapped in tuples so it.each passes each value as a single arg
  // (a bare [] row would be spread to zero arguments).
  it.each([[null], [undefined], [42], ["string"], [[]], [true]])(
    "throws when the value is not an object: %p",
    (value: unknown) => {
      expect(() => validateEnrichment(value)).toThrow();
    }
  );

  it.each([
    ["missing summary", { tags: ["a", "b", "c"], riskChecklist: validEnrichment.riskChecklist }],
    ["empty summary", { ...validEnrichment, summary: "" }],
    ["whitespace summary", { ...validEnrichment, summary: "   " }],
    ["non-string summary", { ...validEnrichment, summary: 123 }],
  ])("throws on a bad summary (%s)", (_label: string, obj: unknown) => {
    expect(() => validateEnrichment(obj)).toThrow(/summary/i);
  });

  it.each([
    ["tags not an array", { ...validEnrichment, tags: "web,internal,urgent" }],
    ["too few tags", { ...validEnrichment, tags: ["a", "b"] }],
    ["too many tags", { ...validEnrichment, tags: ["a", "b", "c", "d"] }],
  ])("throws when there aren't exactly 3 tags (%s)", (_label: string, obj: unknown) => {
    expect(() => validateEnrichment(obj)).toThrow(/3 tags/i);
  });

  it.each([
    ["empty string tag", { ...validEnrichment, tags: ["a", "", "c"] }],
    ["whitespace tag", { ...validEnrichment, tags: ["a", "  ", "c"] }],
    ["non-string tag", { ...validEnrichment, tags: ["a", 2, "c"] }],
  ])("throws on a bad tag element (%s)", (_label: string, obj: unknown) => {
    expect(() => validateEnrichment(obj)).toThrow(/tags/i);
  });

  it.each([
    ["riskChecklist not an array", { ...validEnrichment, riskChecklist: {} }],
    ["empty riskChecklist", { ...validEnrichment, riskChecklist: [] }],
  ])("throws on an invalid riskChecklist container (%s)", (_label: string, obj: unknown) => {
    expect(() => validateEnrichment(obj)).toThrow(/riskChecklist/i);
  });

  it.each([
    ["null item", { ...validEnrichment, riskChecklist: [null] }],
    ["primitive item", { ...validEnrichment, riskChecklist: ["just a string"] }],
    ["missing risk", { ...validEnrichment, riskChecklist: [{ severity: "low" }] }],
    ["empty risk", { ...validEnrichment, riskChecklist: [{ risk: "", severity: "low" }] }],
    ["missing severity", { ...validEnrichment, riskChecklist: [{ risk: "x" }] }],
    ["invalid severity", { ...validEnrichment, riskChecklist: [{ risk: "x", severity: "critical" }] }],
    ["non-string severity", { ...validEnrichment, riskChecklist: [{ risk: "x", severity: 1 }] }],
  ])("throws on a bad risk item (%s)", (_label: string, obj: unknown) => {
    expect(() => validateEnrichment(obj)).toThrow();
  });

  it("accepts all three severities", () => {
    const obj = {
      ...validEnrichment,
      riskChecklist: [
        { risk: "a", severity: "low" },
        { risk: "b", severity: "medium" },
        { risk: "c", severity: "high" },
      ],
    };
    expect(validateEnrichment(obj).riskChecklist).toHaveLength(3);
  });
});

describe("parseTags", () => {
  it.each([null, undefined, ""])("returns [] for empty input: %p", (raw: string | null | undefined) => {
    expect(parseTags(raw)).toEqual([]);
  });

  it("parses a valid JSON string array", () => {
    expect(parseTags(JSON.stringify(["web", "internal"]))).toEqual([
      "web",
      "internal",
    ]);
  });

  it("filters out non-string elements", () => {
    expect(parseTags(JSON.stringify(["web", 2, null, "ok"]))).toEqual([
      "web",
      "ok",
    ]);
  });

  it.each([
    ["non-array JSON object", JSON.stringify({ a: 1 })],
    ["JSON number", "42"],
    ["malformed JSON", "{not json"],
  ])("returns [] for %s", (_label: string, raw: string) => {
    expect(parseTags(raw)).toEqual([]);
  });
});

describe("parseRiskChecklist", () => {
  it.each([null, undefined, ""])("returns [] for empty input: %p", (raw: string | null | undefined) => {
    expect(parseRiskChecklist(raw)).toEqual([]);
  });

  it("parses a valid risk checklist", () => {
    const raw = JSON.stringify(validEnrichment.riskChecklist);
    expect(parseRiskChecklist(raw)).toEqual(validEnrichment.riskChecklist);
  });

  it("drops items with an invalid severity or missing risk", () => {
    const raw = JSON.stringify([
      { risk: "keep", severity: "low" },
      { risk: "drop-severity", severity: "critical" },
      { severity: "high" },
      { risk: "keep2", severity: "high" },
      "not an object",
      null,
    ]);
    expect(parseRiskChecklist(raw)).toEqual([
      { risk: "keep", severity: "low" },
      { risk: "keep2", severity: "high" },
    ]);
  });

  it.each([
    ["non-array JSON", JSON.stringify({ risk: "x" })],
    ["malformed JSON", "[oops"],
  ])("returns [] for %s", (_label: string, raw: string) => {
    expect(parseRiskChecklist(raw)).toEqual([]);
  });
});

describe("countByStatus", () => {
  it("returns all zeros for no intakes", () => {
    expect(countByStatus([])).toEqual({
      pending: 0,
      done: 0,
      failed: 0,
      total: 0,
    });
  });

  it("tallies known statuses", () => {
    expect(
      countByStatus([
        { enrichmentStatus: "done" },
        { enrichmentStatus: "done" },
        { enrichmentStatus: "pending" },
        { enrichmentStatus: "failed" },
      ])
    ).toEqual({ pending: 1, done: 2, failed: 1, total: 4 });
  });

  it("counts unknown statuses toward total only", () => {
    const counts = countByStatus([
      { enrichmentStatus: "done" },
      { enrichmentStatus: "weird" },
    ]);
    expect(counts).toEqual({ pending: 0, done: 1, failed: 0, total: 2 });
    expect(counts.pending + counts.done + counts.failed).toBeLessThan(
      counts.total
    );
  });
});

describe("countByTag", () => {
  it("returns [] for no intakes", () => {
    expect(countByTag([])).toEqual([]);
  });

  it("aggregates tags across intakes, sorted by count desc then name asc", () => {
    expect(
      countByTag([
        { tags: JSON.stringify(["web", "urgent"]) },
        { tags: JSON.stringify(["web", "internal"]) },
        { tags: JSON.stringify(["web"]) },
      ])
    ).toEqual([
      { tag: "web", count: 3 },
      { tag: "internal", count: 1 },
      { tag: "urgent", count: 1 },
    ]);
  });

  it("counts a tag once per intake even if it repeats within that intake", () => {
    expect(
      countByTag([{ tags: JSON.stringify(["web", "web", "web"]) }])
    ).toEqual([{ tag: "web", count: 1 }]);
  });

  it("ignores null and malformed tag JSON", () => {
    expect(
      countByTag([
        { tags: null },
        { tags: "{broken" },
        { tags: JSON.stringify(["real"]) },
      ])
    ).toEqual([{ tag: "real", count: 1 }]);
  });
});
