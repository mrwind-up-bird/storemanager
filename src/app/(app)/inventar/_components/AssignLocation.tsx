'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/Select';
import { assignStorageLocationAction } from '../actions';

export function AssignLocation({
  locations,
  purchaseIds,
  onAssigned,
}: {
  locations: { id: number; label: string }[];
  purchaseIds: number[];
  onAssigned: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const assign = async (value: string) => {
    if (!value) return;
    setBusy(true);
    setError(null);
    const res = await assignStorageLocationAction({
      purchaseIds,
      storageLocationId: value === 'ohne' ? null : Number(value),
    });
    setBusy(false);
    if (res.ok) {
      onAssigned();
      router.refresh();
    } else {
      setError(res.message ?? 'Zuweisen fehlgeschlagen.');
    }
  };

  return (
    <>
      {error && <span role="alert" style={{ fontSize: 12.5, color: 'var(--bad)' }}>{error}</span>}
      <Select
        aria-label="Auswahl einlagern"
        disabled={busy || purchaseIds.length === 0}
        value=""
        onChange={assign}
        options={[
          { value: '', label: 'Einlagern in …' },
          ...locations.map((l) => ({ value: String(l.id), label: l.label })),
          { value: 'ohne', label: 'Lagerort entfernen' },
        ]}
        style={{ minWidth: 170 }}
      />
    </>
  );
}
