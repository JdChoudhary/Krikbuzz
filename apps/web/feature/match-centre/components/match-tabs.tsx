import { useSyncExternalStore } from "react";
import { CommentaryLanguageSelect } from "./commentary-language";

function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

const liveTabs = [
  { label: "Match info", href: "#match-info" },
  { label: "Live", href: "#live" },
  { label: "Scorecard", href: "#scorecard" },

  { label: "Commentary", href: "#commentary" },
  { label: "Predict", href: "#predictions" },
  { label: "Leaderboard", href: "#leaderboard" },
  { label: "Chat", href: "#chat" },
  { label: "Ask AI", href: "#ask" },
];

const completedTabs = [
  { label: "Match info", href: "#match-info" },
  { label: "Summary", href: "#live" },
  { label: "Scorecard", href: "#scorecard" },

  { label: "Commentary", href: "#commentary" },
  { label: "Leaderboard", href: "#leaderboard" },
  { label: "Chat", href: "#chat" },
  { label: "Ask AI", href: "#ask" },
];

const preMatchTabs = [
  { label: "Match info", href: "#match-info" },
  { label: "Predict", href: "#predictions" },
  { label: "Leaderboard", href: "#leaderboard" },
  { label: "Chat", href: "#chat" },
  { label: "Ask AI", href: "#ask" },
];

export function useMatchSection(preMatch: boolean, completed: boolean) {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  const tabs = preMatch ? preMatchTabs : completed ? completedTabs : liveTabs;
  return {
    tabs,
    active: tabs.find((tab) => tab.href === hash)?.href ?? (preMatch ? "#match-info" : "#live"),
  };
}
export function MatchTabs({ tabs, active }: ReturnType<typeof useMatchSection>) {
  return (
    <nav
      aria-label="Match sections"
      className="sticky top-[65px] z-20 border-b border-border/70 bg-background/90 backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-4 sm:gap-2 sm:px-6 lg:px-8">
        <ul className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-1">
          {tabs.map((tab) => (
            <li className="shrink-0" key={tab.label}>
              <a
                aria-current={tab.href === active ? "location" : undefined}
                className={`inline-flex min-h-11 items-center rounded-t-lg border-b-2 px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 sm:px-3 sm:text-sm ${
                  tab.href === active
                    ? "border-primary bg-primary/5 font-semibold text-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
                href={tab.href}
              >
                {tab.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="shrink-0 border-l border-border/70 pl-2 sm:py-1 sm:pl-3">
          <CommentaryLanguageSelect />
        </div>
      </div>
    </nav>
  );
}
