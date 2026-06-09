import Link from "next/link";
import { prisma } from "@/lib/db";
import { EmptyState } from "@/lib/ui-states";

// SQLite reads must be fresh on every request, not statically cached at build.
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  done: "Done",
  failed: "Failed",
};

const STATUS_STYLE: Record<string, { color: string; background: string }> = {
  pending: { color: "#b45309", background: "#fffbeb" },
  done: { color: "#15803d", background: "#f0fdf4" },
  failed: { color: "#b91c1c", background: "#fef2f2" },
};

function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLE[status] ?? {
    color: "#6b7280",
    background: "#f3f4f6",
  };
  return (
    <span
      style={{
        display: "inline-block",
        padding: "1px 8px",
        borderRadius: 4,
        fontSize: "0.75rem",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.02em",
        ...style,
      }}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function IntakesPage() {
  const intakes = await prisma.intake.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      industry: true,
      budgetRange: true,
      timeline: true,
      enrichmentStatus: true,
      createdAt: true,
    },
  });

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
        <h1 style={{ margin: 0 }}>Intakes</h1>
        <Link href="/intakes/new" className="btn">
          New intake
        </Link>
      </div>

      {intakes.length === 0 ? (
        <EmptyState
          message="No intakes yet. Create your first one to get started."
          action={
            <Link href="/intakes/new" className="btn">
              New intake
            </Link>
          }
        />
      ) : (
        <ul
          className="stack"
          style={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {intakes.map((intake) => (
            <li key={intake.id}>
              <Link
                href={`/intakes/${intake.id}`}
                className="card"
                style={{
                  display: "block",
                  color: "inherit",
                  textDecoration: "none",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <h2 style={{ margin: 0 }}>{intake.title}</h2>
                  <StatusBadge status={intake.enrichmentStatus} />
                </div>
                <div className="muted" style={{ marginTop: 8 }}>
                  {intake.industry} &middot; {intake.budgetRange} &middot;{" "}
                  {intake.timeline}
                </div>
                <div
                  className="muted"
                  style={{ marginTop: 4, fontSize: "0.85rem" }}
                >
                  {formatDate(intake.createdAt)}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
