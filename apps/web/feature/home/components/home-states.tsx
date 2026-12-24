import { CloudOff, Inbox, RefreshCw } from "lucide-react";

export function HomeSkeleton() {
  return (
    <div aria-label="Loading matches" className="flex flex-col gap-6 sm:gap-8" role="status">
      <span className="sr-only">Loading matches…</span>

      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-36 animate-pulse rounded-lg bg-muted sm:w-44" />
        <div className="h-8 w-28 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2].map((item) => (
          <div
            className="h-32 w-[min(82vw,330px)] shrink-0 animate-pulse rounded-2xl bg-muted sm:w-[312px]"
            key={item}
          />
        ))}
      </div>

      <div className="h-80 animate-pulse rounded-3xl bg-muted sm:h-96" />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
        {[0, 1, 2, 3].map((item) => (
          <div className="h-24 animate-pulse rounded-2xl bg-muted" key={item} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-32 animate-pulse rounded-lg bg-muted" />
          {[0, 1, 2].map((item) => (
            <div className="h-20 animate-pulse rounded-2xl bg-muted" key={item} />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-muted" />
          {[0, 1, 2, 3].map((item) => (
            <div className="h-12 animate-pulse rounded-2xl bg-muted" key={item} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function HomeErrorState({ onRetry, retrying }: { onRetry: () => void; retrying?: boolean }) {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-10">
      <span
        aria-hidden="true"
        className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"
      >
        <CloudOff className="size-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold tracking-tight text-foreground">
        Could not load matches
      </h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
        The live service is not answering right now. Check your connection and try again.
      </p>
      <button
        className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={retrying}
        onClick={onRetry}
        type="button"
      >
        <RefreshCw aria-hidden="true" className={`size-4 ${retrying ? "animate-spin" : ""}`} />
        Try again
      </button>
    </div>
  );
}

export function HomeEmptyState({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center sm:py-16">
      <span
        aria-hidden="true"
        className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"
      >
        <Inbox className="size-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold tracking-tight text-foreground">
        No matches on the schedule yet
      </h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
        The next live match will appear here as soon as it starts. Check back soon.
      </p>
      <button
        className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
        onClick={onRefresh}
        type="button"
      >
        <RefreshCw aria-hidden="true" className="size-4" />
        Refresh
      </button>
    </div>
  );
}
