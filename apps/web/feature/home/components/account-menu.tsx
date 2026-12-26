"use client";

import { ChevronDown, LogOut, Shield, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatDisplayName } from "@/lib/format-name";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

  const displayName = formatDisplayName(user.name);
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
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${displayName}`}
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card py-1 pl-1 pr-2 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 sm:min-h-10"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-bold text-background"
        >
          {initials(user.name)}
        </span>
        <span className="hidden max-w-24 truncate sm:inline">{displayName.split(" ")[0]}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5" sideOffset={8}>
        <div className="flex items-center gap-2.5 rounded-xl px-2.5 py-2">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
          >
            <UserRound className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
          </div>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="min-h-11 cursor-pointer rounded-xl px-3 py-2"
          render={<Link href="/profile" />}
        >
          <UserRound aria-hidden="true" className="size-3.5 text-muted-foreground" />
          Your profile
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-11 cursor-pointer rounded-xl px-3 py-2"
          render={<Link href="/matches/demo" />}
        >
          Match centre
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem
            className="min-h-11 cursor-pointer rounded-xl px-3 py-2"
            render={<Link href="/admin" />}
          >
            <Shield aria-hidden="true" className="size-3.5 text-muted-foreground" />
            Admin dashboard
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="min-h-11 cursor-pointer rounded-xl px-3 py-2"
          disabled={signingOut}
          onClick={handleSignOut}
          render={<button type="button" />}
        >
          <LogOut aria-hidden="true" className="size-3.5 text-muted-foreground" />
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
