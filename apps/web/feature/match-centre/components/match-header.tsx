import { WicketAlerts } from "./wicket-alerts";
import { PwaInstall } from "@/components/pwa-install";
import { AccountMenu } from "~/feature/home/components/account-menu";
import { Brand } from "~/feature/home/components/brand";

import { SoundToggle } from "./match-sounds";

export function MatchHeader({
  matchId,
  title,
  status,
}: {
  matchId: string;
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
      <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-8">
        <Brand className="max-sm:[&_span]:hidden" />

        <p className="min-w-0 truncate px-1 text-center text-sm font-semibold text-foreground sm:text-base lg:max-w-[10rem] xl:max-w-[14rem] 2xl:max-w-[22rem]">
          {title.split(" — ")[0]}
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
          <WicketAlerts matchId={matchId} ended={status === "completed" && matchId !== "demo"} />
          <SoundToggle />
          <PwaInstall className="hidden xl:inline-flex" />
          <div className="hidden sm:block">
            <AccountMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
