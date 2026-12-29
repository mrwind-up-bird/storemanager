-- The medium becomes part of records.hash, see recordHash() in src/db/hash.ts. Must stay
-- byte-identical to formatBucket() there; tests/hash-format-migration.integration.test.ts
-- compares both. Old hashes are unique per tenant, so the derived ones are too.
UPDATE "records" r
SET "hash" = encode(sha256(convert_to(r."hash" || '|' || CASE
    WHEN n.f IN ('vinyl', 'lp', 'maxi', 'dp',
                 '12"', '12''', '12in', '12 inch',
                 '10"', '10''', '10in', '10 inch',
                 '7"', '7''', '7in', '7 inch',
                 'shellac', 'schellack', 'acetate', 'lathe cut',
                 'flexi-disc', 'flexi disc', 'picture', 'picture disc') THEN 'vinyl'
    WHEN n.f IN ('cd', 'cdr', 'cd-r', 'cds', 'cd single', '2xcd', 'sacd', 'mini cd', 'cdv') THEN 'cd'
    WHEN n.f IN ('cassette', 'kassette', 'mc', 'musicassette', 'tape') THEN 'cassette'
    WHEN n.f IN ('file', 'files', 'digital', 'mp3', 'flac', 'wav', 'download') THEN 'digital'
    WHEN n.f IN ('dvd', 'dvd-video', 'blu-ray', 'bluray', 'vhs', 'laserdisc') THEN 'video'
    WHEN n.f IN ('', '-', '?', 'n/a') THEN ''
    ELSE n.f
  END, 'UTF8')), 'hex')
FROM (
  SELECT "id", lower(btrim(coalesce("format", ''), E' \t\n\r')) AS f FROM "records"
) n
WHERE n."id" = r."id";
