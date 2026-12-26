// Five things that would rather keep what isn't theirs.
import { T, clamp, damp, lerp, dist, approach } from "./util.js";
import { SOLID } from "./tiles.js";
import { move, free, FORMS } from "./player.js";
import { SCENES, KNOT } from "./story.js";
import { makeFoe } from "./foes.js";

const K = [0.72, 1, 1.28], HURT = [1.6, 1, 0.75];
class Boss {
  constructor(g, q, hp, name) {
    Object.assign(this, { g, q, kind: q.kind, hp, max: hp, name, live: true, x: q.x * T, y: q.y * T, floor: q.y * T, L: q.x0 * T, R: q.x1 * T, h: 0, wits: 0, learnt: [], with: "", count: 0, vx: 0, vy: 0, face: -1, st: "in", stT: 1.3, t: 0, flash: 0, size: 1, k: 1, n: 0, last: "" });
    g.ui.boss?.(name, 1);
  }
  get rage() { return this.hp < this.max * 0.5; }
  go(st, t) { this.st = st; this.stT = t; this.n = 0; }
  pick(list) { const l = list.filter((a) => a !== this.last); this.last = l[Math.floor(this.g.rand() * l.length)]; return this.last; }
  step(dt) { this.t += dt; this.stT -= dt; if (this.flash > 0) this.flash -= dt; this.size = this.g.tier({ x: this.x, y: this.y, h: 0, size: this.size }); this.k = damp(this.k, K[this.size], 6, dt); if (this.live) this.think(dt, this.g.player); }
  zones() { return [{ x: this.x, y: this.y, r: 60 * this.k }]; }
  touch(x, y, r, dmg = 1) { const p = this.g.player, cx = clamp(x, p.x - p.w / 2, p.x + p.w / 2), cy = clamp(y, p.y - p.h, p.y); return dist(x, y, cx, cy) < r && (p.shield > 0 ? (this.g.sfx("parry"), false) : this.g.hurt(dmg, x)); }
  // Some of them pay attention. Three blows with one shape and they've learned it, until you teach them another.
  knows(h) {
    if (!this.wits) return false; const g = this.g, p = g.player, f = h.kind === "shot" ? "umbrella" : p.form; if (!h.dmg) return false;
    if (this.learnt.includes(f)) { g.sfx("parry"); g.bump(3); if (p.ground) p.vx = (p.x < this.x ? -1 : 1) * 320; if (!this.said || this.t - this.said > 6) { this.said = this.t; g.ui.whisper?.(KNOT.learnt(this.name, FORMS[f].name)); } return true; }
    this.count = this.with === f ? this.count + 1 : 1; this.with = f; if (this.count >= 3) { this.learnt.push(f); if (this.learnt.length > this.wits) this.learnt.shift(); this.count = 0; this.with = ""; g.sfx("no"); if (!g.flags.sawLearn) { g.flags.sawLearn = true; this.said = this.t; g.ui.whisper?.(KNOT.learnt(this.name, FORMS[f].name)); } } return false;
  }
  hit(h) {
    const g = this.g, p = g.player; if (!this.live || this.knows(h)) return; const dmg = h.dmg * HURT[this.size] * (this.soft?.(h) || 1); if (!dmg) { g.sfx("tap"); return; }
    this.hp -= dmg; this.flash = 0.13; g.stop = Math.max(g.stop, 0.05); g.life?.hit(h.x ?? this.x, h.y ?? this.y, dmg, p.face); g.bump(3 + dmg); g.sfx("hit"); g.burst("scrapink", h.x ?? this.x, h.y ?? this.y, 6);
    if (h.kind === "stomp" || (h.kind === "lash" && p.actDir === "down")) { p.vy = -620; p.slipAir = p.dashAir = false; p.jumped = false; } if (h.kind === "cut") p.dashAir = false;
    if (h.kind === "lash" && p.ground) p.vx -= p.face * 120;
    g.ui.boss?.(this.name, Math.max(0, this.hp / this.max)); if (this.hp <= 0) this.end();
  }
  end() { this.live = false; this.g.bossDown(); }
  summon(kind, x, y) { if (this.g.foes.length < 3) { const f = makeFoe({ kind, x: x / T, y: y / T }, 1); this.g.foes.push(f); this.g.burst("ink", x, y, 12); } }
}

class Wolf extends Boss {
  constructor(g, q) { super(g, q, 24, "Two Hands Pretending"); this.y = this.floor - 240; this.jaw = 0; }
  soft() { return this.st === "stuck" ? 1.5 : 0.7; }
  zones() { return [{ x: this.x, y: this.y, r: 58 * this.k }, { x: this.x + this.face * 48 * this.k, y: this.y + 12 * this.k, r: 34 * this.k }]; }
  think(dt, p) {
    const g = this.g, low = this.floor - 58 * this.k, fast = this.rage ? 1.25 : 1;
    const to = (x, y, k = 5) => { this.x = damp(this.x, x, k, dt); this.y = damp(this.y, y, k, dt); };
    this.jaw = damp(this.jaw, { chomp: 1, lunge: 0.9, howl: 1, aimC: 0.8 }[this.st] ?? 0.12, 10, dt);
    if (this.st === "in") { to((this.L + this.R) / 2, this.floor - 230, 2); if (this.stT <= 0) { g.sfx("howl"); this.go("idle", 0.8); } }
    else if (this.st === "idle") { const s = p.x < (this.L + this.R) / 2 ? this.R - 90 : this.L + 90; to(s, this.floor - 190 + Math.sin(this.t * 3) * 16, 3); this.face = Math.sign(p.x - this.x) || 1; if (this.stT <= 0) { const a = this.pick(this.rage && g.foes.length < 2 ? ["aimL", "aimC", "howl"] : ["aimL", "aimC"]); this.go(a, a === "howl" ? 1.1 : (a === "aimL" ? 0.8 : 1) / fast); this.side = this.x < (this.L + this.R) / 2 ? -1 : 1; g.sfx(a === "howl" ? "howl" : "growl"); } }
    else if (this.st === "aimL") { to(this.side < 0 ? this.L - 10 : this.R + 10, low, 7); this.face = -this.side; if (this.stT <= 0) { this.go("lunge", 1.4); this.vx = this.face * 780 * fast; g.sfx("slip"); } }
    else if (this.st === "lunge") { this.x += this.vx * dt; this.y = damp(this.y, low, 10, dt); this.touch(this.x + this.face * 30, this.y, 46 * this.k); if (this.x < this.L - 20 || this.x > this.R + 20) { if (this.rage && !this.twice) { this.twice = true; this.side = Math.sign(this.x - (this.L + this.R) / 2); this.go("aimL", 0.45); } else { this.twice = false; this.go("idle", 0.9 / fast); } } }
    else if (this.st === "aimC") { to(clamp(p.x, this.L, this.R), this.floor - 330, 5); if (Math.abs(p.x - this.x) > 20) this.face = Math.sign(p.x - this.x); if (this.stT <= 0) this.go("chomp", 1); }
    else if (this.st === "chomp") { this.y += 1050 * dt; this.touch(this.x, this.y, 50 * this.k); if (this.y >= low) { this.y = low; this.go("stuck", this.rage ? 0.8 : 1.1); g.bump(11); g.sfx("quake"); g.burst("dust", this.x, this.floor, 16); } }
    else if (this.st === "stuck") { this.y = low; if (this.stT <= 0) this.go("idle", 0.7 / fast); }
    else if (this.st === "howl") { to(this.x, this.floor - 230, 4); if (this.stT <= 0) { this.summon("flit", this.L + 60, this.floor - 300); this.summon("flit", this.R - 60, this.floor - 300); this.go("idle", 1.2); } }
  }
}
class Cock extends Boss {
  constructor(g, q) { super(g, q, 54, "The Weathercock"); this.y = this.floor - 380; this.spin = 0; this.sat = 0; }
  hit(h) { super.hit(h); if (this.live && h.kind === "stomp" && this.st !== "stuck" && this.st !== "dive" && ++this.sat >= 2) { this.sat = 0; this.calm(); this.go("aimD", 0.34); this.g.sfx("crow"); } } // it won't be sat on
  soft(h) { return this.st === "stuck" ? 1.4 : h.kind === "stomp" ? 1.4 : h.kind === "shot" ? 0.6 : 0.34; } // iron: land on it, or give it its own needles back
  zones() { return [{ x: this.x, y: this.y, r: 50 * this.k }]; }
  calm() { if (this.wind) { this.g.room.winds = this.g.room.winds.filter((w) => w !== this.wind); this.wind = null; } }
  end() { this.calm(); super.end(); }
  think(dt, p) {
    const g = this.g, mid = (this.L + this.R) / 2, fast = this.rage ? 1.25 : 1; if (this.st !== "dive" && this.st !== "stuck") this.face = Math.sign(p.x - this.x) || 1;
    const hover = (x, y, k = 3) => { this.x = damp(this.x, x, k, dt); this.y = damp(this.y, y + Math.sin(this.t * 4) * 10, k, dt); };
    this.spin = damp(this.spin, this.st === "gust" || this.st === "whirl" ? 14 : 0, 4, dt);
    if (this.st === "in") { hover(mid, this.floor - 270); if (this.stT <= 0) { g.sfx("crow"); this.go("idle", 0.8); } }
    else if (this.st === "idle") { hover(clamp(p.x - this.face * 230, this.L, this.R), this.floor - 250); if (this.stT <= 0) { const a = this.pick(this.rage ? ["volley", "aimD", "gust", "aimW"] : ["volley", "aimD", "gust"]); this.go(a, { volley: 1.5, aimD: 0.65 / fast, gust: 2.9, aimW: 0.7 }[a]); if (a === "gust") { this.gd = p.x > mid ? -1 : 1; this.wind = { x: 0, y: 0, w: 4000, h: 4000, power: 0.62, dir: this.gd }; g.room.winds.push(this.wind); g.sfx("wind"); } else g.sfx("crow"); } }
    else if (this.st === "volley") { hover(this.x, this.floor - 260); if (this.n < (this.rage ? 3 : 2) && this.stT < 1.15 - this.n * 0.4) { this.n++; const a0 = Math.atan2(p.y - 24 - this.y, p.x - this.x); for (const o of this.rage ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.2, 0, 0.2]) g.shoot({ x: this.x, y: this.y, vx: Math.cos(a0 + o) * 370, vy: Math.sin(a0 + o) * 370, kind: "needle", r: 9 }); g.sfx("spit"); } if (this.stT <= 0) this.go("idle", 0.7 / fast); }
    else if (this.st === "gust") { hover(this.gd < 0 ? this.R : this.L, this.floor - 210, 4); if (this.stT < 2.4 - this.n * (this.rage ? 0.42 : 0.56) && this.n < 5) { this.n++; g.shoot({ x: this.gd < 0 ? this.R + 60 : this.L - 60, y: this.floor - (this.n % 2 ? 22 : 96), vx: this.gd * 430, vy: 0, kind: "needle", r: 9, ghost: true, life: 4 }); g.sfx("spit"); } if (this.stT <= 0) { this.calm(); this.go("idle", 0.6); } }
    else if (this.st === "aimD") { hover(this.x, this.floor - 330, 5); if (this.stT <= 0) { const a = Math.atan2(this.floor - 30 - this.y, clamp(p.x, this.L, this.R) - this.x); this.vx = Math.cos(a) * 900; this.vy = Math.sin(a) * 900; this.go("dive", 1); g.sfx("slip"); } }
    else if (this.st === "dive") { this.x += this.vx * dt; this.y += this.vy * dt; this.touch(this.x, this.y, 40 * this.k); if (this.y > this.floor - 40) { this.y = this.floor - 40; this.go("stuck", this.rage ? 0.95 : 1.25); g.bump(9); g.sfx("quake"); g.burst("dust", this.x, this.floor, 14); } }
    else if (this.st === "stuck") { if (this.stT <= 0) this.go("idle", 0.6); }
    else if (this.st === "aimW") { this.side = this.x < mid ? -1 : 1; hover(this.side < 0 ? this.L - 20 : this.R + 20, this.floor - 60, 7); if (this.stT <= 0) { this.go("whirl", 2); this.vx = -this.side * 620; } }
    else if (this.st === "whirl") { this.x += this.vx * dt; this.y = this.floor - 64 - Math.abs(Math.sin(this.t * 5)) * 50; this.touch(this.x, this.y, 44 * this.k); if (this.x < this.L - 40 || this.x > this.R + 40) this.go("idle", 0.8); }
  }
}
class Angler extends Boss {
  constructor(g, q) { super(g, q, 38, "The False Flame"); this.x = 8 * T; this.y = 14 * T; this.lure = 0; this.a = 0; }
  soft() { return this.st === "stuck" ? 1.6 : 0.8; }
  zones() { return [{ x: this.x, y: this.y, r: 56 * this.k }, { x: this.x - this.face * 60 * this.k, y: this.y, r: 34 * this.k }]; }
  end() { this.g.falseFlame = null; super.end(); }
  think(dt, p) {
    const g = this.g, px = p.x, py = p.y - p.h / 2, fast = this.rage ? 1.22 : 1, W = g.room.w * T, d = dist(this.x, this.y, px, py) || 1;
    const lx = this.x + this.face * 104 * this.k, ly = this.y - 62 * this.k; g.falseFlame = { x: lx, y: ly, k: this.lure }; this.lure = damp(this.lure, this.st === "lure" ? 1 : 0.35, 5, dt);
    if (this.st === "in" || this.st === "prowl") { this.a += dt * 0.55; const tx = px + Math.cos(this.a) * 330, ty = py + Math.sin(this.a * 1.6) * 170; this.vx = damp(this.vx, clamp(tx - this.x, -190, 190), 2, dt); this.vy = damp(this.vy, clamp(ty - this.y, -150, 150), 2, dt); this.face = Math.sign(px - this.x) || 1; if (this.stT <= 0) { const a = this.pick(this.rage ? ["lure", "spit", "brood", "lure2"] : ["lure", "spit", "lure2"]); this.go(a.startsWith("lure") ? "lure" : a, { spit: 1.2, brood: 0.8 }[a] || 0.85 / fast); g.sfx(this.st === "lure" ? "lure" : "growl"); } }
    else if (this.st === "lure") { this.vx = damp(this.vx, 0, 5, dt); this.vy = damp(this.vy, 0, 5, dt); this.face = Math.sign(px - this.x) || 1; if (this.stT <= 0) { this.vx = ((px - this.x) / d) * 690 * fast; this.vy = ((py - this.y) / d) * 690 * fast; this.go("charge", 1.15); g.sfx("dart"); } }
    else if (this.st === "charge") { this.touch(this.x + this.face * 20, this.y, 48 * this.k); const s = Math.hypot(this.vx, this.vy) || 1, hx = this.x + (this.vx / s) * 58, hy = this.y + (this.vy / s) * 40; if (g.room.tile(Math.floor(hx / T), Math.floor(hy / T)) === SOLID) { this.go("stuck", 1.9); this.vx *= -0.2; this.vy *= -0.2; g.bump(11); g.sfx("quake"); g.burst("dust", hx, hy, 16); } else if (this.stT <= 0) this.go("prowl", 1.1 / fast); }
    else if (this.st === "stuck") { this.vx = damp(this.vx, 0, 4, dt); this.vy = damp(this.vy, 0, 4, dt); if (this.stT <= 0) this.go("prowl", 0.9); }
    else if (this.st === "spit") { this.vx = damp(this.vx, -this.face * 60, 3, dt); this.vy = damp(this.vy, 0, 3, dt); if (this.n < 1 && this.stT < 0.7) { this.n = 1; const a0 = Math.atan2(py - this.y, px - this.x), m = this.rage ? 5 : 3; for (let i = 0; i < m; i++) { const a = a0 + (i - (m - 1) / 2) * 0.28; g.shoot({ x: this.x + this.face * 50, y: this.y, vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, kind: "bubble", ghost: true, r: 13, life: 3.4 }); } g.sfx("spit"); } if (this.stT <= 0) this.go("prowl", 0.9 / fast); }
    else if (this.st === "brood") { if (this.stT <= 0) { this.summon("nib", 5 * T, 20 * T); this.summon("nib", 42 * T, 20 * T); this.go("prowl", 1.2); } }
    this.x = clamp(this.x + this.vx * dt, 2 * T, W - 2 * T); this.y = clamp(this.y + this.vy * dt, 4 * T, 24 * T);
  }
}
const PK = [{ w: 18, h: 30 }, { w: 26, h: 48 }, { w: 44, h: 82 }];
class Pattern extends Boss {
  constructor(g, q) { super(g, q, 52, "The Pattern"); this.wits = 1; this.w = 26; this.h = 48; this.form = "ink"; this.drop = 0; this.y = this.floor - 1; this.run = 0; this.face = -1; this.act = 0; }
  zones() { return [{ x: this.x, y: this.y - this.h / 2, r: this.h * 0.52 }]; }
  step(dt) { this.t += dt; this.stT -= dt; if (this.act > 0) this.act -= dt; if (this.flash > 0) this.flash -= dt; const s = this.g.tier(this); if (s !== this.size && free(this.g, { form: "x" }, this.x, this.y, PK[s].w, PK[s].h)) { this.size = s; this.w = PK[s].w; this.h = PK[s].h; } this.k = damp(this.k, [0.6, 1, 1.7][this.size], 9, dt); if (this.live) this.think(dt, this.g.player); }
  hit(h) { const g = this.g, p = g.player; if (this.st === "umbrella" && this.stT > 0.1) { g.sfx("parry"); g.stop = 0.06; this.st = "idle"; this.stT = 0.9; p.inv = 0; g.hurt(1, this.x); return; } super.hit(h); }
  think(dt, p) {
    const g = this.g, dx = p.x - this.x, fast = this.rage ? 1.3 : 1; let ax = 0; const face = () => (this.face = Math.sign(p.x - this.x) || 1);
    if (this.st === "in" || this.st === "idle") { this.form = "ink"; face(); ax = Math.abs(dx) > 190 ? this.face * 170 : Math.abs(dx) < 100 ? -this.face * 120 : 0; if (this.stT <= 0) { const a = this.pick(["lash", "hare", "scissors", "bell", ...(this.rage ? ["umbrella", "scissors"] : ["umbrella"])]); this.go(a, { lash: 1.6, hare: 0.42 / fast, scissors: 0.45 / fast, bell: 0.4 / fast, umbrella: 1.3 }[a]); this.form = a === "lash" ? "ink" : a; g.sfx("form", a); g.burst("ink", this.x, this.y - 24, 10); } }
    else if (this.st === "lash") { if (this.n === 0) { face(); ax = this.face * 290 * fast; if (Math.abs(dx) < 66 * this.k || this.stT < 0.4) { this.n = 1; this.stT = 0.24; ax = 0; } } else if (this.n === 1 && this.stT <= 0) { this.n = 2; this.stT = 0.35; this.act = 0.2; g.sfx("lash"); this.touch(this.x + this.face * 44 * this.k, this.y - 26 * this.k, 40 * this.k); } else if (this.n === 2 && this.stT <= 0) this.go("idle", 0.4 / fast); }
    else if (this.st === "hare") { if (this.n === 0) { face(); if (this.stT <= 0) { this.n = 1; this.vy = -960; this.vx = clamp(dx / 0.82, -520, 520); g.sfx("jump"); } } else { if (this.vy > 0) this.act = 0.1; this.touch(this.x, this.y - 14, 26 * this.k); if (this.ground && this.vy >= 0 && this.n === 2) { g.sfx("land"); this.go("idle", 0.55 / fast); } this.n = 2; } }
    else if (this.st === "scissors") { if (this.stT <= 0) { if (this.n % 2 === 0) { const a = Math.atan2(p.y - p.h / 2 - (this.y - this.h / 2), dx); this.vx = Math.cos(a) * 860; this.vy = Math.sin(a) * 860; this.face = Math.sign(dx) || 1; this.stT = 0.3; g.sfx("cut"); } else { this.stT = 0.32 / fast; this.vx *= 0.1; this.vy *= 0.1; } this.n++; if (this.n > (this.rage ? 6 : 4)) this.go("idle", 0.9 / fast); } if (this.n % 2 === 1) { this.touch(this.x, this.y - this.h / 2, 28 * this.k); this.act = 0.1; } }
    else if (this.st === "bell") { if (this.n === 0) { face(); if (this.stT <= 0) { this.n = 1; this.vy = -900; this.vx = clamp(dx / 0.42, -640, 640); g.sfx("jump"); this.stT = 0.42; } } else if (this.n === 1) { if (this.stT <= 0) { this.n = 2; this.vx = 0; this.vy = 1100; g.sfx("fall"); } } else if (this.ground) { g.sfx("bell", 1); g.bump(12); g.sfx("quake"); g.burst("dust", this.x, this.y, 16); g.parts.push({ kind: "ring", x: this.x, y: this.y - 20, vx: 0, vy: 0, t: 0, life: 0.5, r: 190 }); if (p.ground && Math.abs(p.x - this.x) < 185) g.hurt(1, this.x); this.go("idle", 0.95 / fast); } else this.touch(this.x, this.y - 20, 34 * this.k); }
    else if (this.st === "umbrella") { face(); this.act = 0.2; if (this.stT <= 0) this.go("idle", 0.35); }
    const dash = this.st === "scissors" && this.n > 0; if (!dash) this.vy = Math.min(1100, this.vy + 2100 * dt);
    if (this.ground && !dash && this.st !== "hare" && !(this.st === "bell" && this.n)) this.vx = approach(this.vx, ax, 2200 * dt);
    const o = move(g, this, this.vx * dt, this.vy * dt); this.ground = o.d; if (o.d && this.vy > 0) this.vy = 0; if (o.u) this.vy = 0; if (o.l || o.r) this.vx = 0; this.run += Math.abs(this.vx) * dt * 0.05; this.x = clamp(this.x, 3 * T, 45 * T);
  }
}
class Snuffer extends Boss {
  constructor(g, q) { super(g, q, g.gift ? 80 : 24, "The Snuffer"); this.wits = g.gift ? 2 : 0; this.x = this.R - 60; this.y = this.floor; this.two = g.gift; this.pole = 0; this.hat = null; this.pil = []; this.fadeK = 1; }
  zones() { return [{ x: this.x, y: this.y - 60 * this.k, r: 34 * this.k }, { x: this.x, y: this.y - 120 * this.k, r: 30 * this.k }]; }
  soft() { return this.st === "reel" ? 1.7 : this.hat ? 1.3 : 1; }
  think(dt, p) {
    const g = this.g, fast = this.two ? (this.rage ? 1.4 : 1.2) : 1, W = g.wisp; const face = () => (this.face = Math.sign(p.x - this.x) || 1);
    this.pole = damp(this.pole, this.st === "sweep" ? 1 : this.st === "aimS" ? -0.5 : 0, this.st === "sweep" ? 16 : 7, dt); this.fadeK = damp(this.fadeK, this.st === "gone" ? 0 : 1, 9, dt);
    for (const c of this.pil) { c.t += dt; if (c.t > c.d && c.t < c.d + 0.55 && Math.abs(p.x - c.x) < 22 + p.w / 2 && p.y > this.floor - 190) g.hurt(1, c.x); if (!c.boom && c.t > c.d) { c.boom = true; g.sfx("pillar"); g.bump(4); } } this.pil = this.pil.filter((c) => c.t < c.d + 0.8);
    if (this.hat) { const h = this.hat; h.t += dt; if (h.st === 0) { const tx = W.held ? p.x : W.x; h.x = damp(h.x, tx, 4.6 * fast, dt); h.y = damp(h.y, Math.max(3.5 * T, Math.min(W.y, p.y - 60) - 150), 5, dt); if (h.t > 1.15 / fast) { h.st = 1; h.t = 0; g.sfx("fall"); } } else if (h.st === 1) { h.y += 1000 * dt; if (dist(h.x, h.y + 20, W.x, W.y) < 52) g.dimWisp(3); this.touch(h.x, h.y + 10, 40); if (h.y > this.floor - 40) { h.y = this.floor - 40; h.st = 2; h.t = 0; g.bump(10); g.sfx("quake"); g.burst("dust", h.x, this.floor, 12); } } else if (h.st === 2) { if (h.t > 0.7) h.st = 3; } else { h.x = damp(h.x, this.x, 8, dt); h.y = damp(h.y, this.y - 190 * this.k, 8, dt); if (dist(h.x, h.y, this.x, this.y - 190 * this.k) < 16) this.hat = null; } }
    if (this.st === "in") { face(); if (this.stT <= 0) this.go("idle", 0.6); }
    else if (this.st === "idle") { face(); const dx = p.x - this.x; this.x += (Math.abs(dx) > 170 ? this.face * 95 * fast : 0) * dt; if (this.stT <= 0) { const opts = ["aimS", "pillars", ...(this.hat ? [] : ["cap"]), ...(this.two ? ["rain", "aimS"] : [])]; const a = Math.abs(dx) > 420 ? "gone" : this.pick(opts); this.go(a, { aimS: 0.62 / fast, pillars: 0.9, cap: 0.5, rain: 1.3, gone: 0.45 }[a]); if (a === "cap") { this.hat = { x: this.x, y: this.y - 190 * this.k, st: 0, t: 0 }; g.sfx("cap"); } if (a === "pillars") { const n = this.two ? 6 : 4; for (let i = 0; i < n; i++) this.pil.push({ x: this.two ? p.x + (i - (n - 1) / 2) * 105 * (g.rand() < 0.5 ? 1 : 1.06) : p.x + (i - 1.5) * 130, t: 0, d: 0.75 / fast + i * 0.09 }); g.sfx("growl"); } if (a === "aimS") g.sfx("pole"); } }
    else if (this.st === "aimS") { face(); if (this.stT <= 0) { this.go("sweep", 0.3); g.sfx("lash"); } }
    else if (this.st === "sweep") { const f = this.face; if (this.stT > 0.08) { const x1 = this.x + f * 30, x2 = this.x + f * 250; if (p.y > this.floor - 46 && p.x > Math.min(x1, x2) - p.w / 2 && p.x < Math.max(x1, x2) + p.w / 2) { if (p.shield > 0) { g.sfx("parry"); this.go("reel", 1.2); } else g.hurt(1, this.x); } } if (this.stT <= 0) { if (this.two && this.n < 1 && g.rand() < 0.6) { this.go("aimS", 0.3); this.n = 1; } else this.go("idle", 0.75 / fast); } }
    else if (this.st === "reel") { if (this.stT <= 0) this.go("idle", 0.3); }
    else if (this.st === "gone") { if (this.stT <= 0) { this.x = clamp(p.x + (g.rand() < 0.5 ? -1 : 1) * 190, this.L, this.R); g.burst("smoke", this.x, this.floor - 80, 16); this.go("idle", 0.35); } }
    else if (this.st === "rain") { if (this.n < 6 && this.stT < 1.2 - this.n * 0.18) { this.n++; g.shoot({ x: clamp(p.x + (g.rand() - 0.5) * 420, this.L - 40, this.R + 40), y: 3.4 * T, vx: 0, vy: 60, g: 620, kind: "cap", r: 13, wait: 0.45, ghost: false }); } if (this.stT <= 0) this.go("idle", 0.6 / fast); }
    else if (this.stT <= 0) this.go("idle", 0.7 / fast);
    this.x = clamp(this.x, this.L, this.R);
  }
  end() {
    const g = this.g, b = this, p = g.player; this.live = false; this.pil = []; g.shots = []; this.hat = null;
    if (!this.two) { this.hp = 1; g.cut(function* () {
      g.ui.boss?.(null); g.sound.mood?.("hush"); yield 0.5; yield* g.talk(SCENES.capped); g.wisp.held = { x: p.x, y: p.y - 60 }; b.hat = { x: p.x, y: p.y - 320, st: 9, t: 0 }; for (let i = 0; i < 26; i++) { b.hat.y += 10; yield 0.016; } g.sfx("quake"); g.black = 1; g.blackK = 1; g.wisp.hide = true; g.lent = 0; yield 1.4;
      for (const l of SCENES.dark) if (l) { g.ui.say?.("", l); yield () => g.ui.done?.() !== false; } g.ui.hush?.(); yield 0.8; g.sound.mood?.("gift"); g.gift = true; g.flags.gift = true;
      for (let i = 0; i < 6; i++) { g.lent = i + 1; g.sfx("candle"); yield* g.talk([SCENES.gifts[i]]); } g.ui.forms?.(); yield 0.4;
      g.ui.stand?.(SCENES.stand); g.sfx("great"); yield 4.2; g.black = 0; b.hat = null; g.wisp.hide = false; g.wisp.held = null; g.wisp.dim = 0; p.max = g.maxHp; p.hp = p.max; p.inv = 1.5; b.two = true; b.wits = 2; b.hp = b.max = 80; b.live = true; b.go("reel", 1.6); g.ui.boss?.(b.name, 1); g.sound.mood?.("final"); g.save();
    }); return; }
    g.flags.boss_L3 = true; g.arena(false); g.ui.boss?.(null); g.stop = 0.3; g.bump(16); g.sfx("bossdown"); g.burst("scrapink", this.x, this.y - 90, 50); b.st = "beaten"; b.bare = true;
    g.cut(function* () { g.sound.mood?.("hush"); yield 1.2; b.face = Math.sign(p.x - b.x) || 1; yield* g.talk(SCENES.beaten); const q = g.room.props.find((o) => o.type === "wick"); g.wisp.held = { x: q.px, y: q.py - 236 }; yield 1.6; g.sound.mood?.("dawn"); g.dawn = 0.001; g.sfx("great"); yield 3.2; g.flags.end = true; g.spot = { room: "T1", x: 20, y: 22 }; g.owed = []; g.save(); g.mode = "end"; g.ui.ending?.(); });
  }
}
const KINDS = { wolf: Wolf, cock: Cock, angler: Angler, pattern: Pattern, snuffer: Snuffer };
export function makeBoss(g, q) {
  const b = new KINDS[q.kind](g, q);
  if (q.kind === "pattern" && !g.flags.metPattern) { g.flags.metPattern = true; g.cut(function* () { yield* g.talk(SCENES.pattern); }); }
  if (q.kind === "snuffer" && !g.gift && !g.flags.metSnuffer) { g.flags.metSnuffer = true; g.cut(function* () { yield* g.talk(SCENES.meet); }); }
  return b;
}
