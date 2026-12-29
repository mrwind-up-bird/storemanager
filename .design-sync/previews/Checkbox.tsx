import { useState } from 'react';
import { Checkbox } from 'storemanager';

export const Auswahl = () => {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <Checkbox checked={a} onChange={setA} label="Nur verfügbare Exemplare" />
      <Checkbox checked={b} onChange={setB} label="Verkaufte einblenden" />
    </div>
  );
};

export const Gesperrt = () => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <Checkbox checked disabled onChange={() => {}} label="Preis auf Etikett" />
    <Checkbox checked={false} disabled onChange={() => {}} label="Barcode auf Etikett" />
  </div>
);
