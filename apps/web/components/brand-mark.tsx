import { cn } from "@/lib/utils";

/** The Krikbuzz cricket-ball mark and wordmark, shared by the app shell, status screens and auth. */
export function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <>
      <svg
        aria-hidden="true"
        className={cn("size-8 shrink-0", inverted ? "text-white" : "text-primary")}
        fill="currentColor"
        viewBox="0 0 32 32"
      >
        <circle cx="16" cy="16" r="16" />
        <path
          d="M4 26Q20 24 26 4M6 28Q23 26 28 6"
          fill="none"
          stroke={inverted ? "#09090b" : "white"}
          strokeWidth="1.4"
          strokeDasharray="2 1"
        />
      </svg>
      <span className={cn("text-xl font-bold tracking-tight", inverted && "text-zinc-50")}>
        Krikbuzz
      </span>
    </>
  );
}
