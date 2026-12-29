export function pgError(err: unknown): { code?: string; constraint?: string } {
  return typeof err === 'object' && err !== null ? err : {};
}

/** True if a write to purchases named a storage location this tenant does not have. */
export function isUnknownLocation(err: unknown): boolean {
  const { code, constraint } = pgError(err);
  return code === '23503' && constraint === 'purchases_storage_location_fk';
}
