"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { ErrorState, LoadingState } from "@/lib/ui-states";

type Mode = "pending" | "failed";

/**
 * Client trigger for mechanism B (trigger-on-read).
 *
 * Rendered by the detail page only when the intake is NOT "done".
 *   - mode "pending": auto-POSTs the enrich route once on first load,
 *     then refreshes the page so the server component re-reads the row.
 *   - mode "failed": shows a clear, user-visible error with a Retry
 *     button that re-POSTs the same route (failed !== done, so the
 *     handler re-runs enrichment).
 *
 * The enrich route is server-side; the OpenAI key never reaches here.
 */
export function EnrichTrigger({ id, mode }: { id: string; mode: Mode }) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "running" | "error">(
    mode === "failed" ? "idle" : "running"
  );
  const [message, setMessage] = useState<string>("");

  // Guard against React 18 StrictMode double-invocation in dev and
  // against repeated fires across re-renders.
  const startedRef = useRef(false);

  async function runEnrichment() {
    setStatus("running");
    try {
      const res = await fetch(`/api/intakes/${id}/enrich`, { method: "POST" });
      if (!res.ok) {
        let detail = "Couldn't generate AI insights.";
        try {
          const body = (await res.json()) as { error?: string };
          if (body?.error) detail = body.error;
        } catch {
          // Non-JSON error body — keep the default message.
        }
        setMessage(detail);
        setStatus("error");
        return;
      }
      // Success: let the server component re-read and render the result.
      router.refresh();
    } catch {
      setMessage("Couldn't reach the enrichment service. Check your network.");
      setStatus("error");
    }
  }

  useEffect(() => {
    // Auto-run only for pending intakes, exactly once.
    if (mode !== "pending") return;
    if (startedRef.current) return;
    startedRef.current = true;
    void runEnrichment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, id]);

  if (status === "running") {
    return <LoadingState message="Generating AI insights…" />;
  }

  if (status === "error" || mode === "failed") {
    return (
      <ErrorState
        message={message || "Couldn't generate AI insights."}
        retry={
          <button
            type="button"
            className="btn"
            onClick={() => void runEnrichment()}
          >
            Retry
          </button>
        }
      />
    );
  }

  // mode === "failed" with status idle is handled above; this is a
  // defensive fallback that should not normally render.
  return <LoadingState message="Generating AI insights…" />;
}
