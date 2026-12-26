import { ArrowUpRight, BarChart3, MessageCircle, Sparkles, Trophy } from "lucide-react";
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
    <section aria-labelledby="match-features-heading">
      <h2 className="sr-only" id="match-features-heading">
        Match features
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {actions.map(({ label, href, icon: Icon, hint }) => (
          <li className="min-w-0" key={href}>
            <Link
              className="group flex h-full min-h-20 flex-col gap-2.5 rounded-xl border bg-card p-3.5 shadow-xs transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-sm sm:flex-row sm:items-center sm:gap-3 lg:p-4"
              href={"/matches/" + encodeURIComponent(matchId) + href}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon aria-hidden="true" size={20} />
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-sm font-semibold">{label}</strong>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{hint}</span>
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="ml-auto hidden size-4 shrink-0 text-muted-foreground transition-[transform,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary lg:block"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
