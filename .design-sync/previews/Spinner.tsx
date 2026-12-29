import { Spinner } from 'storemanager';

export const Groessen = () => (
  <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
    <Spinner size={16} color="var(--accent)" />
    <Spinner size={28} color="var(--accent)" />
    <Spinner size={48} color="var(--accent)" />
  </div>
);

export const MitText = () => (
  <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, color: 'var(--text-2)' }}>
    <Spinner size={18} color="var(--text-2)" />
    Discogs-Preise werden geladen
  </div>
);
