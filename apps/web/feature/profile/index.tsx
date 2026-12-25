"use client";

import Link from "next/link";
import { LockKeyhole, LogIn } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { authClient } from "~/feature/auth/lib/auth-client";
import { TopNav, BottomNav } from "~/feature/home/components/top-nav";
import { useHealth } from "~/hooks/api/health";
import { ProfileContent } from "./components/profile-content";

function ProfileSkeleton() {
  return (
    <div className="grid gap-4 sm:gap-5" role="status" aria-label="Loading profile">
      <Card>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="size-16 animate-pulse rounded-2xl bg-muted sm:size-18" />
            <div className="flex-1 space-y-2">
              <div className="h-6 w-40 animate-pulse rounded bg-muted" />
              <div className="h-4 w-56 max-w-full animate-pulse rounded bg-muted" />
            </div>
          </div>
          <div className="mt-5 h-11 animate-pulse rounded-xl bg-muted" />
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div className="h-24 animate-pulse rounded-xl bg-muted" key={item} />
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="h-36 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/5" />
    </div>
  );
}

function SignedOutCard() {
  return (
    <Card>
      <CardContent className="px-6 py-4 text-center sm:px-10 sm:py-6">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-foreground">
          <LockKeyhole aria-hidden="true" className="size-5" />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">Sign in to view your profile</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          See your prediction points and choose whether your name appears on leaderboards.
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            className={buttonVariants({ className: "min-h-11 rounded-xl px-5" })}
            href="/login?redirect=%2Fprofile"
          >
            <LogIn aria-hidden="true" />
            Sign in
          </Link>
          <Link
            className={buttonVariants({
              variant: "outline",
              className: "min-h-11 rounded-xl px-5",
            })}
            href="/signup"
          >
            Create an account
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProfilePage() {
  const health = useHealth();
  const session = authClient.useSession();
  const apiStatus = health.isLoading
    ? "checking"
    : health.isError || health.status !== "ok"
      ? "offline"
      : "online";
  const user = session.data?.user;

  return (
    <div className="min-h-svh bg-muted/40 text-foreground [&_button:enabled]:cursor-pointer [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-ring">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-4 focus:ring-ring/25"
        href="#main-content"
      >
        Skip to main content
      </a>
      <TopNav apiStatus={apiStatus} />

      <main
        className="mx-auto max-w-4xl px-4 pb-32 pt-5 sm:px-6 sm:pt-8 md:pb-12 lg:px-8"
        id="main-content"
        tabIndex={-1}
      >
        <header className="mb-5 sm:mb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Account
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">Your profile</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Update your display name and choose how you appear on the leaderboard.
          </p>
        </header>

        {session.isPending ? (
          <ProfileSkeleton />
        ) : !user ? (
          <SignedOutCard />
        ) : (
          <ProfileContent
            onUserChange={() => session.refetch()}
            user={{
              name: user.name,
              email: user.email,
              role: user.role,
              createdAt: user.createdAt,
            }}
          />
        )}

        <footer className="mt-8 border-t pt-5 text-center text-xs text-muted-foreground sm:mt-10">
          Krikbuzz Live · Live scores, predictions, fan chat and match answers.
        </footer>
      </main>

      <BottomNav />
    </div>
  );
}
