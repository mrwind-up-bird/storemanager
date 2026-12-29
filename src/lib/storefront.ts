import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import type { Condition } from '@/components/ui/ConditionPill';
import { withTenant, type Tx } from '@/db/tenant';

export type PermalinkFilter = {
  /** Heading of the public page. */
  name?: string;
  /** Matches record titles only. Kept for links stored before `term` existed. */
  title?: string;
  /** Matches title, artist or label. */
  term?: string;
  genre?: string[];
  format?: string[];
  /** Opt-in: publish selling price and condition of the available copies. */
  showPrices?: boolean;
  /** Last valid day in German time, YYYY-MM-DD. */
  expiresOn?: string;
};
export type Availability = 'in' | 'low';
export type StorefrontRecord = {
  recordId: number;
  title: string;
  artist: string;
  format: string | null;
  meta: string;
  availability: Availability;
  coverImage: string | null;
  /** Only present when the link opts in via `showPrices`; cheapest first. */
  copies?: StorefrontCopy[];
};
export type StorefrontCopy = { price: string | null; media: Condition | null; sleeve: Condition | null };
export type StorefrontPage = {
  records: StorefrontRecord[];
  total: number;
  page: number;
  pageCount: number;
  /** Formats in stock behind this link, regardless of the visitor's own format choice. */
  formats: string[];
};
export const STOREFRONT_PAGE_SIZE = 48;
export type ResolvedPermalink = { slug: string; title: string; filter: PermalinkFilter };

/** Raw row shape from the grouped public query — internal only, never returned. */
type StorefrontQueryRow = {
  record_id: number;
  title: string;
  artist: string;
  release_year: number | null;
  label: string[] | null;
  country: string | null;
  format: string | null;
  cover_image: string | null;
  avail_count: string | number;
  copies?: StorefrontCopy[];
};

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim());
}

function toText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

/** Validate/sanitise the jsonb permalink filter; ignore unknown keys and wrong types. */
export function parsePermalinkFilter(raw: unknown): PermalinkFilter {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const out: PermalinkFilter = {};
  const name = toText(obj.name);
  if (name) out.name = name;
  const title = toText(obj.title);
  if (title) out.title = title;
  const term = toText(obj.term);
  if (term) out.term = term;
  const genre = toStringArray(obj.genre);
  if (genre.length > 0) out.genre = genre;
  const format = toStringArray(obj.format);
  if (format.length > 0) out.format = format;
  if (obj.showPrices === true) out.showPrices = true;
  const expiresOn = toText(obj.expiresOn);
  if (expiresOn) out.expiresOn = expiresOn;
  return out;
}

const GERMAN_DAY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });

export function isExpired(filter: PermalinkFilter, now: Date = new Date()): boolean {
  return filter.expiresOn !== undefined && GERMAN_DAY.format(now) > filter.expiresOn;
}

export function permalinkHeading(slug: string, filter: PermalinkFilter): string {
  return filter.name ?? filter.title ?? humaniseSlug(slug);
}

/** "new-arrivals" → "New Arrivals" (fallback H2 when the filter carries no explicit title). */
function humaniseSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Escape ILIKE metacharacters; pair with an explicit `ESCAPE '\'` in the SQL. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => '\\' + c);
}

/** Resolve a public slug WITHIN the tenant. Unknown or expired: null → caller notFound(). Runs with userId:null (public). */
export async function resolvePermalink(
  ctx: { tenantId: number },
  slug: string,
): Promise<ResolvedPermalink | null> {
  const row = await withTenant({ tenantId: ctx.tenantId, userId: null }, async (tx) => {
    const result = await tx.execute(sql`
      SELECT slug, filter
      FROM permalinks
      WHERE slug = ${slug} AND tenant_id = ${ctx.tenantId}
      LIMIT 1
    `);
    return (result.rows[0] as { slug: string; filter: unknown } | undefined) ?? null;
  });
  if (!row) return null;
  const filter = parsePermalinkFilter(row.filter);
  if (isExpired(filter)) return null;
  return { slug: row.slug, title: permalinkHeading(row.slug, filter), filter };
}

/** Records behind a link with at least one available copy. */
function stockPredicate(tenantId: number, filter: PermalinkFilter, q?: string): SQL {
  // Defence-in-depth: explicit tenant predicate on records AND purchases, alongside RLS.
  const conds = [
    sql`r.tenant_id = ${tenantId}`,
    sql`p.tenant_id = ${tenantId}`,
    sql`p.status = 'verfuegbar'`,
  ];
  if (filter.title) {
    conds.push(sql`r.title ILIKE ${`%${escapeLike(filter.title)}%`} ESCAPE '\\'`);
  }
  if (filter.term) {
    const like = `%${escapeLike(filter.term)}%`;
    conds.push(
      sql`(r.title ILIKE ${like} ESCAPE '\\' OR r.artist ILIKE ${like} ESCAPE '\\' OR array_to_string(r.label, ' ') ILIKE ${like} ESCAPE '\\')`,
    );
  }
  if (filter.genre && filter.genre.length > 0) {
    // Build an explicit ARRAY[...] literal: drizzle flattens a raw JS array into
    // separate params, so `${arr}::text[]` would bind a scalar (malformed literal).
    const genreArr = sql.join(filter.genre.map((g) => sql`${g}`), sql`, `);
    conds.push(sql`r.genre && ARRAY[${genreArr}]::text[]`);
  }
  if (filter.format && filter.format.length > 0) {
    const formatArr = sql.join(filter.format.map((f) => sql`${f}`), sql`, `);
    conds.push(sql`r.format = ANY(ARRAY[${formatArr}]::text[])`);
  }
  const trimmedQ = q?.trim();
  if (trimmedQ) {
    const like = `%${escapeLike(trimmedQ)}%`;
    conds.push(sql`(r.title ILIKE ${like} ESCAPE '\\' OR r.artist ILIKE ${like} ESCAPE '\\')`);
  }
  return sql.join(conds, sql` AND `);
}

async function countByFormat(tx: Tx, where: SQL): Promise<{ format: string | null; n: number }[]> {
  const result = await tx.execute(sql`
    SELECT r.format AS format, COUNT(DISTINCT r.id)::int AS n
    FROM records r
    JOIN purchases p ON p.record_id = r.id
    WHERE ${where}
    GROUP BY r.format
    ORDER BY n DESC, r.format
  `);
  return result.rows as { format: string | null; n: number }[];
}

/** How many records a link currently shows. */
export async function countStorefront(
  tx: Tx,
  tenantId: number,
  filter: PermalinkFilter,
): Promise<number> {
  const rows = await countByFormat(tx, stockPredicate(tenantId, filter));
  return rows.reduce((sum, row) => sum + row.n, 0);
}

/**
 * Public live-stock listing, one page at a time, grouped per record. Purchase price, internal
 * status and notes are never selected; selling price and condition only with `filter.showPrices`.
 */
export async function listStorefront(
  ctx: { tenantId: number },
  filter: PermalinkFilter,
  opts: { q?: string; format?: string; page?: number; pageSize?: number } = {},
): Promise<StorefrontPage> {
  const pageSize = opts.pageSize ?? STOREFRONT_PAGE_SIZE;
  const where = stockPredicate(ctx.tenantId, filter, opts.q);

  return withTenant({ tenantId: ctx.tenantId, userId: null }, async (tx) => {
    const byFormat = await countByFormat(tx, where);
    const total = byFormat
      .filter((row) => !opts.format || row.format === opts.format)
      .reduce((sum, row) => sum + row.n, 0);
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, opts.page ?? 1), pageCount);

    const copies = filter.showPrices
      ? sql`, json_agg(
            json_build_object(
              'price', p.target_price::text,
              'media', p.condition_record,
              'sleeve', p.condition_cover
            ) ORDER BY p.target_price ASC NULLS LAST, p.id
          ) AS copies`
      : sql``;
    const chosenFormat = opts.format ? sql` AND r.format = ${opts.format}` : sql``;

    const result = await tx.execute(sql`
      SELECT
        r.id           AS record_id,
        r.title        AS title,
        r.artist       AS artist,
        r.release_year AS release_year,
        r.label        AS label,
        r.country      AS country,
        r.format       AS format,
        r.cover_image  AS cover_image,
        COUNT(*)       AS avail_count
        ${copies}
      FROM records r
      JOIN purchases p ON p.record_id = r.id
      WHERE ${where}${chosenFormat}
      GROUP BY r.id
      ORDER BY r.artist, r.title, r.id
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
    `);

    return {
      records: (result.rows as StorefrontQueryRow[]).map(toStorefrontRecord),
      total,
      page,
      pageCount,
      formats: byFormat.flatMap((row) => (row.format ? [row.format] : [])),
    };
  });
}

function toStorefrontRecord(row: StorefrontQueryRow): StorefrontRecord {
  const meta = [
    row.release_year,
    Array.isArray(row.label) && row.label.length > 0 ? row.label.join('/') : null,
    row.country,
    row.format,
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    recordId: Number(row.record_id),
    title: row.title,
    artist: row.artist,
    format: row.format ?? null,
    meta,
    availability: Number(row.avail_count) >= 2 ? 'in' : 'low',
    coverImage: row.cover_image ?? null,
    ...(row.copies ? { copies: row.copies } : {}),
  };
}
