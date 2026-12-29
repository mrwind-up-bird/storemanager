import { SearchField } from 'storemanager';

export const Bestandssuche = () => (
  <div style={{ width: 420 }}>
    <SearchField aria-label="Bestand durchsuchen" placeholder="Titel, Künstler, Label, Katalognummer…" />
  </div>
);

export const Eckig = () => (
  <div style={{ width: 420 }}>
    <SearchField pill={false} aria-label="Bestand durchsuchen" defaultValue="Kind of Blue" />
  </div>
);
