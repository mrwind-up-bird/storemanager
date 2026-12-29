import { describe, it, expect } from 'vitest';
import { SLUG_MAX, SLUG_RE, slugify } from '@/lib/slug';

describe('slugify', () => {
  it.each([
    ['Jazz & Blüten', 'jazz-blueten'],
    ['  Süß/Groß  ', 'suess-gross'],
    ['Café del Mar', 'cafe-del-mar'],
    ['日本', ''],
  ])('%s → %s', (input, expected) => expect(slugify(input)).toBe(expected));

  it('stays valid when the length limit cuts at a separator', () => {
    const slug = slugify(`${'a'.repeat(SLUG_MAX - 1)} b`);
    expect(slug).toMatch(SLUG_RE);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX);
  });
});
