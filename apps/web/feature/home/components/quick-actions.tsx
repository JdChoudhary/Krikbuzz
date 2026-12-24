import { BarChart3, MessageCircle, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";

const actions = [
  {
    label: "Predict",
    hint: "Call the next over",
    href: "#predictions",
    icon: BarChart3,
  },
  {
    label: "Ask AI",
    hint: "Match Q&A",
    href: "#ask",
    icon: Sparkles,
  },
  {
    label: "Fan chat",
    hint: "Join the room",
    href: "#chat",
    icon: MessageCircle,
  },
  {
    label: "Leaderboard",
    hint: "Top predictors",
    href: "#leaderboard",
    icon: Trophy,
  },
];

export function QuickActions({ matchId }: { matchId: string }) {
  return (
    <section aria-label="Match features">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 sm:gap-2.5">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.label}>
              <Link
                className="group flex h-full min-h-[96px] flex-col justify-between rounded-2xl border bg-card p-3.5 shadow-sm transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-4"
                href={"/matches/" + encodeURIComponent(matchId) + action.href}
              >
                <span className="grid size-10 place-items-center rounded-xl bg-muted text-foreground transition-colors group-hover:bg-foreground group-hover:text-background sm:size-9">
                  <Icon className="size-4" />
                </span>
                <span className="mt-3">
                  <span className="block text-sm font-semibold text-foreground">
                    {action.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                    {action.hint}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
