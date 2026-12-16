import { and, desc, eq } from "drizzle-orm";
import { atlasItems } from "../../drizzle/schema";
import { getDb } from "../db";

export class AtlasError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}
async function database() {
  const db = await getDb();
  if (!db)
    throw new AtlasError(
      503,
      "Persistent storage is unavailable. Please retry; no changes were saved."
    );
  return db;
}
export async function listItems<T>(owner: string, kind: string): Promise<T[]> {
  const db = await database();
  const rows = await db
    .select()
    .from(atlasItems)
    .where(and(eq(atlasItems.ownerHash, owner), eq(atlasItems.kind, kind)))
    .orderBy(desc(atlasItems.createdAt))
    .limit(200);
  return rows.map(r => r.payload as T);
}
export async function getItem<T>(owner: string, kind: string, id: string) {
  const db = await database();
  const rows = await db
    .select()
    .from(atlasItems)
    .where(
      and(
        eq(atlasItems.id, id),
        eq(atlasItems.ownerHash, owner),
        eq(atlasItems.kind, kind)
      )
    )
    .limit(1);
  if (!rows[0])
    throw new AtlasError(
      404,
      "This item was not found in this browser's private workspace."
    );
  return { value: rows[0].payload as T, version: rows[0].version };
}
export async function createItem<T extends { id: string }>(
  owner: string,
  kind: string,
  value: T
) {
  const db = await database();
  await db
    .insert(atlasItems)
    .values({ id: value.id, ownerHash: owner, kind, payload: value });
  return value;
}
export async function updateItem<T>(
  owner: string,
  kind: string,
  id: string,
  version: number,
  value: T
) {
  const db = await database();
  const result = await db
    .update(atlasItems)
    .set({ payload: value, version: version + 1, updatedAt: new Date() })
    .where(
      and(
        eq(atlasItems.id, id),
        eq(atlasItems.ownerHash, owner),
        eq(atlasItems.kind, kind),
        eq(atlasItems.version, version)
      )
    );
  if (result[0].affectedRows !== 1)
    throw new AtlasError(
      409,
      "This item changed in another tab. Refresh and try again."
    );
  return value;
}
export async function removeItem(owner: string, kind: string, id: string) {
  const db = await database();
  const result = await db
    .delete(atlasItems)
    .where(
      and(
        eq(atlasItems.id, id),
        eq(atlasItems.ownerHash, owner),
        eq(atlasItems.kind, kind)
      )
    );
  if (result[0].affectedRows !== 1)
    throw new AtlasError(404, "Item not found.");
}
