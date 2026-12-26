// The rules of the evening: rooms, the Wisp, blows, borrowing, saving. No drawing in here.
import { T, clamp, damp, lerp, dist, overlap, rng, hash } from "./util.js";
import { EMPTY, SOLID, PLASTER, GATE, INK, PLAT, PAPER, CARD, CRUMB, PLUG } from "./tiles.js";
import { Room } from "./room.js";
import { ROOMS, byId, roomAt, REGIONS } from "./rooms.js";
import { newPlayer, stepPlayer, setForm, setSize, box, FORMS, SIZES, ORDER, FLIGHT, free } from "./player.js";
import { SAY, OWNERS, LOANS, SCENES, HINT, KNOT, INTRO, STAGE } from "./story.js";
import { makeFoe, stepFoe, guard } from "./foes.js";
import { makeBoss } from "./bosses.js";

export const SAVE = "flame.save.2", MAXKNOTS = 5;
const PAID = { moth: "ret1", scissors: "ret2", carp: "ret3", bell: "ret4", umbrella: "ret5", hare: "ret6" };
export const REACH = 224; // how far away a shape can hang and still be borrowed
const HOMEOFF = { x: -58, y: -104 }, START = { room: "F1", x: 9, y: 18 };
// The first room was rebuilt in version 3, so older saves have their things moved to where they are now.
const MOVED = { "F1.candle.25.18": "F1.candle.17.18", "F1.spark.23.6": "F1.spark.16.8", "F1.knot.37.21": "F1.knot.29.21" };
export function modern(d) {
  if (!d || d.v >= 3) return d; const move = (l) => (l || []).map((id) => MOVED[id] || id), o = { ...d, v: 3, flags: { ...d.flags } };
  o.candles = move(d.candles); o.sparks = move(d.sparks); o.knots = move(d.knots); o.broken = (d.broken || []).filter((b) => !b.startsWith("F1:")); delete o.flags.nowisp;
  if ((d.seen || []).some((r) => r !== "F1")) o.flags.moon = o.flags.moonsaid = true;
  if (d.spot?.room === "F1") o.spot = o.candles.includes("F1.candle.17.18") ? { room: "F1", x: 17, y: 18 } : { ...START }; return o;
}
export class Game {
  constructor(ui, sound) {
    this.ui = ui; this.sound = sound; this.time = 0; this.mode = "title"; this.rand = rng(7);
    this.inp = blank(); this.view = { w: 1280, h: 720, zoom: 1.2 }; this.reset();
  }
  reset() {
    this.flags = {}; this.broken = new Set(); this.sparks = new Set(); this.seen = new Set(); this.candles = new Set(); this.owed = []; this.knots = new Set(); this.tied = []; this.loose = null; this.looseRoom = "";
    this.motes = 0; this.deaths = 0; this.played = 0; this.spot = { ...START }; this.curtain = 0; this.parting = false; this.overture = null;
    this.hits = []; this.shots = []; this.parts = []; this.shake = 0; this.stop = 0; this.fade = 1; this.fadeTo = 0; this.script = null; this.safe = false; this.slow = 1; this.hintT = 0;
    this.wisp = { x: 0, y: 0, vx: 0, vy: 0, ox: HOMEOFF.x, oy: HOMEOFF.y, dim: 0, glow: 1, held: null, hide: false, trail: [] };
    this.player = newPlayer(9.5 * T, 18 * T); this.cam = { x: 0, y: 0 }; this.boss = null; this.dead = 0; this.gift = false; this.lastRegion = null; this.falseFlame = null; this.near = null; this.town = 0;
  }
  // --- saving ---
  pack() { return { v: 3, flags: this.flags, broken: [...this.broken], sparks: [...this.sparks], seen: [...this.seen], candles: [...this.candles], knots: [...this.knots], tied: this.tied, owed: this.owed, spot: this.spot, deaths: this.deaths, played: Math.round(this.played), gift: this.gift }; }
  save() { try { this.store?.setItem(SAVE, JSON.stringify(this.pack())); this.ui.saved?.(); } catch {} }
  peek() { try { return JSON.parse(this.store?.getItem(SAVE) || "null"); } catch { return null; } }
  load(d) {
    d = modern(d); this.reset(); this.flags = d.flags || {}; for (const k of ["broken", "sparks", "seen", "candles", "knots"]) this[k] = new Set(d[k] || []);
    this.tied = (d.tied || []).filter((f) => FORMS[f]).slice(0, this.knots.size); this.owed = d.owed || []; this.spot = d.spot; this.deaths = d.deaths || 0; this.played = d.played || 0; this.gift = !!(d.gift || this.flags.gift); this.black = 0; this.lent = null; this.respawn();
  }
  begin() { // the flame is yours before the curtain goes up, and so are your feet
    this.reset(); this.mode = "play"; this.lastRegion = "stage"; this.sound.region?.("stage"); this.enter(START.room, (START.x + 0.5) * T, START.y * T - 0.01); this.fade = 1; this.fadeTo = 0;
    this.curtain = 1; this.overture = { n: 0, t: 0.7, age: 0, on: false }; const w = this.wisp; w.ox = 222; w.oy = -280; w.x = this.player.x + w.ox; w.y = this.player.y - 27 + w.oy; // it starts out in the lamp sewn on the curtain
  }
  stepOverture(dt) { // three lines in front of the curtain; any button hurries them along
    if (this.parting) { this.curtain -= dt / 2.2; if (this.curtain <= 0) { this.curtain = 0; this.parting = false; this.overture = null; } return; }
    const o = this.overture, i = this.inp, skip = o.on && o.age > 0.35 && (i.jumpP || i.actP || i.borrowP || i.slipP || i.cycle); o.t -= dt; o.age += dt; if (o.t > 0 && !skip) return;
    if (o.on) { o.on = false; o.n++; o.t = 0.4; this.ui.caption?.(""); if (o.n >= INTRO.length) { this.sfx("curtain"); this.parting = true; const w = this.wisp; if (w.ox === 222 && w.oy === -280) { w.ox = 150; w.oy = -120; } } } else { o.on = true; o.age = 0; o.t = 1.1 + INTRO[o.n].length * 0.042; this.ui.caption?.(INTRO[o.n]); }
  }
  // for checks: straight past the curtain
  skipIntro() { this.endOverture(); this.fade = 0; return this; }
  endOverture() { this.curtain = 0; this.parting = false; this.overture = null; this.ui.caption?.(""); }
  get maxHp() { return 4 + Math.floor(this.sparks.size / 5); }
  // --- what the Shadow can be right now: itself, whatever is tied in a knot, and one thing in hand ---
  get owned() { return this.gift ? ORDER : ["ink", ...this.tied, ...(this.loose ? [this.loose] : [])]; }
  // A shape hangs on its peg once its owner has been met, until it has been given back.
  hangs(form) { return !!FORMS[form].loan || (!!this.flags["had_" + form] && !(this.flags[PAID[form]] && !this.flags.end)); }
  take(form) {
    if (this.gift || form === "ink" || this.tied.includes(form)) return "kept";
    if (this.tied.length < this.knots.size) { this.loose = null; this.tied.push(form); this.sfx("knot"); return "tied"; }
    this.loose = form; this.looseRoom = this.room.id; return "loose";
  }
  // Swap what's in hand for something already remembered.
  remember(forget) {
    const f = this.loose; if (!f || !this.knots.size) return false; if (forget && !this.tied.includes(forget)) return false; if (!forget && this.tied.length >= this.knots.size) return false;
    this.tied = this.tied.filter((x) => x !== forget); this.tied.push(f); this.loose = null; if (forget && this.player.form === forget && !this.player.swim) setForm(this, this.player, f); this.sfx("knot"); this.save(); return true;
  }
  letGo() { // you have set foot in another room, and it wasn't tied to anything
    const f = this.loose, p = this.player; if (p.dash > 0) return; this.loose = null; if (p.form === f) setForm(this, p, "ink"); this.sfx("return"); this.burst("ink", p.x, p.y - 30, 14);
    this.ui.toast?.(this.flags.lostOne ? `The ${FORMS[f].name} goes home.` : KNOT.lost(FORMS[f].name)); this.flags.lostOne = true;
  }
  gainKnot(q) {
    this.knots.add(q.id); q.gone = true; const n = this.knots.size; this.sfx("great"); this.burst("spark", q.px, q.py - 26, 26); this.ui.learn?.(n === 1 ? "A knot" : "Another knot", n === 1 ? KNOT.first : KNOT.more(n));
    if (this.loose) this.remember(null); this.save();
  }
  respawn() {
    this.player.hp = this.player.max = this.maxHp; this.mode = "play"; const s = this.spot; this.dead = 0; this.loose = null; this.player.form = "ink"; this.player.stun = 0; this.player.inv = 1; this.player.vx = this.player.vy = 0;
    this.wisp.dim = 0; this.wisp.hide = false; if (this.overture) this.endOverture(); this.wisp.held = null; this.script = null; this.slow = 1; this.ui.hush?.(); this.player.size = this.player.want = 1; this.player.w = 26; this.player.h = 48;
    this.enter(s.room, (s.x + 0.5) * T, s.y * T - 0.01, true);
  }
  // --- rooms ---
  enter(id, x, y, fresh) {
    const p = this.player, r = (this.room = new Room(byId[id], this.broken, this.flags));
    this.seen.add(id); this.hits = []; this.shots = []; this.parts = []; this.boss = null; this.falseFlame = null; this.ui.boss?.(null); this.sound.mood?.(null); this.rising = null;
    p.x = x; p.y = y; p.sx = x; p.sy = y; p.mover = p.belt = null; p.swim = false; p.fallFrom = y; p.glide = p.fly = false;
    if (fresh || !free(this, p, p.x, p.y, p.w, p.h)) this.unstick(p);
    this.foes = r.foes.filter((f) => !(this.flags["boss_" + r.id])).map((f, i) => makeFoe(f, i));
    if (r.id === "I2" && !this.flags.carp) this.foes = this.foes.filter((f) => f.kind !== "nib");
    r.props = r.props.filter((q) => !q.when || this.flags[q.when]); for (const q of r.props) this.initProp(q);
    r.tickMovers(this.time); r.tickMovers(this.time);
    this.wisp.x = p.x + this.wisp.ox; this.wisp.y = p.y - p.h / 2 + this.wisp.oy; this.wisp.trail = []; this.shineRoom(1, true); this.snapCam();
    this.fade = 1; this.fadeTo = 0;
    if (r.region !== this.lastRegion) { this.lastRegion = r.region; this.ui.region?.(REGIONS[r.region], r.name); this.sound.region?.(r.region); } else this.ui.place?.(r.name);
    this.onEnter?.(r); this.arrive(r); if (!fresh) this.save();
  }
  unstick(p) { for (let k = 0; k < 9; k++) for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1]]) { const x = p.x + a * k * 12, y = p.y + b * k * 12; if (free(this, p, x, y, p.w, p.h)) { p.x = x; p.y = y; return; } } setSize(this, p, 0); }
  arrive(r) {
    if (r.id === "T1" && !this.flags.sq) this.cut(function* (g) { yield 0.9; g.flags.sq = true; g.tall = { x: 32 * T, y: 13 * T, t: 0 }; yield* g.talk(SCENES.square); g.tall.leave = true; yield 1.2; g.tall = null; });
    if (r.id === "A1" && !this.flags.loft) this.cut(function* (g) { yield 0.8; g.flags.loft = true; g.tall = { x: 11 * T, y: 24 * T, t: 0, far: true }; yield* g.talk(SCENES.loft); g.tall.leave = true; yield 1; g.tall = null; });
    if (r.id === "L1" && !this.flags.lamp) this.cut(function* (g) { yield 0.8; g.flags.lamp = true; yield* g.talk(SCENES.lamp); });
  }
  leave() {
    const p = this.player, r = this.room, cx = p.x / T, cy = (p.y - p.h / 2) / T;
    if (cx >= 0 && cy >= 0 && cx < r.w && cy < r.h) return;
    const gx = r.x + cx, gy = r.y + cy, n = roomAt(Math.floor(gx), Math.floor(gy));
    if (!n || n.id === r.id) { p.x = clamp(p.x, 4, r.w * T - 4); p.y = clamp(p.y, p.h, r.h * T); return; }
    const up = cy < 0; let x = (gx - n.x) * T, y = (gy - n.y) * T + p.h / 2;
    x = clamp(x, p.w / 2 + 3, n.w * T - p.w / 2 - 3); const vx = p.vx, vy = up ? Math.min(p.vy, -700) : p.vy;
    if (up) y = Math.min(y, n.h * T - 2); else if (cy >= r.h) y = Math.max(y, p.h + 2);
    this.enter(n.id, x, y); p.vx = vx; p.vy = vy; p.fallFrom = y; p.slipAir = p.dashAir = false; if (up) p.stam = Math.max(p.stam, 0.9);
  }
  // --- light ---
  shineRoom(dt, snap) {
    const r = this.room, w = this.wisp; r.lights = r.props.filter((q) => (q.type === "candle" || q.type === "sconce") && q.lit).map((q) => ({ x: (q.x + 0.5) * T, y: q.y * T - 40, r: 130 }));
    r.shine(w.hide || w.dim > 0 ? -9999 : w.x, w.y, 205, dt, snap);
  }
  // Breaks every connected tile of a kind near a point. Paper stays cut, floors stay broken.
  smash(x, y, rad, type) {
    const r = this.room, st = []; let n = 0;
    for (let j = Math.floor((y - rad) / T); j <= Math.floor((y + rad) / T); j++) for (let i = Math.floor((x - rad) / T); i <= Math.floor((x + rad) / T); i++) if (i >= 0 && j >= 0 && i < r.w && j < r.h && r.t[r.idx(i, j)] === type) st.push([i, j]);
    while (st.length) {
      const [i, j] = st.pop(); if (i < 0 || j < 0 || i >= r.w || j >= r.h || r.t[r.idx(i, j)] !== type) continue;
      r.t[r.idx(i, j)] = EMPTY; this.broken.add(r.id + ":" + r.idx(i, j)); n++; for (let k = 0; k < 3; k++) this.puff("scrap", (i + this.rand()) * T, (j + this.rand()) * T, type);
      st.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    if (n) { this.sfx(type === PAPER || type === CARD ? "rip" : "crash"); this.bump(type === PAPER ? 4 : 10); this.redraw = true; }
    return n > 0;
  }
  snip(x, y, rad) {
    for (const q of this.room.props) if (q.type === "thread" && !q.cut) {
      const tx = (q.x + q.bw / 2) * T; if (Math.abs(tx - x) < rad + 6 && y > q.y * T - 20 && y < (q.y + q.len) * T + 20) { q.cut = true; q.vy = 0; q.by = (q.y + q.len) * T; this.sfx("snip"); }
    }
  }
  strike(o) { this.hits.push({ seen: new Set(), ...o }); }
  // --- feedback ---
  sfx(n, v) { this.sound.play?.(n, v); }
  bump(n) { this.shake = Math.min(18, Math.max(this.shake, n)); }
  puff(kind, x, y, extra) { if (this.parts.length < 420) this.parts.push({ kind, x, y, vx: (this.rand() - 0.5) * 220, vy: (this.rand() - 0.7) * 220, t: 0, life: 0.5 + this.rand() * 0.7, a: this.rand() * 6.3, s: 0.6 + this.rand() * 0.9, extra }); }
  burst(kind, x, y, n, extra) { this.life?.burst(kind, x, y, n); for (let i = 0; i < n; i++) this.puff(kind, x, y, extra); }
  // `life` is the renderer's: it makes things sway and spark, and nothing here waits for it.
  fx(n, p) {
    this.life?.on(n, p);
    const x = p.x, y = p.y, k = SIZES[p.size].k;
    if (n === "jump" || n === "land") { this.burst("ink", x, y, n === "land" ? 5 : 3); this.sfx(n, p.size); }
    else if (n === "size") { this.burst("ink", x, y - p.h / 2, 7); this.sfx(["small", "mid", "great"][p.size]); }
    else if (n === "form") { this.burst("ink", x, y - p.h / 2, 12); this.sfx("form", p.form); this.ui.form?.(p.form); }
    else if (n === "splash") { this.burst("blot", x, y - p.h / 2, 12); this.sfx("splash"); }
    else if (n === "ring") { this.parts.push({ kind: "ring", x, y: y - p.h / 2, vx: 0, vy: 0, t: 0, life: 0.6, r: [130, 230, 360][p.size] }); this.sfx("bell", p.size); this.bump(3 + 3 * p.size); }
    else if (n === "quake") { this.bump(8 + 3 * p.size); this.burst("dust", x, y, 14); this.sfx("quake"); }
    else if (n === "dust") { for (let i = 0; i < 16; i++) this.puff("pollen", x + (this.rand() - 0.5) * 120 * k, y - p.h / 2 + (this.rand() - 0.5) * 100 * k); this.sfx("dust"); }
    else if (n === "steam") { this.burst("steam", x + p.face * 40 * k, y - p.h * 0.6, 10); this.sfx("steam"); }
    else if (n === "slip") { this.burst("ink", x, y - 8, 8); this.sfx("slip"); }
    else this.sfx(n, p.size);
  }
  // --- hurting ---
  hurt(dmg, x, why) {
    const p = this.player; if (p.inv > 0 || this.dead || this.script || this.mode !== "play" || p.form === "crown" && why !== "dark") return false;
    p.hp -= dmg; p.inv = 1.25; p.stun = 0.2; p.dash = p.slip = 0; p.slam = false; p.vx = (p.x < x ? -1 : 1) * 300; p.vy = p.swim ? p.vy : -330; this.stop = 0.09; this.life?.on("hurt", p); this.bump(9); this.sfx("hurt"); this.burst("ink", p.x, p.y - p.h / 2, 16);
    if (p.hp <= 0) this.die(); return true;
  }
  pinned() {
    const p = this.player; if (this.pin || this.dead) return; p.hp -= 1; this.sfx("hurt"); this.bump(8); this.burst("ink", p.x, p.y - p.h / 2, 16);
    if (p.hp <= 0) return this.die(); this.pin = 0.5; p.stun = 0.5; p.inv = 1.4; p.vx = p.vy = 0; this.fadeTo = 1;
  }
  die() { this.dead = 1.7; this.deaths++; this.player.hp = 0; this.sfx("die"); this.burst("ink", this.player.x, this.player.y - 24, 40); this.fadeTo = 1; this.ui.hush?.(); }
  heal(n) { const p = this.player; p.hp = Math.min(p.max, p.hp + n); }
  mote(x, y, n) { for (let i = 0; i < n; i++) this.parts.push({ kind: "mote", x, y, vx: (this.rand() - 0.5) * 300, vy: -this.rand() * 260, t: 0, life: 6, s: 1 }); }
  // --- scripts: little plays, written as generators ---
  cut(fn) { this.script = { it: fn(this), wait: 0 }; }
  *talk(lines) { for (const [who, text] of lines) { this.ui.say?.(who, text); yield () => this.ui.done?.() !== false; } this.ui.hush?.(); }
  runScript(dt) {
    const s = this.script; if (!s) return;
    if (typeof s.wait === "number") { s.wait -= dt; if (s.wait > 0) return; } else if (!s.wait(dt)) return;
    const n = s.it.next(); if (n.done) { if (this.script === s) this.script = null; this.ui.hush?.(); } else s.wait = n.value ?? 0;
  }
  // --- things in the room ---
  initProp(q) {
    const f = this.flags, id = this.room.id; q.id = id + "." + q.type + "." + q.x + "." + q.y; q.px = (q.x + 0.5) * T; q.py = q.y * T; q.t = this.rand() * 9;
    if (q.type === "candle") q.lit = this.candles.has(q.id);
    if (q.type === "sconce") q.lit = !!f[q.set];
    if (q.type === "spark") q.gone = this.sparks.has(q.id);
    if (q.type === "gate") { if (q.need === "six") q.open = !!f[q.flag]; if (q.arena) q.open = true; q.k = q.open ? 1 : 0; this.room.fill(q.open ? (q.ink ? INK : EMPTY) : GATE, q.x, q.y, q.w, q.h); }
    if (q.type === "owner") q.gone = this.owed.includes(q.who) || !!f["had_" + q.who];
    if (q.type === "knot") q.gone = this.knots.has(q.id);
    if (q.type === "return") { q.done = !!f[q.flag]; q.lit = q.done; }
    if (q.type === "thread" && f[q.id]) { q.cut = q.down = true; q.by = q.ly * T; this.room.fill(14, q.x, q.ly, q.bw, q.bh); }
    if (q.type === "rising" && !f[q.flag]) q.on = false;
    if (q.type === "plate") q.down = !!f[q.flag];
    if (q.type === "prompter") { q.n = 0; q.wait = 0; q.idle = 0; q.told = new Set(); if (q.scene) q.wait = 3.8; q.line = []; if (q.late && f[q.when2]) q.say = q.late; }
    if (q.type === "moon") { q.up = !!f[q.flag]; q.k = q.lit = q.up ? 1 : 0; q.wince = q.peep = 0; }
    if (q.type === "winch") { q.v = q.rot = q.tried = 0; }
    if (q.type === "boss" && q.kind === "snuffer" && f.end) q.gone = true;
  }
  setGate(q, open) { if (q.open === open) return; q.open = open; this.room.fill(open ? (q.ink ? INK : EMPTY) : GATE, q.x, q.y, q.w, q.h); this.sfx("gate"); this.bump(4); }
  arena(shut) { for (const q of this.room.props) if (q.type === "gate" && q.arena) this.setGate(q, !shut); }
  flag(k) { if (this.flags[k]) return; this.flags[k] = true; for (const q of this.room.props) if (q.type === "gate" && q.flag === k) this.setGate(q, true); this.save(); }
  stepProps(dt) {
    const p = this.player, w = this.wisp, i = this.inp, r = this.room; this.near = null; let hint = "";
    const ax = this.cam.x + i.aim.x / this.view.zoom, ay = this.cam.y + i.aim.y / this.view.zoom, wd = (q, up = 26, reach) => (w.hide || w.dim > 0 ? 9999 : Math.min(dist(w.x, w.y, q.px, q.py - up), reach && i.borrowP && i.aim.t > 0 ? dist(ax, ay, q.px, q.py - up) : 9999)), pd = (q) => Math.hypot(p.x - q.px, (p.y - q.py) * 1.1);
    // several shapes can hang side by side: the flame picks the nearest
    let peg = null, pegD = 105; for (const q of r.props) if (q.type === "loan") { q.live = this.hangs(q.form) && !(q.after && !r.props.find((o) => o.type === "owner" && o.who === q.form)?.gone); const d = q.live && pd(q) < REACH ? wd(q, 18, true) : 9999; if (d < pegD) { pegD = d; peg = q; } }
    for (const q of r.props) {
      q.t += dt;
      if (q.type === "candle") {
        q.cd = Math.max(0, (q.cd || 0) - dt);
        const close = pd(q) < 78;
        if ((wd(q, 38) < 48 && pd(q) < 520 || (close && !w.hide && w.dim <= 0)) && q.cd <= 0 && !this.dead && !this.script) {
          const first = !q.lit; q.lit = true; q.cd = 4; this.candles.add(q.id);
          if (first || p.hp < p.max || this.spot.room !== r.id) { this.sfx(first ? "candle" : "rest"); this.burst("spark", q.px, q.py - 40, first ? 14 : 5); }
          this.spot = { room: r.id, x: q.x, y: q.y }; p.max = this.maxHp; p.hp = p.max; this.save();
        }
        if (q.lit && close && p.ground && this.candles.size > 1) { hint = hint || HINT.rest; if (i.upP && !this.boss?.live) { i.upP = false; this.ui.travel?.(); } }
      } else if (q.type === "sconce") {
        if (!q.lit && wd(q, 0) < 46) { q.lit = true; this.sfx("candle"); this.burst("spark", q.px, q.py, 12); if (r.props.filter((o) => o.set === q.set).every((o) => o.lit)) { this.flag(q.set); this.ui.toast?.("Something gives way below."); } }
      } else if (q.type === "gate") {
        q.k = clamp((q.k ?? 0) + (q.open ? 2.2 : -5) * dt, 0, 1);
        if (q.need === "six" && !q.open && pd(q) < 260 && ORDER.slice(1).every((f) => this.owed.includes(f))) { this.flag(q.flag); this.ui.toast?.(SCENES.door[0]); this.sfx("great"); }
      } else if (q.type === "plate") {
        const on = p.ground && Math.abs(p.y - q.py) < 8 && p.x > q.x * T - 6 && p.x < (q.x + q.w) * T + 6; q.press = damp(q.press || 0, q.down ? 1 : on ? 0.35 : 0, 12, dt);
        if (on && !q.down) { if (FORMS[p.form].weight[p.size] >= q.need) { q.down = true; this.sfx("plate"); this.bump(6); this.flag(q.flag); } else if (p.act <= 0) hint = hint || HINT.heavy; }
      } else if (q.type === "spark" && !q.gone) {
        if (Math.abs(p.x - q.px) < p.w / 2 + 20 && p.y > q.py - 46 && p.y - p.h < q.py + 6) { q.gone = true; this.sparks.add(q.id); const m = this.maxHp > p.max; p.max = this.maxHp; if (m) p.hp = p.max; else this.heal(1); this.sfx("spark"); this.burst("spark", q.px, q.py - 18, 18); this.ui.toast?.(m ? "Five lost sparks. You burn a little longer." : `A lost spark. ${this.sparks.size} of ${SPARKS}. A window lights in the Square.`); this.save(); }
      } else if (q.type === "owner" && !q.gone) {
        if (q.after && !this.flags["boss_" + r.id]) continue;
        if (pd(q) < 230) { const on = wd(q, 60, true) < 150; q.show = damp(q.show || 0, on ? 1 : 0.35, 5, dt); if (on || pd(q) < 110) { this.near = q; hint = HINT.borrow; if (i.borrowP) { i.borrowP = i.actP = false; this.borrow(q); } } } else q.show = damp(q.show || 0, 0, 5, dt);
      } else if (q.type === "loan") {
        const on = q === peg; q.show = damp(q.show || 0, on ? 1 : 0, 6, dt);
        if (on && p.form !== q.form) { this.near = q; hint = HINT.borrow; if (i.borrowP) { i.borrowP = i.actP = false; this.unhook(q.form); } }
      } else if (q.type === "knot" && !q.gone) {
        q.live = !q.after || !!this.flags["boss_" + r.id] || !!this.flags[q.after]; if (q.live && Math.abs(p.x - q.px) < p.w / 2 + 22 && p.y > q.py - 50 && p.y - p.h < q.py + 6 && !this.boss?.live) this.gainKnot(q);
      } else if (q.type === "return" && !q.done) {
        if (pd(q) < 130 && p.form !== q.who) hint = hint || HINT.wear(FORMS[q.who].name);
        else if (pd(q) < 130) { this.near = q; hint = HINT.giveback; if (i.borrowP || i.upP) { i.borrowP = i.actP = i.upP = false; this.giveBack(q); } }
      } else if (q.type === "winch") { this.stepWinch(q, dt);
      } else if (q.type === "moon") { q.lit = damp(q.lit, q.up ? 1 : 0, 1.1, dt); q.wince = Math.max(0, q.wince - dt); q.peep = damp(q.peep, q.k > 0.004 ? 1 : 0, 5, dt);
      } else if (q.type === "prompter" && q.scene && !this.flags.moonsaid) { this.stepScene(q, dt);
      } else if (q.type === "prompter") {
        if (pd(q) < 105 && !this.script && !this.boss?.live && !this.dead) {
          if (q.wait <= 0 && q.n < SAY[q.say].length) { this.ui.whisper?.(SAY[q.say][q.n]); q.wait = 2.2 + SAY[q.say][q.n].length * 0.045; q.n++; this.sfx("whisper"); }
          else if (q.n >= SAY[q.say].length && i.upP) q.n = 0;
          q.open = damp(q.open || 0, 1, 8, dt);
        } else q.open = damp(q.open || 0, 0, 5, dt);
        q.wait -= dt;
      } else if (q.type === "thread" && q.cut && !q.down) {
        q.vy += 1700 * dt; q.by += q.vy * dt; if (q.by >= q.ly * T) { q.by = q.ly * T; q.down = true; this.flags[q.id] = true; r.fill(14, q.x, q.ly, q.bw, q.bh); this.unstickIf(p); this.sfx("crash"); this.bump(9); this.burst("dust", (q.x + q.bw / 2) * T, (q.ly + q.bh) * T, 14); }
      } else if (q.type === "boss" && !q.gone && !this.flags["boss_" + r.id] && !this.boss) {
        if (p.x > q.x0 * T && p.x < q.x1 * T && p.y > (q.y0 || 0) * T && !this.script && !this.dead && (q.kind !== "snuffer" || r.props.every((o) => o.type !== "return" || o.done))) this.startBoss(q);
      } else if (q.type === "rising" && !this.flags[q.flag]) {
        if (!q.on && p.y < 84.5 * T && this.flags.had_bell) { q.on = true; q.level = (q.y + 1) * T; q.go = 0; this.sound.mood?.("chase"); this.cut(function* (g) { yield* g.talk(SCENES.rising); }); }
        if (q.on && !this.script) {
          q.go += dt; const gap = q.level - p.y; q.level -= (q.go < 1.2 ? 30 : clamp(64 + (gap - 260) * 0.16, 52, 210)) * dt; this.bump(1.4);
          if (p.y > q.level + 14 && !this.dead) { p.inv = 0; p.hp = 0; this.die(); }
          if (p.y < q.to * T) { this.flag(q.flag); q.on = false; q.out = true; this.sound.mood?.(null); this.ui.toast?.("The dark goes back down, for now."); }
        }
        this.rising = q;
      }
    }
    if (this.wisp.dim > 0 && !hint) hint = "The flame is guttering";
    this.ui.hint?.(hint);
  }
  unhook(form) {
    const p = this.player; if (!setForm(this, p, form)) return; const how = this.take(form), first = !this.flags["wore_" + form]; this.sfx("borrow"); this.flags["wore_" + form] = true;
    if (first && LOANS[form]) this.ui.learn?.(LOANS[form].name, LOANS[form].learn); else if (how === "loose" && this.knots.size && !this.flags.askedKnot) { this.flags.askedKnot = true; this.ui.whisper?.(KNOT.full); }
  }
  unstickIf(p) { if (!free(this, p, p.x, p.y, p.w, p.h)) this.unstick(p); }
  // --- the first scene: a winch, and a moon on the other end of the rope ---
  stepWinch(q, dt) {
    const p = this.player, m = this.room.props.find((o) => o.type === "moon"), roll = p.form === "wheel"; p.belt = null; q.rot += q.v * dt / 58; if (m.up) { q.v = damp(q.v, 0, 1.6, dt); return; }
    const on = p.ground && Math.abs(p.y - q.py) < 8 && Math.abs(p.x - q.px) < 46, k0 = m.k, v = on ? Math.abs(p.vx) : 0; if (on) { if (roll && !q.on) this.sfx("plate"); p.belt = { x: q.px, hold: roll }; } q.on = on && roll;
    if (on && roll) m.k = Math.min(1, m.k + clamp(v / FORMS.wheel.run[p.size], 0, 1) ** 1.4 * dt / 3.4); else if (on && v > 60 && !(q.slip > 0)) { m.k += dt * 0.11; q.tried += dt; if (m.k >= 0.1) { q.slip = 0.75; this.sfx("slips"); this.burst("dust", q.px, q.py, 5); } } else m.k = Math.max(0, m.k - dt * 0.34); // feet get it off the floor, then it runs away with them
    q.slip = Math.max(0, (q.slip || 0) - dt); p.vx *= q.slip > 0.6 ? 0.8 : 1;
    q.v = m.k < k0 ? -900 * (on ? 0.4 : 1) : damp(q.v, on ? p.vx : 0, 12, dt); const n = Math.floor(m.k * 17); if (n > Math.floor(k0 * 17)) this.sfx("winch", n); // it's a music box, near enough
    if (k0 > 0 && m.k === 0) { m.wince = 0.7; this.bump(k0 > 0.02 ? 4 : 2); this.sfx("thud"); this.burst("dust", m.px - 16, m.py, 7); } if (m.k >= 1) this.moonUp(m, q);
  }
  moonUp(m, q) {
    m.up = true; this.player.belt = null; this.player.vx = 0; this.cut(function* () { yield 1.9; }); // hold still and look
    this.room.moon(m, false); this.flag(m.flag); this.sfx("moonrise"); this.bump(5); this.burst("spark", m.px - 3 * T, 5.7 * T, 34); this.burst("spark", q.px, q.py - 50, 12);
    this.ui.region?.(REGIONS.stage, this.room.name);
  }
  // The Prompter says as much as you need and no more.
  stepScene(q, dt) {
    const p = this.player, r = this.room, m = r.props.find((o) => o.type === "moon"), w = r.props.find((o) => o.type === "winch"), wore = (f) => this.flags["wore_" + f], tell = (k, now) => { if (q.told.has(k)) return; q.told.add(k); if (now) q.line = []; q.line.push(...STAGE[k]); q.idle = 0; };
    q.open = damp(q.open || 0, 1, 4, dt); if (this.curtain > 0) { q.wait = 0.5; return; } tell("goal");
    if (m.up) { if (!q.told.has("up")) { tell("up", true); q.wait = 4.2; } } else { if (w.tried > 0.3) tell("slips", true); if (p.form === "crown") tell("crown", true); if (q.idle > 16) tell(!wore("teapot") ? "tea" : !wore("wheel") ? "wheel" : "winch"); if (q.idle > 45) { q.told.delete("tea"); q.told.delete("wheel"); q.told.delete("winch"); } }
    q.wait -= dt; if (q.wait > 0) return; if (q.line.length) { const l = q.line.shift(); this.ui.whisper?.(l); this.sfx("whisper"); q.wait = 2.1 + l.length * 0.045; } else { q.idle += dt; if (m.up && q.told.has("up")) { this.flags.moonsaid = true; this.save(); } }
  }
  borrow(q) {
    const O = OWNERS[q.who], g = this, p = this.player;
    this.cut(function* () {
      q.taking = true; g.wisp.held = { x: q.px, y: q.py - 66 }; g.sfx("borrow"); g.sound.duck?.(1); p.face = q.px > p.x ? 1 : -1; yield 1.5;
      g.owed.push(q.who); g.flags["had_" + q.who] = true; const how = g.take(q.who); p.form = "ink"; setForm(g, p, q.who); g.burst("ink", p.x, p.y - 30, 30); g.sfx("great"); yield 0.7; q.rise = 0.001;
      for (const l of O.take) { g.ui.say?.("", l); yield () => g.ui.done?.() !== false; }
      g.ui.hush?.(); g.ui.owe?.(O.ledger); g.wisp.held = null; q.gone = true; g.flag(q.who); g.flags["had_" + q.who] = true; g.flags["wore_" + q.who] = true; g.ui.learn?.(FORMS[q.who].name, O.learn, how === "loose" ? 0 : g.owned.indexOf(q.who)); g.save(); if (how === "loose" && g.knots.size) g.ui.knots?.(q.who);
    });
  }
  giveBack(q) {
    const O = OWNERS[q.who], g = this, p = this.player;
    this.cut(function* () {
      yield* g.talk(O.back); g.wisp.held = { x: q.px + 34, y: q.py - 50 }; yield 0.7; if (p.form === q.who) setForm(g, p, "ink"); g.tied = g.tied.filter((f) => f !== q.who); if (g.loose === q.who) g.loose = null; g.owed = g.owed.filter((f) => f !== q.who); g.flags["had_" + q.who] = true;
      g.burst("ink", p.x, p.y - 30, 26); g.sfx("return"); q.done = q.lit = true; g.burst("spark", q.px + 34, q.py - 50, 20); g.ui.owe?.(`${O.who} has ${O.thing} back.`, true); g.ui.forms?.(); yield 0.8; g.wisp.held = null; g.flag(q.flag); g.spot = { room: g.room.id, x: q.x, y: q.y }; g.save();
      p.max = g.maxHp; p.hp = p.max;
    });
  }
  startBoss(q) { this.boss = makeBoss(this, q); this.arena(true); this.sound.mood?.(q.kind === "snuffer" && this.gift ? "final" : "boss"); }
  bossDown() {
    const b = this.boss; this.boss = null; this.flags["boss_" + this.room.id] = true; this.arena(false); this.ui.boss?.(null); this.sound.mood?.(null); this.falseFlame = null; this.shots = [];
    this.stop = 0.25; this.bump(16); this.sfx("bossdown"); this.mote(b.x, b.y, 10); this.burst("scrapink", b.x, b.y, 50);
    if (b.kind === "cock") { this.flags.vane = true; this.ui.toast?.("The wind turns. Somewhere below, a storm drain opens."); }
    this.save();
  }
  // --- the Wisp ---
  stepWisp(dt) {
    const w = this.wisp, p = this.player, a = this.inp.aim, cy = p.y - p.h / 2; if (w.dim > 0) w.dim -= dt;
    let tx, ty, k = 15;
    if (w.held) { tx = w.held.x; ty = w.held.y; k = 6; }
    else if (a.t > 0) { a.t -= dt; tx = this.cam.x + a.x / this.view.zoom; ty = this.cam.y + a.y / this.view.zoom; w.ox = clamp(tx - p.x, -640, 640); w.oy = clamp(ty - cy, -380, 380); }
    else { if (this.inp.lean.x || this.inp.lean.y) { w.ox = clamp(w.ox + this.inp.lean.x * 620 * dt, -460, 460); w.oy = clamp(w.oy + this.inp.lean.y * 620 * dt, -300, 300); } tx = p.x + w.ox; ty = cy + w.oy; }
    const lx = w.x; w.x = damp(w.x, tx, k, dt); w.y = damp(w.y, ty, k, dt); w.vx = (w.x - lx) / Math.max(dt, 1e-3);
    w.glow = damp(w.glow, w.dim > 0 ? 0.35 : 1, 6, dt);
    w.trail.push({ x: w.x, y: w.y }); if (w.trail.length > 14) w.trail.shift();
    // The one rule.
    let d = w.hide || w.dim > 0 || w.held ? 150 : dist(w.x, w.y, p.x, cy); if (this.falseFlame) d = Math.min(d, dist(this.falseFlame.x, this.falseFlame.y, p.x, cy) + 12);
    this.wd = d; const s = p.want; p.want = s === 2 ? (d > 100 ? 1 : 2) : s === 0 ? (d < 262 ? (d < 74 ? 2 : 1) : 0) : d < 76 ? 2 : d > 296 ? 0 : 1;
  }
  tier(o) { const w = this.wisp; if (w.hide || w.dim > 0) return 1; const d = dist(w.x, w.y, o.x, o.y - (o.h || 40) / 2), s = o.size ?? 1; return s === 2 ? (d > 125 ? 1 : 2) : s === 0 ? (d < 300 ? 1 : 0) : d < 92 ? 2 : d > 335 ? 0 : 1; }
  dimWisp(t) { const w = this.wisp; if (w.dim > 0) return; w.dim = t; this.sfx("gutter"); this.burst("smoke", w.x, w.y, 12); }
  // --- one step ---
  update(real) {
    if (this.mode !== "play") return;
    let left = Math.min(real, 0.05);
    while (left > 1e-4) { const dt = Math.min(left, 1 / 60); left -= dt; this.tick(dt * this.slow); const i = this.inp; i.jumpP = i.actP = i.slipP = i.upP = i.borrowP = i.knotP = false; if (this.mode !== "play") break; }
  }
  tick(dt) {
    const p = this.player, i = this.inp; this.time += dt; this.played += dt;
    this.fade = damp(this.fade, this.fadeTo, this.fadeTo ? 9 : 6, dt); this.shake = Math.max(0, this.shake - 34 * dt);
    if (this.stop > 0) { this.stop -= dt; return; }
    if (this.dead) { this.dead -= dt; this.stepParts(dt); if (this.dead <= 0) { this.dead = 0; this.ui.boss?.(null); this.sound.mood?.(null); this.respawn(); } return; }
    if (this.pin) { this.pin -= dt; if (this.pin <= 0) { this.pin = 0; this.fadeTo = 0; p.x = p.sx; p.y = p.sy; p.vx = p.vy = 0; p.slam = false; p.dash = p.slip = 0; this.unstickIf(p); } this.stepWisp(dt); return; }
    this.runScript(dt); if (this.overture) this.stepOverture(dt);
    const r = this.room, locked = !!this.script; r.tickMovers(this.time); if (r.echo > 0) r.echo -= dt;
    this.stepWisp(dt); this.shineRoom(dt);
    if (i.pick != null && !locked) { const f = typeof i.pick === "number" ? this.owned[i.pick] : i.pick; if (f && this.owned.includes(f)) setForm(this, p, p.form === f ? "ink" : f); } i.pick = null;
    if (i.knotP) { i.knotP = false; if (!locked && !this.gift) this.ui.knots?.(this.loose); }
    if (i.cycle && !locked) { const n = this.owned.length, at = Math.max(0, this.owned.indexOf(p.form)); if (n > 1) setForm(this, p, this.owned[(at + i.cycle + n) % n]); } i.cycle = 0;
    if (!locked && !(this.curtain > 0.6)) this.stepProps(dt); else { p.belt = null; this.ui.hint?.(""); for (const q of r.props) { q.t += dt; if (q.rise) q.rise += dt; if (q.type === "gate") q.k = clamp((q.k ?? 0) + (q.open ? 2.2 : -5) * dt, 0, 1); } }
    if (this.script && !locked) return; // a scene has just begun
    const held = locked && !this.free;
    stepPlayer(this, p, held ? QUIET : i, dt);
    if (p.x !== p.x) throw new Error("player position lost");
    this.leave(); if (this.room !== r) return;
    if (this.loose && this.looseRoom !== r.id && p.ground && !held) this.letGo();
    if (!held && !p.swim && p.dash <= 0 && !this.gift && !this.owned.includes(p.form)) setForm(this, p, "ink"); // never wear what you no longer have
    if (!held) {
      for (const f of this.foes) stepFoe(this, f, dt);
      if (this.boss) this.boss.step(dt);
      this.stepShots(dt); this.stepHits(dt);
    }
    this.foes = this.foes.filter((f) => !f.gone); this.stepParts(dt); this.stepCam(dt);
    if (this.gift && p.hp < p.max) { this.giftT = (this.giftT || 0) + dt; if (this.giftT > 9 && this.boss) { this.giftT = 0; this.heal(1); this.sfx("rest"); this.burst("spark", p.x, p.y - 40, 8); } }
  }
  stepHits(dt) {
    for (const h of this.hits) {
      h.ttl -= dt; if (h.follow) { h.x = h.follow.x + h.ox; h.y = h.follow.y - h.follow.h / 2 + h.oy; }
      const touch = (f) => { const w = f.w / 2, cx = clamp(h.x, f.x - w, f.x + w), cy = clamp(h.y, f.y - f.h, f.y); return dist(h.x, h.y, cx, cy) < h.r; };
      for (const f of this.foes) if (!f.dead && !h.seen.has(f) && touch(f)) { h.seen.add(f); this.hitFoe(f, h); }
      const b = this.boss; if (b?.live && !h.seen.has(b)) for (const z of b.zones()) if (dist(h.x, h.y, z.x, z.y) < h.r + z.r) { h.seen.add(b); b.hit(h, z); break; }
      if (h.kind === "open" || h.kind === "cut" || h.kind === "kick" || h.kind === "ring") for (const s of this.shots) if (!s.mine && !s.solid && dist(h.x, h.y, s.x, s.y) < h.r + s.r) {
        if (h.kind === "open") { s.mine = true; const v = Math.hypot(s.vx, s.vy) * 1.35; const t = this.boss?.live ? this.boss : this.foes.find((f) => !f.dead && dist(f.x, f.y, s.x, s.y) < 520); if (t) { const a = Math.atan2(t.y - (t.h || 0) / 2 - s.y, t.x - s.x); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.g = 0; } else { s.vx = -s.vx * 1.3; s.vy = -s.vy; } s.life = 3; this.sfx("parry"); this.stop = 0.05; } else { s.dead = true; this.burst("blot", s.x, s.y, 5); }
      }
    }
    this.hits = this.hits.filter((h) => h.ttl > 0);
  }
  hitFoe(f, h) {
    const p = this.player; if (h.kind === "dust") { f.sleep = 3; f.vx *= 0.2; if (!h.dmg) return; } const g0 = guard(f, h, p); if (h.kind === "ring") f.stun = Math.max(f.stun, 2);
    if (!g0) { if (!h.dmg) return; this.life?.clang((f.x + p.x) / 2, f.y - f.h * 0.6); this.sfx("parry"); this.bump(3); this.burst("spark", (f.x + p.x) / 2, f.y - f.h * 0.6, 4); if (p.ground) p.vx = -Math.sign(f.x - p.x) * 260; if (h.kind === "stomp" && f.kind !== "tack") p.vy = -480; const k = "tink_" + f.kind; if (!this.flags[k] && KNOT.armour[f.kind]) { this.flags[k] = true; this.ui.whisper?.(KNOT.armour[f.kind]); } return; }
    const dmg = h.dmg * g0 * [2, 1, 0.6][f.size]; f.hp -= dmg; f.flash = 0.14; f.stun = Math.max(f.stun, 0.12); const dir = Math.sign(f.x - p.x) || p.face; if (!f.fixed) { f.vx = dir * h.kb * [1.4, 1, 0.45][f.size]; if (!f.fly) f.vy = Math.min(f.vy, -110); }
    if (h.kind === "stomp" || (h.kind === "lash" && p.actDir === "down")) { p.vy = -600; p.slipAir = p.dashAir = false; p.jumped = false; }
    if (h.kind === "cut") { p.dashAir = false; p.actCd = Math.min(p.actCd, 0.12); }
    this.stop = Math.max(this.stop, dmg ? 0.045 : 0.02); this.life?.hit(f.x - dir * f.w * 0.3, f.y - f.h / 2, dmg, dir); this.bump(2 + dmg); this.sfx(dmg ? "hit" : "tap"); this.burst("scrapink", f.x, f.y - f.h / 2, 4 + dmg * 2);
    if (f.hp <= 0 && !f.dead) { f.dead = true; f.gone = true; this.life?.gone(f); this.sfx("unpin"); this.burst("scrapink", f.x, f.y - f.h / 2, 16); this.mote(f.x, f.y - f.h / 2, 2 + (f.value || 0)); }
  }
  shoot(o) { this.shots.push({ r: 9, g: 0, life: 5, dmg: 1, kind: "blob", a: 0, ...o }); }
  stepShots(dt) {
    const p = this.player, r = this.room;
    for (const s of this.shots) {
      s.life -= dt; if (s.wait > 0) { s.wait -= dt; continue; } s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += dt * 8; if (s.step) s.step(s, dt);
      if (!s.ghost) { const t = r.tile(Math.floor(s.x / T), Math.floor(s.y / T)); if (t === SOLID || t === GATE || t === PAPER || t === CRUMB || t === PLUG) { s.dead = true; this.burst("blot", s.x, s.y, 5); } }
      if (s.mine) { for (const f of this.foes) if (!f.dead && Math.abs(f.x - s.x) < f.w / 2 + s.r && s.y > f.y - f.h - s.r && s.y < f.y + s.r) { this.hitFoe(f, { dmg: 3, kb: 300, kind: "shot" }); s.dead = true; break; } const b = this.boss; if (!s.dead && b?.live) for (const z of b.zones()) if (dist(s.x, s.y, z.x, z.y) < s.r + z.r) { b.hit({ dmg: 3, kb: 0, kind: "shot" }, z); s.dead = true; break; } }
      else if (Math.abs(p.x - s.x) < p.w / 2 + s.r * 0.7 && s.y > p.y - p.h - s.r * 0.6 && s.y < p.y + s.r * 0.6) { if (p.glide && s.vy > 60 && s.y < p.y - p.h * 0.6) { s.vy = -Math.abs(s.vy) * 0.7; s.mine = true; this.sfx("parry"); } else if (this.hurt(s.dmg, s.x) && !s.pierce) s.dead = true; }
    }
    this.shots = this.shots.filter((s) => !s.dead && s.life > 0);
  }
  stepParts(dt) {
    const w = this.wisp;
    for (const q of this.parts) {
      q.t += dt; if (q.kind === "ring") continue;
      if (q.kind === "mote") { const d = dist(q.x, q.y, w.x, w.y); if (q.t > 0.4) { q.vx = damp(q.vx, ((w.x - q.x) / d) * 620, 5, dt); q.vy = damp(q.vy, ((w.y - q.y) / d) * 620, 5, dt); if (d < 24) { q.t = 99; this.motes++; this.sfx("mote"); if (this.motes >= 9) { this.motes = 0; if (this.player.hp < this.player.max && !this.dead) { this.heal(1); this.sfx("rest"); this.burst("spark", w.x, w.y, 8); } } } } else q.vy += 500 * dt; }
      else if (q.kind === "steam" || q.kind === "smoke") { q.vy -= 160 * dt; q.vx *= 1 - 2 * dt; }
      else if (q.kind === "pollen" || q.kind === "spark") { q.vx *= 1 - 2.5 * dt; q.vy = q.vy * (1 - 2.5 * dt) + 26 * dt; }
      else if (q.kind === "scrap" || q.kind === "scrapink") { q.vy += 520 * dt; q.vx *= 1 - 1.6 * dt; q.a += dt * 5; if (q.vy > 120) q.vy = 120; }
      else q.vy += 700 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    this.parts = this.parts.filter((q) => q.t < q.life);
  }
  camGoal() {
    const v = this.view, r = this.room, p = this.player, vw = v.w / v.zoom, vh = v.h / v.zoom - (v.lift || 0), W = r.w * T, H = r.h * T; // lift: thumbs cover the bottom of a phone
    const f = r.def.frame; if (f && p.y < f.floor * T) { const w = f.w * T, h = f.h * T, x = w > vw ? clamp(p.x + p.face * 26 - vw / 2, f.x * T, f.x * T + w - vw) : f.x * T + (w - vw) / 2; return { x, y: h > vh ? clamp(p.y - 40 - vh * 0.54, f.y * T, f.y * T + h - vh) : f.y * T + (h - vh) }; } // a room that is one picture
    const look = clamp((this.wisp.x - p.x) * 0.1, -50, 50) + p.face * 26, ly = p.swim ? 0 : clamp(p.vy * 0.09, -20, 90);
    let x = p.x + look - vw / 2, y = p.y - 40 + ly - vh * 0.54;
    x = W > vw ? clamp(x, 0, W - vw) : (W - vw) / 2; y = H > vh ? clamp(y, 0, H - vh) : (H - vh) / 2; return { x, y };
  }
  stepCam(dt) { const g = this.camGoal(); this.cam.x = damp(this.cam.x, g.x, 5, dt); this.cam.y = damp(this.cam.y, g.y, 6.5, dt); }
  snapCam() { Object.assign(this.cam, this.camGoal()); }
  travel(id) { const [room, , x, y] = id.split("."); this.spot = { room, x: +x, y: +y }; this.sfx("borrow"); this.respawn(); this.save(); }
}
export const SPARKS = ROOMS.reduce((n, d) => n + new Room(d).props.filter((q) => q.type === "spark").length, 0);
export function blank() { return { x: 0, y: 0, jump: false, jumpP: false, act: false, actP: false, slipP: false, upP: false, borrowP: false, knotP: false, pick: null, cycle: 0, aim: { x: 0, y: 0, t: 0 }, lean: { x: 0, y: 0 } }; }
const QUIET = Object.freeze(blank());
export { ROOMS, byId };
