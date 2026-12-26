// Checks the map: rooms don't overlap, openings line up, and prints a room when asked.
import { ROOMS, byId, roomAt } from "../js/rooms.js";
import { Room } from "../js/room.js";
import { CHARS, EMPTY, PLAT, INK, PAPER, CRUMB, GATE } from "../js/tiles.js";
let bad = 0;
const rooms = Object.fromEntries(ROOMS.map((d) => [d.id, new Room(d)]));
for (const a of ROOMS) for (const b of ROOMS) if (a.id < b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) { console.log("overlap", a.id, b.id); bad++; }
const open = (t) => [EMPTY, PLAT, INK, PAPER, CRUMB, GATE].includes(t);
for (const d of ROOMS) {
  const r = rooms[d.id], probs = new Map();
  const chk = (x, y, dx, dy) => { if (!open(r.t[y * r.w + x])) return; const gx = d.x + x + dx, gy = d.y + y + dy, n = roomAt(gx, gy); const ok = n && open(rooms[n.id].tile(gx - n.x, gy - n.y)); if (!ok) { const k = (n?.id || "nothing") + (dx ? (dx > 0 ? " right" : " left") : dy > 0 ? " bottom" : " top"); probs.set(k, [...(probs.get(k) || []), `${x},${y}`]); } };
  for (let y = 0; y < d.h; y++) { chk(0, y, -1, 0); chk(d.w - 1, y, 1, 0); }
  for (let x = 0; x < d.w; x++) { chk(x, 0, 0, -1); chk(x, d.h - 1, 0, 1); }
  for (const [k, v] of probs) { if (process.env.V) console.log(d.id, "sealed towards", k, v.join(" ")); if (k.startsWith("nothing")) { console.log(d.id, "opens onto", k); bad++; } }
}
for (const id of process.argv.slice(2)) { const r = rooms[id]; console.log("\n" + id, r.name, r.w + "x" + r.h); let h = "    "; for (let x = 0; x < r.w; x++) h += x % 10 ? " " : (x / 10) % 10; console.log(h);
  const m = new Map(r.props.map((p) => [p.y * r.w - r.w + p.x, p.type[0].toUpperCase()])); r.foes.forEach((f) => m.set(f.y * r.w - r.w + f.x, "!"));
  for (let y = 0; y < r.h; y++) { let s = String(y).padStart(3) + " "; for (let x = 0; x < r.w; x++) s += m.get(y * r.w + x) || CHARS[r.t[y * r.w + x]]; console.log(s); } }
console.log(bad ? bad + " map problems" : "map ok: " + ROOMS.length + " rooms"); process.exitCode = bad ? 1 : 0;
