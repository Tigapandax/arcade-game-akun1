// A tiny seeded random source (mulberry32). One seed drives every spawn,
// drop and wobble, so a run, a screenshot scene and a headless test with
// the same seed play out identically.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** Integer in [0, n). */
    int(n) {
      return Math.floor(this.next() * n);
    },
    /** True with probability p. */
    chance(p) {
      return this.next() < p;
    },
    /** One element of a non-empty array. */
    pick(items) {
      return items[this.int(items.length)];
    },
  };
}
