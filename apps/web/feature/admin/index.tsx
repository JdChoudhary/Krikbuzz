"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { FormAlert } from "~/feature/auth/components/shared";
import { authApiBaseUrl, authClient } from "~/feature/auth/lib/auth-client";

import {
  AdminAccessScreen,
  AdminHeader,
  AdminLoading,
  ImpersonationNotice,
  SimulatePanel,
  UserList,
  UserSearch,
} from "./components";
import { errorMessage, roleIncludes } from "./lib/admin-utils";
import {
  PAGE_SIZE,
  type AdminFeedback,
  type AdminSession,
  type AdminUser,
  type SessionsState,
  type SimulateResult,
} from "./lib/types";

export function AdminDashboard() {
  const router = useRouter();
  const sessionQuery = authClient.useSession();
  const sessionData = sessionQuery.data;
  const sessionUser = sessionData?.user;
  const isAdmin = roleIncludes(sessionUser?.role, "admin");
  const isImpersonating = Boolean(sessionData?.session?.impersonatedBy);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const request = useRef(0);
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banTargetId, setBanTargetId] = useState<string | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banDuration, setBanDuration] = useState("");

  const [sessionsOpenUserId, setSessionsOpenUserId] = useState<string | null>(null);
  const [sessionsByUser, setSessionsByUser] = useState<Record<string, SessionsState>>({});
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const [simulatePending, setSimulatePending] = useState(false);
  const [simulateResult, setSimulateResult] = useState<string | null>(null);
  const [simulateError, setSimulateError] = useState<string | null>(null);

  const [stopPending, setStopPending] = useState(false);
  const [impersonationError, setImpersonationError] = useState<string | null>(null);

  const refreshUsers = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  const loadUsers = useCallback(async () => {
    const id = ++request.current;
    setLoadingUsers(true);
    setUsersError(null);
    try {
      const result = await authClient.admin.listUsers({
        query: {
          limit: PAGE_SIZE,
          ...(filter === "all"
            ? {}
            : {
                filterField: filter === "banned" ? "banned" : "role",
                filterOperator: "eq" as const,
                filterValue: filter === "banned" ? true : filter,
              }),
          offset: page * PAGE_SIZE,
          sortBy: "createdAt",
          sortDirection: "desc",
          ...(search
            ? {
                searchValue: search,
                searchField: "email" as const,
                searchOperator: "contains" as const,
              }
            : {}),
        },
      });

      if (id !== request.current) return;
      if (result.error) {
        setUsersError(errorMessage(result.error, "Could not load users."));
        setUsers([]);
        setTotal(0);
        return;
      }

      const data = result.data as { users?: AdminUser[]; total?: number } | undefined;
      if (page > 0 && !data?.users?.length) {
        setPage(Math.max(0, Math.ceil((data?.total ?? 0) / PAGE_SIZE) - 1));
        return;
      }
      setUsers(data?.users ?? []);
      setTotal(data?.total ?? 0);
    } catch (error) {
      if (id !== request.current) return;
      setUsersError(errorMessage(error, "Could not reach the auth server. Try again."));
      setUsers([]);
      setTotal(0);
    } finally {
      if (id === request.current) setLoadingUsers(false);
    }
  }, [page, search, filter]);

  useEffect(() => {
    if (!sessionUser || !isAdmin || isImpersonating) return;
    void loadUsers();
  }, [isAdmin, isImpersonating, loadUsers, reloadKey, sessionUser]);

  const reportError = (error: unknown, fallback: string) => {
    setFeedback({ tone: "error", message: errorMessage(error, fallback) });
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim());
    refreshUsers();
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearch("");
    setPage(0);
    refreshUsers();
  };

  const handleBanSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!banTargetId) return;
    setBusyAction(`ban:${banTargetId}`);
    setFeedback(null);
    try {
      const banExpiresIn = banDuration ? Number(banDuration) : undefined;
      const { error } = await authClient.admin.banUser({
        userId: banTargetId,
        ...(banReason.trim() ? { banReason: banReason.trim() } : {}),
        ...(banExpiresIn ? { banExpiresIn } : {}),
      });
      if (error) {
        reportError(error, "Could not ban this user.");
        return;
      }
      setFeedback({ tone: "success", message: "User banned." });
      setBanTargetId(null);
      setBanReason("");
      setBanDuration("");
      setSessionsOpenUserId((current) => (current === banTargetId ? null : current));
      setSessionsByUser((current) => {
        const next = { ...current };
        delete next[banTargetId];
        return next;
      });
      refreshUsers();
    } catch (error) {
      reportError(error, "Could not ban this user.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnban = async (userId: string) => {
    setBusyAction(`unban:${userId}`);
    setFeedback(null);
    try {
      const { error } = await authClient.admin.unbanUser({ userId });
      if (error) {
        reportError(error, "Could not unban this user.");
        return;
      }
      setFeedback({ tone: "success", message: "User unbanned." });
      refreshUsers();
    } catch (error) {
      reportError(error, "Could not unban this user.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleImpersonate = async (userId: string) => {
    setBusyAction(`impersonate:${userId}`);
    setFeedback(null);
    setImpersonationError(null);
    try {
      const { error } = await authClient.admin.impersonateUser({ userId });
      if (error) {
        reportError(error, "Could not impersonate this user.");
        return;
      }
      await sessionQuery.refetch();
      router.refresh();
    } catch (error) {
      reportError(error, "Could not impersonate this user.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleStopImpersonating = async () => {
    setStopPending(true);
    setImpersonationError(null);
    try {
      const { error } = await authClient.admin.stopImpersonating();
      if (error) {
        setImpersonationError(errorMessage(error, "Could not stop impersonating."));
        return;
      }
      await sessionQuery.refetch();
      refreshUsers();
      router.refresh();
    } catch (error) {
      setImpersonationError(errorMessage(error, "Could not stop impersonating."));
    } finally {
      setStopPending(false);
    }
  };

  const handleToggleSessions = async (userId: string) => {
    if (sessionsOpenUserId === userId) {
      setSessionsOpenUserId(null);
      return;
    }
    setSessionsOpenUserId(userId);
    setSessionsByUser((current) => ({
      ...current,
      [userId]: {
        loading: true,
        error: null,
        sessions: current[userId]?.sessions ?? [],
      },
    }));
    setBusyAction(`sessions:${userId}`);
    try {
      const { data, error } = await authClient.admin.listUserSessions({ userId });
      if (error) {
        setSessionsByUser((current) => ({
          ...current,
          [userId]: {
            loading: false,
            error: errorMessage(error, "Could not load sessions."),
            sessions: [],
          },
        }));
        return;
      }
      const sessions = (data as { sessions?: AdminSession[] } | undefined)?.sessions ?? [];
      setSessionsByUser((current) => ({
        ...current,
        [userId]: { loading: false, error: null, sessions },
      }));
    } catch (error) {
      setSessionsByUser((current) => ({
        ...current,
        [userId]: {
          loading: false,
          error: errorMessage(error, "Could not load sessions."),
          sessions: [],
        },
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeSession = async (userId: string, sessionToken: string) => {
    setBusyAction(`revoke:${userId}`);
    setFeedback(null);
    try {
      const { error } = await authClient.admin.revokeUserSession({ sessionToken });
      if (error) {
        reportError(error, "Could not revoke this session.");
        return;
      }
      setSessionsByUser((current) => {
        const state = current[userId];
        if (!state) return current;
        return {
          ...current,
          [userId]: {
            ...state,
            sessions: state.sessions.filter((session) => session.token !== sessionToken),
          },
        };
      });
      setFeedback({ tone: "success", message: "Session revoked." });
    } catch (error) {
      reportError(error, "Could not revoke this session.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeAllSessions = async (userId: string) => {
    setBusyAction(`revoke-all:${userId}`);
    setFeedback(null);
    try {
      const { error } = await authClient.admin.revokeUserSessions({ userId });
      if (error) {
        reportError(error, "Could not revoke the sessions.");
        return;
      }
      setSessionsByUser((current) => {
        const state = current[userId];
        if (!state) return current;
        return { ...current, [userId]: { ...state, sessions: [] } };
      });
      setFeedback({ tone: "success", message: "All sessions revoked." });
    } catch (error) {
      reportError(error, "Could not revoke the sessions.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSetRole = async (userId: string, role: "admin" | "fan") => {
    setBusyAction(`role:${userId}`);
    setFeedback(null);
    try {
      // The admin client types default roles as "user" | "admin"; this app uses "fan".
      const { error } = await authClient.admin.setRole({
        userId,
        role: role as unknown as "admin" | "user",
      });
      if (error) {
        reportError(error, "Could not change this user's role.");
        return;
      }
      setFeedback({ tone: "success", message: `Role changed to ${role}.` });
      refreshUsers();
    } catch (error) {
      reportError(error, "Could not change this user's role.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteConfirm = async (userId: string) => {
    setBusyAction(`delete:${userId}`);
    setFeedback(null);
    try {
      const { error } = await authClient.admin.removeUser({ userId });
      if (error) {
        reportError(error, "Could not remove this user.");
        return;
      }
      setDeleteConfirmId(null);
      setSessionsOpenUserId((current) => (current === userId ? null : current));
      setSessionsByUser((current) => {
        const next = { ...current };
        delete next[userId];
        return next;
      });
      setFeedback({ tone: "success", message: "User removed." });
      refreshUsers();
    } catch (error) {
      reportError(error, "Could not remove this user.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulate = async () => {
    setSimulatePending(true);
    setSimulateResult(null);
    setSimulateError(null);
    try {
      const response = await fetch(`${authApiBaseUrl}/api/matches/demo/simulate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => null)) as SimulateResult | null;
      if (!response.ok) {
        setSimulateError(payload?.error ?? `Simulation failed with status ${response.status}.`);
        return;
      }
      if (payload) {
        const overBall =
          payload.overNumber !== undefined && payload.ballInOver !== undefined
            ? `${payload.overNumber}.${payload.ballInOver}`
            : "next ball";
        setSimulateResult(
          `Ball #${payload.seq ?? "?"} at over ${overBall}: ${payload.deliveryType ?? "legal"} ${payload.runs ?? 0} run${payload.runs === 1 ? "" : "s"}${payload.isWicket ? " and a wicket" : ""}. Score ${payload.totalRuns ?? 0}/${payload.totalWickets ?? 0}.`,
        );
      } else {
        setSimulateResult("Simulated one ball for the demo match.");
      }
    } catch (error) {
      setSimulateError(errorMessage(error, "Could not reach the simulation endpoint."));
    } finally {
      setSimulatePending(false);
    }
  };

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  };

  if (sessionQuery.isPending) {
    return <AdminLoading />;
  }

  if (!sessionUser) {
    return <AdminAccessScreen signedIn={false} />;
  }

  if (isImpersonating) {
    return (
      <ImpersonationNotice
        error={impersonationError}
        name={sessionUser.name}
        onStop={handleStopImpersonating}
        pending={stopPending}
      />
    );
  }

  if (!isAdmin) {
    return <AdminAccessScreen nonAdminEmail={sessionUser.email} signedIn />;
  }

  return (
    <div className="min-h-svh bg-muted/40 text-foreground [&_button:enabled]:cursor-pointer [&_button]:transition-colors [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-ring">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-card focus:p-3"
        href="#main-content"
      >
        Skip to dashboard
      </a>
      <AdminHeader adminName={sessionUser.name} onSignOut={handleSignOut} />
      <main
        className="mx-auto max-w-6xl space-y-5 px-4 pb-14 pt-6 sm:space-y-7 sm:px-8 sm:pt-9"
        id="main-content"
      >
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin dashboard</h1>
        <SimulatePanel
          error={simulateError}
          onSimulate={handleSimulate}
          pending={simulatePending}
          result={simulateResult}
        />

        <section
          className="min-w-0 rounded-2xl border bg-card shadow-sm"
          aria-labelledby="admin-users-heading"
        >
          <div className="flex flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <h2
              id="admin-users-heading"
              className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"
            >
              User accounts
              {!loadingUsers && !usersError && (
                <span className="rounded-md bg-muted px-2 py-1 text-xs font-semibold tabular-nums text-muted-foreground">
                  {total.toLocaleString()}
                </span>
              )}
            </h2>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row lg:w-[590px]">
              <UserSearch
                loading={loadingUsers}
                onChange={setSearchInput}
                onClear={handleClearSearch}
                onRefresh={refreshUsers}
                onSubmit={handleSearchSubmit}
                value={searchInput}
              />

              <select
                aria-label="Filter accounts"
                className="h-11 cursor-pointer rounded-lg border border-input bg-background px-3 text-sm font-medium"
                value={filter}
                onChange={(e) => {
                  setPage(0);
                  setFilter(e.target.value);
                }}
              >
                <option value="all">All accounts</option>
                <option value="fan">Fans</option>
                <option value="admin">Admins</option>
                <option value="banned">Banned</option>
              </select>
            </div>
          </div>
          {(search || filter !== "all") && (
            <div className="flex items-center justify-between gap-3 px-4 pb-2 text-sm sm:px-6">
              <p className="break-all text-muted-foreground">
                {search ? "Email contains “" + search + "”" : "Filtered accounts"}
              </p>
              <button
                type="button"
                className="min-h-11 shrink-0 font-medium underline"
                onClick={() => {
                  setFilter("all");
                  handleClearSearch();
                }}
              >
                Clear filters
              </button>
            </div>
          )}
          {feedback && (
            <div className="px-4 pb-4 sm:px-6" role="status">
              <FormAlert tone={feedback.tone}>{feedback.message}</FormAlert>
            </div>
          )}
          <UserList
            banDuration={banDuration}
            banReason={banReason}
            banTargetId={banTargetId}
            busyAction={busyAction}
            currentUserId={sessionUser.id}
            deleteConfirmId={deleteConfirmId}
            error={usersError}
            hasSearch={Boolean(search) || filter !== "all"}
            loading={loadingUsers}
            onBanClose={() => {
              setBanTargetId(null);
              setBanReason("");
              setBanDuration("");
            }}
            onBanDurationChange={setBanDuration}
            onBanOpen={(userId) => {
              setBanTargetId(userId);
              setBanReason("");
              setBanDuration("");
              setDeleteConfirmId(null);
            }}
            onBanReasonChange={setBanReason}
            onBanSubmit={handleBanSubmit}
            onClearSearch={() => {
              setFilter("all");
              handleClearSearch();
            }}
            onDeleteCancel={() => setDeleteConfirmId(null)}
            onDeleteConfirm={handleDeleteConfirm}
            onDeleteOpen={(userId) => {
              setDeleteConfirmId(userId);
              setBanTargetId(null);
            }}
            onImpersonate={handleImpersonate}
            onNextPage={() => setPage((current) => current + 1)}
            onPrevPage={() => setPage((current) => Math.max(0, current - 1))}
            onRetry={refreshUsers}
            onRevokeAllSessions={handleRevokeAllSessions}
            onRevokeSession={handleRevokeSession}
            onSetRole={handleSetRole}
            onToggleSessions={handleToggleSessions}
            onUnban={handleUnban}
            page={page}
            pageSize={PAGE_SIZE}
            sessionsByUser={sessionsByUser}
            sessionsOpenUserId={sessionsOpenUserId}
            total={total}
            users={users}
          />
        </section>
      </main>
    </div>
  );
}
