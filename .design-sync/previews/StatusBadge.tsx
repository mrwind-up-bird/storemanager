import { StatusBadge } from 'storemanager';

export const AlleStatus = () => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    <StatusBadge status="verfuegbar" />
    <StatusBadge status="reserviert" />
    <StatusBadge status="verkauft" />
    <StatusBadge status="verliehen" />
  </div>
);

export const InZeile = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, width: 340 }}>
    <div>
      <div style={{ fontWeight: 700, fontSize: 15 }}>Blue Train</div>
      <div style={{ fontSize: 13, color: 'var(--text-2)' }}>John Coltrane</div>
    </div>
    <StatusBadge status="reserviert" />
  </div>
);
