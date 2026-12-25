"use client";

import { Database, LoaderCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAdminSyncStatus, useSyncCricLive, useSyncCricsheet } from "~/hooks/api/stats";

function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "Never";
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DataSyncPanel() {
  const status = useAdminSyncStatus(true);
  const cricsheet = useSyncCricsheet();
  const criclive = useSyncCricLive();
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const quota = status.data?.cricliveQuota;
  const pct = quota && quota.limit > 0 ? Math.min(100, (quota.used / quota.limit) * 100) : 0;

  async function runCricsheet() {
    setFeedback(null);
    try {
      const res = await cricsheet.mutateAsync({});
      setFeedback({
        tone: "ok",
        text: `Cricsheet synced: ${res.matchesParsed} matches, ${res.seriesUpserted} series, ${res.playersUpserted} players.`,
      });
    } catch (e) {
      setFeedback({
        tone: "error",
        text: e instanceof Error ? e.message : "Cricsheet sync failed.",
      });
    }
  }

  async function runCricLive(mode: "schedule" | "live") {
    setFeedback(null);
    try {
      const res = await criclive.mutateAsync({ mode });
      setFeedback({
        tone: "ok",
        text: `CricLive ${mode} synced: ${res.savedCount}/${res.fixturesFound} saved. Quota ${res.quota.used}/${res.quota.limit}.`,
      });
    } catch (e) {
      setFeedback({
        tone: "error",
        text: e instanceof Error ? e.message : "CricLive sync failed.",
      });
    }
  }

  return (
    <section
      aria-labelledby="data-sync-heading"
      className="scroll-mt-28 rounded-2xl border bg-card p-5 shadow-sm sm:p-6"
      id="data-sync"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Database aria-hidden className="size-3.5" />
            Admin only · Data pipelines
          </p>
          <h2 id="data-sync-heading" className="mt-1.5 text-lg font-semibold tracking-tight">
            Cricsheet &amp; CricLive Sync
          </h2>
          <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
            Manage monthly historical stats imports, live series/match sync jobs, and the persistent
            100 calls/day CricLive API quota.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={cricsheet.isPending}
            onClick={() => void runCricsheet()}
            className="min-h-10 rounded-xl text-xs font-semibold"
          >
            {cricsheet.isPending ? (
              <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw aria-hidden className="size-3.5" />
            )}
            Sync Cricsheet
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={criclive.isPending}
            onClick={() => void runCricLive("schedule")}
            className="min-h-10 rounded-xl text-xs font-semibold"
          >
            Sync Schedule
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={criclive.isPending}
            onClick={() => void runCricLive("live")}
            className="min-h-10 rounded-xl text-xs font-semibold"
          >
            Sync Live
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-background/60 p-4">
          <p className="text-xs font-semibold">CricLive Daily Quota ({quota?.quotaDate ?? "UTC"})</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-xl font-bold tabular-nums">
              {quota?.used ?? 0}
              <span className="text-xs font-medium text-muted-foreground">
                {" "}
                / {quota?.limit ?? 100} calls
              </span>
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {quota?.remaining ?? 100} left
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full transition-all ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-primary"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {quota?.lastCallAt && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Last call: {quota.lastEndpoint} ({quota.lastStatus ?? "—"}) ·{" "}
              {formatDateTime(quota.lastCallAt)}
            </p>
          )}
        </div>

        <div className="rounded-xl border bg-background/60 p-4">
          <p className="text-xs font-semibold">Scheduled Sync Jobs</p>
          <div className="mt-2 space-y-2">
            {(status.data?.jobs ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No runs recorded yet. Click a sync button above or enable worker roles.
              </p>
            ) : (
              status.data?.jobs.map((job) => (
                <div key={job.id} className="rounded-lg border bg-card px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{job.id}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        job.status === "ok"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : job.status === "error" || job.status === "quota_exhausted"
                            ? "bg-red-500/10 text-red-600 dark:text-red-400"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">
                    Updated: {formatDateTime(job.lastSyncedAt)} · {job.recordsProcessed} records
                    {job.nextSyncAt ? ` · Next: ${formatDateTime(job.nextSyncAt)}` : ""}
                  </p>
                  {job.lastError && (
                    <p className="mt-0.5 truncate text-destructive" title={job.lastError}>
                      {job.lastError}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <p
          role={feedback.tone === "error" ? "alert" : "status"}
          className={`mt-4 rounded-xl px-3.5 py-2.5 text-xs ${
            feedback.tone === "error"
              ? "border border-destructive/20 bg-destructive/5 text-destructive"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
