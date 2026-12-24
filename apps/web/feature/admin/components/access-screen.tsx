import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";

export function AdminLoading() {
  return (
    <main className="min-h-svh bg-background" id="main-content">
      <div
        aria-busy="true"
        aria-label="Loading admin dashboard"
        className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-10 sm:px-6 lg:px-8"
        role="status"
      >
        <div className="h-9 w-52 animate-pulse rounded-xl bg-muted" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    </main>
  );
}

export function AdminAccessScreen({
  signedIn,
  nonAdminEmail,
}: {
  signedIn: boolean;
  nonAdminEmail?: string;
}) {
  return (
    <main
      className="flex min-h-svh items-center justify-center bg-muted/40 px-4 py-10"
      id="main-content"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <span
          aria-hidden="true"
          className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-950 text-lime-300"
        >
          <ShieldAlert className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">
          {signedIn ? "Admin access required" : "Sign in as an admin"}
        </h1>
        <p className="mt-2 break-words text-sm leading-relaxed text-muted-foreground">
          {signedIn ? (
            <>
              This account{nonAdminEmail ? ` (${nonAdminEmail})` : ""} does not have the admin role.
              Sign in with an admin account to manage users and simulate balls.
            </>
          ) : (
            "Use your Krikbuzz admin account to manage users and run the demo match."
          )}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:justify-center">
          {signedIn ? (
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/login?redirect=/admin"
            >
              Sign in with another account
            </Link>
          ) : (
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/login?redirect=/admin"
            >
              Sign in
            </Link>
          )}
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}

export function ImpersonationNotice({
  name,
  onStop,
  pending,
  error,
}: {
  name: string;
  onStop: () => void;
  pending: boolean;
  error: string | null;
}) {
  return (
    <main
      className="flex min-h-svh items-center justify-center bg-background px-4 py-10"
      id="main-content"
    >
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm">
        <span
          aria-hidden="true"
          className="mx-auto grid size-11 place-items-center rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400"
        >
          <ShieldCheck className="size-5" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Impersonating {name}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          You are now browsing as this fan. Stop impersonating to return to the admin dashboard.
        </p>
        {error && (
          <p
            className="mt-3 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-2 sm:justify-center">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            disabled={pending}
            onClick={onStop}
            type="button"
          >
            {pending ? "Stopping…" : "Stop impersonating"}
          </button>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/matches/demo"
          >
            Open match centre
          </Link>
        </div>
      </div>
    </main>
  );
}
