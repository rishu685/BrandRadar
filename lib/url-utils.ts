/**
 * Normalizes user-entered domain/URL strings by prepending `https://` when
 * no protocol scheme is provided (e.g. "ekamapps.com" -> "https://ekamapps.com").
 */
export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}
