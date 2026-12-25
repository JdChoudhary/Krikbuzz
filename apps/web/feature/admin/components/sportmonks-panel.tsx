"use client";

import { CalendarDays, LoaderCircle, RefreshCw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useSyncSportMonks } from "~/hooks/api/matches";

const DAY_MS = 86_400_000;

function defaultDate(offsetDays: number) {
  return new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

const DEFAULT_FROM = defaultDate(-30);
const DEFAULT_TO = defaultDate(7);

export function SportMonksPanel() {
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(DEFAULT_TO);
  const sync = useSyncSportMonks();
  const [feedback, setFeedback] = useState<{ tone: "status" | "error"; text: string } | null>(null);

  const runSync = async () => {
    if (sync.isPending) return;
    setFeedback(null);
    try {
      const result = await sync.syncSportMonks({ from, to });
      const skipped = result.skipped
        ? ` Skipped ${result.skipped} incomplete fixture${result.skipped === 1 ? "" : "s"}.`
        : "";
      setFeedback({
        tone: "status",
        text: `Found ${result.fixturesFound} fixtures, saved ${result.imported} match records.${skipped}`,
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not sync SportMonks fixtures.",
      });
    }
  };

  return (
    <section
      aria-labelledby="sportmonks-sync-heading"
      className="scroll-mt-28 rounded-2xl border bg-card p-5 shadow-sm sm:p-6"
      id="match-records"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            Match records
          </p>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight" id="sportmonks-sync-heading">
            SportMonks fixtures
          </h2>
          <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
            Import fixtures and innings totals, including completed matches. The demo stays
            separate.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <label className="grid gap-1 text-sm">
              From
              <input
                type="date"
                max={to}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="rounded-lg border bg-background p-2"
              />
            </label>
            <label className="grid gap-1 text-sm">
              Through
              <input
                type="date"
                min={from}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="rounded-lg border bg-background p-2"
              />
            </label>
          </div>
        </div>
        <Button
          className="min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold"
          disabled={sync.isPending || !from || !to || from > to}
          onClick={() => void runSync()}
          type="button"
        >
          {sync.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" className="size-4" />
          )}
          {sync.isPending ? "Syncing fixtures…" : "Sync fixtures"}
        </Button>
      </div>
      <p
        aria-live="polite"
        className={
          "mt-4 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm " +
          (feedback?.tone === "error"
            ? "border border-destructive/20 bg-destructive/5 text-destructive"
            : "bg-muted/50 text-muted-foreground")
        }
        role={feedback?.tone === "error" ? "alert" : "status"}
      >
        {feedback?.text ??
          "Set SPORTMONKS_API_TOKEN on the API server before syncing. Without a token, nothing is imported."}
      </p>
    </section>
  );
}
