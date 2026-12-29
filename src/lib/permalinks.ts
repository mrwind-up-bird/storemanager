import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { withTenant, type TenantCtx } from '@/db/tenant';
import { permalinks } from '@/db/schema';
import { SLUG_MAX, SLUG_RE } from '@/lib/slug';
import {
  countStorefront,
  isExpired,
  parsePermalinkFilter,
  permalinkHeading,
  type PermalinkFilter,
} from '@/lib/storefront';

export type PermalinkRow = {
  id: number;
  slug: string;
  heading: string;
  filter: PermalinkFilter;
  expired: boolean;
  matches: number;
};

/** Message is safe to show to the user. */
export class PermalinkError extends Error {}

const choice = z.array(z.string().trim().min(1).max(100)).max(50);

export const permalinkSettingsSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen angeben.').max(80, 'Der Name ist zu lang.'),
  term: z.string().trim().max(80, 'Der Suchbegriff ist zu lang.'),
  genre: choice,
  format: choice,
  showPrices: z.boolean(),
  expiresOn: z.union([z.literal(''), z.string().date('Bitte ein gültiges Datum angeben.')]),
});

export const permalinkSlugSchema = z
  .string()
  .trim()
  .max(SLUG_MAX, 'Die Adresse ist zu lang.')
  .regex(SLUG_RE, 'Die Adresse darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten.');

export type PermalinkSettings = z.infer<typeof permalinkSettingsSchema>;

function toFilter(s: PermalinkSettings): PermalinkFilter {
  return parsePermalinkFilter(s);
}

export async function listPermalinks(ctx: TenantCtx): Promise<PermalinkRow[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({ id: permalinks.id, slug: permalinks.slug, filter: permalinks.filter })
      .from(permalinks)
      .where(eq(permalinks.tenantId, ctx.tenantId))
      .orderBy(asc(permalinks.slug));

    const out: PermalinkRow[] = [];
    for (const row of rows) {
      const filter = parsePermalinkFilter(row.filter);
      out.push({
        id: row.id,
        slug: row.slug,
        heading: permalinkHeading(row.slug, filter),
        filter,
        expired: isExpired(filter),
        matches: await countStorefront(tx, ctx.tenantId, filter),
      });
    }
    return out;
  });
}

/** Genres and formats that occur in the tenant's catalogue. */
export async function listFilterChoices(
  ctx: TenantCtx,
): Promise<{ genres: string[]; formats: string[] }> {
  return withTenant(ctx, async (tx) => {
    const genres = await tx.execute(
      sql`SELECT DISTINCT unnest(genre) AS v FROM records WHERE tenant_id = ${ctx.tenantId} ORDER BY v`,
    );
    const formats = await tx.execute(
      sql`SELECT DISTINCT format AS v FROM records WHERE tenant_id = ${ctx.tenantId} AND format IS NOT NULL ORDER BY v`,
    );
    const values = (rows: unknown[]) => (rows as { v: string }[]).map((r) => r.v).filter(Boolean);
    return { genres: values(genres.rows), formats: values(formats.rows) };
  });
}

export async function createPermalink(
  ctx: TenantCtx,
  slug: string,
  settings: PermalinkSettings,
): Promise<void> {
  const inserted = await withTenant(ctx, (tx) =>
    tx
      .insert(permalinks)
      .values({ tenantId: ctx.tenantId, slug, filter: toFilter(settings) })
      .onConflictDoNothing({ target: [permalinks.slug, permalinks.tenantId] })
      .returning({ id: permalinks.id }),
  );
  if (inserted.length === 0) throw new PermalinkError('Diese Adresse ist schon vergeben.');
}

/** The slug stays fixed: links already handed out or printed must keep working. */
export async function updatePermalink(
  ctx: TenantCtx,
  id: number,
  settings: PermalinkSettings,
): Promise<void> {
  await withTenant(ctx, async (tx) => {
    const own = and(eq(permalinks.id, id), eq(permalinks.tenantId, ctx.tenantId));
    const [row] = await tx.select({ filter: permalinks.filter }).from(permalinks).where(own).for('update');
    if (!row) throw new PermalinkError('Diesen Link gibt es nicht mehr.');
    // The form has no field for a title-only filter; dropping it would silently widen the list.
    const { title } = parsePermalinkFilter(row.filter);
    await tx
      .update(permalinks)
      .set({ filter: { ...toFilter(settings), ...(title ? { title } : {}) } })
      .where(own);
  });
}

export async function deletePermalink(ctx: TenantCtx, id: number): Promise<void> {
  await withTenant(ctx, (tx) =>
    tx.delete(permalinks).where(and(eq(permalinks.id, id), eq(permalinks.tenantId, ctx.tenantId))),
  );
}
