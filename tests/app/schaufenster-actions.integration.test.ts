import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { setupTestDatabase, seedTenant } from '../helpers/db';

let actions: typeof import('@/app/(app)/schaufenster/actions');
let lib: typeof import('@/lib/permalinks');
let storefront: typeof import('@/lib/storefront');
let withOwner: (typeof import('@/db/tenant'))['withOwner'];
let permalinks: (typeof import('@/db/schema'))['permalinks'];

let teardown: (() => Promise<void>) | undefined;
let tenantA = 0;
let tenantB = 0;
let userId = 0;
let role: 'admin' | 'mitarbeiter' | 'kunde' = 'mitarbeiter';
let badOrigin = false;

const settings = {
  name: 'Jazz auf Vinyl',
  term: '',
  genre: ['Jazz'],
  format: ['Vinyl'],
  showPrices: false,
  expiresOn: '',
};

const listA = () => lib.listPermalinks({ tenantId: tenantA, userId });
const bySlug = async (slug: string) => (await listA()).find((l) => l.slug === slug);

beforeAll(async () => {
  const db = await setupTestDatabase();
  teardown = db.teardown;
  process.env.DATABASE_URL = db.appUrl;
  process.env.DATABASE_OWNER_URL = db.ownerUrl;

  vi.doMock('@/auth/session', () => ({
    requireSession: async () => ({
      id: userId,
      email: 'staff@demo',
      tenantId: tenantA,
      role,
      isSuperadmin: false,
    }),
  }));
  vi.doMock('next/headers', () => ({
    headers: async () =>
      new Headers(badOrigin ? { origin: 'http://evil.example', host: 'localhost:3000' } : {}),
  }));
  vi.doMock('next/navigation', () => ({
    forbidden: () => {
      throw new Error('FORBIDDEN');
    },
  }));
  vi.doMock('next/cache', () => ({ revalidatePath: () => undefined }));
  vi.resetModules();

  const a = await seedTenant({ slug: 'demo', name: 'Demo' });
  tenantA = a.tenantId;
  userId = a.adminUserId;
  tenantB = (await seedTenant({ slug: 'other', name: 'Other' })).tenantId;
  ({ withOwner } = await import('@/db/tenant'));
  ({ permalinks } = await import('@/db/schema'));
  lib = await import('@/lib/permalinks');
  storefront = await import('@/lib/storefront');
  actions = await import('@/app/(app)/schaufenster/actions');
});

afterAll(async () => {
  await teardown?.();
});

afterEach(() => {
  role = 'mitarbeiter';
  badOrigin = false;
});

describe('schaufenster actions', () => {
  it('staff creates a link that resolves publicly; the same address is refused', async () => {
    expect(await actions.createPermalinkAction('jazz-vinyl', settings)).toEqual({ ok: true });
    const resolved = await storefront.resolvePermalink({ tenantId: tenantA }, 'jazz-vinyl');
    expect(resolved?.title).toBe('Jazz auf Vinyl');
    expect(resolved?.filter.showPrices).toBeUndefined();

    expect(await actions.createPermalinkAction('jazz-vinyl', settings)).toEqual({
      ok: false,
      error: 'Diese Adresse ist schon vergeben.',
    });
  });

  it('a customer can neither create, change nor delete', async () => {
    await actions.createPermalinkAction('fest', settings);
    const link = (await bySlug('fest'))!;
    role = 'kunde';
    await expect(actions.createPermalinkAction('kunde', settings)).rejects.toThrow('FORBIDDEN');
    await expect(
      actions.updatePermalinkAction(link.id, { ...settings, showPrices: true }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(actions.deletePermalinkAction(link.id)).rejects.toThrow('FORBIDDEN');
    expect(await bySlug('fest')).toEqual(link);
    expect(await bySlug('kunde')).toBeUndefined();
  });

  it('a foreign origin changes nothing', async () => {
    badOrigin = true;
    expect(await actions.createPermalinkAction('evil', settings)).toMatchObject({ ok: false });
    expect(await bySlug('evil')).toBeUndefined();
  });

  it('rejects unusable addresses and settings', async () => {
    for (const slug of ['', 'Mit Leerzeichen', '../login', '-a', 'a'.repeat(61)]) {
      expect(await actions.createPermalinkAction(slug, settings)).toMatchObject({ ok: false });
    }
    expect(
      await actions.createPermalinkAction('datum', { ...settings, expiresOn: '2026-02-31' }),
    ).toMatchObject({ ok: false });
    expect(await actions.createPermalinkAction('leer', { ...settings, name: ' ' })).toMatchObject({
      ok: false,
    });
  });

  it('an expired link is gone for visitors but stays listed for staff', async () => {
    await actions.createPermalinkAction('alt', { ...settings, expiresOn: '2020-01-01' });
    expect(await storefront.resolvePermalink({ tenantId: tenantA }, 'alt')).toBeNull();
    expect((await bySlug('alt'))?.expired).toBe(true);
  });

  it('editing keeps a stored title-only filter that the form cannot show', async () => {
    await withOwner((tx) =>
      tx.insert(permalinks).values({ tenantId: tenantA, slug: 'titel', filter: { title: 'Blue' } }),
    );
    const link = (await bySlug('titel'))!;
    expect(await actions.updatePermalinkAction(link.id, settings)).toEqual({ ok: true });
    expect((await bySlug('titel'))?.filter).toMatchObject({ title: 'Blue', name: 'Jazz auf Vinyl' });
  });

  it('cannot change or delete another tenant’s link', async () => {
    const [foreign] = await withOwner((tx) =>
      tx
        .insert(permalinks)
        .values({ tenantId: tenantB, slug: 'fremd', filter: { name: 'Fremd' } })
        .returning({ id: permalinks.id }),
    );
    expect(
      await actions.updatePermalinkAction(foreign!.id, { ...settings, showPrices: true }),
    ).toEqual({ ok: false, error: 'Diesen Link gibt es nicht mehr.' });
    await actions.deletePermalinkAction(foreign!.id);
    expect((await storefront.resolvePermalink({ tenantId: tenantB }, 'fremd'))?.filter).toEqual({
      name: 'Fremd',
    });
  });

  it('a deleted link no longer resolves', async () => {
    await actions.createPermalinkAction('weg', settings);
    expect(await actions.deletePermalinkAction((await bySlug('weg'))!.id)).toEqual({ ok: true });
    expect(await storefront.resolvePermalink({ tenantId: tenantA }, 'weg')).toBeNull();
  });
});
