// The Shadow. Everything here runs without a browser, so the route checker can use the real physics.
import { T, clamp, damp, approach } from "./util.js";
import { SOLID, PLAT, PIN, INK, PAPER, CARD, CRUMB, PLUG, LACE, GLOOM, ECHO, PLASTER, WALL } from "./tiles.js";

export const G = 2200;
// The one rule: the nearer the flame, the greater the shadow. 0 small, 1 natural, 2 great.
export const SIZES = [{ w: 18, h: 22, k: 0.46 }, { w: 26, h: 48, k: 1 }, { w: 52, h: 90, k: 1.88 }];
export const FORMS = {
  ink: { name: "Ink", jump: [2.5, 3.45, 3.7], run: [275, 255, 205], weight: [0, 1, 2] },
  hare: { name: "Hare", jump: [4.4, 6.5, 8.6], run: [330, 290, 240], weight: [0, 1, 2] },
  umbrella: { name: "Umbrella", jump: [2.6, 3.3, 3.3], run: [260, 240, 190], weight: [0, 0, 1] },
  bell: { name: "Bell", jump: [1.6, 1.6, 1.5], run: [200, 165, 130], weight: [1, 3, 5], g: 1.3 },
  carp: { name: "Carp", jump: [1.5, 1.6, 1.8], run: [130, 120, 110], weight: [0, 1, 2] },
  scissors: { name: "Scissors", jump: [2.8, 3.5, 3.6], run: [290, 275, 215], weight: [0, 1, 2] },
  moth: { name: "Moth", jump: [2.6, 3, 3], run: [240, 220, 180], weight: [0, 0, 1] },
  teapot: { name: "Teapot", loan: true, jump: [2, 2.4, 2.4], run: [200, 180, 150], weight: [0, 1, 2] },
  crown: { name: "Crown", loan: true, jump: [2.5, 3.2, 3.4], run: [200, 180, 150], weight: [0, 1, 2] },
  wheel: { name: "Wheel", loan: true, jump: [2.4, 2.8, 2.8], run: [520, 600, 560], weight: [0, 1, 2] },
};
export const ORDER = ["ink", "hare", "umbrella", "bell", "carp", "scissors", "moth"];
export const DASH = [0.13, 0.17, 0.2], FLIGHT = [3.2, 2.5, 1.8], STEAM = 0.72;

export function newPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, w: 26, h: 48, face: 1, form: "ink", size: 1, want: 1, ground: false, coyote: 0, buf: 0,
    jumped: false, dj: false, slip: 0, slipCd: 0, slipAir: false, act: 0, actCd: 0, dash: 0, dx: 1, dy: 0, dashAir: false,
    slam: false, glide: false, swim: false, dart: 0, dartCd: 0, fly: false, stam: 2.5, steam: STEAM, drop: 0, hp: 4, max: 4,
    inv: 0, stun: 0, sx: x, sy: y, safeT: 0, run: 0, air: 0, fallFrom: y, cramped: 0, swap: 0, shield: 0, up: 0, belt: null,
  };
}
export const box = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h });

// Does this tile stop this body?
export function blocks(g, p, tx, ty) {
  const r = g.room, t = r.tile(tx, ty);
  if (!t || t === PLAT || t === PIN || t === LACE || t === ECHO) return false;
  if (WALL.has(t)) return true;
  if (t === INK) return !(p.form === "carp" || p.inky);
  if (t === GLOOM) return !p.ghost && r.gloomSolid(tx, ty);
  return false;
}
export function free(g, p, x, y, w, h) {
  const x0 = Math.floor((x - w / 2) / T), x1 = Math.floor((x + w / 2 - 0.01) / T);
  const y0 = Math.floor((y - h) / T), y1 = Math.floor((y - 0.01) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (blocks(g, p, tx, ty)) return false;
  return true;
}
const ledge = (r, tx, ty) => {
  const t = r.tile(tx, ty);
  return t === PLAT || (t === LACE && r.lit(tx, ty)) || (t === ECHO && r.echo > 0);
};
// Move a body through the tiles. Returns what it touched.
export function move(g, p, dx, dy, oneWay = true) {
  const hit = { l: false, r: false, u: false, d: false, mover: null };
  let n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 10));
  const sx = dx / n, sy = dy / n;
  for (let i = 0; i < n; i++) {
    if (sx) {
      if (free(g, p, p.x + sx, p.y, p.w, p.h)) p.x += sx;
      else {
        if (sx > 0) { hit.r = true; const e = Math.floor((p.x + p.w / 2 + sx) / T) * T; if (free(g, p, e - p.w / 2 - 0.02, p.y, p.w, p.h)) p.x = e - p.w / 2 - 0.02; }
        else { hit.l = true; const e = Math.ceil((p.x - p.w / 2 + sx) / T) * T; if (free(g, p, e + p.w / 2 + 0.02, p.y, p.w, p.h)) p.x = e + p.w / 2 + 0.02; }
      }
    }
    if (sy > 0) {
      const feet = p.y, nf = feet + sy;
      if (!free(g, p, p.x, nf, p.w, p.h)) { p.y = Math.floor(nf / T) * T; hit.d = true; break; }
      if (oneWay && !(p.drop > 0)) {
        const row = Math.floor(nf / T);
        if (row * T >= feet - 0.01 && nf >= row * T) {
          const a = Math.floor((p.x - p.w / 2) / T), b = Math.floor((p.x + p.w / 2 - 0.01) / T);
          for (let tx = a; tx <= b; tx++) if (ledge(g.room, tx, row)) { p.y = row * T; hit.d = true; break; }
        }
        if (!hit.d) for (const m of g.room.movers) if (feet <= m.y + 6 && nf >= m.y - 1 && p.x + p.w / 2 > m.x && p.x - p.w / 2 < m.x + m.w) { p.y = m.y; hit.d = true; hit.mover = m; break; }
        if (hit.d) break;
      }
      p.y = nf;
    } else if (sy < 0) {
      if (free(g, p, p.x, p.y + sy, p.w, p.h)) p.y += sy;
      else { // nudge round corners so jumps don't snag
        let ok = false;
        for (const o of [5, -5, 10, -10]) if (free(g, p, p.x + o, p.y + sy, p.w, p.h)) { p.x += o; p.y += sy; ok = true; break; }
        if (!ok) { hit.u = true; p.y = Math.ceil((p.y - p.h + sy) / T) * T + p.h + 0.02; if (!free(g, p, p.x, p.y, p.w, p.h)) p.y -= 0.02; break; }
      }
    }
  }
  return hit;
}
const jumpV = (f, s) => Math.sqrt(2 * G * (FORMS[f].g || 1) * FORMS[f].jump[s] * T);

export function setSize(g, p, s) {
  if (s === p.size) return true;
  const S = SIZES[s], mid = p.swim ? (S.h - p.h) / 2 : 0;
  const tries = S.h < p.h ? [[0, mid]] : [[0, mid], [0, mid + 8], [0, mid - 12], [0, -30], [14, 0], [-14, 0], [22, 0], [-22, 0], [14, -14], [-14, -14]];
  for (const [ox, oy] of tries) if (free(g, p, p.x + ox, p.y + oy, S.w, S.h)) {
    p.x += ox; p.y += oy; p.w = S.w; p.h = S.h; p.size = s; p.swap = 0.18;
    g.fx("size", p); return true;
  }
  p.cramped = 0.2; return false;
}
export function setForm(g, p, f) {
  if (p.form === f || p.dash > 0) return false;
  if (p.swim) { g.fx("no", p); return false; }
  p.form = f; p.slam = p.glide = p.fly = false; p.swap = 0.22; p.act = 0; p.stam = Math.min(p.stam, FLIGHT[p.size]);
  if (!free(g, p, p.x, p.y, p.w, p.h)) { p.form = "ink"; }
  g.fx("form", p); return true;
}
const inInk = (g, p, x = p.x, y = p.y - p.h / 2) => g.room.wet(Math.floor(x / T), Math.floor(y / T));

function strike(g, p, o) { g.strike({ x: p.x + (o.ox || 0), y: p.y - p.h / 2 + (o.oy || 0), r: o.r, dmg: o.dmg, kind: o.kind, kb: o.kb ?? 240, face: p.face, ttl: o.ttl || 0.12, follow: o.follow ? p : null, ox: o.ox || 0, oy: o.oy || 0 }); }

export function stepPlayer(g, p, i, dt) {
  const F = FORMS[p.form]; let s = p.size; const r = g.room;
  for (const k of ["coyote", "buf", "slipCd", "actCd", "act", "inv", "drop", "stun", "dartCd", "swap", "cramped", "shield"]) if (p[k] > 0) p[k] -= dt;
  if (p.want !== s) { setSize(g, p, p.want); s = p.size; }
  if (i.jumpP) p.buf = 0.12;
  const ctl = p.stun > 0 ? 0 : i.x;
  if (ctl && p.dash <= 0 && p.slip <= 0) p.face = Math.sign(ctl);
  const wasG = p.ground;
  p.up = i.y;

  // --- swimming through ink ---
  if (p.form === "carp" && inInk(g, p)) {
    if (!p.swim) { p.swim = true; g.fx("splash", p); }
    const sp = [400, 360, 320][s]; let ix = i.x, iy = i.y; const m = Math.hypot(ix, iy) || 1;
    if ((i.actP || i.jumpP) && p.dartCd <= 0) {
      p.dart = 0.2; p.dartCd = 0.42; p.buf = 0;
      const ax = ix || iy ? ix / m : p.face, ay = ix || iy ? iy / m : 0; p.dx = ax; p.dy = ay;
      strike(g, p, { r: 26 + 16 * s, dmg: [1, 2, 3][s], kind: "dart", ttl: 0.22, follow: true }); g.fx("dart", p);
    }
    if (p.dart > 0) { p.dart -= dt; p.vx = p.dx * 700; p.vy = p.dy * 700; }
    else { const mm = Math.min(1, Math.hypot(ix, iy)); p.vx = damp(p.vx, (ix / m) * sp * mm, 7, dt); p.vy = damp(p.vy, (iy / m) * sp * mm, 7, dt); }
    const h = move(g, p, p.vx * dt, p.vy * dt, false);
    if (h.l || h.r) p.vx = 0; if (h.u || h.d) p.vy = 0;
    p.ground = false; p.run += dt * 6; p.air = 0;
    if (!inInk(g, p)) { p.swim = false; if (p.vy < 0) p.vy *= 1.35; p.vx *= 1.1; p.dart = 0; p.slipAir = p.dashAir = false; p.fallFrom = p.y; g.fx("splash", p); }
    hazards(g, p); return;
  }
  p.swim = false;

  // --- slip: a flat dart along the ground, untouchable while it lasts ---
  if (i.slipP && p.slipCd <= 0 && !p.slipAir && p.stun <= 0 && p.dash <= 0) {
    p.slip = 0.17; p.slipCd = 0.5; p.slipAir = !p.ground; p.inv = Math.max(p.inv, 0.24); p.slam = false;
    if (ctl) p.face = Math.sign(ctl); g.fx("slip", p);
  }
  // --- actions ---
  if (i.actP && p.actCd <= 0 && p.stun <= 0) act(g, p, i, s);

  if (p.dash > 0) {
    p.dash -= dt; p.vx = p.dx * 760; p.vy = p.dy * 760; p.inv = Math.max(p.inv, 0.06);
    cut(g, p, s);
    if (p.dash <= 0) { p.vx *= 0.45; p.vy *= 0.38; }
  } else if (p.slip > 0) {
    p.slip -= dt; p.vx = p.face * 540; p.vy = 0; if (p.slip <= 0) p.vx = p.face * F.run[s];
  } else {
    // run
    const sp = F.run[s] * (p.act > 0 && p.form === "ink" && p.ground ? 0.55 : 1);
    if (p.form === "wheel") { const a = p.ground ? 520 : 300; if (ctl) p.vx = approach(p.vx, ctl * sp, a * dt * (Math.sign(ctl) !== Math.sign(p.vx) ? 2.4 : 1)); else p.vx = approach(p.vx, 0, 90 * dt); }
    else if (p.stun > 0) p.vx = damp(p.vx, 0, 2, dt);
    else p.vx = approach(p.vx, ctl * sp, (p.ground ? 2600 : 1700) * dt);
    // gravity
    const gr = G * (F.g || 1) * (p.vy > 0 && !p.slam ? 1.08 : 1);
    const g0 = gr * dt; p.vy += g0; // floating things hand this back
    // jump
    if (p.buf > 0 && p.stun <= 0) {
      if (i.y > 0.5 && p.ground && onLedge(g, p)) { p.drop = 0.22; p.buf = 0; p.ground = false; p.y += 2; }
      else if (p.ground || p.coyote > 0) { p.vy = -jumpV(p.form, s); p.buf = 0; p.coyote = 0; p.ground = false; p.jumped = true; p.dj = false; g.fx("jump", p); }
      else if (p.form === "hare" && s === 0 && !p.dj) { p.vy = -jumpV("hare", 0) * 0.92; p.dj = true; p.buf = 0; p.jumped = true; g.fx("jump", p); }
    }
    if (p.jumped && !i.jump && p.vy < -180) { p.vy *= 0.5; p.jumped = false; }
    if (p.vy >= 0) p.jumped = false;
    // umbrella
    p.glide = false;
    if (p.form === "umbrella" && !p.ground && i.jump && !p.jumped) {
      p.glide = true; const cap = [62, 95, 130][s]; if (p.vy - g0 > cap) p.vy = damp(p.vy - g0, cap, 14, dt);
    }
    // moth: goes to the light, like they do
    p.fly = false;
    if (p.form === "moth" && !p.ground && i.jump && !p.jumped && p.stam > 0) {
      p.fly = true; p.stam -= dt; const dx = g.wisp.x - p.x, dy = g.wisp.y - (p.y - p.h / 2), d = Math.hypot(dx, dy) || 1;
      const sp2 = Math.min([390, 350, 320][s], d * 5); p.vx = damp(p.vx, (dx / d) * sp2, 6, dt); p.vy = damp(p.vy - g0, (dy / d) * sp2, 7, dt);
    } else if (p.form === "moth" && i.jump && p.vy > 170) p.vy = damp(p.vy, 170, 10, dt);
    // teapot: boils upward
    if (p.form === "teapot" && i.jump && !p.ground && !p.jumped && p.steam > 0) { p.steam -= dt; p.vy = damp(p.vy - g0, -290, 9, dt); p.fly = true; }
    // drafts and wind
    for (const z of r.winds) if (p.x > z.x && p.x < z.x + z.w && p.y - p.h / 2 > z.y && p.y - p.h / 2 < z.y + z.h) {
      if (z.dir) { if (p.form !== "bell") p.vx += z.dir * z.power * (p.glide ? 1500 + 900 * s : p.ground ? 1050 : 1250) * dt; }
      else if (p.glide && z.power > s) p.vy = damp(p.vy - g0, -[360, 330, 300][s], 9, dt);
    }
    if (p.slam) { p.vx = 0; p.vy = 1150; }
    p.vy = clamp(p.vy, -1300, p.slam ? 1150 : 860); p.vx = clamp(p.vx, -760, 760);
  }
  const wasMover = p.mover;
  if (p.ground && wasMover) { move(g, p, wasMover.dx, 0, false); if (wasMover.dy < 0 || wasMover.dy > 0) p.y = Math.min(p.y + Math.max(0, wasMover.dy), wasMover.y); if (wasMover.dy < 0) p.y = wasMover.y; }
  // on the winch the floor turns instead: a wheel is held in the cradle, feet just slip
  const belt = p.ground && p.vy >= 0 ? p.belt : null;
  const vy0 = p.vy, h = move(g, p, !belt ? p.vx * dt : belt.hold ? (belt.x - p.x) * Math.min(1, 10 * dt) : p.vx * dt * 0.16, p.vy * dt);
  if (h.l || h.r) { if (p.form === "wheel" && Math.abs(p.vx) > 330) g.fx("bump", p); if (p.slip <= 0) p.vx = 0; }
  if (h.u && p.vy < 0) p.vy = 0;
  p.mover = h.mover; p.ground = h.d;
  if (h.d) {
    if (p.slam) land(g, p, s);
    else if (!wasG) {
      const fell = p.y - p.fallFrom; if (vy0 > 260) g.fx("land", p);
      if (p.form === "hare" && s === 2 && fell > 5 * T) { strike(g, p, { r: 130, dmg: 2, kind: "quake", kb: 320, ttl: 0.15 }); g.fx("quake", p); }
    }
    if (!p.slam) p.vy = 0;
    p.coyote = 0.09; p.slipAir = p.dashAir = p.dj = false; p.stam = FLIGHT[s]; p.steam = STEAM; p.fallFrom = p.y; p.air = 0;
    if (Math.abs(p.vx) > 20) p.run += dt * (6 + Math.abs(p.vx) / 34) / (0.6 + 0.4 * SIZES[s].k);
    // remember firm ground, for when the pins get you
    p.safeT += dt; if (p.safeT > 0.12) { p.safeT = 0; if (firm(g, p)) { p.sx = p.x; p.sy = p.y; } }
  } else { p.air += dt; if (p.vy < 0) p.fallFrom = Math.min(p.fallFrom, p.y); }
  hazards(g, p);
}
function onLedge(g, p) {
  const row = Math.round(p.y / T), a = Math.floor((p.x - p.w / 2) / T), b = Math.floor((p.x + p.w / 2 - 0.01) / T);
  if (p.mover) return true;
  for (let tx = a; tx <= b; tx++) if (blocks(g, p, tx, row)) return false;
  return true;
}
function firm(g, p) {
  const row = Math.round(p.y / T), c = Math.floor(p.x / T);
  if (p.mover || p.inv > 0.5) return false;
  for (const o of [-1, 0, 1]) { const t = g.room.tile(c + o, row); if (t !== SOLID && t !== PLAT) return false; if (g.room.tile(c + o, row - 1) === PIN) return false; }
  return true;
}
function hazards(g, p) {
  if (p.inv > 0.9 || g.safe) return;
  const m = p.w > 30 ? 8 : 5, x0 = Math.floor((p.x - p.w / 2 + m) / T), x1 = Math.floor((p.x + p.w / 2 - m) / T);
  const y0 = Math.floor((p.y - p.h + m) / T), y1 = Math.floor((p.y - 5) / T);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g.room.tile(x, y) === PIN) { g.pinned(p); return; }
}
function act(g, p, i, s) {
  const k = SIZES[s].k, f = p.form, dir = i.y < -0.5 ? "up" : i.y > 0.5 && !p.ground ? "down" : "side";
  p.actDir = dir;
  const at = (reach) => dir === "up" ? { ox: 0, oy: -reach } : dir === "down" ? { ox: 0, oy: reach } : { ox: p.face * reach, oy: 0 };
  if (f === "ink") { p.act = 0.2; p.actCd = [0.24, 0.3, 0.42][s]; strike(g, p, { ...at(20 + 22 * k), r: 20 + 17 * k, dmg: [1, 1, 2][s], kind: "lash", follow: true, ttl: 0.11 }); g.fx("lash", p); }
  else if (f === "hare") {
    p.act = 0.24; p.actCd = [0.26, 0.36, 0.5][s];
    if (!p.ground && dir !== "up") { p.vy = Math.max(p.vy, 420); p.vx += p.face * 90; strike(g, p, { ox: p.face * 12 * k, oy: 20 * k, r: 20 + 18 * k, dmg: [1, 2, 3][s], kind: "stomp", follow: true, ttl: 0.3 }); }
    else strike(g, p, { ...at(26 + 22 * k), r: 18 + 18 * k, dmg: [1, 2, 3][s], kind: "kick", kb: 420 + 160 * s, follow: true, ttl: 0.12 });
    if (s === 2) g.smash(p.x + p.face * 70, p.y - 40, 60, PLASTER); g.fx("kick", p);
  } else if (f === "umbrella") { p.act = 0.34; p.shield = 0.34; p.actCd = [0.4, 0.46, 0.6][s]; strike(g, p, { ...at(24 + 18 * k), r: 24 + 20 * k, dmg: [0, 1, 1][s], kind: "open", kb: 460 + 180 * s, follow: true, ttl: 0.3 }); g.fx("open", p); }
  else if (f === "bell") {
    if (!p.ground) { p.slam = true; p.act = 0.4; g.fx("fall", p); }
    else { p.act = 0.45; p.actCd = [0.45, 0.7, 1][s]; ring(g, p, s); }
  } else if (f === "scissors") {
    if (p.dashAir) return;
    let x = i.x, y = i.y; if (!x && !y) x = p.face; if (p.ground && y > 0) { y = 0; if (!x) x = p.face; }
    const m = Math.hypot(x, y) || 1; p.dx = x / m; p.dy = y / m; p.dash = DASH[s]; p.act = p.dash + 0.05; p.actCd = [0.28, 0.34, 0.5][s]; p.dashAir = !p.ground || y < 0; p.slam = false;
    strike(g, p, { r: 22 + 18 * k, dmg: [1, 2, 4][s], kind: "cut", follow: true, ttl: p.dash + 0.03, kb: 120 }); g.fx("cut", p);
  } else if (f === "moth") { p.act = 0.3; p.actCd = 0.7; strike(g, p, { r: 60 + 45 * k, dmg: [0, 1, 1][s], kind: "dust", kb: 120, ttl: 0.12 }); g.fx("dust", p); }
  else if (f === "carp") { p.act = 0.25; p.actCd = 0.4; if (p.ground) p.vy = -330; p.vx = p.face * 330; strike(g, p, { ox: p.face * 20 * k, r: 20 + 14 * k, dmg: 1, kind: "flop", follow: true, ttl: 0.2 }); g.fx("flop", p); }
  else if (f === "teapot") { p.act = 0.3; p.actCd = 0.5; strike(g, p, { ox: p.face * 50 * k, r: 30 * k, dmg: 1, kind: "steam", ttl: 0.25, follow: true }); g.fx("steam", p); }
  else if (f === "wheel") { p.act = 0.3; p.actCd = 0.8; p.vx = p.face * 620; g.fx("slip", p); }
  else if (f === "crown") { p.act = 0.4; p.actCd = 0.8; g.fx("bow", p); }
}
export function ring(g, p, s) {
  strike(g, p, { r: [110, 190, 300][s], dmg: [0, 1, 2][s], kind: "ring", kb: 200 + 90 * s, ttl: 0.12 });
  g.room.echo = 7; g.fx("ring", p);
}
function land(g, p, s) {
  const row = Math.round(p.y / T); let broke = false;
  if (s >= 1) broke = g.smash(p.x, p.y + 10, p.w / 2 + 8, CRUMB, row) || broke;
  if (s === 2) broke = g.smash(p.x, p.y + 10, p.w / 2 + 8, PLUG, row) || broke;
  if (broke) { p.ground = false; p.vy = 700; g.fx("quake", p); return; }
  p.slam = false; p.vy = 0; p.actCd = 0.3; p.act = 0.3; ring(g, p, s); g.fx("quake", p);
}
function cut(g, p, s) {
  const rad = Math.max(p.w, p.h) / 2 + 9;
  g.smash(p.x, p.y - p.h / 2, rad, PAPER); if (s === 2) g.smash(p.x, p.y - p.h / 2, rad, CARD);
  g.snip(p.x, p.y - p.h / 2, rad);
}
