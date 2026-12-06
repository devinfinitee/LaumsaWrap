"use server";

import { redirect } from "next/navigation";
import { compare } from "bcryptjs";
import type { ActionResult } from "@/types";
import { isAuthConfigured, isMongoConfigured } from "@/lib/env";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, hex, type AdminDoc } from "@/lib/db/types";
import {
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { adminLoginSchema, zodFieldErrors } from "@/lib/validations/schemas";

/**
 * A real bcrypt hash compared against when the email is unknown, so a missing
 * account and a wrong password take the same time. The value is a hash of a
 * random string nobody knows.
 */
const DUMMY_HASH = "$2b$10$2qCHHEH6o/bT4QchEsdzLuH.FvuI2n5Eq8mmMvYEv.hq6QyYx3FKS";

export async function signInAdmin(raw: unknown): Promise<ActionResult> {
  const parsed = adminLoginSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        message: "Check your email and password.",
        fieldErrors: zodFieldErrors(parsed.error),
      },
    };
  }

  if (!isMongoConfigured) {
    return {
      ok: false,
      error: {
        message:
          "The database is not connected yet. Add MONGODB_URI to enable sign in.",
      },
    };
  }

  if (!isAuthConfigured) {
    return {
      ok: false,
      error: {
        message:
          "AUTH_SECRET is missing or shorter than 32 characters. Add it to enable sign in.",
      },
    };
  }

  const db = await getDb();
  if (!db) {
    return {
      ok: false,
      error: { message: "The database could not be reached. Try again shortly." },
    };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const doc = await db
    .collection<AdminDoc>(COLLECTIONS.admins)
    .findOne({ email });

  const matches = await compare(
    parsed.data.password,
    doc?.password_hash ?? DUMMY_HASH,
  );

  if (!doc || !matches || !doc.is_active) {
    return {
      ok: false,
      error: {
        message: "That email and password do not match an active account.",
      },
    };
  }

  const token = await createSessionToken({
    id: hex(doc._id),
    email: doc.email,
    role: doc.role,
  });

  if (!token) {
    return {
      ok: false,
      error: { message: "Sessions are not configured. Check AUTH_SECRET." },
    };
  }

  await setSessionCookie(token);
  return { ok: true, data: null };
}

export async function signOutAdmin(): Promise<void> {
  await clearSessionCookie();
  redirect("/admin/login");
}
