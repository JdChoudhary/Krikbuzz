import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDisplayName } from "@/lib/format-name";

import {
  Ban,
  ChevronDown,
  ChevronUp,
  Eye,
  KeyRound,
  Shield,
  Trash2,
  UserCheck,
  UserRound,
} from "lucide-react";

import { formatDateTime, roleIncludes } from "../lib/admin-utils";
import { BAN_DURATION_OPTIONS, type AdminUser, type SessionsState } from "../lib/types";
import { SessionsPanel } from "./sessions-panel";

const secondaryActionClass =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-input bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

const BAN_DURATION_LABELS = Object.fromEntries(
  BAN_DURATION_OPTIONS.map((option) => [option.value || "permanent", option.label]),
);

const dangerActionClass =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-destructive/30 bg-background px-3 text-xs font-medium text-destructive shadow-xs transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export function UserCard({
  user,
  isSelf,
  busy,
  banOpen,
  banReason,
  banDuration,
  onBanOpen,
  onBanClose,
  onBanReasonChange,
  onBanDurationChange,
  onBanSubmit,
  onUnban,
  onImpersonate,
  onToggleSessions,
  onSetRole,
  onDelete,
  deleteConfirmOpen,
  onDeleteConfirm,
  onDeleteCancel,
  sessionsOpen,
  sessionsState,
  onRevokeSession,
  onRevokeAllSessions,
}: {
  user: AdminUser;
  isSelf: boolean;
  busy: boolean;
  banOpen: boolean;
  banReason: string;
  banDuration: string;
  onBanOpen: () => void;
  onBanClose: () => void;
  onBanReasonChange: (value: string) => void;
  onBanDurationChange: (value: string) => void;
  onBanSubmit: (event: React.FormEvent) => void;
  onUnban: () => void;
  onImpersonate: () => void;
  onToggleSessions: () => void;
  onSetRole: (role: "admin" | "fan") => void;
  onDelete: () => void;
  deleteConfirmOpen: boolean;
  onDeleteConfirm: () => void;
  onDeleteCancel: () => void;
  sessionsOpen: boolean;
  sessionsState?: SessionsState;
  onRevokeSession: (token: string) => void;
  onRevokeAllSessions: () => void;
}) {
  const isAdminUser = roleIncludes(user.role, "admin");
  const banned = Boolean(user.banned);
  const displayName = formatDisplayName(user.name);

  const initial =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "?";
  const color = isAdminUser
    ? "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200"
    : "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200";
  const date = new Date(user.createdAt);
  return (
    <details
      name="user-details"
      className="group min-w-0 open:bg-muted/30"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          if (banOpen) onBanClose();
          if (deleteConfirmOpen) onDeleteCancel();
        }
      }}
    >
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_18px] items-center gap-x-2 gap-y-1 px-4 py-3.5 transition-colors hover:bg-muted/50 focus-visible:-outline-offset-2 sm:grid-cols-[minmax(0,1fr)_14%_17%_20px] sm:gap-x-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_14%_16%_19%_20px] [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={
              "grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold " + color
            }
          >
            {initial}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">
              {displayName}
              {isSelf && (
                <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>
              )}
            </span>
            <span className="block truncate text-xs text-muted-foreground sm:text-sm">
              {user.email}
            </span>
          </span>
        </span>
        <span className="col-start-1 row-start-2 ml-[52px] flex items-center gap-1.5 text-xs font-medium capitalize sm:col-auto sm:row-auto sm:ml-0 sm:text-sm">
          {isAdminUser ? (
            <Shield size={15} aria-hidden className="text-violet-600 dark:text-violet-300" />
          ) : (
            <UserRound size={15} aria-hidden className="text-muted-foreground" />
          )}
          {isAdminUser ? "Admin" : "Fan"}
        </span>
        <span
          className={
            "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium " +
            (banned
              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
              : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200")
          }
        >
          <span className="size-1.5 rounded-full bg-current" />
          {banned ? "Banned" : "Active"}
        </span>
        <span className="hidden text-sm tabular-nums text-muted-foreground md:block">
          {date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
        </span>
        <ChevronDown
          size={18}
          aria-hidden
          className="text-muted-foreground transition-transform group-open:rotate-180"
        />
        <span className="sr-only">Manage account</span>
      </summary>
      <div className="px-4 pb-5 sm:px-6">
        <p className="break-all text-sm">{user.email}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Joined {formatDateTime(user.createdAt)} ·{" "}
          {user.emailVerified ? "Email verified" : "Email unverified"}
        </p>
        {banned && (
          <p className="mt-2 break-words text-sm text-destructive">
            {user.banReason || "No reason provided"} ·{" "}
            {user.banExpires ? "Expires " + formatDateTime(user.banExpires) : "Permanent"}
          </p>
        )}
        <div
          className="mt-3 flex flex-wrap gap-2"
          role="group"
          aria-label={`Actions for ${user.name}`}
        >
          {banned ? (
            <button
              aria-label={`Unban ${user.name}`}
              className={secondaryActionClass}
              disabled={busy}
              onClick={onUnban}
              type="button"
            >
              <UserCheck aria-hidden="true" className="size-3.5" />
              Unban
            </button>
          ) : (
            <button
              aria-controls={`ban-form-${user.id}`}
              aria-expanded={banOpen}
              aria-label={`Ban ${user.name}`}
              className={dangerActionClass}
              disabled={busy || isSelf}
              onClick={banOpen ? onBanClose : onBanOpen}
              type="button"
            >
              <Ban aria-hidden="true" className="size-3.5" />
              Ban
            </button>
          )}

          <button
            aria-label={`Impersonate ${user.name}`}
            className={secondaryActionClass}
            disabled={busy || isSelf}
            onClick={onImpersonate}
            type="button"
          >
            <Eye aria-hidden="true" className="size-3.5" />
            Impersonate
          </button>

          <button
            aria-controls={`sessions-${user.id}`}
            aria-expanded={sessionsOpen}
            aria-label={`Sessions for ${user.name}`}
            className={secondaryActionClass}
            disabled={busy}
            onClick={onToggleSessions}
            type="button"
          >
            <KeyRound aria-hidden="true" className="size-3.5" />
            Sessions
            {sessionsOpen ? (
              <ChevronUp aria-hidden="true" className="size-3.5" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-3.5" />
            )}
          </button>

          <button
            aria-label={isAdminUser ? `Make ${user.name} a fan` : `Make ${user.name} an admin`}
            className={secondaryActionClass}
            disabled={busy || isSelf}
            onClick={() => onSetRole(isAdminUser ? "fan" : "admin")}
            type="button"
          >
            {isAdminUser ? (
              <UserRound aria-hidden="true" className="size-3.5" />
            ) : (
              <Shield aria-hidden="true" className="size-3.5" />
            )}
            {isAdminUser ? "Make fan" : "Make admin"}
          </button>

          <button
            aria-label={`Remove ${user.name}`}
            aria-expanded={deleteConfirmOpen}
            className={dangerActionClass}
            disabled={busy || isSelf}
            onClick={onDelete}
            type="button"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            Remove
          </button>
        </div>

        {banOpen && !banned && (
          <form
            aria-label={`Ban ${user.name}`}
            className="mt-3 flex flex-col gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3"
            id={`ban-form-${user.id}`}
            onSubmit={onBanSubmit}
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`ban-reason-${user.id}`}
                >
                  Reason (optional)
                </label>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm shadow-xs placeholder:text-muted-foreground/70 focus-visible:border-foreground/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 disabled:opacity-50"
                  disabled={busy}
                  id={`ban-reason-${user.id}`}
                  maxLength={200}
                  onChange={(event) => onBanReasonChange(event.target.value)}
                  placeholder="Abusive chat"
                  value={banReason}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-xs font-medium text-foreground"
                  htmlFor={`ban-duration-${user.id}`}
                >
                  Duration
                </label>
                <Select
                  items={BAN_DURATION_LABELS}
                  value={banDuration || "permanent"}
                  onValueChange={(value) =>
                    onBanDurationChange(value === "permanent" ? "" : (value ?? ""))
                  }
                >
                  <SelectTrigger
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm shadow-xs data-[size=default]:h-10"
                    disabled={busy}
                    id={`ban-duration-${user.id}`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BAN_DURATION_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value || "permanent"}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-destructive px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                disabled={busy}
                type="submit"
              >
                {busy ? "Banning…" : "Confirm ban"}
              </button>
              <button
                className={secondaryActionClass}
                disabled={busy}
                onClick={onBanClose}
                type="button"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {deleteConfirmOpen && (
          <div
            aria-label={`Remove ${user.name}`}
            className="mt-3 flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between"
            role="group"
          >
            <p className="text-xs leading-relaxed text-destructive">
              Remove {user.name}? This deletes the user and cannot be undone.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-destructive px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                disabled={busy}
                onClick={onDeleteConfirm}
                type="button"
              >
                {busy ? "Removing…" : "Remove user"}
              </button>
              <button
                className={secondaryActionClass}
                disabled={busy}
                onClick={onDeleteCancel}
                type="button"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {sessionsOpen && (
          <SessionsPanel
            busy={busy}
            onRevokeAll={onRevokeAllSessions}
            onRevokeSession={onRevokeSession}
            state={sessionsState}
            user={user}
          />
        )}
      </div>
    </details>
  );
}
