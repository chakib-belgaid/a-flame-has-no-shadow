// A room: tiles, wind, moving platforms, things and creatures.
import { T, clamp, dist } from "./util.js";
import { SOLID, PLAT, PIN, INK, LACE, GLOOM, EMPTY, BREAKS, GATE } from "./tiles.js";

export class Room {
  constructor(def, broken = new Set(), flags = {}) {
    Object.assign(this, { def, id: def.id, name: def.name, region: def.region, dark: def.dark || 0, x: def.x, y: def.y, w: def.w, h: def.h });
    this.t = new Uint8Array(def.w * def.h).fill(SOLID);
    this.props = []; this.foes = []; this.winds = []; this.movers = []; this.glow = new Map(); this.echo = 0; this.lights = []; this.boss = null;
    def.build(new Builder(this));
    for (const i of this.t.keys()) if (BREAKS.has(this.t[i]) && broken.has(this.id + ":" + i)) this.t[i] = EMPTY;
    for (const p of this.props) if (p.type === "gate" && p.flag && flags[p.flag]) p.open = true;
    for (const p of this.props) if (p.type === "gate") this.fill(p.open ? (p.ink ? INK : EMPTY) : GATE, p.x, p.y, p.w, p.h);
    for (const p of this.props) if (p.type === "moon") this.moon(p, !flags[p.flag]);
    this.t.forEach((v, i) => { if (v === LACE || v === GLOOM) this.glow.set(i, 0); });
  }
  idx(x, y) { return y * this.w + x; }
  // Past the edge, a tile is open only if the next room is open there too.
  tile(x, y) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) return this.t[y * this.w + x];
    const edge = this.t[clamp(y, 0, this.h - 1) * this.w + clamp(x, 0, this.w - 1)];
    if (!Room.beyond) return edge;
    const cx = clamp(x, -1, this.w), cy = clamp(y, -1, this.h);
    return Room.beyond(this.x + cx, this.y + cy) ? (edge === INK ? INK : edge === SOLID ? SOLID : EMPTY) : SOLID;
  }
  // Ink, or a pin standing in it.
  wet(x, y) { const t = this.tile(x, y); return t === INK || (t === PIN && (this.tile(x, y - 1) === INK || this.tile(x, y + 1) === INK)); }
  fill(t, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.t[j * this.w + i] = t; }
  // A fallen moon, as near round as tiles get. The far side is sealed against the wall.
  moon(p, down) { for (const [y, x0, x1] of [[-6, -1, 0], [-5, -2, 1], [-4, -3, 2], [-3, -3, 2], [-2, -2, 2], [-1, -1, 2]]) this.fill(down ? GATE : EMPTY, p.x + x0, p.y + y, x1 - x0 + 1, 1); }
  lit(x, y) { return (this.glow.get(this.idx(x, y)) || 0) > 0.42; }
  gloomSolid(x, y) { return (this.glow.get(this.idx(clamp(x, 0, this.w - 1), clamp(y, 0, this.h - 1))) || 0) < 0.5; }
  // Lace is firm where light falls. Gloom is firm where it doesn't.
  shine(wx, wy, R, dt, snap) {
    for (const [i, v] of this.glow) {
      const x = (i % this.w + 0.5) * T, y = (Math.floor(i / this.w) + 0.5) * T; let on = dist(wx, wy, x, y) < R;
      if (!on) for (const l of this.lights) if (dist(l.x, l.y, x, y) < l.r) { on = true; break; }
      this.glow.set(i, snap ? +on : clamp(v + (on ? 9 : -2.2) * dt, 0, 1));
    }
  }
  tickMovers(time) {
    for (const m of this.movers) {
      const a = (time / m.period + m.phase) * Math.PI * 2, k = (1 - Math.cos(a)) / 2, nx = (m.x0 + m.ax * k) * T, ny = (m.y0 + m.ay * k) * T;
      m.dx = nx - m.x; m.dy = ny - m.y; m.x = nx; m.y = ny; if (Math.abs(m.dx) > 60 || Math.abs(m.dy) > 60) m.dx = m.dy = 0;
    }
  }
}
class Builder {
  constructor(r) { this.r = r; }
  c(x, y, w, h) { this.r.fill(EMPTY, x, y, w, h); return this; }
  s(x, y, w, h) { this.r.fill(SOLID, x, y, w, h); return this; }
  p(x, y, w) { this.r.fill(PLAT, x, y, w, 1); return this; }
  t(t, x, y, w = 1, h = 1) { this.r.fill(t, x, y, w, h); return this; }
  pins(x, y, w) { return this.t(PIN, x, y, w, 1); }
  add(type, x, y, o = {}) { this.r.props.push({ type, x, y, ...o }); return this; }
  peg(form, x, y, o = {}) { return this.add("loan", x, y, { form, ...o }); }
  foe(kind, x, y, o = {}) { this.r.foes.push({ kind, x, y, ...o }); return this; }
  up(x, y, w, h, power = 2) { this.r.winds.push({ x: x * T, y: y * T, w: w * T, h: h * T, power, dir: 0 }); return this; }
  wind(x, y, w, h, power, dir) { this.r.winds.push({ x: x * T, y: y * T, w: w * T, h: h * T, power, dir }); return this; }
  mover(x, y, w, ax, ay, period = 5, phase = 0) { this.r.movers.push({ x: x * T, y: y * T, x0: x, y0: y, w: w * T, ax, ay, period, phase, dx: 0, dy: 0 }); return this; }
}
export { INK };
