import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { generateEnrichment } from "@/lib/openai";

// Always run dynamically — this route reads and mutates fresh DB state.
export const dynamic = "force-dynamic";

/**
 * Trigger-on-read enrichment (mechanism B).
 *
 * The detail view POSTs here on first load when an intake is still
 * "pending" (or when the user retries a "failed" one). This handler:
 *   - loads the intake (404 if missing),
 *   - is idempotent: if status is already "done", returns it untouched,
 *   - otherwise runs the server-side OpenAI call and writes the result,
 *   - on ANY error marks the row "failed" and returns an error status —
 *     it NEVER deletes or corrupts the intake itself.
 *
 * The original intake fields are never modified; only the AI columns
 * (summary, tags, riskChecklist, enrichmentStatus) are written.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const intake = await prisma.intake.findUnique({ where: { id } });
  if (!intake) {
    return NextResponse.json({ error: "Intake not found." }, { status: 404 });
  }

  // Idempotent: already enriched, nothing to do.
  if (intake.enrichmentStatus === "done") {
    return NextResponse.json({ enrichmentStatus: "done" }, { status: 200 });
  }

  try {
    const enrichment = await generateEnrichment({
      title: intake.title,
      description: intake.description,
      budgetRange: intake.budgetRange,
      timeline: intake.timeline,
      industry: intake.industry,
    });

    await prisma.intake.update({
      where: { id },
      data: {
        summary: enrichment.summary,
        tags: JSON.stringify(enrichment.tags),
        riskChecklist: JSON.stringify(enrichment.riskChecklist),
        enrichmentStatus: "done",
      },
    });

    return NextResponse.json({ enrichmentStatus: "done" }, { status: 200 });
  } catch (error: unknown) {
    // Mark failed but preserve the intake. Self-healing: a later retry
    // re-POSTs here and runs enrichment again.
    await prisma.intake.update({
      where: { id },
      data: { enrichmentStatus: "failed" },
    });

    const message =
      error instanceof Error ? error.message : "Enrichment failed.";

    return NextResponse.json(
      { enrichmentStatus: "failed", error: message },
      { status: 502 }
    );
  }
}
