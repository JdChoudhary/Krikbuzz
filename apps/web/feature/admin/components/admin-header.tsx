import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
export function AdminHeader({
  adminName,
  onSignOut,
}: {
  adminName: string;
  onSignOut: () => void;
}) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-8">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 text-xl font-bold tracking-tight"
        >
          <svg
            aria-hidden="true"
            className="size-8 text-primary"
            viewBox="0 0 32 32"
            fill="currentColor"
          >
            <circle cx="16" cy="16" r="16" />
            <path
              d="M4 26Q20 24 26 4M6 28Q23 26 28 6"
              fill="none"
              stroke="white"
              strokeWidth="1.4"
              strokeDasharray="2 1"
            />
          </svg>
          Krikbuzz
        </Link>
        <span className="border-l pl-3 text-sm font-medium text-muted-foreground">Admin</span>
        <Link
          href="/matches/demo"
          className="ml-auto hidden min-h-11 items-center gap-1.5 text-sm font-medium hover:underline sm:flex"
        >
          Match centre
          <ArrowUpRight aria-hidden size={16} />
        </Link>
        <div className="ml-auto flex items-center gap-2 sm:ml-2 sm:border-l sm:pl-5">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-full bg-primary/10 text-sm font-bold text-foreground"
          >
            {adminName.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden max-w-40 truncate text-sm font-semibold md:block">
            {adminName}
          </span>
          <button
            aria-label="Sign out"
            title="Sign out"
            onClick={onSignOut}
            className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
