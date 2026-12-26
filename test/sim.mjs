// Runs the whole game without a screen: enters every room, fights every boss with a simple bot, plays the borrowing and the ending.
import { Game, ROOMS, SPARKS } from "../js/game.js";
import { T, dist } from "../js/util.js";
import { ORDER, FORMS, setForm } from "../js/player.js";
const ui = () => new Proxy({ log: [] }, { get: (o, k) => (k === "log" ? o.log : k === "done" ? () => true : (...a) => { o.log.push([k, ...a]); }) });
const mk = () => { const g = new Game(ui(), new Proxy({}, { get: () => () => {} })); g.begin(); delete g.flags.nowisp; g.wisp.hide = false; g.flags.sq = g.flags.loft = g.flags.lamp = true; return g; };
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + m); };
const run = (g, s, f) => { for (let t = 0; t < s; t += 1 / 60) { f?.(g, t); g.update(1 / 60); if (f?.stop?.(g)) return t; } return s; };

// every room stands up for a few seconds with random input
{ let n = 0; for (const d of ROOMS) { const g = mk(); g.owned = [...ORDER]; const open = g.enter && d; const probe = (() => { for (let y = 2; y < d.h; y++) for (let x = 2; x < d.w; x++) { g.enter(d.id, (x + 0.5) * T, y * T - 0.01); if (g.room.tile(x, y) === 1 && g.room.tile(x, y - 1) === 0 && g.room.tile(x, y - 2) === 0) return true; } })(); g.boss = null; g.flags["boss_" + d.id] = true; g.safe = true; g.player.max = g.player.hp = 99;
  try { run(g, 8, (g, t) => { const i = g.inp; i.x = Math.sin(t * 2.1) > 0 ? 1 : -1; i.jump = Math.sin(t * 5) > 0; i.jumpP = Math.random() < 0.06; i.actP = Math.random() < 0.05; i.slipP = Math.random() < 0.03; i.y = Math.random() < 0.05 ? 1 : 0; if (Math.random() < 0.02) i.pick = ORDER[Math.floor(Math.random() * 7)]; if (Math.random() < 0.02) { g.wisp.ox = (Math.random() - 0.5) * 900; g.wisp.oy = (Math.random() - 0.5) * 500; } }); n++; } catch (e) { ok(false, d.id + " crashed: " + e.stack.split("\n").slice(0, 3).join(" ")); } } ok(n === ROOMS.length, n + " rooms survive random play; sparks in the world: " + SPARKS); }

// a plain bot: stays close, jumps when something is coming, lashes. Uses the shapes it would own by then.
const bot = (forms, near) => (g, t) => {
  const p = g.player, b = g.boss, i = g.inp; i.jump = i.jump && p.vy < 0; if (!b) return; const z = b.zones()[0], dx = z.x - p.x, dy = z.y - (p.y - p.h / 2), d = Math.hypot(dx, dy); i.y = 0; i.x = 0;
  const shot = g.shots.find((s) => !s.mine && dist(s.x, s.y, p.x, p.y - 24) < 120), danger = ["lunge", "charge", "whirl", "dive", "chomp", "scissors", "sweep", "aimS"].includes(b.st) && d < 230;
  if (p.form === "carp" && !p.swim) { i.x = p.x < 24 * T ? -1 : 1; i.jumpP = i.jump = true; return; }
  if (p.swim) { const l = d || 1; if (b.st === "charge" || b.st === "lure") { i.x = Math.abs(dy) > Math.abs(dx) ? Math.sign(-dx) || 1 : 0; i.y = i.x ? 0 : p.y / T > 14 ? -1 : 1; } else { i.x = dx / l; i.y = dy / l; if (d < 170) i.actP = true; } return; }
  const pil = b.pil?.find((c) => Math.abs(c.x - p.x) < 60 && c.t < c.d + 0.6); if (pil) { i.x = pil.x > p.x ? -1 : 1; return; }
  if ((shot || danger) && p.slipCd <= 0 && Math.random() < 0.22) { i.slipP = true; i.x = Math.sign(dx) || 1; }
  if ((b.st === "lunge" || b.st === "sweep" || b.st === "aimS" || b.st === "whirl") && p.ground && d < 280) { i.jumpP = i.jump = true; }
  if (b.st === "umbrella") { i.x = -Math.sign(dx); return; }
  if (d > near) i.x = Math.sign(dx); else if (d < near * 0.6) i.x = -Math.sign(dx) * 0.4;
  if (dy < -60 && p.ground && Math.random() < 0.08) i.jumpP = i.jump = true; if (p.jumped) i.jump = true;
  if (d < near + 46) { i.y = dy < -50 ? -1 : 0; if (Math.sign(dx) === p.face || i.y) i.actP = true; }
  if (forms.length > 1 && Math.random() < 0.02 && p.ground) i.pick = forms[Math.floor(Math.random() * forms.length)];
};
const fights = [["O3", 30, ["ink"], 70], ["R4", 38, ["ink", "hare"], 70], ["I4", 40, ["carp"], 0], ["C4", 10, ["ink", "scissors"], 66]];
for (const [id, x, forms, near] of fights) {
  let win = 0, time = 0, lost = 0, N = 12; for (let k = 0; k < N; k++) { const g = mk(); g.rand = Math.random; g.owned = ["ink", ...forms.filter((f) => f !== "ink")]; g.spot = { room: id, x, y: id === "I4" ? 14 : id === "C4" ? 18 : id === "R4" ? 20 : 19 }; g.respawn(); if (id === "I4") { g.player.x = 41 * T; g.player.y = 20 * T; setForm(g, g.player, "carp"); } const f = bot(forms, near); f.stop = (g) => g.flags["boss_" + id] || g.deaths; const t = run(g, 170, f); if (g.flags["boss_" + id]) win++; else if (g.deaths) lost++; time += t; }
  ok(win + lost === N && win > 0, `${id}: careless bot wins ${win}/${N}, dies ${lost}, average fight ${(time / N).toFixed(0)}s`);
}
// borrow each shadow, then give all six back, then the finale
{ const at = { hare: ["O3", 8, 19], umbrella: ["R2", 15, 20], bell: ["B3", 46, 21], carp: ["I2", 40, 23], scissors: ["C2", 10, 26], moth: ["A2", 24, 14] }; const g = mk(); g.flags.boss_O3 = true;
  for (const [f, [r, x, y]] of Object.entries(at)) { g.spot = { room: r, x: x + 1, y }; g.respawn(); run(g, 14, (g) => { g.inp.borrowP = true; g.player.inv = 9; }); ok(g.owned.includes(f) && g.player.form === f, "borrow " + f); }
  g.spot = { room: "T2", x: 20, y: 5 }; g.respawn(); run(g, 1.5, (g) => { g.player.inv = 9; }); ok(g.flags.lampdoor, "six shadows open the Lamp");
  const back = [["L1", 20, 39, "moth"], ["L1", 14, 19, "scissors"], ["L2", 18, 58, "carp"], ["L2", 14, 39, "bell"], ["L2", 24, 19, "umbrella"], ["L3", 4, 24, "hare"]];
  for (const [r, x, y, f] of back) { g.spot = { room: r, x: x + 1, y }; g.respawn(); run(g, 9, (g) => { g.inp.borrowP = true; g.player.inv = 9; }); ok(!g.owned.includes(f), "return " + f); }
  ok(g.owned.join() === "ink", "nothing left but yourself"); const f = bot(["ink"], 66); f.stop = (g) => g.gift; g.spot = { room: "L3", x: 14, y: 24 }; g.respawn(); run(g, 200, Object.assign((g, t) => { g.player.hp = 5; f(g, t); }, { stop: f.stop })); ok(g.gift, "first half of the Snuffer ends in the dark"); { const w = (g) => { g.player.inv = 9; }; w.stop = (g) => g.boss?.live && g.boss.two; run(g, 30, w); } ok(g.owned.length === 7 && g.boss?.live && g.boss.two, "all six are lent freely");
  const f2 = bot(["ink", "scissors", "hare"], 66); let t2 = 0; f2.stop = (g) => g.mode === "end"; t2 = run(g, 260, Object.assign((g, t) => { g.player.hp = Math.max(g.player.hp, 3); f2(g, t); }, { stop: f2.stop })); ok(g.mode === "end" && g.flags.end, "the Lamp is lit, " + t2.toFixed(0) + "s"); }
// the rising dark can be outrun: replay a planned climb
console.log(bad ? bad + " failures" : "all good"); process.exitCode = bad ? 1 : 0;
