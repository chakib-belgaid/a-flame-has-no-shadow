// The Unpinned: shadows that came loose. They obey the same rule you do, so the flame feeds them too.
import { T, clamp, damp, dist, approach } from "./util.js";
import { move, free } from "./player.js";
import { INK, PLASTER } from "./tiles.js";

export const FOES = {
  tack: { w: 34, h: 28, hp: 2, sp: 62, say: "a drawing pin with opinions" },
  flit: { w: 30, h: 24, hp: 2, sp: 130, fly: true },
  inkpot: { w: 36, h: 38, hp: 4, fixed: true },
  ram: { w: 54, h: 46, hp: 5, sp: 60, value: 2 },
  stilt: { w: 34, h: 92, hp: 5, sp: 58, value: 2 },
  snuffling: { w: 26, h: 28, hp: 1, sp: 118, fly: true },
  nib: { w: 40, h: 20, hp: 2, sp: 170, fly: true, inky: true },
  shy: { w: 32, h: 70, hp: 4, sp: 190, value: 1 },
};
const K = [0.62, 1, 1.5];
export function makeFoe(d, i) {
  const S = FOES[d.kind];
  return { ...S, kind: d.kind, x: (d.x + 0.5) * T, y: d.y * T - 0.01, x0: (d.x + 0.5) * T, y0: d.y * T, W: S.w, H: S.h, vx: 0, vy: 0, face: i % 2 ? 1 : -1, size: 1, stun: 0, sleep: 0, flash: 0, t: i * 1.7, st: "idle", stT: 0, form: "x", drop: 0, run: 0, k: 1 };
}
export function stepFoe(g, f, dt) {
  const p = g.player, dx = p.x - f.x, dy = p.y - p.h / 2 - (f.y - f.h / 2), d = Math.hypot(dx, dy); f.t += dt; f.stT -= dt; if (f.flash > 0) f.flash -= dt;
  if (d > 1300) return;
  const s = g.tier(f); if (s !== f.size) { const w = f.W * K[s], h = f.H * K[s]; if (f.fly || free(g, f, f.x, f.y, w, h)) { f.w = w; f.h = h; f.size = s; } } f.k = damp(f.k, K[f.size], 10, dt);
  const calm = p.form === "crown" || g.dead; let ax = 0; if (f.rolled > 0) f.rolled -= dt;
  if (f.sleep > 0) { f.sleep -= dt; if (f.fly) { f.vx = damp(f.vx, 0, 3, dt); f.vy = damp(f.vy, 30, 3, dt); } else f.vx = damp(f.vx, 0, 6, dt); }
  else if (f.stun > 0) { f.stun -= dt; f.vx = damp(f.vx, 0, 5, dt); if (f.fly) f.vy = damp(f.vy, 0, 5, dt); }
  else if (f.kind === "tack") { ax = f.face * f.sp; if (d < 210 && !calm && Math.abs(dy) < 60) { f.face = Math.sign(dx) || 1; ax = f.face * f.sp * 2.1; } if (edge(g, f)) { f.face *= -1; ax = 0; f.vx = 0; } f.vx = approach(f.vx, ax, 700 * dt); }
  else if (f.kind === "flit") {
    if (f.st === "dive") { if (f.stT <= 0 || dist(f.x, f.y, f.tx, f.ty) < 24) { f.st = "idle"; f.stT = 0.7 + (f.t % 0.8); } }
    else { const hx = d < 380 && !calm ? p.x + Math.sin(f.t * 1.3) * 130 : f.x0 + Math.sin(f.t * 0.8) * 90, hy = d < 380 && !calm ? p.y - 190 + Math.sin(f.t * 2.1) * 24 : f.y0 + Math.sin(f.t * 1.7) * 22; f.vx = damp(f.vx, clamp((hx - f.x) * 2, -f.sp, f.sp), 3, dt); f.vy = damp(f.vy, clamp((hy - f.y) * 2, -f.sp, f.sp), 3, dt); f.face = Math.sign(dx) || 1;
      if (f.stT <= 0 && d < 330 && !calm) { f.st = "dive"; f.stT = 0.75; f.tx = p.x; f.ty = p.y - 20; const v = 400 / Math.max(1, d); f.vx = dx * v; f.vy = (dy + 10) * v; g.sfx("flit"); } }
  } else if (f.kind === "inkpot") {
    f.face = Math.sign(dx) || 1; if (f.st === "aim") { if (f.stT <= 0) { f.st = "idle"; f.stT = 1.6; const t = clamp(Math.abs(dx) / 330, 0.5, 1.15), n = f.size === 2 ? 3 : 1; for (let k = 0; k < n; k++) g.shoot({ x: f.x, y: f.y - f.h, vx: dx / t + (k - (n - 1) / 2) * 110, vy: (dy - 0.5 * 900 * t * t) / t, g: 900, r: 9 * f.k }); g.sfx("spit"); } } else if (f.stT <= 0 && d < 520 && !calm) { f.st = "aim"; f.stT = 0.5; }
  } else if (f.kind === "ram") {
    if (f.st === "charge") { f.vx = f.face * 480; if (f.stT <= 0) { f.st = "idle"; f.stT = 1; } if (edge(g, f, true)) { f.st = "idle"; f.stT = 1; f.vx = 0; f.face *= -1; } }
    else if (f.st === "paw") { f.vx = damp(f.vx, -f.face * 30, 8, dt); if (f.stT <= 0) { f.st = "charge"; f.stT = 1; g.sfx("slip"); } }
    else { f.vx = approach(f.vx, f.face * f.sp, 500 * dt); if (edge(g, f)) { f.face *= -1; f.vx = 0; } if (f.stT <= 0 && Math.abs(dy) < 80 && Math.abs(dx) < 420 && !calm) { f.face = Math.sign(dx) || 1; f.st = "paw"; f.stT = 0.55; } }
  } else if (f.kind === "stilt") {
    if (f.st === "stab") { f.vx = 0; if (f.stT < 0.16 && !f.did) { f.did = true; g.sfx("stab"); } if (f.did && Math.abs(p.x - (f.x + f.face * 62 * f.k)) < 40 * f.k + p.w / 2 && p.y > f.y - 74 * f.k && p.y - p.h < f.y) g.hurt(1, f.x); if (f.stT <= 0) { f.st = "idle"; f.stT = 0.8; } }
    else { if (Math.abs(dx) < 430 && Math.abs(dy) < 150 && !calm) { f.face = Math.sign(dx) || 1; ax = Math.abs(dx) > 78 * f.k ? f.face * f.sp * 1.5 : 0; } else ax = f.face * f.sp * 0.6; if (edge(g, f)) { if (Math.abs(dx) > 430 || calm) f.face *= -1; ax = 0; f.vx = 0; } f.vx = approach(f.vx, ax, 500 * dt); if (f.stT <= 0 && Math.abs(dx) < 100 * f.k && Math.abs(dy) < 90 && !calm) { f.st = "stab"; f.stT = 0.62; f.did = false; } }
  } else if (f.kind === "snuffling") {
    const w = g.wisp, wx = w.x - f.x, wy = w.y - (f.y - f.h / 2), wd = Math.hypot(wx, wy) || 1;
    if (f.st === "flee") { f.vx = damp(f.vx, -Math.sign(dx || 1) * 170, 3, dt); f.vy = damp(f.vy, -90, 3, dt); if (f.stT <= 0) f.st = "idle"; }
    else if (wd < 520 && !w.hide && w.dim <= 0 && !calm) { f.vx = damp(f.vx, (wx / wd) * f.sp, 2.6, dt); f.vy = damp(f.vy, (wy / wd) * f.sp, 2.6, dt); if (wd < 26) { g.dimWisp(2.6); f.st = "flee"; f.stT = 3; } }
    else { f.vx = damp(f.vx, Math.sin(f.t) * 30, 2, dt); f.vy = damp(f.vy, Math.cos(f.t * 1.4) * 24, 2, dt); } f.face = Math.sign(f.vx) || 1;
  } else if (f.kind === "nib") {
    if (f.st === "dart") { if (f.stT <= 0) { f.st = "idle"; f.stT = 1.2; } } else if (p.swim && d < 420) { f.vx = damp(f.vx, (dx / d) * f.sp * 0.7, 3, dt); f.vy = damp(f.vy, (dy / d) * f.sp * 0.7, 3, dt); if (d < 210 && f.stT <= 0) { f.st = "dart"; f.stT = 0.4; f.vx = (dx / d) * 470; f.vy = (dy / d) * 470; g.sfx("dart"); } } else { f.vx = damp(f.vx, Math.cos(f.t * 0.7) * 60, 2, dt); f.vy = damp(f.vy, Math.sin(f.t * 0.9) * 26, 2, dt); } if (Math.abs(f.vx) > 5) f.face = Math.sign(f.vx);
  } else if (f.kind === "shy") { // moves only in the dark
    const lit = !g.wisp.hide && g.wisp.dim <= 0 && dist(g.wisp.x, g.wisp.y, f.x, f.y - f.h / 2) < 190; f.lit = lit; if (lit || calm || d > 560) f.vx = 0; else { f.face = Math.sign(dx) || 1; f.vx = edge(g, f) ? 0 : f.face * f.sp; }
  }
  if (f.fly) {
    const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
    if (f.inky) { if (g.room.tile(Math.floor((nx + Math.sign(f.vx) * f.w / 2) / T), Math.floor((f.y - f.h / 2) / T)) === INK) f.x = nx; else f.vx *= -0.6; if (g.room.tile(Math.floor(f.x / T), Math.floor((ny - f.h / 2 + Math.sign(f.vy) * 14) / T)) === INK) f.y = ny; else f.vy *= -0.6; }
    else { const h = move(g, f, f.vx * dt, f.vy * dt, false); if (h.l || h.r) f.vx *= -0.5; if (h.u || h.d) f.vy *= -0.5; }
  } else {
    f.vy = Math.min(800, f.vy + 1900 * dt); const h = move(g, f, f.vx * dt, f.vy * dt); if (h.d) f.vy = 0; if (h.u) f.vy = 0;
    if ((h.l || h.r) && f.stun <= 0) { if (f.kind === "ram" && f.st === "charge") { if (f.size === 2) g.smash(f.x + f.face * f.w, f.y - f.h / 2, 60, PLASTER); f.st = "idle"; f.stT = 1.4; f.stun = 0.9; f.vx = -f.face * 160; f.vy = -200; g.bump(6); g.sfx("crash"); } else if (f.kind !== "shy") f.face *= -1; }
    f.run += Math.abs(f.vx) * dt * 0.06;
  }
  if (f.y > g.room.h * T + 200) f.gone = true;
  // touch
  if (!calm && f.sleep <= 0 && f.stun <= 0 && f.kind !== "snuffling" && !(f.kind === "shy" && f.lit) && Math.abs(p.x - f.x) < p.w / 2 + f.w / 2 - 5 && p.y > f.y - f.h + 5 && p.y - p.h < f.y - 4) {
    if (p.form === "wheel" && Math.abs(p.vx) > 380) { if (!(f.rolled > 0)) { f.rolled = 0.5; g.hitFoe(f, { kind: "roll", dmg: 3, kb: 520 }); } return; }
    if (p.shield > 0) { f.vx = Math.sign(f.x - p.x) * 460; f.stun = 0.7; g.sfx("parry"); } else g.hurt(f.size === 2 ? 2 : 1, f.x); }
}
// What gets through to whom. Nothing is safe from everything, and nothing is hurt by just anything.
const HEAVY = new Set(["stomp", "shot", "quake", "ring", "roll"]);
export function guard(f, h, p) {
  if (f.stun > 0.2 || f.sleep > 0 || h.kind === "shot") return 1.2;
  if (f.kind === "inkpot") return HEAVY.has(h.kind) || f.st === "aim" ? 1 : 0;
  if (f.kind === "ram") return HEAVY.has(h.kind) || Math.sign(p.x - f.x) !== f.face ? 1 : 0;
  if (f.kind === "stilt") return h.kind === "cut" ? 2.5 : HEAVY.has(h.kind) ? 1.5 : 0;
  if (f.kind === "shy") return h.kind === "cut" ? 2 : HEAVY.has(h.kind) ? 1 : f.lit ? 0 : 1;
  if (f.kind === "tack") return h.kind === "stomp" || (h.kind === "lash" && p.actDir === "down") ? 0 : 1;
  return 1;
}
function edge(g, f, wallsOnly) {
  const ax = f.x + f.face * (f.w / 2 + 6), tx = Math.floor(ax / T), r = g.room;
  if (!free(g, f, f.x + f.face * 6, f.y - 2, f.w, f.h - 4)) return !wallsOnly; if (f.vy > 60) return false;
  const ty = Math.floor((f.y + 6) / T), t = r.tile(tx, ty); return t === 0 || t === 3;
}
