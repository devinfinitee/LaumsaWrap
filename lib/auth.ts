import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import type { AdminRole, AdminUser } from "@/types";
import { env, isAuthConfigured, isDevAdminBypass } from "@/lib/env";
import { getDb } from "@/lib/db/mongo";
import { mapAdminDoc } from "@/lib/db/map";
import { COLLECTIONS, objectId, type AdminDoc } from "@/lib/db/types";

/**
 * Administrator sessions are a signed JWT in an http-only cookie. There is no
 * auth provider: the password is verified against a bcrypt hash stored in the
 * admins collection, and the cookie only proves which admin signed in.
 */

export const ADMIN_SESSION_COOKIE = "fw_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

const DEV_ADMIN: AdminUser = {
  id: "000000000000000000000000",
  email: "dev-bypass@localhost",
  display_name: "Local preview",
  role: "owner",
  is_active: true,
  created_at: new Date(0).toISOString(),
};

export function isDevAdmin(): boolean {
  return isDevAdminBypass;
}

function secretKey(): Uint8Array | null {
  if (!isAuthConfigured) return null;
  return new TextEncoder().encode(env.authSecret);
}

export async function createSessionToken(
  admin: Pick<AdminUser, "id" | "email" | "role">,
): Promise<string | null> {
  const key = secretKey();
  if (!key) return null;

  return new SignJWT({ email: admin.email, role: admin.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export type SessionClaims = {
  sub: string;
  email: string;
  role: AdminRole;
};

export async function readSessionToken(
  token: string,
): Promise<SessionClaims | null> {
  const key = secretKey();
  if (!key) return null;

  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role as AdminRole,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set({
    name: ADMIN_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set({
    name: ADMIN_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * The authoritative identity check. The token only names the admin; the record
 * is re-read so a deactivated account loses access immediately.
 */
export const getCurrentAdmin = cache(async (): Promise<AdminUser | null> => {
  if (isDevAdminBypass) return DEV_ADMIN;

  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;

  const claims = await readSessionToken(token);
  if (!claims) return null;

  const adminId = objectId(claims.sub);
  if (!adminId) return null;

  const db = await getDb();
  if (!db) return null;

  const doc = await db
    .collection<AdminDoc>(COLLECTIONS.admins)
    .findOne({ _id: adminId });
  if (!doc || !doc.is_active) return null;

  return mapAdminDoc(doc);
});

export function hasRole(admin: AdminUser, roles: AdminRole[]): boolean {
  return roles.includes(admin.role);
}

/** Page guard: redirects instead of rendering an error. */
export async function requireAdminPage(
  roles: AdminRole[] = ["owner", "admin", "moderator"],
): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  if (!hasRole(admin, roles)) redirect("/admin?denied=1");
  return admin;
}

/** Action guard: returns null so the caller can produce a typed error. */
export async function requireAdminAction(
  roles: AdminRole[] = ["owner", "admin", "moderator"],
): Promise<AdminUser | null> {
  const admin = await getCurrentAdmin();
  if (!admin || !hasRole(admin, roles)) return null;
  return admin;
}
