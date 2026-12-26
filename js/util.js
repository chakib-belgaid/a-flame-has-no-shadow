// Small maths helpers shared by everything.
export const T = 32; // one tile, in world pixels
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const approach = (v, to, step) => (v < to ? Math.min(v + step, to) : Math.max(v - step, to));
export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const wob = (x) => Math.sin(x * 1.7) * 0.5 + Math.sin(x * 0.61 + 2) * 0.35 + Math.sin(x * 3.1 + 5) * 0.15;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const p = hex(a), q = hex(b);
  return "#" + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, "0")).join("");
}
export function rgba(c, a) {
  const p = hex(c);
  return `rgba(${p[0]},${p[1]},${p[2]},${a})`;
}
