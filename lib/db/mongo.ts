import "server-only";
import { MongoClient, type Db } from "mongodb";
import { env } from "@/lib/env";

const globalForMongo = globalThis as unknown as {
  __friendshipMongo?: Promise<MongoClient>;
};

export function isMongoConfigured(): boolean {
  return Boolean(env.mongodbUri);
}

/**
 * One pooled client per process. In development, Next reloads modules often,
 * so the promise is cached on globalThis to avoid opening a connection per
 * edit.
 */
export function getMongoClient(): Promise<MongoClient> | null {
  if (!env.mongodbUri) return null;
  if (!globalForMongo.__friendshipMongo) {
    const client = new MongoClient(env.mongodbUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    const connection = client.connect();
    globalForMongo.__friendshipMongo = connection;
    // A failed connection must not stay cached, or the process would never
    // reconnect after an Atlas blip until the next deploy.
    connection.catch(() => {
      globalForMongo.__friendshipMongo = undefined;
    });
  }
  return globalForMongo.__friendshipMongo;
}

export async function getDb(): Promise<Db | null> {
  const clientPromise = getMongoClient();
  if (!clientPromise) return null;
  try {
    const client = await clientPromise;
    return client.db(env.mongodbDb);
  } catch (error) {
    console.error("[mongo] connection failed:", (error as Error).message);
    return null;
  }
}
