import { Monitor, Trash2 } from "lucide-react";

import { describeSessionAgent, formatDateTime, shortenToken } from "../lib/admin-utils";
import type { AdminUser, SessionsState } from "../lib/types";

export function SessionsPanel({
  user,
  state,
  busy,
  onRevokeSession,
  onRevokeAll,
}: {
  user: AdminUser;
  state: SessionsState | undefined;
  busy: boolean;
  onRevokeSession: (token: string) => void;
  onRevokeAll: () => void;
}) {
  const sessions = state?.sessions ?? [];
  return (
    <div
      aria-label={`Active sessions for ${user.name}`}
      className="mt-3 rounded-xl border bg-muted/30 p-3.5"
      id={`sessions-${user.id}`}
      role="region"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Active sessions
        </h4>
        {sessions.length > 0 && (
          <button
            className="inline-flex min-h-11 items-center rounded-lg border border-destructive/30 bg-background px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            disabled={busy}
            onClick={onRevokeAll}
            type="button"
          >
            Revoke all sessions
          </button>
        )}
      </div>

      {state?.loading ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-2" role="status">
          <span className="sr-only">Loading sessions</span>
          <div className="h-12 animate-pulse rounded-lg bg-muted" />
          <div className="h-12 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : state?.error ? (
        <p className="mt-3 text-xs font-medium text-destructive" role="alert">
          {state.error}
        </p>
      ) : sessions.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">No active sessions for this user.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {sessions.map((session) => (
            <li
              className="flex flex-col gap-2 rounded-lg border bg-background/70 p-2.5 sm:flex-row sm:items-center sm:justify-between"
              key={session.id}
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Monitor aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{describeSessionAgent(session.userAgent)}</span>
                </p>
                <p className="mt-0.5 break-all text-xs text-muted-foreground">
                  Token {shortenToken(session.token)} · IP {session.ipAddress || "unknown"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Created {formatDateTime(session.createdAt)} · Expires{" "}
                  {formatDateTime(session.expiresAt)}
                  {session.impersonatedBy ? " · Impersonation session" : ""}
                </p>
              </div>
              <button
                aria-label={`Revoke session ${shortenToken(session.token)} for ${user.name}`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-destructive/30 bg-background px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 sm:self-center"
                disabled={busy}
                onClick={() => onRevokeSession(session.token)}
                type="button"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
