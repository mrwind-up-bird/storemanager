import { useState } from 'react';
import { Toggle } from 'storemanager';

export const AnUndAus = () => {
  const [listing, setListing] = useState(true);
  const [label, setLabel] = useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Toggle checked={listing} onChange={setListing} label="Bei Discogs anbieten" />
      <Toggle checked={label} onChange={setLabel} label="Etikett direkt drucken" />
    </div>
  );
};

export const Gesperrt = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <Toggle checked disabled onChange={() => {}} label="Im Schaufenster zeigen" />
    <Toggle checked={false} disabled onChange={() => {}} label="KI-Suche" />
  </div>
);
