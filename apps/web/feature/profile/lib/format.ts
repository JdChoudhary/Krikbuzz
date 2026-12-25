export interface ProfileUser {
  name: string;
  email: string;
  role?: string | null;
  createdAt: string | Date;
}

export const PROFILE_NAME_MAX = 60;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "K";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

export function isAdminRole(role?: string | null): boolean {
  return (role ?? "")
    .split(",")
    .map((value) => value.trim())
    .includes("admin");
}

export function formatMemberSince(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function validateProfileName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Enter a display name.";
  if (name.length > PROFILE_NAME_MAX) return `Use ${PROFILE_NAME_MAX} characters or fewer.`;
  if (/[\u0000-\u001f\u007f]/.test(name)) return "Remove unsupported characters.";
  return null;
}
