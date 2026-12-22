"use client";

import { StatusLink, StatusScreen, statusButtonPrimaryClass } from "@/components/status-screen";

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StatusScreen
      actions={
        <>
          <button className={statusButtonPrimaryClass} onClick={reset} type="button">
            Try again
          </button>
          <StatusLink href="/" variant="secondary">
            Back to home
          </StatusLink>
        </>
      }
      description={
        <>
          We could not load this auth page. Try again, or go back home.
          {error.digest && (
            <span className="mt-2 block font-mono text-xs text-muted-foreground/80">
              Reference: {error.digest}
            </span>
          )}
        </>
      }
      eyebrow="Error"
      title="Something went wrong"
    />
  );
}
