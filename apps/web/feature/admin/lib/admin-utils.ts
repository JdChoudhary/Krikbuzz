export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRole(role: string | null | undefined): string {
  const clean = (role ?? "").trim();
  return clean || "fan";
}

export function roleIncludes(role: string | null | undefined, target: string): boolean {
  return (role ?? "")
    .split(",")
    .map((value) => value.trim())
    .includes(target);
}

export function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === "string" && error) return error;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
    const status = (error as { status?: unknown }).status;
    if (status === 401) return "Your session has ended. Sign in again.";
    if (status === 403) return "You do not have admin access.";
  }
  return fallback;
}

export function shortenToken(token: string): string {
  if (token.length <= 12) return token;
  return `${token.slice(0, 8)}…${token.slice(-4)}`;
}

export function describeSessionAgent(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown device";
  if (userAgent.length <= 64) return userAgent;
  return `${userAgent.slice(0, 61)}…`;
}
