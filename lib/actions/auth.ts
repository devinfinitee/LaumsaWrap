"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { compare, hash } from "bcryptjs";
import type { ActionResult, AdminRole } from "@/types";
import { isAuthConfigured, isMongoConfigured } from "@/lib/env";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, hex, type AdminDoc } from "@/lib/db/types";
import {
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { writeAudit } from "@/lib/utils/audit";
import { getClientIp, hashIp } from "@/lib/utils/request";
import { consumeRateLimit } from "@/lib/utils/throttle";
import {
  adminLoginSchema,
  adminSignupSchema,
  zodFieldErrors,
} from "@/lib/validations/schemas";

const BCRYPT_ROUNDS = 12;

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

/**
 * Creates an administrator account from an email and password. The page that
 * calls this is not linked anywhere, so it is intentionally quiet rather than
 * advertised. The first account created becomes the owner, because without one
 * no account could ever manage administrators; every later account is a
 * regular admin.
 */
export async function signUpAdmin(raw: unknown): Promise<ActionResult> {
  const parsed = adminSignupSchema.safeParse(raw);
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
          "The database is not connected yet. Add MONGODB_URI to enable sign up.",
      },
    };
  }

  if (!isAuthConfigured) {
    return {
      ok: false,
      error: {
        message:
          "AUTH_SECRET is missing or shorter than 32 characters. Add it to enable sign up.",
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

  const headerList = await headers();
  const allowed = await consumeRateLimit(
    "admin_signup:ip",
    hashIp(getClientIp(headerList)),
    5,
    3_600,
  );
  if (!allowed) {
    return {
      ok: false,
      error: { message: "Too many sign-up attempts. Please try again later." },
    };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const admins = db.collection<AdminDoc>(COLLECTIONS.admins);

  const existing = await admins.findOne({ email }, { projection: { _id: 1 } });
  if (existing) {
    return {
      ok: false,
      error: { message: "An account with that email already exists." },
    };
  }

  const isFirstAccount = (await admins.countDocuments({})) === 0;
  const role: AdminRole = isFirstAccount ? "owner" : "admin";

  const now = new Date();
  const password_hash = await hash(parsed.data.password, BCRYPT_ROUNDS);

  let insertedId;
  try {
    const result = await admins.insertOne({
      email,
      password_hash,
      display_name: null,
      role,
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    insertedId = result.insertedId;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return {
        ok: false,
        error: { message: "An account with that email already exists." },
      };
    }
    console.error("[signup] failed:", (error as Error).message);
    return {
      ok: false,
      error: { message: "That account could not be created. Please try again." },
    };
  }

  await writeAudit({
    actor: null,
    action: "admin.self_signup",
    entityType: "admin",
    entityId: hex(insertedId),
    metadata: { email, role },
  });

  const token = await createSessionToken({
    id: hex(insertedId),
    email,
    role,
  });
  if (token) await setSessionCookie(token);

  return { ok: true, data: null };
}

export async function signOutAdmin(): Promise<void> {
  await clearSessionCookie();
  redirect("/admin/login");
}
