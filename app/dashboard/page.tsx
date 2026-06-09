import Link from "next/link";

import { prisma } from "@/lib/db";
import { countByStatus, countByTag } from "@/lib/enrichment";
import { EmptyState } from "@/lib/ui-states";

// Aggregates live SQLite state — never statically cached.
export const dynamic = "force-dynamic";

const STATUS_CARDS: {
  key: "total" | "done" | "pending" | "failed";
  label: string;
  color: string;
}[] = [
  { key: "total", label: "Total intakes", color: "#111827" },
  { key: "done", label: "Enriched", color: "#15803d" },
  { key: "pending", label: "Pending", color: "#b45309" },
  { key: "failed", label: "Failed", color: "#b91c1c" },
];

export default async function DashboardPage() {
  const intakes = await prisma.intake.findMany({
    select: { enrichmentStatus: true, tags: true },
  });

  const status = countByStatus(intakes);
  const tags = countByTag(intakes);
  const maxTagCount = tags.reduce((max, t) => Math.max(max, t.count), 0);

  return (
    <div className="stack">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <h1 style={{ margin: 0 }}>Dashboard</h1>
        <Link href="/intakes" className="btn btn--secondary">
          View intakes
        </Link>
      </div>

      {status.total === 0 ? (
        <EmptyState
          message="No intakes yet — nothing to summarize."
          action={
            <Link href="/intakes/new" className="btn">
              New intake
            </Link>
          }
        />
      ) : (
        <>
          {/* ---- Counts by status ---- */}
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 12,
            }}
          >
            {STATUS_CARDS.map((card) => (
              <div key={card.key} className="card">
                <div
                  style={{
                    fontSize: "2rem",
                    fontWeight: 700,
                    color: card.color,
                    lineHeight: 1.1,
                  }}
                >
                  {status[card.key]}
                </div>
                <div className="muted" style={{ marginTop: 4 }}>
                  {card.label}
                </div>
              </div>
            ))}
          </section>

          {/* ---- Counts by tag ---- */}
          <section className="card stack">
            <h2 style={{ margin: 0 }}>Counts by tag</h2>
            {tags.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No tags yet. Tags appear once intakes are enriched.
              </p>
            ) : (
              <ul
                className="stack"
                style={{ listStyle: "none", margin: 0, padding: 0 }}
              >
                {tags.map(({ tag, count }) => (
                  <li
                    key={tag}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <span style={{ minWidth: 0, flex: "0 0 30%" }}>
                      <span className="tag">{tag}</span>
                    </span>
                    <span
                      aria-hidden
                      style={{
                        flex: 1,
                        height: 10,
                        borderRadius: 5,
                        background: "#e5e7eb",
                        overflow: "hidden",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          height: "100%",
                          width: `${maxTagCount ? (count / maxTagCount) * 100 : 0}%`,
                          background: "#2563eb",
                        }}
                      />
                    </span>
                    <span
                      style={{
                        flex: "0 0 auto",
                        fontWeight: 700,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
