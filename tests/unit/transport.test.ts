import { describe, it, expect } from 'vitest';
import { toParts, partJoiner } from '../../src/sync/transport';

// PeerJS's JSON channel refuses 16300 bytes or more (and the link closes), so big messages travel in parts.
const bytes = (m: unknown) => new TextEncoder().encode(JSON.stringify(m)).byteLength;

describe('messages too big for one PeerJS message', () => {
  it('go whole when small, and in parts under the limit when big, and come back the same', () => {
    const small = { t: 'state', s: { a: 1 } };
    expect(toParts(small, 'x')).toEqual([small]);
    // The worst case for size: quotes, backslashes and characters of 3 bytes, which encoding makes bigger.
    const big = { t: 'state', s: { text: '"\\…'.repeat(9000), more: Array.from({ length: 300 }, (_, i) => ({ id: i, name: `Roll ${i} 🎲` })) } };
    const parts = toParts(big, 'x');
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(bytes(p)).toBeLessThan(16300);
    const join = partJoiner();
    const got = parts.map(p => join(JSON.parse(JSON.stringify(p))));
    expect(got.slice(0, -1).every(r => r === null)).toBe(true);
    expect(got.at(-1)).toEqual({ msg: big });
    expect(join({ t: 'pong' })).toEqual({ msg: { t: 'pong' } });          // anything else passes straight through
  });
  it('drops a message whose parts are broken, without stopping the next one', () => {
    const big = { t: 'state', s: 'x'.repeat(40000) };
    const join = partJoiner(), [a, b, c] = toParts(big, 'one') as any[];
    expect(join(a)).toBeNull(); expect(join(b)).toBeNull();
    expect(join({ ...c, d: 5 })).toBeNull();                               // not text: ignored
    expect(join({ t: '~part', id: 'z', i: 0, n: 1, d: '{' })).toBeNull();  // not JSON once joined
    expect(join({ t: '~part', id: 'y', i: 0, n: 2.5, d: '{' })).toBeNull(); // counts that aren't whole numbers: ignored, not thrown
    expect(join({ t: '~part', id: 'y', i: 0.5, n: 2, d: '{' })).toBeNull();
    for (const p of toParts(big, 'two')) { const r = join(p); if (r) expect(r).toEqual({ msg: big }); }
  });
});
