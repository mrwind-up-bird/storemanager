import { ConditionPill } from 'storemanager';

export const Skala = () => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    <ConditionPill condition={7} />
    <ConditionPill condition={6} />
    <ConditionPill condition={5} />
    <ConditionPill condition={4} />
    <ConditionPill condition={3} />
    <ConditionPill condition={2} />
    <ConditionPill condition={1} />
    <ConditionPill condition={0} />
  </div>
);

export const PlatteUndCover = () => (
  <div style={{ display: 'flex', gap: 20, fontSize: 13, color: 'var(--text-2)' }}>
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>Platte <ConditionPill condition={6} /></span>
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>Cover <ConditionPill condition={4} /></span>
  </div>
);
