import { Button } from 'storemanager';

export const Varianten = () => (
  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
    <Button>Verkaufen</Button>
    <Button variant="secondary">Etikett drucken</Button>
    <Button variant="ghost">Abbrechen</Button>
    <Button variant="honey">Reservieren</Button>
    <Button variant="danger">Exemplar löschen</Button>
  </div>
);

export const Groessen = () => (
  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
    <Button size="sm36">Bearbeiten</Button>
    <Button size="md44">Ankauf speichern</Button>
    <Button size="lg52">Jetzt kassieren</Button>
  </div>
);

export const Zustaende = () => (
  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
    <Button loading>Wird gespeichert</Button>
    <Button variant="secondary" loading>Discogs wird geprüft</Button>
    <Button disabled>Verkaufen</Button>
  </div>
);

export const MitIcon = () => (
  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
    <Button icon={<span aria-hidden="true">+</span>}>Platte ankaufen</Button>
    <Button variant="secondary" icon={<span aria-hidden="true">↻</span>}>Preis neu laden</Button>
  </div>
);
