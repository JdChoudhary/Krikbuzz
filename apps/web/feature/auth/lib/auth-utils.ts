export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD_LENGTH = 8;
export const NETWORK_ERROR_MESSAGE =
  "Could not reach the server. Check your connection and try again.";

export interface AuthErrorLike {
  message?: string;
  status?: number;
  code?: string;
}

export function absoluteUrl(path: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${origin}${cleanPath}`;
}

export function safeRedirect(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  try {
    const url = new URL(value, "http://localhost");
    if (url.origin !== "http://localhost") return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function withRedirect(path: string, redirect: string): string {
  if (redirect === "/") return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}redirect=${encodeURIComponent(redirect)}`;
}

export function authErrorMessage(
  error: AuthErrorLike | null | undefined,
  fallback: string,
): string {
  if (!error) return fallback;
  if (error.status === 429) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (error.code === "EMAIL_NOT_VERIFIED" || error.status === 403) {
    return "Confirm your email first. We sent you a new link.";
  }
  return error.message || fallback;
}

export function passwordStrength(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"] as const;
  return { score, label: labels[score] ?? "Weak" };
}
