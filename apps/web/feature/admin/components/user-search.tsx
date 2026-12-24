import { RefreshCw, Search, X } from "lucide-react";

export function UserSearch({
  value,
  onChange,
  onSubmit,
  onClear,
  onRefresh,
  loading,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onClear: () => void;
  onRefresh: () => void;
  loading: boolean;
}) {
  return (
    <form
      role="search"
      onSubmit={onSubmit}
      className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
    >
      <div className="flex h-11 min-w-0 flex-1 items-center rounded-lg border border-input bg-background pl-3 focus-within:ring-2 focus-within:ring-ring">
        <Search size={17} aria-hidden className="shrink-0 text-muted-foreground" />
        <label className="sr-only" htmlFor="admin-user-search">
          Search accounts by email
        </label>
        <input
          id="admin-user-search"
          className="h-full min-w-0 flex-1 bg-transparent px-2 outline-none sm:text-sm"
          value={value}
          placeholder="Email"
          onChange={(e) => onChange(e.target.value)}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={onClear}
            className="grid size-11 place-items-center"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <button
        type="submit"
        className="h-11 rounded-lg bg-foreground px-4 text-sm font-semibold text-background hover:opacity-85 disabled:opacity-60"
      >
        Search
      </button>
      <button
        type="button"
        aria-label="Refresh accounts"
        title="Refresh accounts"
        disabled={loading}
        onClick={onRefresh}
        className="grid size-11 place-items-center rounded-lg border hover:bg-muted"
      >
        <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
      </button>
    </form>
  );
}
