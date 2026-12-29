import { Card, ConditionPill, CoverPlaceholder, StatusBadge } from 'storemanager';

export const Kennzahl = () => (
  <Card style={{ padding: 20, width: 220 }}>
    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-2)' }}>Umsatz heute</div>
    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 32, marginTop: 8 }}>384,50 €</div>
    <div style={{ fontSize: 13, color: 'var(--ok)', marginTop: 4 }}>12 Verkäufe</div>
  </Card>
);

export const Hervorgehoben = () => (
  <Card elevation={2} style={{ padding: 20, width: 220, background: 'var(--accent)', color: 'var(--on-accent)' }}>
    <div style={{ fontSize: 13, fontWeight: 600 }}>Ankäufe heute</div>
    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 32, marginTop: 8 }}>7</div>
  </Card>
);

export const Plattenkachel = () => (
  <Card style={{ width: 220 }}>
    <CoverPlaceholder aspectRatio={1} />
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>Kind of Blue</div>
        <div style={{ fontSize: 13, color: 'var(--text-2)' }}>Miles Davis</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <ConditionPill condition={5} />
        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 500, fontSize: 15 }}>28,00 €</span>
      </div>
      <div><StatusBadge status="verfuegbar" /></div>
    </div>
  </Card>
);

export const Schatten = () => (
  <div style={{ display: 'flex', gap: 20, padding: 12 }}>
    <Card elevation={1} style={{ padding: 18 }}>Stufe 1</Card>
    <Card elevation={2} style={{ padding: 18 }}>Stufe 2</Card>
    <Card elevation={3} style={{ padding: 18 }}>Stufe 3</Card>
  </div>
);
