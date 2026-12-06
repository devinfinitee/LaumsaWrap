import "server-only";
import { createHash, randomBytes } from "node:crypto";

export { extractWrappedToken } from "./wrapped-link";

/**
 * 32 random bytes = 256 bits of entropy, well above the 128-bit minimum.
 * Only the SHA-256 hash is stored; the raw token lives in the participant's
 * link and is never written to the database or to logs.
 */
export function generateWrappedToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashWrappedToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}
