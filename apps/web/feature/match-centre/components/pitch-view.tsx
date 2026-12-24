import { Shield } from "lucide-react";

import { PITCH_SPOTS, type PitchSpot } from "../lib/field-layout";
import type { BattingRow, BowlingRow, ScorecardData } from "../lib/scorecard";
import type { Scoreboard } from "../lib/types";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function markerFor(role: PitchSpot["role"]): {
  circle: string;
  text: string;
} {
  switch (role) {
    case "striker":
    case "nonStriker":
      return { circle: "fill-foreground stroke-foreground", text: "fill-background" };
    case "bowler":
      return { circle: "fill-sky-500 stroke-sky-500", text: "fill-white" };
    case "keeper":
      return { circle: "fill-card stroke-foreground", text: "fill-foreground" };
    default:
      return { circle: "fill-card stroke-border", text: "fill-muted-foreground" };
  }
}

interface LiveSpot {
  spot: PitchSpot;
  name: string;
  short: string;
  position: string;
  ariaLabel: string;
  highlighted: boolean;
}

export function PitchView({
  scoreboard,
  data,
}: {
  scoreboard: Scoreboard;
  data: ScorecardData;
}) {
  const current = scoreboard.current;
  const striker =
    data.batting.find((batter) => batter.onStrike) ??
    data.batting.find((batter) => batter.status === "batting") ??
    null;
  const nonStriker: BattingRow | null =
    data.batting.find(
      (batter) => batter.status === "batting" && batter.name !== striker?.name,
    ) ?? null;
  const bowler: BowlingRow | null =
    data.bowling.find((row) => row.current) ?? data.bowling[0] ?? null;
  const fieldingTeam = current?.bowlingTeam ?? "Fielding side";
  const live = scoreboard.status === "live";
  const hasLivePlayers = Boolean(striker || nonStriker || bowler);

  const spots: LiveSpot[] = PITCH_SPOTS.map((spot) => {
    let name = "";
    let short = spot.short;
    let position = spot.position;
    let highlighted = false;

    if (spot.role === "striker" && striker) {
      name = striker.name;
      short = initials(striker.name);
      position = "Striker";
      highlighted = true;
    } else if (spot.role === "nonStriker" && nonStriker) {
      name = nonStriker.name;
      short = initials(nonStriker.name);
      position = "Non-striker";
    } else if (spot.role === "bowler" && bowler) {
      name = bowler.name;
      short = initials(bowler.name);
      position = "Bowler";
    } else if (spot.role === "striker") {
      name = "Striker";
    } else if (spot.role === "nonStriker") {
      name = "Non-striker";
    } else if (spot.role === "bowler") {
      name = "Bowler";
    } else if (spot.role === "keeper") {
      name = "Wicketkeeper";
    } else {
      name = spot.position;
    }

    const ariaLabel = name ? `${name}, ${position}` : `${position}`;
    return {
      spot: { ...spot, short, position },
      name,
      short,
      position,
      ariaLabel,
      highlighted,
    };
  });

  return (
    <section
      aria-labelledby="pitch-view-heading"
      className="relative flex h-full scroll-mt-32 flex-col"
      id="field"
    >
      <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2 sm:mb-3 sm:gap-3">
        <div>
          <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            On the field
          </p>
          <h2
            className="text-lg font-semibold tracking-tight text-foreground sm:text-xl"
            id="pitch-view-heading"
          >
            Pitch view
          </h2>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          <Shield className="size-3" />
          <span className="max-w-28 truncate sm:max-w-none">{fieldingTeam} fielding</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="relative flex flex-1 items-center justify-center bg-muted/30 p-2 min-[380px]:p-3 sm:p-4">
          {live && hasLivePlayers && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border bg-card/90 px-2 py-0.5 text-[10px] font-medium text-muted-foreground backdrop-blur-sm">
              <span aria-hidden="true" className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-sky-500 opacity-60" />
                <span className="relative inline-flex size-1.5 rounded-full bg-sky-500" />
              </span>
              Illustrative field
            </span>
          )}

          <svg
            aria-label="Illustrative cricket pitch view with batter, non-striker, bowler, wicketkeeper and fielders around the ground"
            className="mx-auto h-auto w-full max-w-[400px]"
            role="img"
            viewBox="0 0 400 400"
          >
            <defs>
              <radialGradient cx="50%" cy="50%" id="pitch-grass" r="50%">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.10" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0.03" />
              </radialGradient>
            </defs>

            <circle
              className="stroke-border text-foreground"
              cx="200"
              cy="200"
              fill="url(#pitch-grass)"
              r="168"
              strokeWidth="1.5"
            />
            <circle
              className="stroke-border"
              cx="200"
              cy="200"
              fill="none"
              r="92"
              strokeDasharray="4 5"
              strokeWidth="1"
            />

            <rect
              className="fill-background stroke-border"
              height="100"
              rx="2"
              strokeWidth="1"
              width="22"
              x="189"
              y="150"
            />
            <path className="stroke-border" d="M184 158h32M184 242h32" strokeWidth="1.5" />
            <path
              className="stroke-border"
              d="M189 162v10M211 162v10M189 228v10M211 228v10"
              strokeWidth="1.5"
            />

            {spots.map(({ spot, name, short, position, ariaLabel, highlighted }) => {
              const marker = markerFor(spot.role);
              return (
                <g aria-label={ariaLabel} key={spot.id}>
                  <title>{`${name} — ${position}`}</title>
                  {highlighted && (
                    <circle
                      className="animate-pulse stroke-sky-500"
                      cx={spot.x}
                      cy={spot.y}
                      fill="none"
                      r="15.5"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle
                    className={marker.circle}
                    cx={spot.x}
                    cy={spot.y}
                    r="13"
                    strokeWidth="1.5"
                  />
                  <text
                    className={`pointer-events-none select-none text-[9px] font-bold sm:text-[8px] ${marker.text}`}
                    dominantBaseline="central"
                    textAnchor="middle"
                    x={spot.x}
                    y={spot.y + 0.5}
                  >
                    {short}
                  </text>
                  <text
                    className="pointer-events-none select-none fill-muted-foreground text-[8px] font-medium sm:text-[7px]"
                    dominantBaseline="hanging"
                    textAnchor="middle"
                    x={spot.x}
                    y={spot.y + 16}
                  >
                    {position}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
