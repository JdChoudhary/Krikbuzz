import Link from "next/link";

import { PwaInstall } from "@/components/pwa-install";
import { AccountMenu } from "./account-menu";
import { Brand } from "./brand";

export function TopNav({ apiStatus }: { apiStatus: "online" | "offline" | "checking" }) {
  const statusLabel =
    apiStatus === "online" ? "Connected" : apiStatus === "checking" ? "Connecting" : "Offline";
  const statusTone =
    apiStatus === "online"
      ? "bg-emerald-500"
      : apiStatus === "checking"
        ? "bg-amber-500"
        : "bg-muted-foreground/40";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 sm:gap-3 sm:px-6 sm:py-2 lg:px-8">
        <Brand />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {primaryNav.map((item, index) => (
            <Link
              aria-current={index === 0 ? "page" : undefined}
              className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                index === 0
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
              href={item.href}
              key={item.label}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground lg:inline-flex"
            title={`Live score status: ${apiStatus}`}
          >
            <span
              className={`size-1.5 rounded-full ${statusTone} ${
                apiStatus !== "offline" ? "motion-safe:animate-pulse" : ""
              }`}
            />
            {statusLabel}
          </span>
          <PwaInstall />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

const primaryNav = [
  { label: "Home", href: "/" },
  { label: "Match centre", href: "/matches/demo" },
  { label: "Fixtures", href: "/schedule" },
  { label: "Stats", href: "/stats" },
  { label: "Leaderboard", href: "/#leaderboard" },
];

const bottomItems = [
  { label: "Home", href: "/", active: true, icon: "home" as const },
  { label: "Matches", href: "/#top-matches", active: false, icon: "matches" as const },
  { label: "Feed", href: "/#feed", active: false, icon: "predict" as const },
  { label: "Chat", href: "/matches/demo#chat", active: false, icon: "chat" as const },
  { label: "Rank", href: "/#leaderboard", active: false, icon: "rank" as const },
];

function BottomIcon({ name }: { name: (typeof bottomItems)[number]["icon"] }) {
  const paths: Record<typeof name, React.ReactNode> = {
    home: (
      <>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
      </>
    ),
    matches: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    predict: (
      <>
        <path d="M4 19V5" />
        <path d="m6 15 4-4 3 3 5-6" />
      </>
    ),
    chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
    rank: (
      <>
        <path d="M8 21h8" />
        <path d="M12 17v4" />
        <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
        <path d="M7 6H4v2a3 3 0 0 0 3 3" />
        <path d="M17 6h3v2a3 3 0 0 1-3 3" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {paths[name]}
    </svg>
  );
}

export function BottomNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {bottomItems.map((item) => (
          <li className="flex-1" key={item.label}>
            <Link
              aria-current={item.active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                item.active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
              href={item.href}
            >
              <BottomIcon name={item.icon} />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
