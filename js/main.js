// Wires the browser to the game: keys, mouse, touch, pads, menus, map.
import { Game, SPARKS, SAVE, ROOMS, byId, MAXKNOTS } from "./game.js";
import { Renderer } from "./render.js";
import { drawHud } from "./hud.js";
import { Sound } from "./audio.js";
import { SCENES, OWNERS } from "./story.js";
import { FORM, knot } from "./draw.js";
import { ORDER, FORMS } from "./player.js";
import { Room } from "./room.js";
import { PAL } from "./scenery.js";
import { T, clamp, mix } from "./util.js";
import { SOLID } from "./tiles.js";
{
const $ = (s) => document.querySelector(s), stage = $("#stage"), cv = $("#game"), R = new Renderer(cv), snd = new Sound();
let device = matchMedia("(hover: none) and (pointer: coarse)").matches ? "touch" : "keys", letters = { KeyW: "W", KeyA: "A", KeyS: "S", KeyD: "D", KeyQ: "Q", KeyE: "E", KeyF: "F", KeyR: "R", KeyT: "T" };
if (/^fr(-FR|-BE)?$/i.test(navigator.language)) Object.assign(letters, { KeyW: "Z", KeyA: "Q", KeyQ: "A" });
navigator.keyboard?.getLayoutMap?.().then((m) => { for (const k in letters) if (m.get(k)) letters[k] = m.get(k).toUpperCase(); keysHelp(); }).catch(() => {});
const L = (k) => letters[k];
const words = () => device === "touch" ? { move: "Left stick", jump: "Jump", act: "Act", slip: "Slip", up: "Push up", knot: "Tap Knots", borrow: "tap it", aim: "Drag anywhere to guide it" }
  : device === "pad" ? { move: "Left stick", jump: "A", act: "X", slip: "B", up: "Up", knot: "LT", borrow: "press Y", aim: "Right stick guides it" }
  : { move: `${L("KeyA")} and ${L("KeyD")}, or the arrows,`, jump: "Space", act: "click", slip: "Shift", up: `${L("KeyW")}`, knot: `Press ${L("KeyT")}`, borrow: "click", aim: "Move the mouse to guide it" };
const fill = (s) => { const w = words(); let o = s.replace(/\{(\w+)\}/g, (_, k) => w[k] ?? k); return o.replace(/(^|[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase()); };
const timers = {}; const flash = (el, ms) => { el.classList.add("on"); clearTimeout(timers[el.id]); if (ms) timers[el.id] = setTimeout(() => el.classList.remove("on"), ms); };
let talk = null, lastHint = "";
const ui = {
  say(who, text) { $("#say b").textContent = who; $("#say b").hidden = !who; $("#say p").textContent = fill(text); $("#say").classList.add("on"); $("#whisper").classList.remove("on"); talk = { t: performance.now(), auto: 3200 + text.length * 72, next: false }; snd.play("whisper"); },
  done() { return !talk || talk.next || performance.now() - talk.t > talk.auto; },
  hush() { talk = null; $("#say").classList.remove("on"); $("#stand").classList.remove("on"); },
  whisper(t) { $("#whisper").textContent = fill(t); $("#whisper").classList.toggle("high", !!g.room?.def.frame); flash($("#whisper"), 2300 + t.length * 46); },
  caption(t) { if (t) $("#caption").textContent = t; $("#caption").classList.toggle("on", !!t); },
  toast(t) { $("#toast").textContent = fill(t); flash($("#toast"), 2600 + t.length * 34); },
  owe(t) { ui.toast(t); },
  hint(t) { if (t === lastHint) return; lastHint = t; if (t) $("#hint").textContent = fill(t); $("#hint").classList.toggle("on", !!t); },
  learn(name, text, n) { $("#learn b").textContent = name[0].toUpperCase() + name.slice(1); $("#learn span").textContent = fill(text) + (n && device === "keys" ? ` Press ${n + 1} to wear it.` : ""); flash($("#learn"), 6200); },
  region(a, b) { const e = $("#place"); e.className = ""; e.children[0].textContent = a; e.children[1].textContent = a === b ? "" : b; setTimeout(() => flash(e, 3000), 350); },
  place(b) { const e = $("#place"); if (e.classList.contains("on") && !e.classList.contains("small")) return; e.className = "small"; e.children[1].textContent = b; setTimeout(() => flash(e, 1500), 200); },
  boss(name, v) { if (!name) R.bossBar = null; else if (R.bossBar?.name === name) R.bossBar.v = v; else R.bossBar = { name, v }; },
  stand(t) { $("#say").classList.remove("on"); $("#stand").textContent = t; flash($("#stand"), 4300); },
  travel() { openMap(true); }, knots(f) { openKnots(f); }, ending() { ending(); }, form() {}, forms() {}, saved() { $("#bKnots").hidden = !g.knots.size || g.gift; },
};
const g = new Game(ui, snd); try { g.store = window.localStorage; } catch {}
const prefs = (() => { try { return JSON.parse(g.store?.getItem("flame.prefs") || "{}"); } catch { return {}; } })(); const keep = () => { try { g.store?.setItem("flame.prefs", JSON.stringify(prefs)); } catch {} };

// ── size ──
function fit() { const d = R.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); g.view.w = d.W; g.view.h = d.H; g.view.zoom = innerWidth < innerHeight ? 0.95 : 1.2; g.view.touch = device === "touch"; g.view.keep = device === "pad" ? "LT" : L("KeyT"); $("#bKnots").hidden = !g.knots.size || g.gift; g.view.lift = !g.view.touch ? 0 : innerWidth < innerHeight ? 210 : 46; $("#tnote").textContent = g.view.touch ? "Best on a computer with a mouse, but it plays here too." : "Best with headphones, a mouse and the lights off."; if (g.room) g.snapCam(); stage.classList.toggle("touch", device === "touch"); $("#touch").hidden = !(device === "touch" && g.mode === "play"); }
addEventListener("resize", fit);
const setDevice = (d) => { if (device === d) return; device = d; fit(); keysHelp(); };

// ── keys ──
const held = new Set(), i = g.inp; const axis = () => { i.x = (held.has("KeyD") || held.has("ArrowRight") ? 1 : 0) - (held.has("KeyA") || held.has("ArrowLeft") ? 1 : 0); i.y = (held.has("KeyS") || held.has("ArrowDown") ? 1 : 0) - (held.has("KeyW") || held.has("ArrowUp") ? 1 : 0); };
const advance = () => { if (talk) { if (performance.now() - talk.t > 180) talk.next = true; return true; } return false; };
const presets = [[-58, -104], [-20, -34], [-330, -70]]; let preset = 0;
addEventListener("keydown", (e) => {
  if (e.target.matches?.("input")) { if (e.code !== "Escape") return; } snd.start(); const k = e.key?.toLowerCase() === "m" ? "KeyM" : e.code; if (letters[k] && /^[a-z]$/i.test(e.key) && letters[k] !== e.key.toUpperCase()) { letters[k] = e.key.toUpperCase(); keysHelp(); } if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k) && g.mode === "play") e.preventDefault(); if (e.repeat) return; setDevice("keys");
  if (g.mode === "knots") { if (k === "Escape" || k === "KeyT") { e.preventDefault(); closeKnots(); } else if (/^Arrow/.test(k)) { e.preventDefault(); stepFocus(/Right|Down/.test(k) ? 1 : -1); } else if (/^(Digit|Numpad)[1-5]$/.test(k)) $("#klist").querySelectorAll("button")[+k.slice(-1) - 1]?.click(); return; }
  if (k === "Escape" || k === "KeyP") { if (g.mode === "map") closeMap(); else if (g.mode === "pause") resume(); else if (g.mode === "play") pause(); return; } if (g.mode === "map" && (k === "KeyM" || k === "Tab")) { e.preventDefault(); closeMap(); return; } if (g.mode !== "play") return;
  held.add(k); axis(); if (["Space", "Enter", "KeyE", "KeyF", "KeyJ"].includes(k) && advance()) return;
  if (k === "Space" || k === "KeyK") { i.jump = i.jumpP = true; } else if (k === "KeyF" || k === "KeyJ") i.actP = true; else if (k === "ShiftLeft" || k === "ShiftRight" || k === "KeyL") i.slipP = true; else if (k === "KeyW" || k === "ArrowUp") i.upP = true; else if (k === "KeyE" || k === "Enter") { if (g.near) i.borrowP = true; else i.cycle = 1; } else if (k === "KeyQ") i.cycle = -1; else if (k === "KeyT") { if (g.knots.size) i.knotP = true; } else if (k === "KeyR") { preset = (preset + 1) % 3; const [x, y] = presets[preset]; g.wisp.ox = x * (g.player.face || 1); g.wisp.oy = y; i.aim.t = 0; } else if (k === "KeyM" || k === "Tab") openMap(); else if (/^(Digit|Numpad)[1-7]$/.test(k)) i.pick = +k.slice(-1) - 1;
});
addEventListener("keyup", (e) => { held.delete(e.code); axis(); if (e.code === "Space" || e.code === "KeyK") i.jump = held.has("Space") || held.has("KeyK"); });
const letGo = () => { held.clear(); axis(); i.jump = false; }; addEventListener("blur", letGo);

// ── mouse and touch ──
const at = (e) => { const b = cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * g.view.w, ((e.clientY - b.top) / b.height) * g.view.h]; };
let finger = null;
addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") setDevice("touch"); }, true);
cv.addEventListener("pointermove", (e) => { if (e.pointerType === "touch" && finger !== e.pointerId) return; if (e.pointerType !== "touch" && !e.movementX && !e.movementY) return; if (e.pointerType === "mouse") setDevice("keys"); [i.aim.x, i.aim.y] = at(e); i.aim.t = e.pointerType === "touch" ? 0.3 : 0.22; });
cv.addEventListener("pointerdown", (e) => { snd.start(); cv.focus({ preventScroll: true }); if (g.mode !== "play") return; if (advance()) return; if (e.pointerType === "touch") { setDevice("touch"); finger = e.pointerId; [i.aim.x, i.aim.y] = at(e); i.aim.t = 0.3; if (g.near) i.borrowP = true; else tapT = performance.now(); if (g.overture) i.actP = true; return; } if (e.button === 2) { i.slipP = true; return; } i.actP = i.borrowP = true; });
let tapT = 0; addEventListener("pointerup", (e) => { if (e.pointerId === finger) { finger = null; if (performance.now() - tapT < 260 && g.near) i.borrowP = true; } });
cv.addEventListener("contextmenu", (e) => e.preventDefault()); cv.addEventListener("wheel", (e) => { if (g.mode === "play" && Math.abs(e.deltaY) > 4 && performance.now() - wheelT > 130) { wheelT = performance.now(); i.cycle = Math.sign(e.deltaY); } }, { passive: true }); let wheelT = 0;
$("#say").addEventListener("pointerdown", (e) => { e.preventDefault(); advance(); });
{ const st = $("#stick"), nub = st.firstElementChild; let id = null; const mv = (e) => { const b = st.getBoundingClientRect(), dx = (e.clientX - b.left - b.width / 2) / (b.width / 2), dy = (e.clientY - b.top - b.height / 2) / (b.height / 2), m = Math.max(1, Math.hypot(dx, dy)); const x = dx / m, y = dy / m; nub.style.transform = `translate(${x * 40}px, ${y * 40}px)`; i.x = Math.abs(x) > 0.28 ? (g.player.swim ? x : Math.sign(x)) : 0; const py = i.y; i.y = Math.abs(y) > 0.5 ? (g.player.swim ? y : Math.sign(y)) : 0; if (i.y < 0 && !(py < 0)) i.upP = true; };
  st.addEventListener("pointerdown", (e) => { snd.start(); setDevice("touch"); id = e.pointerId; st.setPointerCapture(id); mv(e); }); st.addEventListener("pointermove", (e) => { if (e.pointerId === id) mv(e); }); const up = (e) => { if (e.pointerId === id) { id = null; i.x = i.y = 0; nub.style.transform = ""; } }; st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
  const pad = (s, dn, upf) => { const b = $(s); b.addEventListener("pointerdown", (e) => { e.preventDefault(); snd.start(); b.setPointerCapture(e.pointerId); if (!advance()) dn(); }); for (const n of ["pointerup", "pointercancel"]) b.addEventListener(n, () => upf?.()); }; pad("#kJump", () => { i.jump = i.jumpP = true; }, () => { i.jump = false; }); pad("#kAct", () => { if (g.near) i.borrowP = true; else i.actP = true; }); pad("#kSlip", () => { i.slipP = true; }); pad("#kForm", () => { i.cycle = 1; }); }
let padWas = {}; function pads() { let p; try { p = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch { return; } if (!p) return; const b = (n) => !!p.buttons[n]?.pressed, was = padWas, now = {}, hit = (n) => (now[n] = b(n)) && !was[n]; const dz = (v) => (Math.abs(v) > 0.3 ? v : 0); const x = dz(p.axes[0] || 0) || (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = dz(p.axes[1] || 0) || (b(13) ? 1 : 0) - (b(12) ? 1 : 0), any = p.buttons.some((q) => q.pressed) || x || y; if (any) setDevice("pad"); if (device !== "pad") return;
  if (g.mode === "knots") { if (hit(15) || hit(13)) stepFocus(1); if (hit(14) || hit(12)) stepFocus(-1); if (hit(0)) document.activeElement?.click?.(); if (hit(1)) closeKnots(); padWas = now; return; }
  i.x = g.player.swim ? x : Math.sign(x); const oy = i.y; i.y = g.player.swim ? y : Math.abs(y) > 0.55 ? Math.sign(y) : 0; if (i.y < 0 && !(oy < 0)) i.upP = true; i.lean.x = dz(p.axes[2] || 0); i.lean.y = dz(p.axes[3] || 0); if (hit(0)) { if (!advance()) i.jumpP = true; } i.jump = b(0); if (hit(2)) { if (!advance()) i.actP = true; } if (hit(1)) i.slipP = true; if (hit(3)) { if (g.near) i.borrowP = true; else i.cycle = 1; } if (hit(6) && g.knots.size) i.knotP = true; if (hit(4)) i.cycle = -1; if (hit(5)) i.cycle = 1; if (hit(9)) g.mode === "pause" ? resume() : g.mode === "play" && pause(); if (hit(8)) g.mode === "map" ? closeMap() : g.mode === "play" && openMap(); padWas = now; }

// ── menus ──
const show = (id, on) => { $(id).hidden = !on; }; const playing = () => { g.mode = "play"; stage.classList.add("play"); fit(); cv.focus({ preventScroll: true }); };
function pause(help) { letGo(); g.mode = "pause"; stage.classList.remove("play"); show("#touch", false); show("#pause", true); $("#pGo").textContent = help ? "Close" : "Back to the stage"; $("#pMap").hidden = $("#pBack").hidden = !!help; helpOnly = !!help; $("#ph").textContent = help ? "How to play" : "Interval"; keysHelp(); $("#pGo").focus(); } let helpOnly = false;
function resume() { show("#pause", false); if (helpOnly) { helpOnly = false; g.mode = "title"; $("#title").hidden = false; return; } playing(); }
function keysHelp() { const w = words(), k = $("#keys"); if (!k) return; const rows = device === "touch" ? [["Left stick", "Move the Shadow"], ["Drag anywhere", "Guide the Wisp. Left alone, it copies the Shadow's movement"], ["Jump, Act, Slip", "Slip passes through harm"], ["Shape", "Next shape"], ["Knots", "Choose what to remember"]] : device === "pad" ? [["Left stick", "Move the Shadow"], ["Right stick", "Guide the Wisp"], ["A, X, B", "Jump, act, slip"], ["Y, LB, RB", "Borrow, change shape"], ["LT", "Knots: choose what to remember"], ["View, Menu", "Map, pause"]] : [[`${L("KeyA")} ${L("KeyD")} or arrows`, "Move the Shadow"], ["Space", "Jump. Hold down and jump to drop through ledges"], ["Mouse", "Guide the Wisp. Left alone, it copies the Shadow's movement"], [`Click or ${L("KeyF")}`, "Strike, or whatever your shape does. Click a glowing thing to borrow it"], ["Shift or right click", "Slip: a quick dash that passes through harm"], [`1 to 7, wheel, ${L("KeyQ")} ${L("KeyE")}`, "Change shape"], [`${L("KeyT")}`, "Knots: choose which shapes to remember"], [`${L("KeyR")}`, "Send the Wisp close, far or home without the mouse"], [`M or Tab`, "Map and ledger"]]; rows.push(["The one rule", "The nearer the flame, the greater the shadow. It works on monsters too"]); k.replaceChildren(...rows.flatMap(([a, b]) => { const d = document.createElement("dt"), e = document.createElement("dd"); d.textContent = a; e.textContent = b; return [d, e]; })); }
$("#pGo").onclick = resume; $("#pMap").onclick = () => { show("#pause", false); openMap(); }; $("#pBack").onclick = () => { show("#pause", false); g.respawn(); playing(); }; $("#bPause").onclick = () => pause(); $("#bMap").onclick = () => openMap(); $("#mClose").onclick = closeMap;
$("#tHow").onclick = () => { snd.start(); $("#title").hidden = true; pause(true); };
let sure = false; $("#tNew").onclick = () => { snd.start(); if (!$("#tCont").hidden && !sure) { sure = true; $("#tNew").textContent = "Erase and begin again?"; return; } opening(); };
$("#tCont").onclick = () => { snd.start(); const d = g.peek() || hot; $("#title").hidden = true; g.load(d); playing(); };
function opening() { $("#title").hidden = true; g.begin(); g.kind = prefs.kind; playing(); }
async function ending() { stage.classList.remove("play"); show("#touch", false); show("#end", true); const p = $("#endline"); let skip = null; const nap = (ms) => new Promise((r) => { const t = setTimeout(r, ms); skip = () => { clearTimeout(t); r(); }; }); const tap = () => skip?.(); $("#end").addEventListener("pointerdown", tap); p.className = ""; for (const l of [...SCENES.ending, SCENES.last, SCENES.owed]) { p.textContent = l; p.classList.toggle("big", l === SCENES.last); await nap(120); p.classList.add("on"); await nap(2600 + l.length * 56); if (l !== SCENES.owed) { p.classList.remove("on"); await nap(1400); } } $("#end").removeEventListener("pointerdown", tap); $("#end .menu").hidden = false; }
$("#eGo").onclick = () => { show("#end", false); $("#end .menu").hidden = true; g.dawn = 0; g.black = 0; snd.mood(null); g.respawn(); playing(); };
const opt = (id, k, def, fn) => { const e = $(id), box = e.type === "checkbox"; const v = prefs[k] ?? def; if (box) e.checked = v; else e.value = v; fn(v); e.oninput = () => { prefs[k] = box ? e.checked : +e.value; fn(prefs[k]); keep(); }; };
opt("#oMusic", "music", 70, (v) => { snd.music = v / 100; snd.levels(); }); opt("#oSfx", "sfx", 80, (v) => { snd.fx = v / 100; snd.levels(); }); opt("#oShake", "shake", !matchMedia("(prefers-reduced-motion: reduce)").matches, (v) => { g.calm = !v; }); opt("#oKind", "kind", false, (v) => { g.kind = v; });

// ── map ──
const shapes = new Map(); let travelling = false;
function openMap(travel) { letGo(); travelling = !!travel; g.mode = "map"; stage.classList.remove("play"); show("#touch", false); show("#map", true); $("#mh").textContent = travel ? "Travel by candle" : "Tallow, so far"; drawMap(); const u = $("#ledger ul"); const rows = ORDER.slice(1).filter((f) => g.flags["had_" + f] || g.owned.includes(f)).map((f) => { const l = document.createElement("li"), paid = !g.owed.includes(f); l.textContent = OWNERS[f].ledger; if (paid) l.className = "paid"; return l; }); if (!rows.length) { const l = document.createElement("li"); l.textContent = "Nothing borrowed yet."; rows.push(l); } u.replaceChildren(...rows); const m = Math.floor(g.played / 60); const kept = g.tied.map((f) => FORMS[f].name).join(", "); $("#count").textContent = `Knots ${g.knots.size} of ${MAXKNOTS}${kept ? ": " + kept : ""}. Lost sparks ${g.sparks.size} of ${SPARKS}. ${m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"} on stage.`; $("#mClose").focus(); }
// ── knots: what to remember, what to forget ──
function icon(f, col) { const e = document.createElement("canvas"); e.width = e.height = 168; const c = e.getContext("2d"); c.translate(84, f ? 150 : 100); c.scale(2.3, 2.3); c.fillStyle = c.strokeStyle = col; if (!f) knot(c, 0, 0, 1.3, col, false); else { if (f === "carp") c.translate(3, -12); if (f === "moth") c.translate(0, -8); FORM[f](c, { ink: col, hole: null, eye: "transparent", t: 0.3, run: 0, vx: 0, vy: 0, act: 0, ground: f !== "moth", swim: f === "carp", k1: 1, glide: true }); } return e; }
function openKnots(form) {
  const f = form && g.loose === form ? form : null, n = g.knots.size, full = g.tied.length >= n; letGo(); g.mode = "knots"; stage.classList.remove("play"); show("#touch", false); show("#knots", true);
  $("#kh").textContent = f ? `Remember the ${FORMS[f].name}?` : "What you remember"; $("#kp").textContent = f ? (full ? (n === 1 ? "One knot, one shape. To keep it you'll have to forget what's there." : "Every knot is taken. Which one will you forget?") : "There's a knot free.") : `${n === 1 ? "One knot" : n + " knots"}. To change what's in them, borrow another shape first.`;
  const cells = [...g.tied, ...Array(n - g.tied.length).fill(null)].map((t) => { const e = document.createElement(f ? "button" : "div"); if (f) { e.type = "button"; e.onclick = () => { g.remember(t); $("#whisper").classList.remove("on"); closeKnots(); ui.toast(t ? `You remember the ${FORMS[f].name}. You forget the ${FORMS[t].name}.` : `You remember the ${FORMS[f].name}.`); }; } e.append(icon(t, f ? "#fbe6bd" : "#14070c"), f ? (t ? `Forget the ${FORMS[t].name}` : "Use this knot") : t ? FORMS[t].name : "Empty"); return e; });
  $("#klist").replaceChildren(...cells); $("#kNo").textContent = f ? "Only for this room" : "Close"; $("#kNo").focus();
}
function closeKnots() { show("#knots", false); playing(); }
const stepFocus = (d) => { const b = [...$("#klist").querySelectorAll("button"), $("#kNo")], at = b.indexOf(document.activeElement); b[(at + d + b.length) % b.length].focus(); };
$("#kNo").onclick = closeKnots; $("#bKnots").onclick = () => openKnots(g.loose);
function closeMap() { show("#map", false); playing(); }
function drawMap() {
  const c0 = $("#mapcv"), b = c0.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); c0.width = b.width * d; c0.height = b.height * d; const c = c0.getContext("2d"), seen = ROOMS.filter((r) => g.seen.has(r.id)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of seen) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); } const s = Math.min((b.width - 40) / (x1 - x0), (b.height - 30) / (y1 - y0), 9), ox = (b.width - (x1 - x0) * s) / 2 - x0 * s, oy = (b.height - (y1 - y0) * s) / 2 - y0 * s; c.scale(d, d);
  for (const r of seen) { if (!shapes.has(r.id)) { const q = new Room(r), m = document.createElement("canvas"); m.width = r.w; m.height = r.h; const k = m.getContext("2d"), pal = PAL[r.region]; q.t.forEach((t, n) => { if (t !== SOLID) { k.fillStyle = t === 4 ? mix(pal.mid, "#000000", 0.35) : mix(pal.mid, pal.glow, 0.3); k.fillRect(n % r.w, Math.floor(n / r.w), 1, 1); } }); shapes.set(r.id, m); } c.imageSmoothingEnabled = false; c.globalAlpha = r.id === g.room.id ? 1 : 0.62; c.drawImage(shapes.get(r.id), ox + r.x * s, oy + r.y * s, r.w * s, r.h * s); }
  c.globalAlpha = 1; for (const r of seen) for (const q of new Room(r).props) if (q.type === "knot" && !g.knots.has(`${r.id}.knot.${q.x}.${q.y}`)) knot(c, ox + (r.x + q.x + 0.5) * s, oy + (r.y + q.y - 0.4) * s, 0.42, "#ff9a7a", true); else if (q.type === "spark" && !g.sparks.has(`${r.id}.spark.${q.x}.${q.y}`)) { c.fillStyle = "#fff"; c.beginPath(); c.arc(ox + (r.x + q.x + 0.5) * s, oy + (r.y + q.y - 0.5) * s, 2.4, 0, 7); c.fill(); }
  const px = ox + (g.room.x + g.player.x / T) * s, py = oy + (g.room.y + g.player.y / T - 0.8) * s; c.fillStyle = "#14070c"; c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py - 13); c.quadraticCurveTo(px + 9, py, px, py + 6); c.quadraticCurveTo(px - 9, py, px, py - 13); c.fill(); c.stroke();
  $("#pins").replaceChildren(...[...g.candles].map((id) => { const [room, , x, y] = id.split("."), r = byId[room], e = document.createElement("button"); e.type = "button"; e.style.left = ox + (r.x + +x + 0.5) * s + "px"; e.style.top = oy + (r.y + +y - 0.8) * s + "px"; e.ariaLabel = e.title = (travelling ? "Travel to " : "Candle in ") + r.name; e.disabled = !travelling; e.onclick = () => { show("#map", false); g.travel(id); playing(); }; return e; }));
}

// ── the loop ──
let hot = null; const H = window.claude?.hot; H?.snapshot?.(() => (g.seen.size > 1 || g.candles.size ? g.pack() : g.peek() || {})); const wake = (d) => { if (d?.spot) hot = d; const s = g.peek() || hot; if (s?.spot && (s.candles?.length || s.seen?.length > 1)) { $("#tCont").hidden = false; $("#tNew").textContent = "Begin again"; $("#pitch").textContent = s.flags?.end ? "It had one all along." : $("#pitch").textContent; } }; if (H?.ready) H.ready(wake); else wake(H?.data);
const quiet = ui.region, box = g.store; ui.region = () => {}; g.store = null; g.enter("T1", 22 * T, 22 * T - 1); ui.region = quiet; g.store = box; // the title scene must never touch a saved game
 g.mode = "title"; g.fade = 1; snd.cur = "title"; g.script = null; g.flags = {}; g.lastRegion = null; fit(); keysHelp();
const attract = (dt) => { g.time += dt; g.fade = Math.max(0, g.fade - dt); const w = g.wisp, p = g.player, t = g.time, d = 170 + Math.sin(t * 0.55) * 170; w.x = p.x + Math.cos(t * 0.8) * d; w.y = p.y - 70 - Math.abs(Math.sin(t * 0.8)) * d * 0.8; w.trail.push({ x: w.x, y: w.y }); if (w.trail.length > 14) w.trail.shift(); p.x = 46.5 * T; p.y = 22 * T; g.wd = d; const s = d < 90 ? 2 : d > 270 ? 0 : 1; if (p.size !== s) { p.size = s; p.w = [18, 26, 52][s]; p.h = [22, 48, 90][s]; p.swap = 0.18; } p.swap = Math.max(0, p.swap - dt); p.ground = true; p.face = w.x > p.x ? 1 : -1; const v = g.view; g.cam.x = p.x - (v.w / v.zoom) * (v.w > 800 ? 0.72 : 0.5); g.cam.x = clamp(g.cam.x, 0, 64 * T - v.w / v.zoom); g.cam.y = 26 * T - v.h / v.zoom - (v.w > 800 ? 0 : -20); };
let last = performance.now(), slow = 0, frames = 0; function loop(now) { requestAnimationFrame(loop); const dt = Math.min((now - last) / 1000, 0.1); last = now; pads(); if (g.mode === "title") attract(dt); else if (g.mode === "play") { if (g.kind && !g.dead) { g.player.hp = Math.max(g.player.hp, g.player.max); } g.update(dt); } if (g.mode === "end" || g.mode === "intro") return;
  if ((g.mode === "map" || g.mode === "pause" || g.mode === "knots") && !R.dirty) return; R.draw(g, dt); drawHud(R, g, dt); frames++; if (g.mode === "play" && frames > 90 && !document.hidden) { slow = slow * 0.98 + dt * 0.02; if (slow > 0.028 && R.q > 0.55) { R.q -= 0.2; slow = 0; frames = 0; fit(); } } }
requestAnimationFrame(loop); document.addEventListener("visibilitychange", () => { snd.hold(document.hidden); if (document.hidden && g.mode === "play") pause(); }); document.fonts?.load("600 30px 'Grenze Gotisch'");
if (location.hash === "#debug") Object.assign(window, { g, R, snd, T });
}
