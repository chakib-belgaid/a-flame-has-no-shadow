// Breath, smoke, sparks, wind. This file watches the game and moves what you see. It never changes a rule:
// nothing in here can make a jump longer, a gate open or a tile solid, and the game plays the same without it.
import { T, TAU, clamp, lerp, damp, mix, rgba, rng, hash, smooth, approach } from "./util.js";
import { SOLID, PLAT, INK, EMPTY } from "./tiles.js";
import { SIZES } from "./player.js";

const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const spring = (s, a, v, to, k, d, h) => { s[v] += ((to - s[a]) * k - s[v] * d) * h; s[a] += s[v] * h; };
const sprites = new Map();
// A soft round glow, painted once and stamped: far cheaper than a new gradient for every spark.
export function glow(col) {
  let s = sprites.get(col); if (s) return s; s = document.createElement("canvas"); s.width = s.height = 64; const c = s.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.3, rgba(col, 0.46)); g.addColorStop(0.65, rgba(col, 0.12)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, 64, 64); sprites.set(col, s); return s;
}
// what drifts through the air in each part of town: [kind, how many on screen]
const AIR = { stage: [["mote", 16]], square: [["bit", 9], ["mote", 8]], orchard: [["leaf", 9], ["fly", 11]], rain: [["leaf", 3]], belfry: [["mote", 14], ["feather", 3]], ink: [["blob", 13]], cut: [["snip", 12]], attic: [["mote", 9], ["fly", 6]], lamp: [["ember", 14], ["mote", 6]] };
const LEAF = { orchard: ["#9cc05a", "#d8c25a", "#5d8f45"], rain: ["#5d86a8", "#87a9c0"] }, BIT = ["#f3c98f", "#d9738a", "#8d78c9", "#f6ead0"];
export const GROWS = new Set(["orchard", "ink", "cut"]); // where the ground has something on it that bends

export class Life {
  constructor() { this.t = 0; this.bits = []; this.splats = []; this.of = new WeakMap(); this.view = { x: 0, y: 0, w: 1, h: 1 }; this.k = 1; this.ledges = []; this.tufts = []; this.vines = []; this.pools = []; this.tops = []; this.fresh(); }
  fresh() { this.me = { sq: 0, sv: 0, le: 0, lv: 0, lx: 0, lxv: 0, ly: 0, lyv: 0, turn: 1, still: 0, sit: 0, pour: 0, shed: null, dip: 0, hair: null, vx: 0, vy: 0, step: 0, fall: 0, look: { x: 0, y: 0 } }; this.w = { sq: 0, sv: 0, bx: 0, bxv: 0, by: 0, byv: 0, trail: [], look: { x: 0, y: 0 }, blink: 2, em: 0, lick: 0, x: 0, y: 0, vx: 0, vy: 0, flare: 0 }; }
  st(o) { let s = this.of.get(o); if (!s) this.of.set(o, (s = { a: 0, v: 0, q: 0, qv: 0, turn: 0, ph: rand(6), em: 0, lit: null, hot: 0 })); return s; }
  wind(x) { const t = this.t; return (Math.sin(t * 0.8 + x * 0.006) * 0.5 + Math.sin(t * 1.9 + x * 0.017) * 0.3 + Math.sin(t * 4.3 + x * 0.04) * 0.2) * (0.75 + 0.25 * Math.sin(t * 0.31)); }
  flick(s) { const t = this.t; return this.calm ? 0 : Math.sin(t * 9.1 + s) * 0.4 + Math.sin(t * 14.7 + s * 2.3) * 0.35 + Math.sin(t * 23.3 + s * 1.7) * 0.25; } // -1..1

  enter(r, pal) {
    this.room = r; this.pal = pal; this.bits = []; this.splats = []; const R = rng(hash(r.id) + 21), solid = (x, y) => r.tile(clamp(x, 0, r.w - 1), clamp(y, 0, r.h - 1)) === SOLID, at = (x, y) => r.t[r.idx(x, y)];
    this.ledges = []; this.tufts = []; this.vines = []; this.pools = []; this.tops = [];
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      if (at(x, y) === PLAT && r.tile(x - 1, y) !== PLAT) { let n = 1; while (x + n < r.w && at(x + n, y) === PLAT) n++; this.ledges.push({ x: x * T, y: y * T, w: n * T, l: solid(x - 1, y), r: solid(x + n, y), dip: 0, dv: 0, a: 0, av: 0 }); }
      if (at(x, y) === INK && y > 0 && at(x, y - 1) === EMPTY && !(x > 0 && at(x - 1, y) === INK && at(x - 1, y - 1) === EMPTY)) { let n = 1; while (x + n < r.w && at(x + n, y) === INK && at(x + n, y - 1) === EMPTY) n++; this.pools.push({ x: x * T, y: y * T, n: n * 4 + 1, h: new Float32Array(n * 4 + 1), v: new Float32Array(n * 4 + 1) }); }
      if (y > 0 && solid(x, y) && at(x, y - 1) === EMPTY) { this.tops.push([x, y]); if (GROWS.has(r.region)) this.tufts.push(tuft(r.region, x, y, R)); }
      if (y < r.h - 1 && solid(x, y) && at(x, y + 1) === EMPTY && GROWS.has(r.region)) { const v = vine(r.region, x, y + 1, R); if (v) this.vines.push(v); }
    }
    this.me.hair = null; this.w.trail = [];
  }
  seen(x, y, m = 60) { const v = this.view; return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m; }

  // ───── what happened ─────
  bit(k, x, y, vx, vy, life, s, o) { if (this.bits.length > 340 * this.k) return null; const b = { k, x, y, vx, vy, t: 0, life, s, a: rand(TAU), ...o }; this.bits.push(b); return b; }
  embers(x, y, n, sp = 120, up = 60) { for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(0.3, 1) * sp; this.bit("ember", x, y, Math.cos(a) * v, Math.sin(a) * v - up, rand(0.4, 1.1), rand(0.7, 1.6)); } }
  drops(x, y, n, sp, dir = 0, up = 120) { for (let i = 0; i < n; i++) this.bit("drop", x, y, rand(-1, 1) * sp + dir, -rand(0.2, 1) * up, rand(0.5, 0.9), rand(1.4, 3.4)); }
  dust(x, y, n, sp) { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; this.bit("puff", x + s * rand(4, 12), y - rand(5), s * rand(0.35, 1) * sp, -rand(8, 38), rand(0.35, 0.75), rand(5, 10)); } }
  ring(x, y, r, life = 0.35, o) { this.bit("arc", x, y, 0, 0, life, r, o); }
  push(x, y, f, reach) { for (const u of this.tufts) { const d = u.x - x; if (Math.abs(d) < reach && Math.abs(u.y - y) < 40) u.v += (Math.sign(d) || 1) * f * (1 - Math.abs(d) / reach); } }
  splash(x, y, f) { for (const p of this.pools) if (x > p.x - 20 && x < p.x + p.n * 8 + 20 && Math.abs(y - p.y) < 90) { const c = (x - p.x) / 8; for (let i = 0; i < p.n; i++) { const d = i - c; if (Math.abs(d) < 9) p.v[i] += f * Math.exp(-d * d * 0.09) * (Math.abs(d) < 3 ? 1 : -0.4); } } }
  on(n, p) {
    const m = this.me, k = SIZES[p.size].k, x = p.x, y = p.y, mid = y - p.h / 2, F = p.face;
    if (n === "jump") { m.sv += 3.6; this.dust(x, y, 4, 70 * k + 20); this.drops(x, y - 6, 3, 40, -p.vx * 0.2, 60); this.push(x, y, -4, 60); this.kick(p, -60); }
    else if (n === "land") { const f = clamp(m.fall / 860, 0.25, 1); m.sv -= 5.4 * f; this.dust(x, y, Math.round(5 + 7 * f), (90 + 90 * f) * (0.6 + 0.4 * k)); if (f > 0.55) this.drops(x, y - 4, 5, 90 * k, 0, 130); this.push(x, y, 9 * f * k, 70 + 40 * k); this.kick(p, 130 * f * (0.5 + 0.5 * k)); }
    else if (n === "size") { const up = p.size > (m.size ?? 1); m.sv += up ? 5 : -4.5; this.w.sv += 6; this.w.flare = 1; this.ring(x, mid, up ? 58 * k : 44, 0.3, { col: "#ffe2a0", w: 3 }); this.embers(this.w.x, this.w.y, 9, 130); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rand(0.4), R = up ? 14 : 58; this.bit("dash", x + Math.cos(a) * R * (k + 0.4), mid + Math.sin(a) * R * (k + 0.4), Math.cos(a) * (up ? 230 : -260), Math.sin(a) * (up ? 230 : -260), 0.24, 2.2); } }
    else if (n === "form") this.borrow(p, k);
    else if (n === "splash") { this.splash(x, mid, 260 * (0.6 + 0.4 * k)); for (let i = 0; i < 16; i++) this.bit("drop", x + rand(-14, 14) * k, mid, rand(-130, 130) * k, -rand(120, 420), rand(0.6, 1), rand(1.6, 4)); this.ring(x, mid, 40 * k, 0.4, { flat: 0.3 }); }
    else if (n === "ring") { m.sv -= 3; for (let i = 0; i < 3; i++) this.ring(x, mid, 60 + i * 34 * k, 0.4 + i * 0.12, { w: 2 }); this.shake(x, mid, 340, 5); }
    else if (n === "quake") { m.sv -= 6; this.slam(x, y, 1 + 0.4 * p.size); }
    else if (n === "slip") { m.sv -= 2; this.dust(x - F * 10, y, 6, 80); for (let i = 0; i < 5; i++) this.bit("dash", x - F * rand(30), y - rand(4, p.h * 0.7), -F * rand(120, 260), 0, 0.28, 2); }
    else if (n === "dart") { for (let i = 0; i < 7; i++) this.bit("bub", x - p.dx * 20, mid - p.dy * 20, -p.dx * rand(60, 160) + rand(-30, 30), -p.dy * rand(60, 160) + rand(-40, 10), rand(0.5, 1), rand(2, 5)); this.ring(x, mid, 34 * k, 0.3); }
    else if (n === "steam") for (let i = 0; i < 10; i++) this.bit("puff", x + F * 34 * k, y - p.h * 0.7, F * rand(120, 330), rand(-60, 20), rand(0.4, 0.9), rand(7, 15) * k, { col: "#fff3dc" });
    else if (n === "hurt") { m.sv += 6; this.drops(x, mid, 12, 200, p.vx * 0.3, 260); this.star(x, mid, 34, "#ff7a50"); this.w.flare = 0.8; }
    else if (n === "bump") { m.sv -= 3; this.dust(x + F * 16 * k, mid, 6, 90); this.star(x + F * p.w * 0.5, mid, 16); }
    else if (n === "no") { m.lv += 5; }
  }
  // Ink runs off the thing's own shadow, across the floor and up into yours. Then you're it.
  borrow(p, k) {
    const m = this.me, r = this.room, x = p.x, mid = p.y - p.h / 2; if (!r) return; let from = null, best = 260; for (const q of r.props) if ((q.type === "loan" || q.type === "owner") && (q.form || q.who) === p.form) { const d = Math.hypot(q.px - x, q.py - p.y); if (d < best) { best = d; from = q; } }
    m.shed = { form: m.form || "ink", t: 0, face: m.turn < 0 ? -1 : 1 }; m.pour = 0.13; m.sv += 7; m.form = p.form; this.w.flare = 1; this.w.sv += 4; if (from) { const s = this.st(from); s.qv -= 6; s.hot = 1; }
    const n = p.form === "ink" ? 5 : 8; for (let i = 0; i < n; i++) { const a = rand(TAU), far = from && p.form !== "ink", x0 = far ? from.px + rand(-14, 14) : x + Math.cos(a) * 90, y0 = far ? from.py - rand(4, 40) : mid + Math.sin(a) * 80; this.bit("rib", x0, y0, 0, 0, rand(0.2, 0.36), rand(1.8, 4.6) * (0.7 + 0.3 * k), { cx: lerp(x0, x, 0.5) + rand(-70, 70), cy: lerp(y0, mid, 0.5) + rand(-120, 50) }); }
    this.drops(x, mid, 6, 130 * k, 0, 190); this.ring(x, mid, 52 * k, 0.34, { col: "#ffe2a0", w: 4 }); this.push(x, p.y, 7, 90);
  }
  star(x, y, s, col = "#fff6d8") { this.bit("star", x, y, 0, 0, 0.16, s, { col, a: rand(0.8) }); }
  hit(x, y, dmg, dir) { this.star(x, y, 20 + dmg * 9); this.ring(x, y, 26 + dmg * 10, 0.26, { w: 3 }); for (let i = 0; i < 7; i++) { const a = rand(-0.9, 0.9) + (dir < 0 ? Math.PI : 0), v = rand(160, 420); this.bit("dash", x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.14, 0.28), 2.6); } this.drops(x, y, 5, 110, dir * 170, 170); }
  clang(x, y) { this.star(x, y, 22, "#ffd98a"); this.embers(x, y, 8, 220, 20); }
  gone(f) { const y = f.y - f.h / 2; this.ring(f.x, y, 74 * f.k, 0.45, { w: 5 }); this.star(f.x, y, 46 * f.k); this.embers(f.x, y, 16, 210, 80); this.drops(f.x, y, 12, 220, 0, 300); for (let i = 0; i < 6; i++) this.bit("soot", f.x + rand(-12, 12), y + rand(-14, 14), rand(-20, 20), -rand(30, 90), rand(0.6, 1.2), rand(5, 11)); }
  slam(x, y, f) { this.ring(x, y - 4, 110 * f, 0.42, { flat: 0.22, w: 5 }); this.dust(x, y, Math.round(14 * f), 260 * f); for (let i = 0; i < 8 * f; i++) this.bit("chip", x + rand(-40, 40) * f, y - 4, rand(-140, 140), -rand(160, 420), rand(0.5, 0.9), rand(2, 5)); this.push(x, y, 22, 260 * f); this.shake(x, y, 300 * f, 4); for (const u of this.ledges) if (Math.abs(u.x + u.w / 2 - x) < 360) u.dv += 60; }
  shake(x, y, R, f) { for (const q of this.room?.props || []) { const d = Math.hypot(q.px - x, q.py - y); if (d < R) { const s = this.st(q); s.v += (Math.sign(q.px - x) || 1) * f * (1 - d / R); s.qv -= f * 0.6 * (1 - d / R); } } }
  burst(kind, x, y, n) { if (kind === "dust" && n >= 14) this.slam(x, y, n > 14 ? 1.35 : 1); else if (kind === "smoke") for (let i = 0; i < 8; i++) this.bit("soot", x + rand(-20, 20), y + rand(-40, 40), rand(-40, 40), -rand(20, 80), rand(0.6, 1.2), rand(8, 18)); else if (kind === "spark") this.embers(x, y, Math.min(14, n), 150); }
  kick(p, f) { const u = this.under(p); if (u) { u.dv += f; u.av += clamp((p.x - u.x - u.w / 2) / u.w, -0.5, 0.5) * f * 0.012; } }
  under(p) { if (!p.ground) return null; for (const u of this.ledges) if (Math.abs(u.y - p.y) < 3 && p.x > u.x - 14 && p.x < u.x + u.w + 14) return u; return p.mover ? this.lift(p.mover) : null; }
  lift(o) { const s = this.st(o); if (s.dip === undefined) { s.dip = s.dv = s.av = 0; } s.x = o.x; s.w = o.w; s.y = o.y; return s; }

  // ───── every frame ─────
  step(g, dt, view) {
    this.view = view; this.calm = g.calm; this.t += dt; if (g.room !== this.room || !(dt > 0)) return; const n = Math.max(1, Math.ceil(dt * 60 - 0.01)), h = dt / n; for (let i = 0; i < n; i++) this.tick(g, h); this.emit(g, dt); this.drift(g, dt);
  }
  tick(g, h) { this.body(g, h); this.flame(g, h); this.ground(g, h); this.things(g, h); }
  body(g, h) {
    const p = g.player, m = this.me, S = SIZES[p.size], k = S.k, w = g.wisp, sp = clamp(p.vx / 300, -1.4, 1.4), ax = clamp((p.vx - m.vx) / h / 5200, -1, 1), ay = clamp((p.vy - m.vy) / h / 5200, -1, 1); if (!p.ground) m.fall = p.vy; m.vx = p.vx; m.vy = p.vy; m.size = p.size; if (!m.pour) m.form = p.form;
    spring(m, "sq", "sv", p.ground || p.swim ? 0 : clamp(Math.abs(p.vy) / 900, 0, 1) * 0.11, 330, 17, h); m.sq = clamp(m.sq, -0.36, 0.42);
    spring(m, "le", "lv", p.form === "wheel" || p.swim || p.dash > 0 || p.slip > 0 ? 0 : (sp * 0.075 + ax * 0.13) * (p.ground ? 1 : 0.6), 170, 15, h);
    spring(m, "lx", "lxv", clamp(-sp * 0.8 - ax * 0.7, -1.5, 1.5), 120, 9, h); spring(m, "ly", "lyv", clamp(-p.vy / 620, -1.3, 1.3), 120, 9, h); // what hangs off you is always a little late
    m.turn = approach(m.turn, p.face, h * 15); m.pour = Math.max(0, m.pour - h); if (m.shed && (m.shed.t += h) > 0.4) m.shed = null;
    m.still = p.ground && Math.abs(p.vx) < 8 && !(p.act > 0) && !g.script && g.mode === "play" ? m.still + h : 0; m.sit = damp(m.sit, m.still > 8 ? 1 : 0, m.still > 8 ? 5 : 16, h);
    const u = this.under(p); m.dip = u ? u.dip + (u.a || 0) * (p.x - u.x - u.w / 2) : damp(m.dip, 0, 30, h);
    const lx = w.x - p.x, ly = w.y - (p.y - p.h * 0.65), d = Math.hypot(lx, ly) || 1; m.look.x = damp(m.look.x, (lx / d) * p.face, 9, h); m.look.y = damp(m.look.y, ly / d, 9, h);
    // the plume on your head: five points, each following the last
    const hx = p.x + m.le * 40 * k, hy = p.y + m.dip - 44 * k * (1 + m.sq), seg = 5.2 * k; if (!m.hair || Math.abs(m.hair[0].x - hx) > 90 || Math.abs(m.hair[0].y - hy) > 90) m.hair = [0, 1, 2, 3, 4].map((i) => ({ x: hx, y: hy - seg * i })); m.hair[0].x = hx; m.hair[0].y = hy;
    for (let i = 1; i < 5; i++) { const a = m.hair[i - 1], b = m.hair[i], tx = a.x - p.face * k * (0.5 + i * 0.35) + (this.wind(p.x + i * 30) * 1.5 + Math.sin(this.t * 5.2 - i * 0.95) * (0.5 + i * 0.42)) * k, ty = a.y - seg; b.x = damp(b.x, tx, 38 - i * 4.6, h); b.y = Math.min(damp(b.y, ty, 46 - i * 4, h), a.y - seg * 0.42); const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, mx = seg * 1.55; if (l > mx) { b.x = a.x + (dx / l) * mx; b.y = a.y + (dy / l) * mx; } }
    // feet
    if (p.ground && Math.abs(p.vx) > 90) { const q = Math.floor(p.run / Math.PI); if (q !== m.step) { m.step = q; if (p.form !== "wheel") this.bit("puff", p.x - p.face * 6 * k, p.y - 2, -p.face * rand(20, 60), -rand(8, 26), rand(0.25, 0.45), rand(3, 5.5) * (0.6 + 0.4 * k)); this.push(p.x, p.y, 2.4 * k, 40); const o = this.under(p); if (o) o.dv += 16 * k; } if (p.form === "wheel" && Math.random() < h * 26) this.bit("chip", p.x - p.face * 8 * k, p.y - 2, -p.vx * rand(0.1, 0.5), -rand(40, 170), rand(0.25, 0.5), rand(1.2, 2.6)); }
  }
  flame(g, h) {
    const w = g.wisp, f = this.w; if (Math.abs(w.x - f.x) > 160 || Math.abs(w.y - f.y) > 160) { f.x = w.x; f.y = w.y; f.vx = f.vy = 0; f.trail = []; }
    const vx = (w.x - f.x) / h, vy = (w.y - f.y) / h; f.x = w.x; f.y = w.y; f.vx = damp(f.vx, vx, 18, h); f.vy = damp(f.vy, vy, 18, h); const v = Math.hypot(f.vx, f.vy);
    spring(f, "bx", "bxv", clamp(-f.vx * 0.05, -26, 26) + this.wind(w.x) * 2.5, 240, 11, h); spring(f, "by", "byv", clamp(f.vy * 0.03, -12, 14), 240, 13, h); // the tip arrives after the rest of it
    spring(f, "sq", "sv", clamp(v / 1500, 0, 0.2), 210, 11, h); f.sq = clamp(f.sq, -0.35, 0.6); f.flare = Math.max(0, f.flare - h * 2.6);
    f.trail.push({ x: w.x, y: w.y - 4 }); if (f.trail.length > 20) f.trail.shift(); f.blink -= h; if (f.blink < -0.13) f.blink = rand(1.6, 4.5);
    const p = g.player, dx = p.x - w.x, dy = p.y - p.h * 0.6 - w.y, d = Math.hypot(dx, dy) || 1, k = v > 260 ? 1 : 0; f.look.x = damp(f.look.x, k ? f.vx / v : dx / d, 8, h); f.look.y = damp(f.look.y, k ? f.vy / v : dy / d, 8, h);
  }
  ground(g, h) {
    const p = g.player, on = this.under(p), k = SIZES[p.size].k; for (const u of this.ledges) this.sag(u, u === on ? 2 + 2.4 * k : 0, on === u ? p : null, h); for (const o of g.room.movers) { const u = this.lift(o); this.sag(u, u === on ? 2 + 2 * k : 0, on === u ? p : null, h); }
    const body = p.w * 0.5 + 9, near = p.y + 14; for (const u of this.tufts) { const v = this.view; if (u.x < v.x - 60 || u.x > v.x + v.w + 60 || u.y < v.y - 60 || u.y > v.y + v.h + 60) continue; const d = u.x - p.x, lean = Math.abs(d) < body + 12 && u.y > p.y - 12 && u.y < near ? (Math.sign(d) || 1) * (1 - Math.abs(d) / (body + 12)) * 1.5 : 0; spring(u, "b", "v", lean + this.wind(u.x) * 0.24, 90, 6.5, h); u.b = clamp(u.b, -1.7, 1.7); }
    for (const u of this.vines) { if (!this.seen(u.x, u.y, 90)) continue; const dx = u.x - p.x, dy = p.y - p.h - u.y; if (Math.abs(dx) < p.w / 2 + 8 && dy < u.h && dy > -p.h) u.v += p.vx * 0.03 * h * 10; spring(u, "b", "v", this.wind(u.x * 1.4) * 0.16, 26, 2.4, h); u.b = clamp(u.b, -1.2, 1.2); }
    for (const o of this.pools) { const H = o.h, V = o.v, n = o.n; if (!this.seen(clamp(p.x, o.x, o.x + n * 8), o.y, 400)) continue; const mid = p.y - p.h / 2; if (Math.abs(mid - o.y) < 34 * k + 14 && p.x > o.x && p.x < o.x + n * 8 && (p.swim || p.y > o.y)) { const i = clamp(Math.round((p.x - o.x) / 8), 0, n - 1); V[i] -= Math.hypot(p.vx, p.vy) * 0.9 * h; } for (let i = 0; i < n; i++) { const a = H[i ? i - 1 : 0], b = H[i < n - 1 ? i + 1 : i]; V[i] += ((a + b - 2 * H[i]) * 900 - H[i] * 26) * h; } for (let i = 0; i < n; i++) { V[i] *= 1 - 1.5 * h; H[i] = clamp(H[i] + V[i] * h, -26, 16); } }
  }
  sag(u, to, p, h) { spring(u, "dip", "dv", to * (u.l || u.r ? 0.5 : 1), 260, 13, h); u.dip = clamp(u.dip, -7, 11); spring(u, "a", "av", p && !u.l && !u.r ? clamp((p.x - u.x - u.w / 2) / u.w, -0.5, 0.5) * 0.045 : 0, 120, 8, h); u.a = clamp(u.a, -0.09, 0.09); }
  things(g, h) {
    const p = g.player, w = g.wisp, f = this.w;
    for (const q of g.room.props) {
      if (q.px === undefined || !this.seen(q.px, q.py, 200)) continue; const s = this.st(q), dx = q.px - p.x, dy = q.py - p.y; let push = this.wind(q.px) * 0.6; if (Math.abs(dx) < 40 + p.w / 2 && Math.abs(dy) < 70) push += p.vx * 0.035; const wx = q.px - w.x, wy = q.py - 26 - w.y, wd = Math.hypot(wx, wy); if (wd < 70) push += f.vx * 0.012;
      s.v += push * h; const long = q.type === "thread" || q.hang || q.type === "sconce"; spring(s, "a", "v", 0, long ? 14 : 80, long ? 1.1 : 5, h); s.a = clamp(s.a, -0.6, 0.6); spring(s, "q", "qv", 0, 260, 11, h); s.q = clamp(s.q, -0.4, 0.4); s.hot = Math.max(0, s.hot - h * 1.6);
      if (q.lit !== undefined || q.type === "candle" || q.type === "sconce") { const lit = !!q.lit; if (s.lit === null) s.lit = lit; else if (s.lit !== lit) { s.lit = lit; if (lit && q.type !== "moon") { const [fx, fy] = tip(q); s.hot = 1.4; this.embers(fx, fy, 14, 130, 90); this.ring(fx, fy, 60, 0.5, { col: "#ffe2a0", w: 3 }); } } }
      if (q.type === "gate") { const k = q.k ?? 0; if (s.k !== undefined && Math.abs(k - s.k) > 1e-4) { s.go = 0.12; if (Math.random() < h * 40) this.bit("puff", (q.x + rand(q.w)) * T, (q.y + q.h) * T - 2, rand(-40, 40), -rand(5, 30), rand(0.3, 0.6), rand(4, 8)); } s.k = k; s.go = Math.max(0, (s.go || 0) - h); }
      if (q.type === "loan" && (q.show || 0) > 0.5) s.qv += Math.sin(this.t * 21) * 9 * h * q.show; // it would like to be asked
    }
    for (const o of [...g.foes, ...(g.boss ? [g.boss] : [])]) { const s = this.st(o); if (!s.turn) s.turn = o.face; s.turn = approach(s.turn, o.face || 1, h * 11); if (s.st !== undefined && s.st !== o.st) s.qv += /aim|paw|crouch|howl/.test(o.st) ? -4.5 : /stuck/.test(o.st) ? -7 : 3.4; s.st = o.st; if (o.flash > 0 && !(s.fl > 0)) s.qv -= 6; s.fl = o.flash; spring(s, "q", "qv", 0, 240, 10, h); s.q = clamp(s.q, -0.34, 0.34); if (/charge|dive|lunge|dart/.test(o.st || "") && Math.random() < h * 40) this.bit("soot", o.x - (o.vx || 0) * 0.05 + rand(-14, 14), o.y - (o.h || 0) * 0.5 + rand(-14, 14), rand(-20, 20), -rand(5, 40), rand(0.3, 0.6), rand(4, 10)); }
  }
  emit(g, dt) {
    const w = g.wisp, f = this.w, m = this.me, p = g.player, k = SIZES[p.size].k, lots = (this.calm ? 0.4 : 1) * this.k, often = (r) => Math.random() < r * dt * lots, v = this.view;
    if (!w.hide) { const sp = Math.hypot(f.vx, f.vy), dim = w.dim > 0; f.em += dt * lots * (dim ? 1 : 7 + sp * 0.05 + f.flare * 40); while (f.em > 1) { f.em--; this.bit("ember", w.x + rand(-6, 6), w.y - rand(2, 16), f.vx * 0.18 + rand(-26, 26), f.vy * 0.12 - rand(30, 95), rand(0.45, 1.15), rand(0.6, 1.5)); } if (often(dim ? 0 : 5)) this.bit("lick", w.x + rand(-4, 4) + f.bx * 0.7, w.y - rand(17, 24), f.vx * 0.2 + rand(-10, 10), -rand(40, 80), rand(0.22, 0.4), rand(5, 9)); if (often(dim ? 20 : 0)) this.bit("soot", w.x + rand(-4, 4), w.y - 10, rand(-10, 10), -rand(30, 70), rand(0.5, 1), rand(3, 6)); }
    if (!g.dead && !g.black && m.hair) { const run = Math.abs(p.vx) + Math.abs(p.vy) * 0.6, a = m.hair[4]; if (often(p.swim ? 0 : 6 + run * 0.035)) { const hd = p.form === "ink" && Math.random() < 0.6; this.bit("soot", hd ? a.x : p.x - p.face * rand(p.w * 0.6), hd ? a.y : p.y - rand(0.25, 0.95) * p.h, -p.vx * 0.05 + rand(-8, 8), -rand(14, 44), rand(0.45, 1), rand(1.6, 4) * (0.55 + 0.45 * k)); } if (p.swim && often(9)) this.bit("bub", p.x + p.face * p.w * 0.5, p.y - p.h * 0.5, rand(-10, 10), -rand(30, 60), rand(0.6, 1.3), rand(1.5, 4)); if (p.fly && p.form === "moth" && often(26)) this.bit("mote", p.x + rand(-26, 26) * k, p.y - p.h * 0.5, rand(-20, 20), rand(10, 50), rand(0.5, 1), rand(1, 2)); if (p.form === "teapot" && often(p.fly ? 60 : 5)) this.bit("puff", p.x + p.face * 30 * k, p.y - 34 * k, p.face * rand(10, 40), p.fly ? rand(60, 160) : -rand(20, 50), rand(0.4, 0.9), rand(3, 7) * k, { col: "#fff3dc" }); if (p.dash > 0 && often(50)) this.bit("dash", p.x + rand(-10, 10), p.y - rand(p.h), -p.vx * 0.25, -p.vy * 0.25, 0.22, 2.4); }
    for (const q of g.room.props) { if (!q.lit || q.type === "moon" || !this.seen(q.px, q.py)) continue; if (often(1.6 + this.st(q).hot * 14)) { const [x, y] = tip(q); this.bit("ember", x + rand(-3, 3), y - 8, rand(-10, 10), -rand(24, 60), rand(0.5, 1.1), rand(0.5, 1)); } }
    for (const q of g.room.props) if ((q.type === "spark" || q.type === "knot") && !q.gone && q.live !== false && often(5) && this.seen(q.px, q.py)) this.bit("ember", q.px + rand(-16, 16), q.py - 20 + rand(-14, 14), rand(-8, 8), -rand(6, 26), rand(0.6, 1.2), rand(0.5, 1.1));
    for (const s of g.shots) if (!(s.wait > 0) && often(34)) this.bit(s.mine ? "ember" : "soot", s.x + rand(-3, 3), s.y + rand(-3, 3), rand(-10, 10), rand(-20, 6), rand(0.25, 0.5), s.mine ? 1 : rand(3, 6));
    for (const [kind, n] of g.room.def.scene ? [] : AIR[g.room.region] || []) { let have = 0; for (const b of this.bits) if (b.air === kind) have++; if (have < n * lots && Math.random() < dt * 9) this.bit(kind, v.x + rand(v.w), v.y + rand(kind === "leaf" || kind === "snip" || kind === "feather" ? 0.5 : 1) * v.h, rand(-14, 14), kind === "blob" || kind === "ember" ? -rand(10, 34) : rand(4, 22), rand(4, 8), rand(0.8, 1.7), { air: kind, col: LEAF[g.room.region]?.[Math.floor(rand(3))] || BIT[Math.floor(rand(4))] }); }
    if (this.rainy && this.tops.length) for (let i = 0; i < 3; i++) { const [x, y] = this.tops[Math.floor(rand(this.tops.length))], X = (x + rand()) * T; if (this.seen(X, y * T, 0)) this.bit("plip", X, y * T, 0, 0, 0.24, rand(3, 6)); }
    for (const o of this.pools) if (often(o.n * 0.012)) { const x = o.x + rand(o.n * 8); if (this.seen(x, o.y)) this.bit("bub", x, o.y + rand(20, 120), 0, -rand(14, 34), rand(1.5, 3), rand(1.5, 4.5), { top: o.y }); }
    for (const z of g.room.winds) if (often(z.power * 5)) { const x = Math.max(z.x, v.x) + rand(Math.min(z.w, v.w)), y = Math.max(z.y, v.y) + rand(Math.min(z.h, v.h)); if (x < z.x + z.w && y < z.y + z.h) this.bit("bit", x, y, (z.dir || 0) * z.power * 330 + rand(-20, 20), z.dir ? rand(-20, 20) : -z.power * 190, rand(0.7, 1.3), rand(0.7, 1.2), { col: mix(this.pal.glow, "#ffffff", 0.3) }); }
  }
  drift(g, dt) {
    const r = g.room, w = g.wisp, p = g.player, f = this.w, out = []; for (const b of this.bits) {
      b.t += dt; if (b.t >= b.life) continue; const k = b.k;
      if (k === "ember") { b.vx += (this.wind(b.x) * 60 + Math.sin(b.t * 9 + b.a) * 70) * dt; b.vy -= 26 * dt; b.vx *= 1 - 1.4 * dt; b.vy *= 1 - 1.2 * dt; }
      else if (k === "drop" || k === "chip") { b.vy += 980 * dt; if (b.vy > 0) { const X = Math.floor(b.x / T), Y = Math.floor((b.y + b.vy * dt) / T); if (Y >= 0 && Y < r.h && (r.tile(X, Y) === SOLID || r.tile(X, Y) === PLAT)) { if (k === "drop") { this.splats.push({ x: b.x, y: Y * T, s: b.s, t: 0 }); if (this.splats.length > 50) this.splats.shift(); continue; } b.vy *= -0.4; b.vx *= 0.6; if (Math.abs(b.vy) < 30) continue; } } }
      else if (k === "puff") { b.vx *= 1 - 4.5 * dt; b.vy = b.vy * (1 - 2 * dt) - 10 * dt; }
      else if (k === "soot") { b.vx += this.wind(b.x) * 30 * dt; b.vx *= 1 - 1.5 * dt; }
      else if (k === "bub") { b.vx = Math.sin(b.t * 5 + b.a) * 12; if (b.top && b.y < b.top + 2) { this.splash(b.x, b.top, -26); continue; } }
      else if (b.air || k === "bit") { // the air: carried by wind, lifted by the flame, stirred by whoever runs past
        const wx = b.x - w.x, wy = b.y - w.y, d = Math.hypot(wx, wy); if (!w.hide && d < 110) { const q = (1 - d / 110) * dt; b.vy -= 150 * q; b.vx += (wx / (d || 1)) * 90 * q + f.vx * 0.9 * q; } const px = b.x - p.x, py = b.y - p.y + p.h / 2, e = Math.hypot(px, py); if (e < 70) { b.vx += p.vx * 1.6 * dt; b.vy += p.vy * 0.8 * dt - 20 * dt; }
        if (k !== "bit") { const to = { leaf: 26, snip: 20, feather: 13, blob: -20, ember: -30 }[k] ?? 5; b.vy = damp(b.vy, to, 1.1, dt); b.vx = damp(b.vx, this.wind(b.x) * (k === "leaf" ? 46 : 16) + Math.sin(b.t * 1.7 + b.a) * (k === "leaf" || k === "feather" ? 24 : 9), 1.3, dt); } }
      b.x += b.vx * dt; b.y += b.vy * dt; out.push(b);
    } this.bits = out; for (const s of this.splats) s.t += dt; this.splats = this.splats.filter((s) => s.t < 2.6);
  }

  // ───── putting it on the screen ─────
  // Grass and hanging things, bent by wind and by whoever just went through.
  grows(c) {
    const reg = this.room.region, col = this.pal.ink; if (!GROWS.has(reg)) return; c.fillStyle = c.strokeStyle = col; c.lineCap = "round"; c.beginPath();
    for (const u of this.tufts) { if (!this.seen(u.x, u.y, 40)) continue; for (const [x, h, l, sway] of u.s) { const b = u.b * sway, tx = x + l + Math.sin(b) * h, ty = u.y - h * Math.cos(b * 0.8); if (reg === "orchard") { c.moveTo(x - 2, u.y + 2); c.quadraticCurveTo(x, u.y - h * 0.6, tx, ty); c.quadraticCurveTo(x + 2, u.y - h * 0.4, x + 2.4, u.y + 2); } else if (reg === "ink") { c.moveTo(x, u.y); c.bezierCurveTo(x - 8, u.y - h * 0.4, x + 10 + b * h * 0.4, u.y - h * 0.7, tx, ty); } else { c.moveTo(x, u.y); c.lineTo(tx, ty); } } }
    if (reg === "orchard") c.fill(); else { c.lineWidth = reg === "ink" ? 2.4 : 1.5; c.stroke(); } if (reg === "orchard") { c.beginPath(); for (const u of this.tufts) if (u.bud && this.seen(u.x, u.y, 40)) { const [x, h, l, s] = u.s[0], b = u.b * s, X = x + l + Math.sin(b) * h, Y = u.y - h * Math.cos(b * 0.8); c.moveTo(X + 3, Y); c.arc(X, Y, 3, 0, TAU); } c.fill(); }
    c.lineWidth = reg === "cut" ? 1.2 : 2.6; c.beginPath(); for (const u of this.vines) { if (!this.seen(u.x, u.y, 60)) continue; const X = u.x + Math.sin(u.b) * u.h + u.l, Y = u.y + u.h * Math.cos(u.b); c.moveTo(u.x, u.y - 2); c.quadraticCurveTo(u.x + u.m + Math.sin(u.b * 0.4) * u.h * 0.5, u.y + u.h * 0.5, X, Y); } c.stroke();
    c.beginPath(); for (const u of this.vines) if (u.bud && this.seen(u.x, u.y, 60)) { const X = u.x + Math.sin(u.b) * u.h + u.l, Y = u.y + u.h * Math.cos(u.b); c.moveTo(X + 3.4, Y); c.arc(X, Y, 3.4, 0, TAU); } c.fill();
  }
  // The top of the ink is a string that can be plucked.
  ink(c) {
    if (!this.pools.length) return; const t = this.t, w = this.w, pal = this.pal, body = mix(pal.mid, "#0a0420", 0.62); for (const o of this.pools) { const i0 = clamp(Math.floor((this.view.x - o.x) / 8) - 1, 0, o.n - 1), i1 = clamp(Math.ceil((this.view.x + this.view.w - o.x) / 8) + 1, 0, o.n - 1); if (i1 <= i0 || !this.seen(this.view.x, o.y, 40)) continue; const y = (i) => o.y + Math.min(4, o.h[i] + Math.sin(t * 2 + (o.x + i * 8) * 0.03) * 2.2 + Math.sin(t * 3.1 - (o.x + i * 8) * 0.071) * 1.1);
      c.beginPath(); c.moveTo(o.x + i0 * 8, o.y + 7); for (let i = i0; i <= i1; i++) c.lineTo(o.x + i * 8, y(i)); c.lineTo(o.x + i1 * 8, o.y + 7); c.fillStyle = body; c.fill(); c.beginPath(); for (let i = i0; i <= i1; i++) c.lineTo(o.x + i * 8, y(i) + 1); c.strokeStyle = rgba(pal.glow, 0.7); c.lineWidth = 2; c.stroke();
      c.strokeStyle = rgba(pal.glow, 0.2); c.lineWidth = 1.4; c.beginPath(); for (let i = i0; i <= i1; i++) c.lineTo(o.x + i * 8, o.y + 11 + o.h[i] * 0.5 + Math.sin(t * 1.4 + i * 0.4) * 2.4); c.stroke(); const a = clamp(1 - Math.abs(w.y - o.y) / 260, 0, 1); if (a > 0 && w.x > o.x && w.x < o.x + o.n * 8) { c.globalCompositeOperation = "lighter"; c.globalAlpha = a * 0.6; c.fillStyle = "#ffc46b"; for (let i = 0; i < 6; i++) { const l = (26 - i * 3.4) * (0.8 + Math.sin(t * 6 + i * 2) * 0.25); c.fillRect(clamp(w.x + Math.sin(t * 3 + i * 1.7) * 4 - l / 2, o.x, o.x + o.n * 8 - l), o.y + 8 + i * 8, l, 1.8); } c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; } }
  }
  stains(c) { if (!this.splats.length) return; c.fillStyle = this.pal.ink; for (const s of this.splats) { c.globalAlpha = clamp((2.6 - s.t) / 1.2, 0, 1) * 0.8; const q = Math.min(1, s.t * 14); c.beginPath(); c.ellipse(s.x, s.y + 0.6, s.s * (0.8 + 1.5 * q), s.s * 0.5, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  // half of the small things pass behind the puppets, half in front
  dots(c, front) {
    const pal = this.pal, ink = pal.ink; let add = false; const lighter = (on) => { if (on !== add) { c.globalCompositeOperation = on ? "lighter" : "source-over"; add = on; } };
    for (const b of this.bits) {
      const k = b.k, u = b.t / b.life, a = 1 - u; if ((k === "ember" && !b.air) || k === "lick" || k === "star" || k === "dash" || k === "arc" ? !front : front) continue; if (b.air && !this.seen(b.x, b.y, 20)) { b.t = b.life; continue; } const fade = b.air ? Math.min(1, b.t * 1.4, (b.life - b.t) * 1.4) : a;
      if (k === "ember") { lighter(true); const s = b.s * (6.5 + Math.sin(b.t * 24 + b.a) * 1.6) * (0.4 + 0.6 * a); c.globalAlpha = fade; c.drawImage(glow("#ff9a3c"), b.x - s, b.y - s, s * 2, s * 2); c.fillStyle = "#fff0c0"; const q = b.s * 0.95 * (0.4 + 0.6 * a), l = clamp(Math.hypot(b.vx, b.vy) * 0.02, 1, 5), n = Math.hypot(b.vx, b.vy) || 1; c.strokeStyle = "#ffe6ae"; c.lineWidth = q * 1.7; c.lineCap = "round"; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - (b.vx / n) * l, b.y - (b.vy / n) * l); c.stroke(); }
      else if (k === "lick") { lighter(false); const s = b.s * (0.35 + 0.65 * a); c.globalAlpha = Math.min(1, a * 1.6); c.fillStyle = u < 0.35 ? "#ffcf6b" : "#ff8f3d"; c.beginPath(); c.moveTo(b.x, b.y - s * 1.3); c.quadraticCurveTo(b.x + s * 0.72, b.y - s * 0.1, b.x, b.y + s * 0.42); c.quadraticCurveTo(b.x - s * 0.72, b.y - s * 0.1, b.x, b.y - s * 1.3); c.fill(); }
      else if (k === "soot") { lighter(false); const s = b.s * (1.5 + 2.2 * Math.sqrt(u)); c.globalAlpha = Math.min(1, u * 6) * a * 0.3; c.drawImage(glow(ink), b.x - s, b.y - s, s * 2, s * 2); }
      else if (k === "puff") { lighter(false); const s = b.s * (0.8 + 1.5 * Math.sqrt(u)) * 1.5; c.globalAlpha = a * 0.5; c.drawImage(glow(b.col || mix(pal.glow, "#ffffff", 0.25)), b.x - s, b.y - s, s * 2, s * 2); }
      else if (k === "drop") { lighter(false); const v = Math.hypot(b.vx, b.vy) || 1, l = clamp(v * 0.022, 0, 11); c.globalAlpha = Math.min(1, a * 3); c.strokeStyle = ink; c.lineCap = "round"; c.lineWidth = b.s * 1.5; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - (b.vx / v) * l, b.y - (b.vy / v) * l); c.stroke(); }
      else if (k === "chip") { lighter(false); c.globalAlpha = Math.min(1, a * 2); c.fillStyle = mix(ink, pal.far, 0.5); c.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s * 0.7); }
      else if (k === "arc") { lighter(false); const R = b.s * (0.25 + 0.75 * (1 - a * a * a)); c.globalAlpha = a * 0.9; c.strokeStyle = b.col || pal.hot; c.lineWidth = (b.w || 2.4) * a + 0.4; c.lineCap = "round"; for (let i = 0; i < 4; i++) { const q = b.a + i * 1.63 + u * 0.5, r = R * (1 + 0.05 * Math.sin(i * 2.6 + b.a * 3)); c.lineWidth = ((b.w || 2.4) * a + 0.3) * (i % 2 ? 0.55 : 1); c.beginPath(); c.ellipse(b.x, b.y, r, r * (b.flat || 1), 0, q, q + 0.55 + (i % 3) * 0.4); c.stroke(); } }
      else if (k === "star") { lighter(true); const s = b.s * (0.7 + 0.7 * u); c.globalAlpha = a; c.fillStyle = b.col; c.beginPath(); for (let i = 0; i < 16; i++) { const q = b.a + (i / 16) * TAU, R = i % 2 ? s * 0.2 : i % 4 ? s * 0.55 : s * 1.25; c.lineTo(b.x + Math.cos(q) * R, b.y + Math.sin(q) * R); } c.fill(); }
      else if (k === "dash") { lighter(false); c.globalAlpha = a; c.strokeStyle = pal.hot; c.lineCap = "round"; c.lineWidth = b.s * a; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.07, b.y - b.vy * 0.07); c.stroke(); }
      else if (k === "rib") { lighter(false); const m = this.mid, e = smooth(u), e0 = Math.max(0, e - Math.min(0.42, 80 / (Math.hypot(b.x - m.x, b.y - m.y) + 1))), at = (q) => [(1 - q) * (1 - q) * b.x + 2 * q * (1 - q) * b.cx + q * q * m.x, (1 - q) * (1 - q) * b.y + 2 * q * (1 - q) * b.cy + q * q * m.y]; const L = [], Q = []; for (let i = 0; i <= 12; i++) { const [x, y] = at(lerp(e0, e, i / 12)), [x2, y2] = at(lerp(e0, e, i / 12) + 0.01), l = Math.hypot(x2 - x, y2 - y) || 1, r = b.s * 0.85 * Math.sin((i / 12) ** 1.5 * Math.PI) * (1 + 0.25 * Math.sin(i * 1.9 + b.a)); L.push([x + ((y2 - y) / l) * r, y - ((x2 - x) / l) * r]); Q.push([x - ((y2 - y) / l) * r, y + ((x2 - x) / l) * r]); } c.globalAlpha = 1; c.fillStyle = ink; c.beginPath(); for (const q of L) c.lineTo(...q); for (const q of Q.reverse()) c.lineTo(...q); c.fill(); }
      else if (k === "bub") { lighter(false); c.globalAlpha = Math.min(1, a * 2) * 0.6; c.strokeStyle = pal.glow; c.lineWidth = 1.2; c.beginPath(); c.arc(b.x, b.y, b.s, 0, TAU); c.stroke(); }
      else if (k === "plip") { lighter(false); c.globalAlpha = a * 0.75; c.strokeStyle = "#d6eef6"; c.lineWidth = 1.2; const q = b.s * (0.5 + u); c.beginPath(); c.moveTo(b.x - q * 0.5, b.y - 1); c.lineTo(b.x - q, b.y - q); c.moveTo(b.x + q * 0.5, b.y - 1); c.lineTo(b.x + q, b.y - q); c.stroke(); }
      else if (k === "mote") { lighter(true); const s = b.s * 3.4; c.globalAlpha = fade * (0.28 + 0.2 * Math.sin(b.t * 2 + b.a)); c.drawImage(glow("#ffe2a8"), b.x - s, b.y - s, s * 2, s * 2); }
      else if (k === "fly") { lighter(true); const q = Math.max(0, Math.sin(b.t * 2.3 + b.a)), s = 5 + b.s * 5 * q; c.globalAlpha = fade * (0.15 + 0.85 * q * q); c.drawImage(glow("#e8ff9a"), b.x - s, b.y - s, s * 2, s * 2); }
      else if (k === "blob") { lighter(false); c.globalAlpha = fade * 0.75; c.fillStyle = ink; const s = b.s * 3; c.beginPath(); c.ellipse(b.x, b.y, s * (1 + Math.sin(b.t * 3 + b.a) * 0.16), s * (1 - Math.sin(b.t * 3 + b.a) * 0.16), 0, 0, TAU); c.fill(); }
      else if (k === "leaf" || k === "bit" || k === "feather") { lighter(false); c.save(); c.translate(b.x, b.y); c.rotate(b.a + Math.sin(b.t * 1.9 + b.a) * 1.1); c.globalAlpha = fade * 0.85; c.fillStyle = k === "feather" ? mix(pal.ink, pal.far, 0.4) : b.col; const f = Math.cos(b.t * 3.1 + b.a), s = b.s; if (k === "bit") c.fillRect(-4 * s, -2.6 * s * f, 8 * s, 5.2 * s * f); else { c.scale(1, 0.25 + Math.abs(f) * 0.75); c.beginPath(); c.moveTo(-6.5 * s, 0); c.quadraticCurveTo(0, -4.6 * s, 7 * s, 0); c.quadraticCurveTo(0, 4.6 * s, -6.5 * s, 0); c.fill(); } c.restore(); }
      else if (k === "snip") { lighter(false); c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.t * 0.8); c.globalAlpha = fade * 0.8; c.strokeStyle = Math.floor(b.a * 5) % 3 ? "#ffe9d6" : "#5a0b22"; c.lineWidth = 1.4; const q = Math.sin(b.t * 2.2 + b.a) * 5; c.beginPath(); c.moveTo(-9, q); c.quadraticCurveTo(-3, -q, 1, 0); c.quadraticCurveTo(5, q, 9, -q); c.stroke(); c.restore(); }
    } lighter(false); c.globalAlpha = 1;
  }
}
const tip = (q) => (q.type === "sconce" ? [q.px, q.py - 14] : q.type === "return" ? [q.px + 34, q.py - 52] : [q.px, q.py - 52]);
// [foot, height, slant, how easily it bends]
function tuft(reg, x, y, R) { const s = [], X = x * T; if (reg === "orchard") for (let i = 0; i < 6; i++) s.push([X + R() * 32, 6 + R() * 15, (R() - 0.5) * 12, 0.7 + R() * 0.6]); else if (reg === "ink") { if (R() < 0.35) s.push([X + R() * 32, 14 + R() * 26, (R() - 0.5) * 14, 0.6 + R() * 0.5]); } else for (let i = 0; i < 5; i++) s.push([X + i * 6.4 + 2, 4 + R() * 7, (R() - 0.5) * 4, 0.6 + R() * 0.8]); return { x: X + 16, y: y * T, s, b: 0, v: 0, bud: reg === "orchard" && R() < 0.16 }; }
function vine(reg, x, y, R) { const X = x * T + R() * 32; if (reg === "cut") return R() < 0.4 ? { x: X, y: y * T, h: 10 + R() * 40, m: 0, l: 0, b: 0, v: 0 } : null; return R() < 0.5 ? { x: X, y: y * T, h: 12 + R() * 34, m: (R() - 0.5) * 16, l: (R() - 0.5) * 8, b: 0, v: 0, bud: reg === "orchard" && R() < 0.4 } : null; }
