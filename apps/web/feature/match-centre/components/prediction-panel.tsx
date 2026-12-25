import { Check, Lock, LockKeyhole } from "lucide-react";
import { PREDICTION_BUCKETS, type PredictionBucket } from "../lib/types";

function OverBadge({ over }: { over: number }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-lg bg-primary px-2 py-1 text-[11px] font-bold tabular-nums text-primary-foreground">
      Over {over + 1}
    </span>
  );
}

function StatePill({
  tone,
  label,
}: {
  tone: "open" | "locked" | "saved" | "scored";
  label: string;
}) {
  const styles = {
    open: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
    locked: "bg-muted text-muted-foreground ring-border",
    saved: "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-400",
    scored: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400",
  } as const;
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${styles[tone]}`}
    >
      {label}
    </span>
  );
}

export function PredictionPanel({
  context,
  nextOver,
  hasEligibleOver,
  matchStatus,
  savedForNextOver,

  selected,
  onSelect,
  onSubmit,
  pending,
  error,
}: {
  context?: string;
  nextOver: number;
  hasEligibleOver: boolean;
  matchStatus: "upcoming" | "live" | "completed";
  savedForNextOver: { bucket: PredictionBucket; over: number } | null;

  selected: PredictionBucket | null;
  onSelect: (bucket: PredictionBucket) => void;
  onSubmit: (event: React.FormEvent) => void;
  pending: boolean;
  error: string | null;
}) {
  const predictionsOpen = matchStatus === "live" && hasEligibleOver;
  const state: "open" | "locked" | "saved" = !predictionsOpen
    ? "locked"
    : savedForNextOver
      ? "saved"
      : "open";

  const lockedMessage =
    matchStatus === "upcoming"
      ? "Predictions open when the match starts."
      : matchStatus === "completed"
        ? "The match is complete. Predictions are closed."
        : "No overs left to predict in this innings.";

  return (
    <section
      aria-labelledby="prediction-heading"
      className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-tight" id="prediction-heading">
            Predict next over
          </h2>
          {context && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{context}</p>
          )}
        </div>
        {state === "open" && <StatePill label="Open" tone="open" />}
        {state === "saved" && <StatePill label="Saved" tone="saved" />}
        {state === "locked" && <StatePill label="Locked" tone="locked" />}
      </div>

      {predictionsOpen ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <OverBadge over={nextOver} />
            <p className="text-xs text-muted-foreground">
              Next eligible over · call the runs it will score
            </p>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            10 points for an exact call, 3 for an adjacent bucket.
          </p>
        </>
      ) : (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
          {lockedMessage}
        </p>
      )}

      {state === "saved" && savedForNextOver ? (
        <div className="mt-4 rounded-xl border border-sky-500/25 bg-sky-500/5 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-sky-700 dark:text-sky-400">
            <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
            Prediction locked in
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            You called{" "}
            <span className="font-semibold text-foreground">{savedForNextOver.bucket} runs</span>{" "}
            for over {savedForNextOver.over + 1}. It scores as soon as the over ends.
          </p>
          <div aria-label="Runs bucket" className="mt-3 grid grid-cols-3 gap-2" role="radiogroup">
            {PREDICTION_BUCKETS.map((bucket) => {
              const active = savedForNextOver.bucket === bucket.value;
              return (
                <label
                  key={bucket.value}
                  className={
                    active
                      ? "flex min-h-11 items-center justify-center gap-1 rounded-xl border border-sky-500 bg-sky-500/10 text-xs font-semibold text-sky-700 dark:text-sky-400"
                      : "flex min-h-11 items-center justify-center rounded-xl border text-xs font-semibold text-muted-foreground"
                  }
                >
                  <input
                    type="radio"
                    name="savedBucket"
                    value={bucket.value}
                    className="sr-only"
                    checked={active}
                    disabled
                  />
                  {active && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                  {bucket.label}
                </label>
              );
            })}
          </div>
        </div>
      ) : state === "open" ? (
        <form className="mt-4" onSubmit={onSubmit}>
          <div aria-label="Runs bucket" className="grid grid-cols-3 gap-2" role="radiogroup">
            {PREDICTION_BUCKETS.map((bucket) => {
              const active = selected === bucket.value;
              return (
                <label key={bucket.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="bucket"
                    value={bucket.value}
                    className="peer sr-only"
                    aria-label={bucket.label + " for over " + (nextOver + 1)}
                    checked={active}
                    disabled={pending}
                    onChange={() => onSelect(bucket.value)}
                  />
                  <span className="flex min-h-11 items-center justify-center rounded-xl border border-input px-2 text-sm font-semibold transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:cursor-wait">
                    {bucket.label}
                  </span>
                </label>
              );
            })}
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}

          <button
            className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[opacity,transform] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!selected || pending}
            type="submit"
          >
            {pending ? "Saving…" : `Lock prediction for over ${nextOver + 1}`}
          </button>
        </form>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed px-3.5 py-3 text-xs text-muted-foreground">
          Picks close at the first delivery, including a wide or no-ball.
        </p>
      )}
    </section>
  );
}
