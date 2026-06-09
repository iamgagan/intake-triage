import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/db";
import { parseRiskChecklist, parseTags } from "@/lib/enrichment";

import { EnrichTrigger } from "./EnrichTrigger";

// Read fresh DB state on every request so SQLite reads aren't cached.
export const dynamic = "force-dynamic";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function IntakeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const intake = await prisma.intake.findUnique({ where: { id } });
  if (!intake) {
    notFound();
  }

  const tags = parseTags(intake.tags);
  const riskChecklist = parseRiskChecklist(intake.riskChecklist);

  return (
    <div className="stack">
      <div>
        <Link href="/intakes" className="muted">
          ← Back to intakes
        </Link>
      </div>

      <h1>{intake.title}</h1>

      {/* ---- Core intake fields (never AI; never blocked by enrichment) ---- */}
      <section className="card stack">
        <h2>Request details</h2>
        <div>
          <strong>Description</strong>
          <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>
            {intake.description}
          </p>
        </div>
        <div>
          <strong>Budget range</strong>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {intake.budgetRange}
          </p>
        </div>
        <div>
          <strong>Timeline</strong>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {intake.timeline}
          </p>
        </div>
        <div>
          <strong>Industry</strong>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {intake.industry}
          </p>
        </div>
        <div>
          <strong>Submitted</strong>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {formatDate(intake.createdAt)}
          </p>
        </div>
      </section>

      {/* ---- AI enrichment section (mechanism B: trigger-on-read) ---- */}
      <section className="card stack">
        <h2>AI insights</h2>

        {intake.enrichmentStatus === "done" ? (
          <div className="stack">
            <div>
              <strong>Summary</strong>
              <p style={{ margin: "4px 0 0" }}>
                {intake.summary ?? "No summary available."}
              </p>
            </div>

            <div>
              <strong>Tags</strong>
              <div style={{ marginTop: "6px" }}>
                {tags.length > 0 ? (
                  tags.map((tag) => (
                    <span key={tag} className="tag">
                      {tag}
                    </span>
                  ))
                ) : (
                  <span className="muted">No tags.</span>
                )}
              </div>
            </div>

            <div>
              <strong>Risk checklist</strong>
              {riskChecklist.length > 0 ? (
                <ul
                  className="stack"
                  style={{ listStyle: "none", padding: 0, marginTop: "8px" }}
                >
                  {riskChecklist.map((item, index) => (
                    <li
                      key={`${item.risk}-${index}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      <span className={`severity severity--${item.severity}`}>
                        {item.severity}
                      </span>
                      <span>{item.risk}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted" style={{ marginTop: "8px" }}>
                  No risks identified.
                </p>
              )}
            </div>
          </div>
        ) : (
          // pending -> auto-runs enrichment; failed -> error + retry.
          <EnrichTrigger
            id={intake.id}
            mode={intake.enrichmentStatus === "failed" ? "failed" : "pending"}
          />
        )}
      </section>
    </div>
  );
}
