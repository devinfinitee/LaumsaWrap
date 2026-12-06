import "server-only";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, type ThrottleDoc } from "@/lib/db/types";

const ONE_DAY_MS = 86_400_000;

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

  const collection = db.collection<ThrottleDoc>(COLLECTIONS.throttle);
  const since = new Date(Date.now() - windowSeconds * 1000);

  try {
    const used = await collection.countDocuments({
      bucket,
      key_hash: key,
      created_at: { $gt: since },
    });

    if (used >= limit) return false;

    await collection.insertOne({ bucket, key_hash: key, created_at: new Date() });

    // Opportunistic cleanup keeps the collection small without a cron job.
    if (Math.random() < 0.05) {
      await collection.deleteMany({
        created_at: { $lt: new Date(Date.now() - ONE_DAY_MS) },
      });
    }

    return true;
  } catch (error) {
    console.error("[throttle] unavailable:", (error as Error).message);
    return true;
  }
}
