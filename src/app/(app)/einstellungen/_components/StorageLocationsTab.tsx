'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input } from '@/components/ui';
import type { StorageLocation, StorageLocationInput } from '@/lib/storage-locations';
import {
  createStorageLocationAction,
  deleteStorageLocationAction,
  updateStorageLocationAction,
  type StorageLocationResult,
} from '../actions';

const EMPTY: StorageLocationInput = { room: '', shelf: '', compartment: '' };
const FIELDS: { key: keyof StorageLocationInput; label: string; placeholder: string }[] = [
  { key: 'room', label: 'Raum', placeholder: 'z. B. Laden' },
  { key: 'shelf', label: 'Regal (optional)', placeholder: 'z. B. Regal 3' },
  { key: 'compartment', label: 'Fach (optional)', placeholder: 'z. B. Fach B' },
];

function LocationForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: StorageLocationInput;
  submitLabel: string;
  onSubmit: (value: StorageLocationInput) => Promise<StorageLocationResult>;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await onSubmit(value);
    setBusy(false);
    if (!res.ok) setError(res.error);
    // Room and shelf stay, so the compartments of one shelf can be entered in a row.
    else if (!onCancel) setValue((v) => ({ ...v, compartment: '' }));
  };

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {FIELDS.map((f) => (
          <label key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            {f.label}
            <Input
              value={value[f.key]}
              maxLength={60}
              required={f.key === 'room'}
              placeholder={f.placeholder}
              onChange={(e) => setValue((v) => ({ ...v, [f.key]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      {error ? <p role="alert" style={{ margin: 0, color: 'var(--bad)', fontSize: 13.5 }}>{error}</p> : null}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" loading={busy}>{submitLabel}</Button>
        {onCancel ? <Button type="button" variant="ghost" onClick={onCancel}>Abbrechen</Button> : null}
      </div>
    </form>
  );
}

function LocationRow({ location }: { location: StorageLocation }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const res = await deleteStorageLocationAction(location.id);
    setBusy(false);
    if (res.ok) router.refresh();
    else setError(res.error);
  };

  return (
    <li data-testid="storage-location-row" style={{ borderTop: '1px solid var(--border)', padding: '10px 0' }}>
      {editing ? (
        <LocationForm
          initial={{ room: location.room, shelf: location.shelf, compartment: location.compartment }}
          submitLabel="Speichern"
          onCancel={() => setEditing(false)}
          onSubmit={async (value) => {
            const res = await updateStorageLocationAction(location.id, value);
            if (res.ok) {
              setEditing(false);
              router.refresh();
            }
            return res;
          }}
        />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong style={{ fontWeight: 600 }}>{location.label}</strong>
          <span style={{ color: 'var(--text-3)', fontSize: 13 }}>
            {location.copyCount} {location.copyCount === 1 ? 'Exemplar' : 'Exemplare'}
          </span>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
            <Button type="button" variant="ghost" onClick={() => setEditing(true)} aria-label={`${location.label} umbenennen`}>
              Umbenennen
            </Button>
            <Button type="button" variant="ghost" loading={busy} onClick={remove} aria-label={`${location.label} löschen`}>
              Löschen
            </Button>
          </span>
        </div>
      )}
      {error ? <p role="alert" style={{ margin: '6px 0 0', color: 'var(--bad)', fontSize: 13.5 }}>{error}</p> : null}
    </li>
  );
}

export function StorageLocationsTab({ locations }: { locations: StorageLocation[] }) {
  const router = useRouter();
  return (
    <div data-testid="storage-locations-tab" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>Neuer Lagerort</h2>
        <LocationForm
          initial={EMPTY}
          submitLabel="Anlegen"
          onSubmit={async (value) => {
            const res = await createStorageLocationAction(value);
            if (res.ok) router.refresh();
            return res;
          }}
        />
      </div>
      <div>
        <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>Lagerorte</h2>
        {locations.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-3)', fontSize: 14 }}>Noch keine Lagerorte angelegt.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {locations.map((l) => <LocationRow key={l.id} location={l} />)}
          </ul>
        )}
      </div>
    </div>
  );
}
