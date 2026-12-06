import "server-only";
import { env } from "@/lib/env";

/**
 * Cloudflare Turnstile. Optional in development, strongly recommended for the
 * public launch. When no secret is configured the check is skipped and the
 * honeypot plus throttling still apply.
 */
export async function verifyTurnstile(
  token: string | undefined,
  ip: string,
): Promise<boolean> {
  if (!env.turnstileSecretKey) return true;
  if (!token) return false;

  try {
    const body = new URLSearchParams({
      secret: env.turnstileSecretKey,
      response: token,
      remoteip: ip,
    });

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body, cache: "no-store" },
    );
    if (!response.ok) return false;

    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch (error) {
    console.error("[turnstile] verification failed:", error);
    return false;
  }
}
