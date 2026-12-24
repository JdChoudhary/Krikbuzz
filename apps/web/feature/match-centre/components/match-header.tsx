import { AccountMenu } from "~/feature/home/components/account-menu";
import Link from "next/link";

import { SoundToggle } from "./match-sounds";

export function MatchHeader({
  title,
  status,
}: {
  title: string;
  status?: "live" | "upcoming" | "completed";
}) {
  const live = status === "live";
  const statusText = !status
    ? "Match"
    : status === "live"
      ? "Live"
      : status === "completed"
        ? "Completed"
        : "Upcoming";
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 lg:px-8">
        <Link
          className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
          aria-label="Krikbuzz home"
          href="/"
        >
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-lg bg-foreground text-background"
          >
            <svg
              aria-hidden="true"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect height="16" rx="2.5" width="12" x="3" y="4" />
              <path d="M7 9h4M7 13h4M7 17h2" />
              <path d="m16.5 11 2 2 3-4" />
            </svg>
          </span>
          <span className="hidden text-base font-semibold tracking-tight text-foreground sm:inline">
            Krikbuzz
          </span>
        </Link>

        <p className="min-w-0 flex-1 truncate px-1 text-center text-sm font-semibold text-foreground sm:text-base">
          {title}
        </p>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
              live
                ? "bg-red-500/10 text-red-600 ring-red-500/20 dark:text-red-400"
                : "bg-muted text-muted-foreground ring-border"
            }`}
          >
            {live && (
              <span aria-hidden="true" className="relative flex size-1.5">
                <span className="absolute inline-flex size-full rounded-full bg-red-500 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-1.5 rounded-full bg-red-500" />
              </span>
            )}
            {statusText}
          </span>
          <SoundToggle />
          <div className="hidden sm:block">
            <AccountMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
