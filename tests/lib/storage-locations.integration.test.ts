import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { isUnknownLocation } from '@/lib/pg-errors';
import { seedTenant, setupTestDatabase } from '../helpers/db';

let lib: typeof import('@/lib/storage-locations');
let copies: typeof import('@/lib/copies');
let inventory: typeof import('@/lib/inventory');
let createCollection: (typeof import('@/lib/collections'))['createCollection'];
let withTenant: (typeof import('@/db/tenant'))['withTenant'];
let schema: typeof import('@/db/schema');
let ent: (typeof import('@/lib/gating'))['UNLIMITED_ENTITLEMENTS'];
let teardown: (() => Promise<void>) | undefined;

beforeAll(async () => {
  const db = await setupTestDatabase();
  teardown = db.teardown;
  vi.resetModules();
  lib = await import('@/lib/storage-locations');
  copies = await import('@/lib/copies');
  inventory = await import('@/lib/inventory');
  ({ createCollection } = await import('@/lib/collections'));
  ({ withTenant } = await import('@/db/tenant'));
  schema = await import('@/db/schema');
  ({ UNLIMITED_ENTITLEMENTS: ent } = await import('@/lib/gating'));
}, 120_000);

afterAll(async () => {
  await teardown?.();
});

type Ctx = { tenantId: number; userId: null };

async function tenant(slug: string): Promise<Ctx> {
  return { tenantId: (await seedTenant({ slug, name: slug })).tenantId, userId: null };
}

async function buy(ctx: Ctx, titles: string[], storageLocationId: number | null = null) {
  const { purchaseIds } = await createCollection(
    ctx,
    {
      sellerName: 'S',
      storageLocationId,
      items: titles.map((title) => ({
        release: {
          discogsId: null, title, artist: 'A', country: null, year: null,
          format: 'Vinyl', genre: [], label: [], coverImage: null,
        },
        purchasePrice: '1.00', targetPrice: '5.00',
        conditionRecord: 5, conditionCover: 5, listOnDiscogs: false,
      })),
    },
    ent,
  );
  return purchaseIds;
}

const place = (room: string, shelf = '', compartment = '') => ({ room, shelf, compartment });

async function markSold(ctx: Ctx, purchaseId: number) {
  await withTenant(ctx, (tx) =>
    tx.update(schema.purchases).set({ status: 'verkauft' }).where(eq(schema.purchases.id, purchaseId)),
  );
}

describe('storage locations', () => {
  it('lists places in natural order with the number of unsold copies', async () => {
    const ctx = await tenant('order');
    await lib.createStorageLocation(ctx, place('Laden', 'Regal 10'));
    const { id } = await lib.createStorageLocation(ctx, place('Laden', 'Regal 2', 'Fach B'));
    const [sold] = await buy(ctx, ['One', 'Two', 'Three'], id);
    await markSold(ctx, sold!);

    const list = await lib.listStorageLocations(ctx);
    expect(list.map((l) => [l.label, l.copyCount])).toEqual([
      ['Laden · Regal 2 · Fach B', 2],
      ['Laden · Regal 10', 0],
    ]);
  });

  it('rejects the same place twice, ignoring case, on create and on rename', async () => {
    const ctx = await tenant('dup');
    await lib.createStorageLocation(ctx, place('Laden'));
    const { id } = await lib.createStorageLocation(ctx, place('Keller'));
    await expect(lib.createStorageLocation(ctx, place('laden'))).rejects.toMatchObject({ reason: 'duplicate' });
    await expect(lib.updateStorageLocation(ctx, id, place('LADEN'))).rejects.toMatchObject({ reason: 'duplicate' });
  });

  it('refuses to delete a place that holds unsold copies, allows it once they are sold', async () => {
    const ctx = await tenant('delete');
    const { id } = await lib.createStorageLocation(ctx, place('Laden'));
    const [copy] = await buy(ctx, ['Held'], id);
    await expect(lib.deleteStorageLocation(ctx, id)).rejects.toMatchObject({ reason: 'in_use' });
    await markSold(ctx, copy!);
    await lib.deleteStorageLocation(ctx, id);
    expect(await lib.listStorageLocations(ctx)).toEqual([]);
  });

  it('assigns copies, skips sold ones, and filters the stock by place', async () => {
    const ctx = await tenant('assign');
    const { id } = await lib.createStorageLocation(ctx, place('Laden', 'Regal 1'));
    const [a, sold, c] = await buy(ctx, ['Aa', 'Bb', 'Cc']);
    await markSold(ctx, sold!);

    expect(await lib.assignStorageLocation(ctx, [a!, sold!], id)).toBe(1);

    const here = await inventory.listInventory(ctx, { location: id });
    expect(here.rows.map((r) => [r.copyId, r.storageLocation])).toEqual([[a, 'Laden · Regal 1']]);
    expect((await inventory.inventoryAggregates(ctx, { location: id })).total).toBe(1);
    const without = await inventory.listInventory(ctx, { location: 'none', status: 'verfuegbar' });
    expect(without.rows.map((r) => [r.copyId, r.storageLocation])).toEqual([[c, null]]);
  });

  it('keeps the place when a copy is duplicated and clears it on request', async () => {
    const ctx = await tenant('duplicate');
    const { id } = await lib.createStorageLocation(ctx, place('Laden'));
    const [copy] = await buy(ctx, ['Dup'], id);
    await copies.duplicateCopy(ctx, copy!);
    expect((await lib.listStorageLocations(ctx))[0]!.copyCount).toBe(2);
    await copies.updatePurchase(ctx, copy!, { storageLocationId: null });
    expect((await lib.listStorageLocations(ctx))[0]!.copyCount).toBe(1);
  });

  it("neither shows nor accepts another tenant's place", async () => {
    const a = await tenant('iso-a');
    const b = await tenant('iso-b');
    const { id } = await lib.createStorageLocation(a, place('Laden'));
    const [copyOfB] = await buy(b, ['Foreign']);

    expect(await lib.listStorageLocations(b)).toEqual([]);
    await expect(lib.updateStorageLocation(b, id, place('X'))).rejects.toMatchObject({ reason: 'not_found' });
    await expect(lib.deleteStorageLocation(b, id)).rejects.toMatchObject({ reason: 'not_found' });
    await expect(lib.assignStorageLocation(b, [copyOfB!], id)).rejects.toMatchObject({ reason: 'not_found' });
    await expect(copies.updatePurchase(b, copyOfB!, { storageLocationId: id })).rejects.toMatchObject({
      reason: 'invalid_location',
    });
    await expect(buy(b, ['Batch'], id)).rejects.toSatisfy(isUnknownLocation);
    // A foreign copy id is ignored, not moved.
    expect(await lib.assignStorageLocation(a, [copyOfB!], id)).toBe(0);
  });
});
