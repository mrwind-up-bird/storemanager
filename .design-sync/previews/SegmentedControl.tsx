import { useState } from 'react';
import { SegmentedControl } from 'storemanager';

export const Suchmodus = () => {
  const [mode, setMode] = useState('classic');
  return (
    <SegmentedControl
      aria-label="Suchmodus"
      value={mode}
      onChange={setMode}
      options={[{ value: 'classic', label: 'Klassisch' }, { value: 'ki', label: 'KI-Suche' }]}
    />
  );
};

export const Zeitraum = () => {
  const [period, setPeriod] = useState('30');
  return (
    <SegmentedControl
      aria-label="Zeitraum"
      value={period}
      onChange={setPeriod}
      options={[{ value: '7', label: '7 Tage' }, { value: '30', label: '30 Tage' }, { value: '365', label: '12 Monate' }]}
    />
  );
};
