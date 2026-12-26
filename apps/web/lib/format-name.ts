/**
 * Turns an all-uppercase display name such as "JAGDEEP" into "Jagdeep".
 * Mixed-case names are returned unchanged.
 */
export function formatDisplayName(name: string): string {
  const trimmed = name.trim();
  const letters = trimmed.replace(/[^\p{L}]/gu, "");
  if (!letters || letters !== letters.toUpperCase() || letters === letters.toLowerCase()) {
    return trimmed;
  }
  return trimmed
    .toLowerCase()
    .replace(
      /(^|[\s'-])(\p{L})/gu,
      (_match, prefix: string, letter: string) => prefix + letter.toUpperCase(),
    );
}
