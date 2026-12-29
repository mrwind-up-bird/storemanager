'use client';

import { useState, useTransition } from 'react';
import { Button, Checkbox, Input, Select, Toggle } from '@/components/ui';
import type { PermalinkRow } from '@/lib/permalinks';
import { slugify } from '@/lib/slug';
import { createPermalinkAction, updatePermalinkAction } from '../actions';

export type FilterChoices = { genres: string[]; formats: string[] };

const field = { display: 'flex', flexDirection: 'column', gap: 7 } as const;
const label = { fontWeight: 600, fontSize: 13.5 } as const;
const hint = { fontSize: 13, color: 'var(--text-2)' } as const;

export function PermalinkForm({
  link,
  choices,
  baseUrl,
  onSaved,
}: {
  link: PermalinkRow | null;
  choices: FilterChoices;
  baseUrl: string;
  onSaved: () => void;
}) {
  const [name, setName] = useState(link?.heading ?? '');
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [term, setTerm] = useState(link?.filter.term ?? '');
  const [genre, setGenre] = useState(link?.filter.genre ?? []);
  const [format, setFormat] = useState(link?.filter.format ?? []);
  const [showPrices, setShowPrices] = useState(link?.filter.showPrices ?? false);
  const [expiresOn, setExpiresOn] = useState(link?.filter.expiresOn ?? '');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const slug = link?.slug ?? customSlug ?? slugify(name);
  // A stored format may have left the catalogue; it must stay visible so it can be unticked.
  const formats = [...new Set([...choices.formats, ...format])];

  function save() {
    setError('');
    const settings = { name, term, genre, format, showPrices, expiresOn };
    startTransition(async () => {
      const result = link
        ? await updatePermalinkAction(link.id, settings)
        : await createPermalinkAction(slug, settings);
      if (result.ok) onSaved();
      else setError(result.error);
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
    >
      <label style={field}>
        <span style={label}>Name</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required placeholder="z. B. Jazz auf Vinyl" />
        <span style={hint}>Steht als Überschrift auf der öffentlichen Seite.</span>
      </label>

      <label style={field}>
        <span style={label}>Adresse</span>
        <Input value={slug} disabled={link !== null} onChange={(e) => setCustomSlug(e.target.value)} required />
        <span style={{ ...hint, overflowWrap: 'anywhere' }}>
          {link ? 'Die Adresse bleibt fest, damit verschickte Links weiter gehen.' : `${baseUrl}${slug}`}
        </span>
      </label>

      <label style={field}>
        <span style={label}>Suchbegriff (optional)</span>
        <Input value={term} onChange={(e) => setTerm(e.target.value)} maxLength={80} />
        <span style={hint}>Sucht in Titel, Künstler und Plattenlabel.</span>
      </label>

      {formats.length > 0 && (
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend style={label}>Formate</legend>
          <span style={hint}>Ohne Auswahl erscheinen alle.</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 20px' }}>
            {formats.map((f) => (
              <Checkbox
                key={f}
                label={f}
                checked={format.includes(f)}
                onChange={(on) => setFormat(on ? [...format, f] : format.filter((x) => x !== f))}
              />
            ))}
          </div>
        </fieldset>
      )}

      <div style={field}>
        <label style={field}>
          <span style={label}>Genres</span>
          <Select
            value=""
            onChange={(g) => g && setGenre([...genre, g])}
            options={[
              { value: '', label: 'Genre hinzufügen' },
              ...choices.genres.filter((g) => !genre.includes(g)).map((g) => ({ value: g, label: g })),
            ]}
          />
        </label>
        <span style={hint}>Ohne Auswahl erscheinen alle.</span>
        {genre.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {genre.map((g) => (
              <Button
                key={g}
                size="sm36"
                variant="secondary"
                aria-label={`Genre ${g} entfernen`}
                onClick={() => setGenre(genre.filter((x) => x !== g))}
              >
                {g} ×
              </Button>
            ))}
          </div>
        )}
      </div>

      <div style={field}>
        <Toggle checked={showPrices} onChange={setShowPrices} label="Preis und Zustand öffentlich zeigen" />
        <span style={hint}>Einkaufspreise und Notizen erscheinen nie.</span>
      </div>

      <label style={field}>
        <span style={label}>Gültig bis (optional)</span>
        <Input type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
        <span style={hint}>Ab dem Folgetag ist der Link nicht mehr erreichbar.</span>
      </label>

      {error && (
        <p role="alert" style={{ margin: 0, color: 'var(--bad)' }}>
          {error}
        </p>
      )}
      <Button type="submit" loading={pending}>
        {link ? 'Speichern' : 'Link anlegen'}
      </Button>
    </form>
  );
}
