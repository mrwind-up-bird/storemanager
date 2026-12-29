import { Button, SearchField, Sheet, StatusBadge } from 'storemanager';

export const Schnellverkauf = () => (
  <div data-preview-frame="only for this card, do not copy" style={{ position: 'relative', height: 500, transform: 'translateZ(0)', overflow: 'hidden' }}><Sheet open onClose={() => {}} side="bottom" title="Schnellverkauf">
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Button>Etikett scannen</Button>
      <SearchField aria-label="Artikel suchen" defaultValue="Blue" />
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--r-md)' }}>
        <span><strong>Kind of Blue</strong> · Miles Davis</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>28,00 €</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--r-md)' }}>
        <span><strong>Blue Train</strong> · John Coltrane</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>34,00 €</span>
      </div>
    </div>
  </Sheet></div>
);

export const PlattendetailRechts = () => (
  <div data-preview-frame="only for this card, do not copy" style={{ position: 'relative', height: 500, transform: 'translateZ(0)', overflow: 'hidden' }}><Sheet open onClose={() => {}} side="right" title="Kind of Blue">
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ color: 'var(--text-2)' }}>Miles Davis · Columbia · 1959</div>
      <div><StatusBadge status="verfuegbar" /></div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 500 }}>28,00 €</div>
      <Button>Verkaufen</Button>
    </div>
  </Sheet></div>
);
