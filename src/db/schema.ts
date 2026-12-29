import {
  boolean,
  check,
  customType,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ── Enums ───────────────────────────────────────────────────────────────────

export const roleEnum = pgEnum('user_role', [
  'superadmin',
  'admin',
  'mitarbeiter',
  'kunde',
]);
export type Role = (typeof roleEnum.enumValues)[number];

export const recordStatusEnum = pgEnum('record_status', [
  'verfuegbar',
  'reserviert',
  'verkauft',
  'verliehen',
]);
export type RecordStatus = (typeof recordStatusEnum.enumValues)[number];

export const discogsListingStatusEnum = pgEnum('discogs_listing_status', [
  'not_listed',
  'pending',
  'listed',
  'failed',
]);
export type DiscogsListingStatus = (typeof discogsListingStatusEnum.enumValues)[number];

// ── Registry tables (no tenant RLS) ─────────────────────────────────────────

export const tenants = pgTable('tenants', {
  id: serial('id').primaryKey(),
  slug: text('slug').unique().notNull(),
  name: text('name').notNull(),
  domain: text('domain'),
  /** { branding: { primaryColor: string; logo: string | null } } */
  config: jsonb('config').notNull().default({}),
  plan: text('plan').notNull().default('free'),
  limits: jsonb('limits').notNull().default({}),
  /** NULL = Onboarding-Wizard noch offen (nur neu provisionierte Tenants). */
  onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const plans = pgTable('plans', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull(),
  priceMonthlyCents: integer('price_monthly_cents').notNull().default(0),
  limits: jsonb('limits').notNull().default({}),
  features: jsonb('features').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  /** Stripe Price-Id (Test-Mode). NULL beim Fake-Driver — der ignoriert sie. */
  stripePriceId: text('stripe_price_id'),
});

// ── Slice 6: Platform-Identität + Webhook-Dedup (Registry, KEINE Tenant-RLS,
//    KEINE qr_app-Grants — Zugriff ausschließlich via withOwner(), Spec §5/§8) ──

export const platformUsers = pgTable('platform_users', {
  id: serial('id').primaryKey(),
  email: text('email').unique().notNull(),
  /** bcrypt-Hash, Cost 12 (hashPassword) */
  password: text('password').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const platformSessions = pgTable('platform_sessions', {
  token: text('token').primaryKey(),
  platformUserId: integer('platform_user_id')
    .notNull()
    .references(() => platformUsers.id),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const webhookEvents = pgTable('webhook_events', {
  /** Provider-Event-Id (Stripe event.id) — PK = Dedup-Schlüssel (Spec §9.2) */
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow(),
});

// ── Tenant-scoped tables (RLS applied in 0001_rls.sql) ───────────────────────

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    email: text('email').notNull(),
    password: text('password').notNull(),
    role: roleEnum('role').notNull().default('kunde'),
    isSuperadmin: boolean('is_superadmin').notNull().default(false),
    /** Erzwingt /passwort beim nächsten Login (Provisioning/Team-Anlage/Credentials-Resend). */
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    emailTenantUnique: unique('users_email_tenant').on(t.email, t.tenantId),
  }),
);

export const userDetail = pgTable('user_detail', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id),
  tenantId: integer('tenant_id')
    .notNull()
    .references(() => tenants.id),
  name: text('name'),
  surname: text('surname'),
});

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  tenantId: integer('tenant_id')
    .notNull()
    .references(() => tenants.id),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// pgvector-Spalte. Kein Repo-Präzedenzfall — hier definiert. dataType() steuert die generierte DDL;
// toDriver serialisiert number[] → '[a,b,c]' (pgvector-Textformat), fromDriver zurück.
export const vector1536 = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return 'vector(1536)';
  },
  toDriver(value: number[]): string {
    return `[${value.join(',')}]`;
  },
  fromDriver(value: string): number[] {
    return value.slice(1, -1).split(',').map(Number);
  },
});

export const records = pgTable(
  'records',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    title: text('title').notNull(),
    artist: text('artist').notNull(),
    label: text('label')
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    country: text('country'),
    releaseYear: integer('release_year'),
    format: text('format'),
    genre: text('genre')
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    // ── Design-Update: Klassifizierung (Edit-Record-Modal) — Sub-Genres/Stilrichtungen
    //    + freie Tags. Additiv, nullable-frei via Default [] (Bestandszeilen bleiben gültig). ──
    styles: text('styles')
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    tags: text('tags')
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    coverImage: text('cover_image'),
    discogsId: integer('discogs_id'),
    /** Freie Beschreibung/Notizen zum Release (Edit-Record-Modal · Plattendaten). Nullable. */
    notes: text('notes'),
    /** sha256 hex — dedup key; see src/db/hash.ts */
    hash: varchar('hash', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    hashTenantUnique: unique('records_hash_tenant').on(t.hash, t.tenantId),
    // Deckt Tenant-Filter + (artist,title)-Sort + Keyset-Cursor (…, id) in EINEM Index —
    // der Haupt-Hebel gegen den vollen Seq-Scan/Sort auf /inventar.
    tenantArtistTitleIdx: index('records_tenant_artist_title_idx').on(
      t.tenantId,
      t.artist,
      t.title,
      t.id,
    ),
    // Format-Facette (Alle Formate / Vinyl / CD / Kassette).
    tenantFormatIdx: index('records_tenant_format_idx').on(t.tenantId, t.format),
  }),
);

// ── Slice 4: Batch-Ankauf collections (RLS applied in 0009_slice4_rls.sql) ──
export const collections = pgTable(
  'collections',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    sellerName: text('seller_name').notNull(),
    sellerContact: text('seller_contact'),
    acquiredAt: timestamp('acquired_at', { withTimezone: true }).notNull().defaultNow(),
    note: text('note'),
    createdByUserId: integer('created_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantAcquiredIdx: index('collections_tenant_acquired_idx').on(t.tenantId, t.acquiredAt),
  }),
);

export const recordEmbeddings = pgTable(
  'record_embeddings',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    recordId: integer('record_id')
      .notNull()
      .references(() => records.id),
    embedding: vector1536('embedding').notNull(),
    contentHash: varchar('content_hash', { length: 64 }).notNull(),
    model: text('model').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantRecordUnique: unique('record_embeddings_tenant_record').on(t.tenantId, t.recordId),
  }),
);

/** Where copies are kept in the shop. Shelf and compartment are '' (not NULL) when unused, so the
 *  unique index also catches a room that is entered twice without them. */
export const storageLocations = pgTable(
  'storage_locations',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    room: text('room').notNull(),
    shelf: text('shelf').notNull().default(''),
    compartment: text('compartment').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantIdUnique: unique('storage_locations_tenant_id').on(t.tenantId, t.id),
    tenantPlaceUnique: uniqueIndex('storage_locations_tenant_place').on(
      t.tenantId,
      sql`lower(${t.room})`,
      sql`lower(${t.shelf})`,
      sql`lower(${t.compartment})`,
    ),
  }),
);

export const purchases = pgTable(
  'purchases',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    recordId: integer('record_id')
      .notNull()
      .references(() => records.id),
    purchasePrice: numeric('purchase_price', { precision: 10, scale: 2 }),
    targetPrice: numeric('target_price', { precision: 10, scale: 2 }),
    soldPrice: numeric('sold_price', { precision: 10, scale: 2 }),
    soldDate: timestamp('sold_date', { withTimezone: true }),
    paymentMethod: text('payment_method'),
    // ── copy-as-inventory (Slice 1): status + condition live on the physical copy ──
    status: recordStatusEnum('status').notNull().default('verfuegbar'),
    conditionRecord: smallint('condition_record'),
    conditionCover: smallint('condition_cover'),
    /** Per-Exemplar-Bemerkung (Kratzer, fehlende Inserts …) — Preistabelle-Bemerkungsfeld (Spec). Nullable. */
    notes: text('notes'),
    discogsListingId: text('discogs_listing_id'),
    discogsListingStatus: discogsListingStatusEnum('discogs_listing_status')
      .notNull()
      .default('not_listed'),
    // ── Slice 4: optional link to the batch-Ankauf collection this copy came from ──
    collectionId: integer('collection_id').references(() => collections.id),
    storageLocationId: integer('storage_location_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantStatusIdx: index('purchases_tenant_status_idx').on(t.tenantId, t.status),
    recordIdx: index('purchases_record_idx').on(t.recordId),
    collectionIdx: index('purchases_collection_idx').on(t.tenantId, t.collectionId),
    storageLocationIdx: index('purchases_storage_location_idx').on(t.tenantId, t.storageLocationId),
    // Foreign key checks bypass RLS. Including tenant_id is what stops a copy from pointing at
    // another tenant's location.
    storageLocationFk: foreignKey({
      name: 'purchases_storage_location_fk',
      columns: [t.tenantId, t.storageLocationId],
      foreignColumns: [storageLocations.tenantId, storageLocations.id],
    }),
    conditionRecordRange: check(
      'purchases_condition_record_range',
      sql`${t.conditionRecord} BETWEEN 0 AND 7`,
    ),
    conditionCoverRange: check(
      'purchases_condition_cover_range',
      sql`${t.conditionCover} BETWEEN 0 AND 7`,
    ),
  }),
);

export const permalinks = pgTable(
  'permalinks',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    slug: text('slug').notNull(),
    filter: jsonb('filter').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    slugTenantUnique: unique('permalinks_slug_tenant').on(t.slug, t.tenantId),
  }),
);

export const discogsConnections = pgTable(
  'discogs_connections',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    discogsUsername: text('discogs_username').notNull(),
    /** encryptSecret payload, AAD={tenantId} */
    oauthToken: text('oauth_token').notNull(),
    /** encryptSecret payload, AAD={tenantId} */
    oauthTokenSecret: text('oauth_token_secret').notNull(),
    connectedByUserId: integer('connected_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantUnique: unique('discogs_connections_tenant').on(t.tenantId),
  }),
);

// ── Slice 3 Enums ────────────────────────────────────────────────────────────

export const paymentMethodEnum = pgEnum('payment_method', [
  'bar',
  'karte',
  'paypal',
  'gutschein',
]);
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];

export const wishlistStatusEnum = pgEnum('wishlist_status', [
  'open',
  'notified',
  'closed',
]);
export type WishlistStatus = (typeof wishlistStatusEnum.enumValues)[number];

export const wishlistMatchStatusEnum = pgEnum('wishlist_match_status', [
  'pending',
  'notified',
  'dismissed',
]);
export type WishlistMatchStatus = (typeof wishlistMatchStatusEnum.enumValues)[number];

// ── Slice 3: POS / Sales + Wishlists (RLS applied in 0007_slice3_rls.sql) ────

export const quickItems = pgTable(
  'quick_items',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    name: text('name').notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    active: boolean('active').notNull().default(true),
    // ── Slice 4: analytics category bucket (nullable; existing rows unaffected) ──
    category: text('category'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantActiveIdx: index('quick_items_tenant_active_idx').on(t.tenantId, t.active),
    priceNonneg: check('quick_items_price_nonneg', sql`${t.price} >= 0`),
  }),
);

export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    soldByUserId: integer('sold_by_user_id')
      .notNull()
      .references(() => users.id),
    paymentMethod: paymentMethodEnum('payment_method').notNull(),
    subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull(),
    discount: numeric('discount', { precision: 10, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 10, scale: 2 }).notNull(),
    voucherCode: text('voucher_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantCreatedIdx: index('transactions_tenant_created_idx').on(t.tenantId, t.createdAt),
    discountNonneg: check('transactions_discount_nonneg', sql`${t.discount} >= 0`),
    discountLeSubtotal: check('transactions_discount_le_subtotal', sql`${t.discount} <= ${t.subtotal}`),
    totalConsistent: check('transactions_total_consistent', sql`${t.total} = ${t.subtotal} - ${t.discount}`),
    // HARDENED (Nemesis/Ipcha): §3.3 invariant pushed to the DB — voucherCode present IFF gutschein.
    voucherIffGutschein: check(
      'transactions_voucher_iff_gutschein',
      sql`(${t.paymentMethod} = 'gutschein') = (${t.voucherCode} IS NOT NULL)`,
    ),
  }),
);

export const transactionItems = pgTable(
  'transaction_items',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    transactionId: integer('transaction_id')
      .notNull()
      .references(() => transactions.id),
    purchaseId: integer('purchase_id').references(() => purchases.id),
    quickItemId: integer('quick_item_id').references(() => quickItems.id),
    label: text('label').notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    quantity: integer('quantity').notNull().default(1),
  },
  (t) => ({
    tenantTransactionIdx: index('transaction_items_tenant_transaction_idx').on(t.tenantId, t.transactionId),
    tenantPurchaseIdx: index('transaction_items_tenant_purchase_idx').on(t.tenantId, t.purchaseId),
    quantityPositive: check('transaction_items_quantity_positive', sql`${t.quantity} >= 1`),
    // HARDENED (Nemesis/Ipcha): the derived position-type invariant pushed to the DB (defence-in-depth).
    //   inventory: purchaseId set, quickItemId null, quantity 1 · quick: quickItemId set, purchaseId null · adhoc: both null
    kindExclusive: check(
      'transaction_items_kind_exclusive',
      sql`NOT (${t.purchaseId} IS NOT NULL AND ${t.quickItemId} IS NOT NULL)`,
    ),
    inventoryQtyOne: check(
      'transaction_items_inventory_qty_one',
      sql`${t.purchaseId} IS NULL OR ${t.quantity} = 1`,
    ),
  }),
);

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    createdByUserId: integer('created_by_user_id')
      .notNull()
      .references(() => users.id),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    artist: text('artist').notNull(),
    label: text('label'),
    title: text('title'),
    country: text('country'),
    status: wishlistStatusEnum('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantStatusIdx: index('wishlists_tenant_status_idx').on(t.tenantId, t.status),
  }),
);

export const wishlistMatches = pgTable(
  'wishlist_matches',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    wishlistId: integer('wishlist_id')
      .notNull()
      .references(() => wishlists.id),
    purchaseId: integer('purchase_id')
      .notNull()
      .references(() => purchases.id),
    recordId: integer('record_id')
      .notNull()
      .references(() => records.id),
    status: wishlistMatchStatusEnum('status').notNull().default('pending'),
    notifiedAt: timestamp('notified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantStatusIdx: index('wishlist_matches_tenant_status_idx').on(t.tenantId, t.status),
    wishlistPurchaseUnique: unique('wishlist_matches_wishlist_purchase').on(t.wishlistId, t.purchaseId),
  }),
);

// ── Slice 6: Abo-Zeile (tenant-scoped, RLS in 0011_slice6_rls.sql) ───────────
// Genau ein Abo pro Tenant (UNIQUE tenant_id). Free-Plan = keine Zeile.
// `status` ist informativ fürs UI — Gating-Autorität ist ausschließlich tenants.plan.

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: serial('id').primaryKey(),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id),
    stripeCustomerId: text('stripe_customer_id').notNull(),
    stripeSubscriptionId: text('stripe_subscription_id').notNull(),
    planSlug: text('plan_slug')
      .notNull()
      .references(() => plans.slug),
    status: text('status').notNull(),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    tenantUnique: unique('subscriptions_tenant').on(t.tenantId),
  }),
);
