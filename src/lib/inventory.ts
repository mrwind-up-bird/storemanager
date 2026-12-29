import 'server-only';
import { and, asc, eq, gte, isNull, sql, type SQL } from 'drizzle-orm';
import { withTenant } from '@/db/tenant';
import { records, purchases, recordEmbeddings, storageLocations, type RecordStatus } from '@/db/schema';
import { storageLabelSql } from '@/lib/storage-locations';
import { getEmbeddingsAdapter } from '@/lib/embeddings';
import { getEntitlements } from '@/lib/gating';

export type InventoryStatus = RecordStatus; // 'verfuegbar'|'reserviert'|'verkauft'|'verliehen'
export type ConditionBand = 'mint_nm' | 'vgplus' | 'vg'; // ≥6, ≥5, ≥4 on conditionRecord

export type InventoryFilters = {
  q?: string;
  format?: string;
  genre?: string;
  condition?: ConditionBand;
  status?: InventoryStatus;
  location?: number | 'none'; // storage_locations.id, or copies without one
};

export type InventoryRow = {
  copyId: number;
  recordId: number;
  title: string;
  artist: string;
  label: string[];
  releaseYear: number | null;
  country: string | null;
  format: string | null;
  genre: string[];
  ek: string | null; // numeric(10,2) → string from pg
  vk: string | null;
  status: InventoryStatus;
  conditionRecord: number | null;
  conditionCover: number | null;
  discogsId: number | null;
  coverImage: string | null; // Discogs cover URL (imported from v1) — null → placeholder
  storageLocation: string | null;
};

export type InventoryAggregates = {
  total: number;
  byStatus: Record<InventoryStatus, number>;
  valueAvailable: number; // Σ vk of 'verfuegbar' copies in the q+filter set (euros)
  formatSplit: { vinyl: number; cd: number; other: number };
  genreOptions: string[];
};

const CONDITION_BANDS: Record<ConditionBand, number> = { mint_nm: 6, vgplus: 5, vg: 4 };
const KNOWN_FORMATS = ['Vinyl', 'CD', 'Kassette'] as const;
const STATUS_VALUES: readonly InventoryStatus[] = ['verfuegbar', 'reserviert', 'verkauft', 'verliehen'];

/** Default page size for the classic inventory list ("Mehr laden" lädt je 50). */
export const INVENTORY_PAGE_SIZE = 50;

/** Opaque keyset position — the (artist, title, copyId) of the last row of a page. */
export type InventoryCursor = { artist: string; title: string; copyId: number };

export type ListInventoryResult = { rows: InventoryRow[]; nextCursor: string | null };

/** base64url of [artist, title, copyId]. Opaque to callers; only carries sort position. */
export function encodeCursor(c: InventoryCursor): string {
  return Buffer.from(JSON.stringify([c.artist, c.title, c.copyId]), 'utf8').toString('base64url');
}

/** Inverse of encodeCursor. Returns null for anything malformed — a bad cursor is treated
 *  as "no cursor" (first page); it can never leak across tenants (RLS + tenant preds still apply). */
export function decodeCursor(raw: string): InventoryCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (
      Array.isArray(parsed) &&
      parsed.length === 3 &&
      typeof parsed[0] === 'string' &&
      typeof parsed[1] === 'string' &&
      Number.isInteger(parsed[2])
    ) {
      return { artist: parsed[0], title: parsed[1], copyId: parsed[2] };
    }
  } catch {
    // malformed → treat as no cursor
  }
  return null;
}

/** base predicates (tenant + q + format + genre + condition + location) — the status tab is NEVER part of this set. */
function basePreds(tenantId: number, f: InventoryFilters): SQL[] {
  const preds: SQL[] = [
    eq(records.tenantId, tenantId),
    eq(purchases.tenantId, tenantId), // defence-in-depth alongside RLS (Global Constraint)
  ];
  if (f.q) {
    const esc = f.q.replace(/[\\%_]/g, (c) => '\\' + c);
    const like = `%${esc}%`;
    preds.push(
      sql`(${records.title} ILIKE ${like} OR ${records.artist} ILIKE ${like} OR array_to_string(${records.label}, ' ') ILIKE ${like})`,
    );
  }
  if (f.format) preds.push(eq(records.format, f.format));
  if (f.genre) preds.push(sql`${f.genre} = ANY(${records.genre})`);
  if (f.condition) preds.push(gte(purchases.conditionRecord, CONDITION_BANDS[f.condition]));
  if (f.location === 'none') preds.push(isNull(purchases.storageLocationId));
  else if (f.location) preds.push(eq(purchases.storageLocationId, f.location));
  return preds;
}

export async function listInventory(
  ctx: { tenantId: number; userId: number | null },
  f: InventoryFilters,
  opts?: { limit?: number | 'all'; cursor?: string },
): Promise<ListInventoryResult> {
  const limit = opts?.limit ?? INVENTORY_PAGE_SIZE;
  const cursor = opts?.cursor ? decodeCursor(opts.cursor) : null;
  return withTenant({ tenantId: ctx.tenantId, userId: ctx.userId }, async (tx) => {
    const preds = basePreds(ctx.tenantId, f);
    if (f.status) preds.push(eq(purchases.status, f.status));
    if (cursor) {
      // Keyset: strictly after the last row, in the SAME total order as the ORDER BY below.
      // Row-value comparison uses the columns' default collation → consistent with the sort.
      preds.push(
        sql`(${records.artist}, ${records.title}, ${purchases.id}) > (${cursor.artist}, ${cursor.title}, ${cursor.copyId}::int)`,
      );
    }
    const query = tx
      .select({
        copyId: purchases.id,
        recordId: records.id,
        title: records.title,
        artist: records.artist,
        label: records.label,
        releaseYear: records.releaseYear,
        country: records.country,
        format: records.format,
        genre: records.genre,
        ek: purchases.purchasePrice,
        vk: purchases.targetPrice,
        status: purchases.status,
        conditionRecord: purchases.conditionRecord,
        conditionCover: purchases.conditionCover,
        discogsId: records.discogsId,
        coverImage: records.coverImage,
        storageLocation: storageLabelSql,
      })
      .from(purchases)
      .innerJoin(records, eq(records.id, purchases.recordId))
      .leftJoin(storageLocations, eq(storageLocations.id, purchases.storageLocationId))
      .where(and(...preds))
      .orderBy(asc(records.artist), asc(records.title), asc(purchases.id));

    // 'all' is an explicit unbounded escape hatch (e.g. Kasse needs the complete sellable set
    // for client-side search) — no SQL LIMIT, no next page.
    if (limit === 'all') {
      const rows = await query;
      return { rows, nextCursor: null };
    }

    const rows = await query.limit(limit + 1);
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ artist: last.artist, title: last.title, copyId: last.copyId })
        : null;
    return { rows: pageRows, nextCursor };
  });
}

export async function inventoryAggregates(
  ctx: { tenantId: number; userId: number | null },
  f: InventoryFilters,
): Promise<InventoryAggregates> {
  return withTenant({ tenantId: ctx.tenantId, userId: ctx.userId }, async (tx) => {
    const preds = basePreds(ctx.tenantId, f); // NB: status intentionally excluded

    // total + per-status counts + valueAvailable + formatSplit in ONE pass —
    // no more pulling thousands of rows to sum in JS.
    const [agg] = await tx
      .select({
        total: sql<number>`count(*)::int`,
        verfuegbar: sql<number>`count(*) filter (where ${purchases.status} = 'verfuegbar')::int`,
        reserviert: sql<number>`count(*) filter (where ${purchases.status} = 'reserviert')::int`,
        verkauft: sql<number>`count(*) filter (where ${purchases.status} = 'verkauft')::int`,
        verliehen: sql<number>`count(*) filter (where ${purchases.status} = 'verliehen')::int`,
        valueAvailable: sql<number>`coalesce(sum(${purchases.targetPrice}) filter (where ${purchases.status} = 'verfuegbar'), 0)::float8`,
        splitVinyl: sql<number>`count(*) filter (where ${purchases.status} = 'verfuegbar' and ${records.format} = 'Vinyl')::int`,
        splitCd: sql<number>`count(*) filter (where ${purchases.status} = 'verfuegbar' and ${records.format} = 'CD')::int`,
      })
      .from(purchases)
      .innerJoin(records, eq(records.id, purchases.recordId))
      .where(and(...preds));

    const byStatus: Record<InventoryStatus, number> = {
      verfuegbar: agg.verfuegbar,
      reserviert: agg.reserviert,
      verkauft: agg.verkauft,
      verliehen: agg.verliehen,
    };
    const total = agg.total;
    const valueAvailable = Number(agg.valueAvailable);
    // "other" = alle verfügbaren Kopien minus Vinyl minus CD (NULL-Format zählt zu other,
    // NULL-sicher durch Subtraktion statt NOT IN).
    const formatSplit = {
      vinyl: agg.splitVinyl,
      cd: agg.splitCd,
      other: agg.verfuegbar - agg.splitVinyl - agg.splitCd,
    };

    // genreOptions — distinct genres for the tenant, independent of the active filters.
    const genreRes = await tx.execute(
      sql`SELECT DISTINCT unnest(genre) AS g FROM records WHERE tenant_id = ${ctx.tenantId} ORDER BY g`,
    );
    const genreOptions = (genreRes.rows as { g: string }[]).map((row) => row.g);

    return { total, byStatus, valueAvailable, formatSplit, genreOptions };
  });
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function parseInventoryFilters(
  sp: Record<string, string | string[] | undefined>,
): InventoryFilters {
  const out: InventoryFilters = {};

  const q = first(sp.q);
  if (q) {
    const trimmed = q.trim().slice(0, 80);
    if (trimmed) out.q = trimmed;
  }

  const format = first(sp.format);
  if (format && (KNOWN_FORMATS as readonly string[]).includes(format)) out.format = format;

  const genre = first(sp.genre);
  if (genre && genre.trim().length > 0) out.genre = genre.trim();

  const condition = first(sp.condition);
  if (condition && condition in CONDITION_BANDS) out.condition = condition as ConditionBand;

  const location = first(sp.lagerort);
  if (location === 'ohne') out.location = 'none';
  else if (location && /^[1-9]\d{0,8}$/.test(location)) out.location = Number(location);

  const status = first(sp.status);
  if (status && (STATUS_VALUES as readonly string[]).includes(status)) {
    out.status = status as InventoryStatus;
  }

  return out;
}

/** Server-action core for "Mehr laden": re-derives the filters from the raw query string
 *  (single source of truth = parseInventoryFilters) and returns the next keyset page.
 *  Auth-agnostic — the calling server action enforces session/role/CSRF. */
export async function paginateInventory(
  ctx: { tenantId: number; userId: number | null },
  paramsString: string,
  cursor: string,
): Promise<ListInventoryResult> {
  const sp = Object.fromEntries(new URLSearchParams(paramsString));
  const filters = parseInventoryFilters(sp);
  return listInventory(ctx, filters, { cursor });
}

/** Minimal row for the mobile sell flows — deliberately WITHOUT purchase price (EK stays server-side). */
export type CopyHit = {
  purchaseId: number;
  title: string;
  artist: string;
  targetPrice: string | null;
  conditionRecord: number | null;
  conditionCover: number | null;
};

/** All verfuegbar copies of a Discogs release (label-QR sell flow, C7).
 *  KRITISCH: matcht über records.discogsId — NIEMALS purchases.recordId (interne ID ≠ Release-ID). */
export async function findAvailableCopiesByRelease(
  ctx: { tenantId: number; userId: number | null },
  discogsReleaseId: number,
): Promise<CopyHit[]> {
  return withTenant({ tenantId: ctx.tenantId, userId: ctx.userId }, async (tx) =>
    tx
      .select({
        purchaseId: purchases.id,
        title: records.title,
        artist: records.artist,
        targetPrice: purchases.targetPrice,
        conditionRecord: purchases.conditionRecord,
        conditionCover: purchases.conditionCover,
      })
      .from(purchases)
      .innerJoin(records, eq(records.id, purchases.recordId))
      .where(
        and(
          eq(purchases.tenantId, ctx.tenantId),
          eq(records.tenantId, ctx.tenantId),
          eq(records.discogsId, discogsReleaseId),
          eq(purchases.status, 'verfuegbar'),
        ),
      )
      .orderBy(asc(purchases.id)),
  );
}

export type KiSearchRow = InventoryRow & { score: number };

const KI_SEARCH_LIMIT = 50;

/**
 * Semantische Suche: Query → Embedding → pgvector-ANN (Cosine) mit basePreds als hartem Vorfilter.
 * Gated an der Query (Defence-in-Depth zusätzlich zum UI-Gate). server-only.
 */
export async function kiSearch(
  ctx: { tenantId: number; userId: number | null },
  args: { query: string; filters: InventoryFilters },
): Promise<{ rows: KiSearchRow[]; unavailable?: boolean }> {
  const ent = await getEntitlements(ctx.tenantId);
  if (!ent.features.kiSuche) return { rows: [] }; // fail-closed Gate

  const query = args.query.trim();
  if (!query) return { rows: [] }; // kein API-Call bei leerer Query

  let vec: number[];
  try {
    const [embedded] = await getEmbeddingsAdapter().embed([query]);
    vec = embedded!;
  } catch (err) {
    // JEDER Adapter-Fehler ist ein Infra-/Config-Problem, kein User-Fehler: fehlende Config,
    // Provider-5xx, Netzwerk/Timeout, Malformed-Response, falsche Dimension. Alle → sauberer
    // "nicht verfügbar"-Zustand statt 500/Leak. (Der ::vector-Cast liegt bewusst im withTenant-
    // Block DAHINTER — DB-Fehler dürfen NICHT als "unavailable" maskiert werden.)
    console.error('[kiSearch] embeddings unavailable', err);
    return { rows: [], unavailable: true };
  }
  const literal = `[${vec.join(',')}]`;

  return withTenant({ tenantId: ctx.tenantId, userId: ctx.userId }, async (tx) => {
    // Im KI-Modus ist der Freitext die SEMANTISCHE Query (bereits oben embedded) — NICHT
    // zusätzlich als harter ILIKE-Keyword-Vorfilter anwenden (sonst filtert ein Vibe-Query
    // wie "jazz vinyl" die exakt semantisch passenden Treffer per Substring wieder raus).
    // Nur die Facetten (format/genre/condition/status/location) bleiben harte Vorfilter.
    const facetFilters = { ...args.filters, q: undefined };
    const preds = basePreds(ctx.tenantId, facetFilters);
    if (args.filters.status) preds.push(eq(purchases.status, args.filters.status));
    const distance = sql<number>`${recordEmbeddings.embedding} <=> ${literal}::vector(1536)`;
    const rows = await tx
      .select({
        copyId: purchases.id,
        recordId: records.id,
        title: records.title,
        artist: records.artist,
        label: records.label,
        releaseYear: records.releaseYear,
        country: records.country,
        format: records.format,
        genre: records.genre,
        ek: purchases.purchasePrice,
        vk: purchases.targetPrice,
        status: purchases.status,
        conditionRecord: purchases.conditionRecord,
        conditionCover: purchases.conditionCover,
        discogsId: records.discogsId,
        coverImage: records.coverImage,
        storageLocation: storageLabelSql,
        score: sql<number>`1 - (${distance})`,
      })
      .from(purchases)
      .innerJoin(records, eq(records.id, purchases.recordId))
      .innerJoin(
        recordEmbeddings,
        and(eq(recordEmbeddings.recordId, records.id), eq(recordEmbeddings.tenantId, ctx.tenantId)),
      )
      .leftJoin(storageLocations, eq(storageLocations.id, purchases.storageLocationId))
      .where(and(...preds))
      .orderBy(distance)
      .limit(KI_SEARCH_LIMIT);
    return { rows: rows.map((r) => ({ ...r, score: Number(r.score) })) };
  });
}
