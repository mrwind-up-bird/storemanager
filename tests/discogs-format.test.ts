import { describe, it, expect } from 'vitest';
import { mapFormat } from '@/lib/discogs/format';

describe('mapFormat', () => {
  it('maps vinyl synonyms to Vinyl (LP→Vinyl, Slice-1 lesson)', () => {
    expect(mapFormat(['LP', 'Album'])).toBe('Vinyl');
    expect(mapFormat('12"')).toBe('Vinyl');
    expect(mapFormat(['Vinyl'])).toBe('Vinyl');
  });
  it('maps CD and Cassette', () => {
    expect(mapFormat(['CD'])).toBe('CD');
    expect(mapFormat('Cassette')).toBe('Kassette');
  });
  it('lets the medium win over a size or length descriptor', () => {
    expect(mapFormat(['CD', 'EP'])).toBe('CD');
    expect(mapFormat(['Cassette', 'EP'])).toBe('Kassette');
    expect(mapFormat(['Vinyl', 'EP'])).toBe('Vinyl');
  });
  it('falls back / null', () => {
    expect(mapFormat(['Box Set'])).toBe('Box Set');
    expect(mapFormat(null)).toBeNull();
    expect(mapFormat([])).toBeNull();
  });
});
