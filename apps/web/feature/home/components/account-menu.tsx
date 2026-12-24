"use client";

import { ChevronDown, LogOut, Shield, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { authClient } from "~/feature/auth/lib/auth-client";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "K";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

export function AccountMenu() {
  const router = useRouter();
  const session = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const first = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus();
  }, [open]);

  const closeMenu = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const menu = menuRef.current;
    if (!menu) return;
    const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === "Tab") {
      closeMenu(false);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      let nextIndex = currentIndex;
      if (event.key === "ArrowDown") nextIndex = (currentIndex + 1) % items.length;
      if (event.key === "ArrowUp") nextIndex = (currentIndex - 1 + items.length) % items.length;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = items.length - 1;
      items[nextIndex]?.focus();
    }
  };

  if (session.isPending) {
    return (
      <span
        aria-hidden="true"
        className="hidden h-10 w-10 animate-pulse rounded-full bg-muted sm:inline-block"
      />
    );
  }

  const user = session.data?.user;

  if (!user) {
    return (
      <>
        <Link
          className="hidden h-11 items-center rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:inline-flex sm:h-10"
          href="/login"
        >
          Sign in
        </Link>
        <Link
          className="inline-flex h-11 items-center rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:h-10 sm:px-4"
          href="/signup"
        >
          Join live
        </Link>
      </>
    );
  }

  const isAdmin = String(user.role ?? "")
    .split(",")
    .map((role) => role.trim())
    .includes("admin");

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
      await session.refetch();
      setOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="relative">
      <button
        aria-controls="account-menu"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.name}`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card py-1 pl-1 pr-2 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 sm:min-h-10"
        id="account-menu-trigger"
        onClick={() => (open ? closeMenu(false) : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        ref={triggerRef}
        type="button"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-bold text-background"
        >
          {initials(user.name)}
        </span>
        <span className="hidden max-w-24 truncate sm:inline">{user.name.split(" ")[0]}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <>
          <button
            aria-hidden="true"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => closeMenu(true)}
            tabIndex={-1}
            type="button"
          />
          <div
            aria-labelledby="account-menu-trigger"
            className="absolute right-0 top-full z-20 mt-2 w-60 rounded-2xl border bg-popover p-1.5 shadow-lg"
            id="account-menu"
            onKeyDown={handleMenuKeyDown}
            ref={menuRef}
            role="menu"
          >
            <div className="flex items-center gap-2.5 rounded-xl px-2.5 py-2" role="presentation">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
              >
                <UserRound className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
              </div>
            </div>

            <div aria-hidden="true" className="my-1 h-px bg-border" />

            <Link
              className="flex items-center rounded-xl px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              href="/matches/demo"
              onClick={() => closeMenu(false)}
              role="menuitem"
            >
              Match centre
            </Link>
            {isAdmin && (
              <Link
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                href="/admin"
                onClick={() => closeMenu(false)}
                role="menuitem"
              >
                <Shield aria-hidden="true" className="size-3.5 text-muted-foreground" />
                Admin dashboard
              </Link>
            )}

            <div aria-hidden="true" className="my-1 h-px bg-border" />

            <button
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={signingOut}
              onClick={handleSignOut}
              role="menuitem"
              type="button"
            >
              <LogOut aria-hidden="true" className="size-3.5 text-muted-foreground" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
