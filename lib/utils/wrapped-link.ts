/**
 * Accepts either a raw token or a full /wrapped/<token> link. Kept free of
 * server-only imports so the recovery form can use it in the browser.
 */
export function extractWrappedToken(input: string): string {
  const value = input.trim();
  if (!value) return "";

  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    const index = parts.indexOf("wrapped");
    if (index >= 0 && parts[index + 1]) return parts[index + 1];
  } catch {
    // Not a URL. Treat it as a raw token.
  }

  return value;
}
