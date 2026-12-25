"use client";

import { Check, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useInningsSummaries } from "~/hooks/api/ai";

export function AiInningsSummary({ matchId }: { matchId: string }) {
  const summaries = useInningsSummaries(matchId);
  const rows = summaries.data ?? [];
  if (!rows.length) return null;

  return (
    <section aria-labelledby="ai-summary-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold" id="ai-summary-heading">
            <Sparkles aria-hidden="true" className="size-4 text-primary" />
            AI innings summary
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            A short summary with three highlights when an innings ends.
          </p>
        </div>
      </div>
      <div className="grid gap-4">
        {rows.map((row) => (
          <Card key={row.inningsId} size="sm">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>
                  Innings {row.inningsNumber} · {row.battingTeam}
                </CardTitle>
                <Badge variant="secondary">
                  <Sparkles aria-hidden="true" />
                  {row.model === "template" ? "Summary" : "AI summary"}
                </Badge>
              </div>
              <CardDescription className="tabular-nums">
                {row.battingTeam} {row.totalRuns}/{row.totalWickets} ({row.overs} overs)
                {" · "}
                {row.bowlingTeam} bowling
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-foreground">{row.summary}</p>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Highlights
                </h3>
                <ul className="mt-2 grid gap-2">
                  {row.highlights.map((highlight) => (
                    <li
                      className="flex items-start gap-2 rounded-xl border bg-background/60 px-3 py-2 text-sm"
                      key={highlight}
                    >
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-primary"
                      />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
