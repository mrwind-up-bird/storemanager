import { createHash } from 'node:crypto';

// Mirrored in drizzle/0018_hash_format.sql. A new alias changes the hash of every record stored
// under that spelling, so it needs a migration that recomputes those rows.
const FORMAT_ALIASES: Record<string, readonly string[]> = {
  vinyl: [
    'vinyl', 'lp', 'maxi', 'dp',
    '12"', "12'", '12in', '12 inch',
    '10"', "10'", '10in', '10 inch',
    '7"', "7'", '7in', '7 inch',
    'shellac', 'schellack', 'acetate', 'lathe cut',
    'flexi-disc', 'flexi disc', 'picture', 'picture disc',
  ],
  cd: ['cd', 'cdr', 'cd-r', 'cds', 'cd single', '2xcd', 'sacd', 'mini cd', 'cdv'],
  cassette: ['cassette', 'kassette', 'mc', 'musicassette', 'tape'],
  digital: ['file', 'files', 'digital', 'mp3', 'flac', 'wav', 'download'],
  video: ['dvd', 'dvd-video', 'blu-ray', 'bluray', 'vhs', 'laserdisc'],
  '': ['', '-', '?', 'n/a'],
};

const BUCKET_BY_ALIAS = new Map(
  Object.entries(FORMAT_ALIASES).flatMap(([bucket, aliases]) =>
    aliases.map((alias) => [alias, bucket] as const),
  ),
);

/**
 * The medium a format string stands for. Spellings that can be vinyl or CD ("Box Set", "Single",
 * "EP") are not mapped: guessing would merge two media into one record. They stay a bucket of
 * their own.
 */
function formatBucket(format: string | null | undefined): string {
  const raw = (format ?? '').trim().toLowerCase();
  return BUCKET_BY_ALIAS.get(raw) ?? raw;
}

/** Generischer sha256-Hex eines Strings — für den Content-Hash des Embedding-Dokuments. */
export function sha256Hex(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}

/**
 * Dedup key of a release within a tenant. `format` is a required key so that a call site cannot
 * forget it: it would compute a hash that matches no stored record.
 *
 * The medium is hashed on top of the hash of the other fields. That lets a SQL migration derive
 * new hashes from stored ones without reproducing JavaScript's trim/lowercase rules for names.
 */
export function recordHash(input: {
  title: string;
  artist: string;
  country?: string | null;
  year?: number | null;
  label?: string[];
  format: string | null | undefined;
}): string {
  const { title, artist, country, year, label, format } = input;
  const identity = [
    artist,
    title,
    country ?? '',
    year ?? '',
    (label ?? []).join(','),
  ].map((s) => String(s).trim().toLowerCase());
  return sha256Hex(`${sha256Hex(identity.join('|'))}|${formatBucket(format)}`);
}
