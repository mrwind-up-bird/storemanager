import Link from 'next/link';

export type StorefrontQuery = { q: string; format: string };

function href(slug: string, query: StorefrontQuery, page = 1): string {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.format) params.set('format', query.format);
  if (page > 1) params.set('seite', String(page));
  const qs = params.toString();
  return `/s/${slug}${qs ? `?${qs}` : ''}`;
}

const pill = (active: boolean) =>
  ({
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 'var(--tap)',
    padding: '0 18px',
    borderRadius: 'var(--r-pill)',
    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-strong)'}`,
    background: active ? 'var(--accent-soft)' : 'var(--surface)',
    color: active ? 'var(--accent-ink)' : 'var(--text)',
    fontWeight: 600,
    fontSize: '14px',
    textDecoration: 'none',
  }) as const;

export function FormatFilter({
  slug,
  query,
  formats,
}: {
  slug: string;
  query: StorefrontQuery;
  formats: string[];
}) {
  if (formats.length < 2 && !query.format) return null;
  return (
    <nav aria-label="Format" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
      {['', ...formats].map((format) => {
        const active = format === query.format;
        return (
          <Link
            key={format || 'alle'}
            href={href(slug, { ...query, format })}
            aria-current={active ? 'true' : undefined}
            className="focus-ring-button"
            style={pill(active)}
          >
            {format || 'Alle Formate'}
          </Link>
        );
      })}
    </nav>
  );
}

export function Pagination({
  slug,
  query,
  page,
  pageCount,
}: {
  slug: string;
  query: StorefrontQuery;
  page: number;
  pageCount: number;
}) {
  if (pageCount < 2) return null;
  return (
    <nav
      aria-label="Seiten"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 28 }}
    >
      {page > 1 && (
        <Link href={href(slug, query, page - 1)} rel="prev" className="focus-ring-button" style={pill(false)}>
          Zurück
        </Link>
      )}
      <span style={{ fontSize: '14px', color: 'var(--text-2)' }}>
        Seite {page} von {pageCount}
      </span>
      {page < pageCount && (
        <Link href={href(slug, query, page + 1)} rel="next" className="focus-ring-button" style={pill(false)}>
          Weiter
        </Link>
      )}
    </nav>
  );
}
