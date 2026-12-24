import { RefreshCw, Users } from "lucide-react";

import type { AdminUser, SessionsState } from "../lib/types";
import { UserCard } from "./user-card";

export function UserList({
  users,
  total,
  page,
  pageSize,
  loading,
  error,
  hasSearch,
  onRetry,
  onClearSearch,
  onPrevPage,
  onNextPage,
  currentUserId,
  busyAction,
  banTargetId,
  banReason,
  banDuration,
  onBanOpen,
  onBanClose,
  onBanReasonChange,
  onBanDurationChange,
  onBanSubmit,
  onUnban,
  onImpersonate,
  sessionsOpenUserId,
  sessionsByUser,
  onToggleSessions,
  onSetRole,
  deleteConfirmId,
  onDeleteOpen,
  onDeleteConfirm,
  onDeleteCancel,
  onRevokeSession,
  onRevokeAllSessions,
}: {
  users: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
  hasSearch: boolean;
  onRetry: () => void;
  onClearSearch: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  currentUserId?: string;
  busyAction: string | null;
  banTargetId: string | null;
  banReason: string;
  banDuration: string;
  onBanOpen: (userId: string) => void;
  onBanClose: () => void;
  onBanReasonChange: (value: string) => void;
  onBanDurationChange: (value: string) => void;
  onBanSubmit: (event: React.FormEvent) => void;
  onUnban: (userId: string) => void;
  onImpersonate: (userId: string) => void;
  sessionsOpenUserId: string | null;
  sessionsByUser: Record<string, SessionsState>;
  onToggleSessions: (userId: string) => void;
  onSetRole: (userId: string, role: "admin" | "fan") => void;
  deleteConfirmId: string | null;
  onDeleteOpen: (userId: string) => void;
  onDeleteConfirm: (userId: string) => void;
  onDeleteCancel: () => void;
  onRevokeSession: (userId: string, token: string) => void;
  onRevokeAllSessions: (userId: string) => void;
}) {
  if (loading)
    return (
      <div role="status" aria-label="Loading accounts" className="divide-y">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex h-[74px] items-center gap-3 px-5">
            <div className="size-10 animate-pulse rounded-full bg-muted" />
            <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    );
  if (error) {
    return (
      <div
        className="rounded-2xl border border-destructive/20 bg-destructive/5 p-5 text-center"
        role="alert"
      >
        <h2 className="text-sm font-semibold text-destructive">Could not load users</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{error}</p>
        <button
          className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={onRetry}
          type="button"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Try again
        </button>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
        <span
          aria-hidden="true"
          className="mx-auto grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"
        >
          <Users className="size-5" />
        </span>
        <h2 className="mt-3 text-sm font-semibold">
          {hasSearch ? "No matching accounts" : "No users yet"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {hasSearch
            ? "Try another email or change the account filter."
            : "New fan accounts will appear here after they sign up."}
        </p>
        {hasSearch && (
          <button
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={onClearSearch}
            type="button"
          >
            Reset directory
          </button>
        )}
      </div>
    );
  }

  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = Math.min(total, (page + 1) * pageSize);
  const hasPrev = page > 0;
  const hasNext = end < total;

  return (
    <>
      <div
        aria-hidden
        className="hidden grid-cols-[minmax(0,1fr)_14%_17%_20px] gap-x-4 border-y bg-muted/50 px-6 py-3 text-xs font-semibold text-muted-foreground sm:grid md:grid-cols-[minmax(0,1fr)_14%_16%_19%_20px]"
      >
        <span>Account</span>
        <span>Role</span>
        <span>Status</span>
        <span className="hidden md:inline">Joined</span>
      </div>
      <div className="divide-y">
        {users.map((user) => {
          return (
            <UserCard
              banDuration={banDuration}
              banOpen={banTargetId === user.id}
              banReason={banReason}
              busy={busyAction !== null}
              deleteConfirmOpen={deleteConfirmId === user.id}
              isSelf={user.id === currentUserId}
              key={user.id}
              onBanClose={onBanClose}
              onBanDurationChange={onBanDurationChange}
              onBanOpen={() => onBanOpen(user.id)}
              onBanReasonChange={onBanReasonChange}
              onBanSubmit={onBanSubmit}
              onDelete={() => onDeleteOpen(user.id)}
              onDeleteCancel={onDeleteCancel}
              onDeleteConfirm={() => onDeleteConfirm(user.id)}
              onImpersonate={() => onImpersonate(user.id)}
              onRevokeAllSessions={() => onRevokeAllSessions(user.id)}
              onRevokeSession={(token) => onRevokeSession(user.id, token)}
              onSetRole={(role) => onSetRole(user.id, role)}
              onToggleSessions={() => onToggleSessions(user.id)}
              onUnban={() => onUnban(user.id)}
              sessionsOpen={sessionsOpenUserId === user.id}
              sessionsState={sessionsByUser[user.id]}
              user={user}
            />
          );
        })}
      </div>
      <div className="border-t px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p aria-live="polite">
            Showing {start}–{end} of {total} {total === 1 ? "user" : "users"}
          </p>
          <nav aria-label="User list pages" className="flex items-center gap-2">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!hasPrev}
              onClick={onPrevPage}
              type="button"
            >
              Previous
            </button>
            <span className="tabular-nums">Page {page + 1}</span>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!hasNext}
              onClick={onNextPage}
              type="button"
            >
              Next
            </button>
          </nav>
        </div>
      </div>
    </>
  );
}
