import { VinylDisc } from 'storemanager';

export const Varianten = () => (
  <div style={{ display: 'flex', gap: 28, alignItems: 'center' }}>
    <VinylDisc size={56} variant="logo" />
    <VinylDisc size={110} variant="card" />
    <VinylDisc size={160} variant="display" />
  </div>
);

export const Logo = () => (
  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
    <VinylDisc size={36} />
    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 20 }}>Q-Records</span>
  </div>
);

export const Etikettfarben = () => (
  <div style={{ display: 'flex', gap: 20 }}>
    <VinylDisc size={90} variant="card" />
    <VinylDisc size={90} variant="card" labelColor="var(--honey)" />
    <VinylDisc size={90} variant="card" labelColor="var(--info)" />
  </div>
);
