"use client";

import { useState } from "react";

import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  LoaderCircle,
  MessagesSquare,
  Play,
  Radio,
  Shuffle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSeedDemoCrowd } from "~/hooks/api/crowd";
import { useScoreboard, useBalls, useMatchStream } from "~/hooks/api/matches";
import {
  DEFAULT_SIMULATE_FORM,
  SIMULATE_WICKET_TYPES,
  buildSimulateRequest,
  type SimulateDeliveryType,
  type SimulateRequest,
} from "../lib/simulate-input";

const DELIVERY_LABELS: Record<SimulateDeliveryType, string> = {
  random: "Random",
  legal: "Legal ball",
  wide: "Wide",
  no_ball: "No ball",
  bye: "Bye",
  leg_bye: "Leg bye",
};
const WICKET_LABELS: Record<string, string> = Object.fromEntries(
  SIMULATE_WICKET_TYPES.map((type) => [type, type.charAt(0).toUpperCase() + type.slice(1)]),
);

const controlClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs focus-visible:border-foreground/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 disabled:opacity-50";

const quickActions: {
  id: string;
  label: string;
  hint: string;
  input: SimulateRequest;
  tone: "primary" | "boundary" | "wicket" | "neutral";
}[] = [
  { id: "random", label: "Random ball", hint: "Server picks", input: {}, tone: "primary" },
  { id: "dot", label: "Dot ball", hint: "0 runs", input: { runs: 0 }, tone: "neutral" },
  { id: "one", label: "1 run", hint: "Single", input: { runs: 1 }, tone: "neutral" },
  { id: "four", label: "4 runs", hint: "Boundary", input: { runs: 4 }, tone: "boundary" },
  { id: "six", label: "6 runs", hint: "Six", input: { runs: 6 }, tone: "boundary" },
  {
    id: "wicket",
    label: "Wicket",
    hint: "Bowled",
    input: { isWicket: true, wicketType: "bowled" },
    tone: "wicket",
  },
  {
    id: "wide",
    label: "Wide",
    hint: "1 extra",
    input: { deliveryType: "wide", extraRuns: 1 },
    tone: "neutral",
  },
  {
    id: "no-ball",
    label: "No ball",
    hint: "1 extra",
    input: { deliveryType: "no_ball", extraRuns: 1 },
    tone: "neutral",
  },
];

const toneClass: Record<(typeof quickActions)[number]["tone"], string> = {
  primary:
    "border-primary bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-primary",
  boundary:
    "border-emerald-500/30 bg-emerald-500/5 text-emerald-800 hover:bg-emerald-500/10 dark:text-emerald-300",
  wicket:
    "border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10",
  neutral: "border-input bg-background text-foreground hover:bg-muted/60",
};

export function SimulatePanel({
  onSimulate,
  pending,
  result,
  error,
}: {
  onSimulate: (input: SimulateRequest) => Promise<void>;
  pending: boolean;
  result: string | null;
  error: string | null;
}) {
  const { scoreboard: board, isLoading, refetch } = useScoreboard("demo");
  const feed = useBalls("demo", board?.cycleStart);
  const online = useMatchStream("demo", board?.cycleStart, feed.ready);
  const score = board?.current;

  const seed = useSeedDemoCrowd();
  const [seedFeedback, setSeedFeedback] = useState<{
    tone: "status" | "error";
    text: string;
  } | null>(null);
  const [running, setRunning] = useState(false);

  const [deliveryType, setDeliveryType] = useState<SimulateDeliveryType>(
    DEFAULT_SIMULATE_FORM.deliveryType,
  );
  const [runs, setRuns] = useState(DEFAULT_SIMULATE_FORM.runs);
  const [extraRuns, setExtraRuns] = useState(DEFAULT_SIMULATE_FORM.extraRuns);
  const [isWicket, setIsWicket] = useState(DEFAULT_SIMULATE_FORM.isWicket);
  const [wicketType, setWicketType] = useState(DEFAULT_SIMULATE_FORM.wicketType);

  const busy = pending || running;
  const disabled = busy || !online;

  const simulate = async (input: SimulateRequest) => {
    if (disabled) return;
    setRunning(true);
    try {
      await onSimulate(input);
      void refetch();
    } finally {
      setRunning(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    await simulate(buildSimulateRequest({ deliveryType, runs, extraRuns, isWicket, wicketType }));
  };

  const seedCrowd = async () => {
    if (seed.isPending) return;
    setSeedFeedback(null);
    try {
      const seeded = await seed.seedDemoCrowd({ matchId: "demo" });
      setSeedFeedback({
        tone: "status",
        text: `Sample crowd data ready: ${seeded.reactions} reactions, ${seeded.messages} chat messages and ${seeded.blockedMessages} blocked message.${seeded.skippedMessages ? ` Skipped ${seeded.skippedMessages} existing messages.` : ""}`,
      });
    } catch (seedError) {
      setSeedFeedback({
        tone: "error",
        text: seedError instanceof Error ? seedError.message : "Could not add sample crowd data.",
      });
    }
  };

  const statusLabel = !online
    ? "Offline"
    : (board?.status ?? (isLoading ? "Loading" : "Unavailable"));
  const statusTone =
    statusLabel === "live"
      ? "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300"
      : statusLabel === "completed"
        ? "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300"
        : "bg-muted text-muted-foreground ring-border";

  return (
    <section
      aria-label="Demo match simulator"
      className="overflow-hidden rounded-2xl border bg-card shadow-sm"
    >
      <div className="flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
            <Radio aria-hidden="true" className="size-4" />
            Demo match
            <span
              className={
                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset " +
                statusTone
              }
            >
              {statusLabel}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight sm:text-xl">
            Live simulator
          </h2>
          <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
            Use a quick button to add a ball in one tap. Open custom delivery for exact outcomes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="min-h-11 rounded-xl border border-input bg-background px-3.5 text-sm font-semibold text-foreground shadow-xs hover:bg-muted/60"
            disabled={seed.isPending}
            onClick={() => void seedCrowd()}
            type="button"
            variant="outline"
          >
            {seed.isPending ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <MessagesSquare aria-hidden="true" className="size-4" />
            )}
            {seed.isPending ? "Adding crowd data…" : "Add sample crowd"}
          </Button>
          <Link
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-input bg-background px-3.5 text-sm font-semibold shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/matches/demo"
          >
            View match
            <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 border-b bg-muted/30 sm:grid-cols-4">
        {[
          { label: "Score", value: score ? `${score.totalRuns}/${score.totalWickets}` : "—" },
          { label: "Batting", value: score?.battingTeam ?? "—" },
          { label: "Overs", value: score?.overs ?? "—" },
          { label: "Run rate", value: score ? score.runRate.toFixed(2) : "—" },
        ].map((item, index) => (
          <div
            className={
              "px-5 py-3 " +
              (index % 2 === 1 ? "border-l " : "") +
              (index < 2 ? "border-b sm:border-b-0 " : "") +
              (index === 2 ? "sm:border-l " : "") +
              (index > 0 && index !== 2 ? "sm:border-l " : "")
            }
            key={item.label}
          >
            <p className="text-[11px] font-medium text-muted-foreground">{item.label}</p>
            <p className="mt-0.5 truncate text-base font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold tracking-tight">Quick ball</h3>
            <span className="text-xs text-muted-foreground">One click adds one delivery</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {quickActions.map((action) => (
              <button
                aria-label={`Simulate ${action.label.toLowerCase()}`}
                className={
                  "flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 " +
                  toneClass[action.tone]
                }
                disabled={disabled}
                key={action.id}
                onClick={() => void simulate(action.input)}
                type="button"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{action.label}</span>
                  <span className="block truncate text-[11px] opacity-75">{action.hint}</span>
                </span>
                {action.tone === "primary" && (
                  <Shuffle aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>

        <details className="group rounded-xl border bg-background/60">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <span>Custom delivery</span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </summary>
          <form
            className="grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
            onSubmit={submit}
          >
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="simulate-delivery">
                Delivery
              </Label>
              <Select
                items={DELIVERY_LABELS}
                value={deliveryType}
                onValueChange={(value) => setDeliveryType(value as SimulateDeliveryType)}
              >
                <SelectTrigger className={controlClass} id="simulate-delivery" size="default">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(DELIVERY_LABELS) as SimulateDeliveryType[]).map((type) => (
                    <SelectItem key={type} value={type}>
                      {DELIVERY_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="simulate-runs">
                {deliveryType === "wide"
                  ? "Runs beyond the wide"
                  : deliveryType === "no_ball"
                    ? "Runs off bat"
                    : "Runs"}
              </Label>
              <Input
                className={controlClass}
                id="simulate-runs"
                max={36}
                min={0}
                onChange={(event) => setRuns(event.target.value)}
                placeholder="0"
                step={1}
                type="number"
                value={runs}
                disabled={deliveryType === "random"}
              />
            </div>
            {(deliveryType === "wide" || deliveryType === "no_ball") && (
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium" htmlFor="simulate-extra-runs">
                  Extra runs
                </Label>
                <Input
                  className={controlClass}
                  id="simulate-extra-runs"
                  max={36}
                  min={1}
                  onChange={(event) => setExtraRuns(event.target.value)}
                  placeholder="1"
                  step={1}
                  type="number"
                  value={extraRuns}
                />
              </div>
            )}
            <Label
              className="flex min-h-10 items-center gap-2 text-sm font-medium"
              htmlFor="simulate-wicket"
            >
              <Checkbox
                checked={isWicket}
                id="simulate-wicket"
                onCheckedChange={(checked) => setIsWicket(Boolean(checked))}
              />
              Wicket
            </Label>
            {isWicket && (
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium" htmlFor="simulate-wicket-type">
                  Wicket type
                </Label>
                <Select
                  items={WICKET_LABELS}
                  value={wicketType}
                  onValueChange={(value) => setWicketType(value ?? "bowled")}
                >
                  <SelectTrigger
                    className={controlClass}
                    id="simulate-wicket-type"
                    size="default"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SIMULATE_WICKET_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {WICKET_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <Button
              className="min-h-10 rounded-lg px-4 text-sm font-semibold sm:col-start-2 lg:col-start-auto"
              disabled={disabled}
              type="submit"
            >
              {busy ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Play aria-hidden="true" className="size-4" />
              )}
              {busy ? "Simulating…" : "Simulate custom ball"}
            </Button>
          </form>
        </details>

        <p
          aria-live="polite"
          className={
            "flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm " +
            (error
              ? "border border-destructive/20 bg-destructive/5 text-destructive"
              : "bg-muted/50 text-muted-foreground")
          }
          role={error ? "alert" : "status"}
        >
          {busy && <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
          {busy
            ? "Recording delivery…"
            : !online
              ? "Network offline. Reconnect to record deliveries."
              : error ||
                result ||
                "Ready. Pick a quick ball above or open custom delivery."}
        </p>

        {seedFeedback && (
          <p
            className={
              "rounded-xl px-3.5 py-2.5 text-xs sm:text-sm " +
              (seedFeedback.tone === "error"
                ? "border border-destructive/20 bg-destructive/5 text-destructive"
                : "border border-sky-500/20 bg-sky-500/5 text-sky-800 dark:text-sky-200")
            }
            role={seedFeedback.tone === "error" ? "alert" : "status"}
          >
            {seedFeedback.text}
          </p>
        )}
      </div>
    </section>
  );
}
