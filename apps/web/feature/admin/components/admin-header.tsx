"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { formatDisplayName } from "@/lib/format-name";
import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Radio,
  Trophy,
  Users,
} from "lucide-react";

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "simulator", label: "Simulator", icon: Radio },
  { id: "match-records", label: "Match records", icon: CalendarDays },
  { id: "users", label: "Users", icon: Users },
] as const;

const matchLinks = [
  { label: "Match centre", href: "/matches/demo", icon: Trophy },
  { label: "Scorecard", href: "/matches/demo#scorecard", icon: ChartNoAxesCombined },
  { label: "Fan chat", href: "/matches/demo/chat", icon: MessagesSquare },
] as const;

function subscribeHash(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function useActiveSection() {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );
  const match = sections.find((section) => "#" + section.id === hash);
  return match?.id ?? "overview";
}

function Brand() {
  return (
    <Link className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg" href="/">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"
      >
        <svg className="size-5" viewBox="0 0 32 32" fill="currentColor">
          <circle cx="16" cy="16" r="16" />
          <path
            d="M4 26Q20 24 26 4M6 28Q23 26 28 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="2 1"
          />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold tracking-tight">Krikbuzz</span>
        <span className="block truncate text-[11px] text-muted-foreground">Admin console</span>
      </span>
    </Link>
  );
}

function SignOutButton({ onSignOut }: { onSignOut: () => void }) {
  return (
    <button
      aria-label="Sign out"
      className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      onClick={onSignOut}
      title="Sign out"
      type="button"
    >
      <LogOut aria-hidden="true" size={17} />
    </button>
  );
}

export function AdminHeader({
  adminName,
  onSignOut,
}: {
  adminName: string;
  onSignOut: () => void;
}) {
  const active = useActiveSection();
  const displayName = formatDisplayName(adminName);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-card lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b px-4">
          <Brand />
        </div>

        <nav aria-label="Admin dashboard" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          <div>
            <p className="px-3 text-[11px] font-medium text-muted-foreground">Workspace</p>
            <ul className="mt-2 space-y-1">
              {sections.map(({ id, label, icon: Icon }) => {
                const selected = active === id;
                return (
                  <li key={id}>
                    <a
                      aria-current={selected ? "page" : undefined}
                      className={
                        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                        (selected
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground")
                      }
                      href={"#" + id}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      {label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="px-3 text-[11px] font-medium text-muted-foreground">Match centre</p>
            <ul className="mt-2 space-y-1">
              {matchLinks.map(({ label, href, icon: Icon }) => (
                <li key={href}>
                  <Link
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href={href}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 opacity-60" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="shrink-0 border-t p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-muted/50 p-2">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary"
            >
              {displayName.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{displayName}</span>
              <span className="block text-[11px] text-muted-foreground">Administrator</span>
            </span>
            <SignOutButton onSignOut={onSignOut} />
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center gap-2 px-4">
          <div className="min-w-0 flex-1">
            <Brand />
          </div>
          <Link
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            href="/matches/demo"
          >
            Match
            <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
          <SignOutButton onSignOut={onSignOut} />
        </div>
        <nav
          aria-label="Admin dashboard mobile"
          className="flex items-center gap-1 overflow-x-auto border-t px-3 py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {sections.map(({ id, label, icon: Icon }) => {
            const selected = active === id;
            return (
              <a
                aria-current={selected ? "page" : undefined}
                className={
                  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                  (selected
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground")
                }
                href={"#" + id}
                key={id}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </a>
            );
          })}
        </nav>
      </header>
    </>
  );
}
