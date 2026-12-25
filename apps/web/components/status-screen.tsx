import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function StatusScreen({
  brand,
  code,
  eyebrow,
  title,
  description,
  actions,
  children,
  className,
}: {
  brand?: ReactNode;
  code?: string;
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-12",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, color-mix(in oklch, var(--foreground) 12%, transparent) 1px, transparent 0)",
          backgroundSize: "24px 24px",
          maskImage: "radial-gradient(ellipse at top, black, transparent 70%)",
        }}
      />
      <div className="relative w-full max-w-md text-center">
        {brand && <div className="mb-6 flex justify-center">{brand}</div>}
        {code && (
          <p
            aria-hidden="true"
            className="mb-3 text-7xl font-semibold tracking-tight text-foreground/10 sm:text-8xl"
          >
            {code}
          </p>
        )}
        {eyebrow && (
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
        {children}
        {actions && (
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">{actions}</div>
        )}
      </div>
    </main>
  );
}

export const statusButtonPrimaryClass =
          "inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/20 disabled:pointer-events-none disabled:opacity-50 sm:h-11 sm:w-auto sm:text-sm";

export const statusButtonSecondaryClass =
          "inline-flex h-12 w-full items-center justify-center rounded-xl border border-input bg-background px-5 text-base font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 sm:h-11 sm:w-auto sm:text-sm";

export function StatusLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      className={variant === "primary" ? statusButtonPrimaryClass : statusButtonSecondaryClass}
      href={href}
    >
      {children}
    </Link>
  );
}

export function AuthCardSkeleton() {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-6 sm:px-6 sm:py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex justify-center sm:mb-7">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-muted" />
        </div>
        <div
          aria-busy="true"
          aria-label="Loading"
          className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8"
          role="status"
        >
          <div className="mb-6 flex flex-col gap-3">
            <div className="h-7 w-48 animate-pulse rounded-md bg-muted" />
            <div className="h-4 w-64 animate-pulse rounded-md bg-muted/70" />
          </div>
          <div className="flex flex-col gap-4">
            <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="h-3 w-6 animate-pulse rounded bg-muted" />
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="flex flex-col gap-2">
              <div className="h-4 w-14 animate-pulse rounded bg-muted" />
              <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
            </div>
            <div className="flex flex-col gap-2">
              <div className="h-4 w-20 animate-pulse rounded bg-muted" />
              <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
            </div>
            <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      </div>
    </main>
  );
}
