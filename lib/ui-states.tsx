import type { ReactNode } from "react";

/**
 * Reusable presentational UX-state components. Plain CSS classes only
 * (defined in app/globals.css). No external UI library.
 */

export function LoadingState({ message = "Loading…" }: { message?: string }) {
  return (
    <div className="ui-state ui-state--loading" role="status" aria-live="polite">
      <span className="ui-state__spinner" aria-hidden="true" />
      <p className="ui-state__message">{message}</p>
    </div>
  );
}

export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="ui-state ui-state--empty">
      <p className="ui-state__message">{message}</p>
      {action ? <div className="ui-state__action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: ReactNode;
}) {
  return (
    <div className="ui-state ui-state--error" role="alert">
      <p className="ui-state__message">{message}</p>
      {retry ? <div className="ui-state__action">{retry}</div> : null}
    </div>
  );
}
