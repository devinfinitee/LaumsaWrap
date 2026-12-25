import "server-only";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, type ThrottleDoc } from "@/lib/db/types";

const ONE_DAY_MS = 86_400_000;

async function recentCount(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  bucket: string,
  key: string,
  windowSeconds: number,
): Promise<number> {
  return db.collection<ThrottleDoc>(COLLECTIONS.throttle).countDocuments({
    bucket,
    key_hash: key,
    created_at: { $gt: new Date(Date.now() - windowSeconds * 1000) },
  });
}

async function pruneExpired(): Promise<void> {
  if (Math.random() >= 0.05) return;
  const db = await getDb();
  if (!db) return;
  await db.collection<ThrottleDoc>(COLLECTIONS.throttle).deleteMany({
    created_at: { $lt: new Date(Date.now() - ONE_DAY_MS) },
  });
}

/**
 * Read-only limit check. Use this before doing work, then call
 * `recordRateLimit` only when the action actually succeeds. That way form
 * errors, duplicate attempts or a failed human check do not burn a visitor's
 * allowance.
 */
export async function checkRateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const db = await getDb();
  if (!db) return true;

  try {
    const used = await recentCount(db, bucket, key, windowSeconds);
    return used < limit;
  } catch (error) {
    console.error("[throttle] check unavailable:", (error as Error).message);
    return true;
  }
}

/** Records one completed action against a bucket. Best effort, never throws. */
export async function recordRateLimit(bucket: string, key: string): Promise<void> {
  const db = await getDb();
  if (!db) return;

  try {
    await db
      .collection<ThrottleDoc>(COLLECTIONS.throttle)
      .insertOne({ bucket, key_hash: key, created_at: new Date() });
    await pruneExpired();
  } catch (error) {
    console.error("[throttle] record failed:", (error as Error).message);
  }
}

/**
 * Database-backed throttling. Serverless instances share no memory, so a
 * collection of timestamps is the only reliable counter. Two requests racing
 * each other can both be counted, which may let one extra request through;
 * that is an acceptable trade for not adding a lock. If the database is
 * unavailable we fail open: validation, the honeypot and Turnstile still run,
 * and blocking every student because of a backend outage would be worse.
 */
export async function consumeRateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const db = await getDb();
  if (!db) return true;

  try {
    const used = await recentCount(db, bucket, key, windowSeconds);
    if (used >= limit) return false;

    await db
      .collection<ThrottleDoc>(COLLECTIONS.throttle)
      .insertOne({ bucket, key_hash: key, created_at: new Date() });

    await pruneExpired();
    return true;
  } catch (error) {
    console.error("[throttle] unavailable:", (error as Error).message);
    return true;
  }
}
