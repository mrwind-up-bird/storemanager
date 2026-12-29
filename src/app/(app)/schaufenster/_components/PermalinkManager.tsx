'use client';

import { useState, useTransition } from 'react';
import { Button, Card, Modal, Sheet } from '@/components/ui';
import type { PermalinkRow } from '@/lib/permalinks';
import { deletePermalinkAction } from '../actions';
import { PermalinkForm, type FilterChoices } from './PermalinkForm';

const germanDate = (iso: string) => iso.split('-').reverse().join('.');

function summary({ filter }: PermalinkRow): string {
  const parts = [
    filter.title && `Titel enthält „${filter.title}“`,
    filter.term && `Suche „${filter.term}“`,
    filter.genre?.join(', '),
    filter.format?.join(', '),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Gesamter verfügbarer Bestand';
}

export function PermalinkManager({
  links,
  choices,
  baseUrl,
}: {
  links: PermalinkRow[];
  choices: FilterChoices;
  baseUrl: string;
}) {
  const [editing, setEditing] = useState<PermalinkRow | 'new' | null>(null);
  const [deleting, setDeleting] = useState<PermalinkRow | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link kopiert.');
    } catch {
      setMessage(`Kopieren nicht möglich. Der Link lautet: ${url}`);
    }
  }

  function confirmDelete(link: PermalinkRow) {
    startTransition(async () => {
      const result = await deletePermalinkAction(link.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDeleting(null);
      setMessage(`„${link.heading}“ gelöscht.`);
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
        <Button onClick={() => setEditing('new')}>Link anlegen</Button>
        <span role="status" style={{ fontSize: '14px', color: 'var(--text-2)' }}>
          {message}
        </span>
      </div>

      {links.length === 0 && (
        <p style={{ margin: 0, color: 'var(--text-2)' }}>Noch kein öffentlicher Link.</p>
      )}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {links.map((link) => {
          const url = `${baseUrl}${link.slug}`;
          return (
            <li key={link.id} data-testid={`permalink-${link.slug}`}>
              <Card style={{ padding: 18, display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '17px' }}>{link.heading}</strong>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', color: 'var(--accent-ink)', overflowWrap: 'anywhere' }}
                  >
                    {url}
                  </a>
                  <span style={{ fontSize: '14px', color: 'var(--text-2)' }}>
                    {summary(link)} · {link.matches.toLocaleString('de-DE')} Titel
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--text-2)' }}>
                    {link.filter.showPrices ? 'Mit Preis und Zustand' : 'Ohne Preis und Zustand'}
                    {link.filter.expiresOn && !link.expired && ` · gültig bis ${germanDate(link.filter.expiresOn)}`}
                  </span>
                  {link.expired && link.filter.expiresOn && (
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--bad)' }}>
                      Abgelaufen am {germanDate(link.filter.expiresOn)}, nicht mehr erreichbar
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <Button size="sm36" variant="secondary" aria-label={`Link zu ${link.heading} kopieren`} onClick={() => copy(url)}>
                    Kopieren
                  </Button>
                  <Button size="sm36" variant="secondary" aria-label={`${link.heading} bearbeiten`} onClick={() => setEditing(link)}>
                    Bearbeiten
                  </Button>
                  <Button
                    size="sm36"
                    variant="ghost"
                    aria-label={`${link.heading} löschen`}
                    onClick={() => {
                      setError('');
                      setDeleting(link);
                    }}
                  >
                    Löschen
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Link anlegen' : 'Link bearbeiten'}
      >
        {editing !== null && (
          <PermalinkForm
            link={editing === 'new' ? null : editing}
            choices={choices}
            baseUrl={baseUrl}
            onSaved={() => {
              setEditing(null);
              setMessage('Gespeichert.');
            }}
          />
        )}
      </Sheet>

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Link löschen?">
        {deleting && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0 }}>
              „{deleting.heading}“ ist danach nicht mehr erreichbar, auch nicht über gedruckte oder
              verschickte Links. Die Platten bleiben im Bestand.
            </p>
            {error && (
              <p role="alert" style={{ margin: 0, color: 'var(--bad)' }}>
                {error}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button variant="ghost" onClick={() => setDeleting(null)}>
                Abbrechen
              </Button>
              <Button variant="danger" loading={pending} onClick={() => confirmDelete(deleting)}>
                Endgültig löschen
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
