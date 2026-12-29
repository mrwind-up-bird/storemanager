import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { recordHash } from '@/db/hash';

/** Reference implementation used only inside this test to build expected values. */
function sha256(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}

describe('recordHash', () => {
  it('returns a 64-character lowercase hex string', () => {
    const h = recordHash({ title: 'Blue Lines', artist: 'Massive Attack', format: null });
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is stable — identical inputs produce identical output', () => {
    const input = {
      title: 'Blue Lines',
      artist: 'Massive Attack',
      country: 'UK',
      year: 1991,
      label: ['Wild Bunch Records'],
      format: 'Vinyl',
    };
    expect(recordHash(input)).toBe(recordHash(input));
  });

  it('is case-insensitive for all string fields', () => {
    expect(
      recordHash({ title: 'Blue Lines', artist: 'Massive Attack', country: 'UK', format: null }),
    ).toBe(
      recordHash({ title: 'BLUE LINES', artist: 'MASSIVE ATTACK', country: 'uk', format: null }),
    );
  });

  it('trims leading and trailing whitespace before hashing', () => {
    expect(
      recordHash({ title: '  Blue Lines  ', artist: '  Massive Attack  ', format: null }),
    ).toBe(
      recordHash({ title: 'Blue Lines', artist: 'Massive Attack', format: null }),
    );
  });

  it('treats null country as empty string (same as undefined)', () => {
    expect(recordHash({ title: 'T', artist: 'A', country: null, format: null })).toBe(
      recordHash({ title: 'T', artist: 'A', country: undefined, format: null }),
    );
  });

  it('treats null year as empty string (same as undefined)', () => {
    expect(recordHash({ title: 'T', artist: 'A', year: null, format: null })).toBe(
      recordHash({ title: 'T', artist: 'A', year: undefined, format: null }),
    );
  });

  it('treats empty label array identically to undefined label', () => {
    expect(recordHash({ title: 'T', artist: 'A', label: [], format: null })).toBe(
      recordHash({ title: 'T', artist: 'A', label: undefined, format: null }),
    );
  });

  it('matches the known vector: sha256(sha256(artist|title|country|year|labels) | format bucket)', () => {
    const identity = 'massive attack|blue lines|uk|1991|wild bunch records';
    expect(
      recordHash({
        title: 'Blue Lines',
        artist: 'Massive Attack',
        country: 'UK',
        year: 1991,
        label: ['Wild Bunch Records'],
        format: 'LP',
      }),
    ).toBe(sha256(`${sha256(identity)}|vinyl`));
  });

  it('keeps a CD and a vinyl of the same release apart', () => {
    const release = { title: 'Blue Lines', artist: 'Massive Attack', country: 'UK', year: 1991 };
    expect(recordHash({ ...release, format: 'CD' })).not.toBe(
      recordHash({ ...release, format: 'Vinyl' }),
    );
  });

  it.each([
    ['Vinyl', 'LP'],
    ['Vinyl', ' 12" '],
    ['CD', 'CDr'],
    ['Kassette', 'Cassette'],
    [null, '-'],
  ])('treats the spellings %s and %s as the same medium', (a, b) => {
    expect(recordHash({ title: 'T', artist: 'A', format: a })).toBe(
      recordHash({ title: 'T', artist: 'A', format: b }),
    );
  });

  it('produces distinct hashes for distinct title+artist pairs', () => {
    expect(
      recordHash({ title: 'Blue Lines', artist: 'Massive Attack', format: null }),
    ).not.toBe(
      recordHash({ title: 'Protection', artist: 'Massive Attack', format: null }),
    );
  });

  it('includes label in the hash — different labels produce different hashes', () => {
    expect(
      recordHash({ title: 'T', artist: 'A', label: ['Warp'], format: null }),
    ).not.toBe(
      recordHash({ title: 'T', artist: 'A', label: ['Ninja Tune'], format: null }),
    );
  });
});
