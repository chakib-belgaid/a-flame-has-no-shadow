// Finds a way through a room using the game's real movement code: a best-first search over button presses.
import { ROOMS, byId, roomAt } from "../js/rooms.js";
import { Room } from "../js/room.js";
import { newPlayer, stepPlayer, setForm, SIZES, FORMS, ORDER } from "../js/player.js";
import { T } from "../js/util.js";
import { EMPTY, BREAKS, PAPER, GATE } from "../js/tiles.js";
export function world(id, { flags = {}, open = [], cut = false, broken = new Set() } = {}) {
  const room = new Room(byId[id], broken, flags); if (cut) room.t.forEach((t, i) => { if (BREAKS.has(t)) room.t[i] = EMPTY; });
  for (const p of room.props) if (p.type === "gate" && (open === "all" || open.includes(p.flag) || open.includes(p.arena))) room.fill(EMPTY, p.x, p.y, p.w, p.h);
  const g = { room, wisp: { x: 0, y: 0 }, dead: false, broke: [], fx() {}, strike() {}, snip() {}, pinned() { g.dead = true; },
    smash(x, y, rad, type) {
      const x0 = Math.floor((x - rad) / T), x1 = Math.floor((x + rad) / T), y0 = Math.floor((y - rad) / T), y1 = Math.floor((y + rad) / T); let any = false;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (i >= 0 && j >= 0 && i < room.w && j < room.h && room.t[j * room.w + i] === type) { any = true; flood(i, j, type); }
      return any;
    } };
  const flood = (i, j, type) => { const st = [[i, j]]; while (st.length) { const [a, b] = st.pop(); if (a < 0 || b < 0 || a >= room.w || b >= room.h || room.t[b * room.w + a] !== type) continue; room.t[b * room.w + a] = EMPTY; g.broke.push(b * room.w + a); st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } };
  return g;
}
const REACH = 224; // the same reach the game uses for borrowing
// tied: shapes remembered. met: how many owners have been met, so which pegs are full. pegs: false hides them all.
// from: {x,y} feet in tiles. goal: function(p, room) or {x,y,w,h} in tiles.
export function plan(id, from, goal, { tied = [], met = 0, pegs = true, not = [], land = false, sizes = [0, 1, 2], limit = 400000, slip = true, ...opt } = {}) {
  const base = ["ink", ...tied];
  const g = world(id, opt), room = g.room, tiles0 = room.t.slice(), hung = !pegs ? [] : room.props.filter((q) => q.type === "loan" && !base.includes(q.form) && !not.includes(q.form) && (FORMS[q.form].loan || ORDER.indexOf(q.form) <= met)).map((q) => ({ form: q.form, x: (q.x + 0.5) * T, y: q.y * T }));
  const p0 = newPlayer((from.x + 0.5) * T, from.y * T - 0.01); if (from.form) p0.form = from.form;
  if (from.vy) p0.vy = from.vy; if (from.size != null) { p0.size = p0.want = from.size; p0.w = SIZES[from.size].w; p0.h = SIZES[from.size].h; }
  const G2 = goal, inGoal = typeof goal === "function" ? goal : (p) => (!land || p.ground || p.swim) && p.x / T >= G2.x && p.x / T <= G2.x + G2.w && (p.y - p.h / 2) / T >= G2.y && (p.y - p.h / 2) / T <= G2.y + G2.h;
  const gx = (G2.x + G2.w / 2) * T, gy = (G2.y + G2.h / 2) * T;
  const key = (p, bk) => [Math.round(p.x / 14), Math.round(p.y / 14), p.ground ? 1 : 0, Math.round(p.vx / 160), Math.round(p.vy / 170), p.form, p.loose || "", p.size, p.slipAir | 0, p.dashAir | 0, p.dj | 0, p.swim | 0, p.form === "moth" ? Math.round(p.stam * 2) : 0, bk].join();
  const heap = []; // binary heap by f
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q].f <= heap[i].f) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const a = heap[0], b = heap.pop(); if (heap.length) { heap[0] = b; let i = 0; for (;;) { let l = 2 * i + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1].f < heap[l].f) l++; if (heap[i].f <= heap[l].f) break; [heap[i], heap[l]] = [heap[l], heap[i]]; i = l; } } return a; };
  const seen = new Set(), h = (p) => Math.hypot(p.x - gx, (p.y - p.h / 2 - gy) * 1.2);
  push({ p: p0, g: 0, f: h(p0), bk: "", tiles: tiles0, par: null, a: "" });
  let n = 0, best = { d: 1e9, p: p0 };
  const dt = 1 / 60;
  while (heap.length && n++ < limit) {
    const node = pop(); const d = h(node.p); if (d < best.d) best = { d, p: node.p };
    if (inGoal(node.p, room)) { const path = []; for (let q = node; q; q = q.par) path.push({ a: q.a, x: +(q.p.x / T).toFixed(1), y: +(q.p.y / T).toFixed(1), form: q.p.form, size: q.p.size }); return { ok: true, n, time: node.g, path: path.reverse(), end: node.p, tiles: node.tiles }; }
    const acts = []; const p = node.p, steps = p.ground ? 6 : 7;
    if (p.swim) { for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) { acts.push({ x, y }); if (p.dartCd <= 0) acts.push({ x, y, act: 1, n: 12 }); } }
    else {
      for (const x of [1, -1, 0]) { acts.push({ x }); acts.push({ x, jump: 1, n: p.ground ? 10 : 7 }); if (slip && x && p.slipCd <= 0 && !p.slipAir) acts.push({ x, slip: 1, n: 11 }); }
      acts.push({ x: 0, y: 1, jump: 1, n: 8 }); acts.push({ x: 0, y: 1, n: 5 });
      if (p.form === "scissors" && !p.dashAir) for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, 1]]) acts.push({ x, y, act: 1, n: 12 });
      if (p.form === "bell") acts.push({ x: 0, act: 1, n: 20 });
      if (p.form === "moth") for (let k = 0; k < 8; k++) acts.push({ x: 0, jump: 1, n: 8, wisp: [Math.cos(k * Math.PI / 4) * 140, Math.sin(k * Math.PI / 4) * 140] });
      if (p.form === "wheel" && p.actCd <= 0 && p.ground) for (const x of [1, -1]) acts.push({ x, act: 1, n: 6 });
      for (const f of p.loose ? [...base, p.loose] : base) if (f !== p.form) acts.push({ x: Math.sign(Math.round(p.vx / 100)), jump: p.ground ? 0 : 1, form: f, n: 2 });
      if (p.ground) for (const q of hung) if (q.form !== p.loose && Math.hypot(p.x - q.x, (p.y - q.y) * 1.1) < REACH) acts.push({ x: 0, form: q.form, take: 1, n: 2 });
      for (const s of sizes) if (s !== p.size) acts.push({ x: Math.sign(Math.round(p.vx / 100)), size: s, n: 2, jump: p.ground ? 0 : 1 });
    }
    for (const a of acts) {
      const q = Object.assign({}, p); room.t.set(node.tiles); g.dead = false; g.broke.length = 0;
      if (a.size != null) q.want = a.size; if (a.form && !setForm(g, q, a.form)) continue; if (a.take) q.loose = a.form;
      const N = a.n || steps; let out = false;
      for (let k = 0; k < N; k++) {
        const wo = a.wisp || [-60, q.size === 2 ? -30 : -110]; g.wisp.x = q.x + wo[0]; g.wisp.y = q.y - q.h / 2 + wo[1];
        for (const i of room.glow.keys()) { const x = (i % room.w + 0.5) * T, y = (Math.floor(i / room.w) + 0.5) * T, D = Math.hypot(x - q.x, y - q.y); const lacy = room.t[i] === 9; room.glow.set(i, lacy ? (q.size !== 0 && D < 200 ? 1 : 0) : (D < 200 ? 1 : 0)); }
        room.echo = opt.echo ? 5 : 0;
        const fresh = k === 0;
        stepPlayer(g, q, { x: a.x || 0, y: a.y || 0, jump: !!a.jump, jumpP: !!a.jump && fresh && (p.ground || p.coyote > 0 || a.y > 0 || (q.form === "hare" && q.size === 0)), act: !!a.act, actP: !!a.act && fresh, slipP: !!a.slip && fresh }, dt);
        if (g.dead) break;
        if (inGoal(q, room)) { out = true; break; }
        if (q.x < 0 || q.y < 0 || q.x > room.w * T || q.y - q.h > room.h * T) break;
      }
      if (g.dead || q.x < 0 || q.y < -20 || q.x > room.w * T || q.y - q.h > room.h * T) { if (!out) continue; }
      const tiles = g.broke.length ? room.t.slice() : node.tiles; const bk = g.broke.length ? node.bk + "|" + Math.min(...g.broke) : node.bk;
      const k = key(q, bk); if (seen.has(k)) continue; seen.add(k);
      const cost = node.g + (a.n || steps) / 60; push({ p: q, g: cost, f: cost * 60 + h(q), bk, tiles, par: node, a: JSON.stringify(a) });
    }
  }
  return { ok: false, n, best: { x: +(best.p.x / T).toFixed(1), y: +(best.p.y / T).toFixed(1), form: best.p.form, size: best.p.size } };
}
