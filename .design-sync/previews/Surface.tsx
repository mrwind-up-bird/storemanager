import { Surface } from 'storemanager';

export const Stufen = () => (
  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
    <Surface level={1} style={{ padding: 18, border: '1px solid var(--border)', borderRadius: 'var(--r-md)', width: 150 }}>Inhalt</Surface>
    <Surface level={2} style={{ padding: 18, border: '1px solid var(--border)', borderRadius: 'var(--r-md)', width: 150 }}>Eingabefeld</Surface>
    <Surface level={3} style={{ padding: 18, border: '1px solid var(--border)', borderRadius: 'var(--r-md)', width: 150 }}>Leiste</Surface>
  </div>
);

export const Hinweisflaeche = () => (
  <Surface level={3} style={{ padding: '14px 16px', borderRadius: 'var(--r-md)', width: 360, fontSize: 14, color: 'var(--text-2)' }}>
    3 Platten haben noch keinen Preis. Sie erscheinen nicht im Schaufenster.
  </Surface>
);
