// Source of truth for the AI enrichment output shape.
// Tags and riskChecklist are persisted in SQLite as JSON strings
// (JSON.stringify on write, JSON.parse on read into these types).

export type RiskItem = {
  risk: string;
  severity: "low" | "medium" | "high";
};

export type Enrichment = {
  summary: string; // 2-3 sentences
  tags: string[]; // exactly 3
  riskChecklist: RiskItem[];
};
