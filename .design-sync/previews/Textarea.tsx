import { Textarea } from 'storemanager';

export const Notiz = () => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 320 }}>
    <span style={{ fontWeight: 600, fontSize: 13.5 }}>Notiz zum Exemplar</span>
    <Textarea rows={3} defaultValue="Leichtes Knistern im Intro von Seite B. Originale Innenhülle liegt bei." />
  </label>
);

export const Fehler = () => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 320 }}>
    <span style={{ fontWeight: 600, fontSize: 13.5 }}>Grund der Stornierung</span>
    <Textarea rows={3} error placeholder="Bitte Grund angeben" />
    <span style={{ fontSize: 13, color: 'var(--bad)' }}>Ohne Grund ist kein Storno möglich.</span>
  </label>
);
