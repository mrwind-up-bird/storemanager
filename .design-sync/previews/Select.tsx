import { useState } from 'react';
import { Select } from 'storemanager';

export const Zustand = () => {
  const [grade, setGrade] = useState('5');
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 280 }}>
      <span style={{ fontWeight: 600, fontSize: 13.5 }}>Zustand der Platte</span>
      <Select
        value={grade}
        onChange={setGrade}
        options={[
          { value: '7', label: 'Mint' },
          { value: '6', label: 'Near Mint' },
          { value: '5', label: 'Very Good Plus' },
          { value: '4', label: 'Very Good' },
        ]}
      />
    </label>
  );
};

export const Fehler = () => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 280 }}>
    <span style={{ fontWeight: 600, fontSize: 13.5 }}>Format</span>
    <Select error value="" onChange={() => {}} options={[{ value: '', label: 'Bitte wählen' }, { value: 'lp', label: 'LP' }]} />
    <span style={{ fontSize: 13, color: 'var(--bad)' }}>Wähle ein Format.</span>
  </label>
);
