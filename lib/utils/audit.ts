import "server-only";
import type { AdminUser } from "@/types";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, objectId, type AuditDoc } from "@/lib/db/types";

type AuditInput = {
  actor: AdminUser | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Every significant administrator action writes here. The collection is
 * append-only and only readable through the owner-only audit screen.
 */
export async function writeAudit({
  actor,
  action,
  entityType,
  entityId,
  metadata = {},
}: AuditInput): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const doc: AuditDoc = {
    actor_id: actor ? objectId(actor.id) : null,
    actor_email: actor?.email ?? null,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    metadata,
    created_at: new Date(),
  };

  try {
    await db.collection<AuditDoc>(COLLECTIONS.audit).insertOne(doc);
  } catch (error) {
    console.error("[audit] failed to write:", (error as Error).message);
  }
}
