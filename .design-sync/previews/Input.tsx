import { Input } from 'storemanager';

export const MitBeschriftung = () => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 300 }}>
    <span style={{ fontWeight: 600, fontSize: 13.5 }}>Künstler</span>
    <Input defaultValue="Miles Davis" />
  </label>
);

export const Platzhalter = () => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 300 }}>
    <span style={{ fontWeight: 600, fontSize: 13.5 }}>Katalognummer</span>
    <Input placeholder="z. B. CS 8163" />
  </label>
);

export const Fehler = () => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7, width: 300 }}>
    <span style={{ fontWeight: 600, fontSize: 13.5 }}>Verkaufspreis in €</span>
    <Input error defaultValue="-5,00" inputMode="decimal" />
    <span style={{ fontSize: 13, color: 'var(--bad)' }}>Der Preis muss größer als 0 sein.</span>
  </label>
);
