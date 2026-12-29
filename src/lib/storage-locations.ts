import 'server-only';
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { withTenant, type TenantCtx } from '@/db/tenant';
import { purchases, storageLocations } from '@/db/schema';
import { isUnknownLocation, pgError } from '@/lib/pg-errors';

export interface StorageLocation {
  id: number;
  room: string;
  shelf: string;
  compartment: string;
  label: string;
  /** Copies kept here that are not sold. */
  copyCount: number;
}

export type StorageLocationInput = Pick<StorageLocation, 'room' | 'shelf' | 'compartment'>;

export class StorageLocationError extends Error {
  constructor(
    public readonly reason: 'duplicate' | 'not_found' | 'in_use',
    message: string,
  ) {
    super(message);
    this.name = 'StorageLocationError';
  }
}

/** "Laden · Regal 3 · Fach B". NULL without a location; needs storage_locations in the query. */
export const storageLabelSql = sql<string | null>`nullif(concat_ws(' · ', ${storageLocations.room}, nullif(${storageLocations.shelf}, ''), nullif(${storageLocations.compartment}, '')), '')`;

function rethrowDuplicate(err: unknown): never {
  if (pgError(err).code === '23505') {
    throw new StorageLocationError('duplicate', 'Diesen Lagerort gibt es schon.');
  }
  throw err;
}

const notFound = () => new StorageLocationError('not_found', 'Dieser Lagerort existiert nicht mehr.');

export async function listStorageLocations(ctx: TenantCtx): Promise<StorageLocation[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({
        id: storageLocations.id,
        room: storageLocations.room,
        shelf: storageLocations.shelf,
        compartment: storageLocations.compartment,
        copyCount: sql<number>`count(${purchases.id})::int`,
      })
      .from(storageLocations)
      .leftJoin(
        purchases,
        and(eq(purchases.storageLocationId, storageLocations.id), ne(purchases.status, 'verkauft')),
      )
      .where(eq(storageLocations.tenantId, ctx.tenantId))
      .groupBy(storageLocations.id)
      .orderBy(asc(storageLocations.id));

    // Sorted here because "Regal 10" belongs after "Regal 2", which the column collation gets wrong.
    return rows
      .map((r) => ({ ...r, label: [r.room, r.shelf, r.compartment].filter(Boolean).join(' · ') }))
      .sort((a, b) => a.label.localeCompare(b.label, 'de', { numeric: true }));
  });
}

export async function createStorageLocation(
  ctx: TenantCtx,
  input: StorageLocationInput,
): Promise<{ id: number }> {
  return withTenant(ctx, async (tx) => {
    try {
      const [row] = await tx
        .insert(storageLocations)
        .values({ tenantId: ctx.tenantId, ...input })
        .returning({ id: storageLocations.id });
      return { id: row!.id };
    } catch (err) {
      return rethrowDuplicate(err);
    }
  });
}

export async function updateStorageLocation(
  ctx: TenantCtx,
  id: number,
  input: StorageLocationInput,
): Promise<void> {
  await withTenant(ctx, async (tx) => {
    try {
      const updated = await tx
        .update(storageLocations)
        .set(input)
        .where(and(eq(storageLocations.id, id), eq(storageLocations.tenantId, ctx.tenantId)))
        .returning({ id: storageLocations.id });
      if (updated.length === 0) throw notFound();
    } catch (err) {
      rethrowDuplicate(err);
    }
  });
}

/** Refused while unsold copies are kept there: they would lose their place without anyone noticing. */
export async function deleteStorageLocation(ctx: TenantCtx, id: number): Promise<void> {
  await withTenant(ctx, async (tx) => {
    // The lock makes a concurrent assignment wait: its foreign key check needs this row.
    const [loc] = await tx
      .select({ id: storageLocations.id })
      .from(storageLocations)
      .where(and(eq(storageLocations.id, id), eq(storageLocations.tenantId, ctx.tenantId)))
      .for('update');
    if (!loc) throw notFound();

    const here = and(eq(purchases.storageLocationId, id), eq(purchases.tenantId, ctx.tenantId));
    const [used] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(purchases)
      .where(and(here, ne(purchases.status, 'verkauft')));
    if (used!.n > 0) {
      throw new StorageLocationError(
        'in_use',
        `Hier ${used!.n === 1 ? 'liegt noch 1 Exemplar' : `liegen noch ${used!.n} Exemplare`}. Bitte erst umlagern.`,
      );
    }

    await tx.update(purchases).set({ storageLocationId: null }).where(here);
    await tx
      .delete(storageLocations)
      .where(and(eq(storageLocations.id, id), eq(storageLocations.tenantId, ctx.tenantId)));
  });
}

/** Moves copies to a location (null = none). Sold copies are skipped. Returns how many moved. */
export async function assignStorageLocation(
  ctx: TenantCtx,
  purchaseIds: number[],
  storageLocationId: number | null,
): Promise<number> {
  return withTenant(ctx, async (tx) => {
    try {
      const moved = await tx
        .update(purchases)
        .set({ storageLocationId, updatedAt: new Date() })
        .where(
          and(
            inArray(purchases.id, purchaseIds),
            eq(purchases.tenantId, ctx.tenantId),
            ne(purchases.status, 'verkauft'),
          ),
        )
        .returning({ id: purchases.id });
      return moved.length;
    } catch (err) {
      if (isUnknownLocation(err)) throw notFound();
      throw err;
    }
  });
}
