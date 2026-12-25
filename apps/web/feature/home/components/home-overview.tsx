import { CalendarDays, Radio, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";

export function HomeOverview({
  live,
  upcoming,
  completed,
}: {
  live: number;
  upcoming: number;
  completed: number;
}) {
  const stats = [
    {
      label: "Live now",
      value: live,
      Icon: Radio,
      tone: live > 0 ? "text-red-600 dark:text-red-400" : "text-muted-foreground",
    },
    { label: "Upcoming", value: upcoming, Icon: CalendarDays, tone: "text-primary" },
    { label: "Results", value: completed, Icon: Trophy, tone: "text-amber-600 dark:text-amber-400" },
  ];

  return (
    <section
      aria-labelledby="home-overview-title"
      className="mb-5 overflow-hidden rounded-2xl border bg-card shadow-sm sm:mb-6"
    >
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:items-center">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            Krikbuzz Live
          </p>
          <h1
            className="mt-1.5 text-balance text-2xl font-bold tracking-tight sm:text-3xl"
            id="home-overview-title"
          >
            Every ball. One place.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Follow the live score, call the next over, join fan chat and ask match questions from one
            board.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2">
          {stats.map(({ label, value, Icon, tone }) => (
            <div
              className="flex min-w-0 flex-col gap-1 rounded-xl border bg-background/70 px-3 py-3"
              key={label}
            >
              <dt className="order-2 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", tone)} />
                <span className="truncate">{label}</span>
              </dt>
              <dd className="order-1 text-2xl font-bold leading-none tracking-tight tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
