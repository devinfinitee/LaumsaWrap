import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/lib/env";

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/** Never store a raw IP. The salt keeps hashes from being reversible by guess. */
export function hashIp(ip: string): string {
  return createHash("sha256")
    .update(`${env.throttleSalt}:${ip}`)
    .digest("hex")
    .slice(0, 40);
}

export function getUserAgent(headers: Headers): string {
  return (headers.get("user-agent") ?? "").slice(0, 300);
}
