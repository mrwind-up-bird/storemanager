import { CoverPlaceholder } from 'storemanager';

export const Quadratisch = () => (
  <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-md)', overflow: 'hidden', width: 200 }}><CoverPlaceholder /></div>
);

export const Querformat = () => (
  <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-md)', overflow: 'hidden', width: 320 }}><CoverPlaceholder aspectRatio={1.9} labelColor="var(--honey)" /></div>
);
