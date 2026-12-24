import Link from "next/link";

import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <Link
      aria-label="Krikbuzz home"
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      href="/"
    >
      <span className="grid size-8 place-items-center rounded-lg bg-foreground text-background">
        <svg
          aria-hidden="true"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <rect height="16" rx="2.5" width="12" x="3" y="4" />
          <path d="M7 9h4M7 13h4M7 17h2" />
          <path d="m16.5 11 2 2 3-4" />
        </svg>
      </span>
      <span className="text-base font-semibold tracking-tight text-foreground">Krikbuzz</span>
    </Link>
  );
}
