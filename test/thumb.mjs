// Draws the picture people see when the link is shared: node test/thumb.mjs   writes docs/thumbnail.jpg
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright"); import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), types = { js: "text/javascript" }, out = process.argv[2] || path.join(root, "docs/thumbnail.jpg");
const page = `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@600&display=block"><style>body{margin:0}</style><canvas width="1200" height="630"></canvas><script type="module">
import { FORM, fire } from "/js/draw.js"; import { PAL, paintSky, buildBackdrop, moveBackdrop } from "/js/scenery.js"; import { mix, rgba } from "/js/util.js";
const c = document.querySelector("canvas").getContext("2d"), W = 1200, H = 630, floor = 548, F = { x: 1068, y: 418 }, pal = { ...PAL.square, sun: [F.x / W, (F.y - 30) / H, 0.62] };
await document.fonts.load("600 150px 'Grenze Gotisch'");
paintSky(c, pal, W, H, 0);
c.save(); c.translate(0, 40); c.globalAlpha = 0.34; for (const b of buildBackdrop({ region: "square", w: 40, h: 20 }, W, H, 7).slice(0, 2)) { c.drawImage(b.cv, -20, -b.h + H - 40, b.w, b.h); } c.restore();
const light = (r, a, col) => { const g = c.createRadialGradient(F.x, F.y - 40, 0, F.x, F.y - 40, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
light(760, 0.55, "#ffcf9a"); light(330, 0.75, "#fff0cc");
// what the light makes of it
const o = { t: 0.4, run: 0, vx: 0, vy: 0, act: 0, ground: true, still: 0, look: { x: 0, y: 0 } }, cast = mix(pal.ink, "#5a2458", 0.62);
const sheet = document.createElement("canvas"); sheet.width = W; sheet.height = H; const s = sheet.getContext("2d"); s.translate(650, 606); s.scale(9.3, 9.3); s.fillStyle = s.strokeStyle = cast; FORM.hare(s, { ...o, ink: cast }); // in one piece, so its joints don't show through
for (const [blur, a] of [[18, 0.45], [2.5, 0.8]]) { c.save(); c.filter = "blur(" + blur + "px)"; c.globalAlpha = a; c.drawImage(sheet, 0, 0); c.restore(); }
// the dark on the far side, where the title goes
const v = c.createLinearGradient(0, 0, 620, 0); v.addColorStop(0, rgba("#150b28", 0.86)); v.addColorStop(1, rgba("#150b28", 0)); c.fillStyle = v; c.fillRect(0, 0, W, H);
// the stage
c.fillStyle = pal.ink; c.beginPath(); c.moveTo(0, H); c.lineTo(0, floor); for (let x = 0; x <= W; x += 20) c.lineTo(x, floor + Math.sin(x * 0.021) * 2.2 + Math.sin(x * 0.057) * 1.4); c.lineTo(W, H); c.fill();
const rim = c.createLinearGradient(500, 0, W, 0); rim.addColorStop(0, rgba("#ffcf8f", 0)); rim.addColorStop(0.78, rgba("#ffcf8f", 0.95)); rim.addColorStop(1, rgba("#ffcf8f", 0.4)); c.strokeStyle = rim; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= W; x += 20) c.lineTo(x, floor + 1.5 + Math.sin(x * 0.021) * 2.2 + Math.sin(x * 0.057) * 1.4); c.stroke();
// who is really standing there
c.save(); c.translate(905, floor + 4); c.scale(3.1, 3.1); c.fillStyle = c.strokeStyle = pal.ink; FORM.ink(c, { ...o, ink: pal.ink, hole: pal.glow, eye: "#fffdf2", look: { x: 1, y: -0.4 } }); c.restore();
light(150, 0.95, "#fff4d6"); fire(c, F.x, F.y, 150, 0.2, 1, undefined, { seed: 0.4, bend: 0 });
c.fillStyle = "#3a1408"; for (const x of [-10, 12]) { c.beginPath(); c.ellipse(F.x + x - 1, F.y - 34, 5, 8.5, 0, 0, 7); c.fill(); }
c.font = "600 152px 'Grenze Gotisch'"; c.fillStyle = "#fbe6bd"; c.shadowColor = "#14070caa"; c.shadowBlur = 34; c.shadowOffsetY = 4; [["A Flame", 52, 168], ["Has No", 142, 290], ["Shadow", 82, 412]].forEach(([s, x, y]) => c.fillText(s, x, y));
document.title = document.fonts.check("600 150px 'Grenze Gotisch'") && [...document.fonts].some((f) => f.status === "loaded") ? "drawn" : "no font";
</script>`;
const srv = http.createServer((q, r) => { if (q.url === "/") { r.writeHead(200, { "content-type": "text/html" }); return r.end(page); } fs.readFile(path.join(root, q.url), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": types[q.url.split(".").pop()] || "application/octet-stream" }); r.end(d); }); }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } }); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => document.title, null, { timeout: 15000 }); const how = await p.title(); if (how !== "drawn") throw Error(how); await p.screenshot({ path: out, type: "jpeg", quality: 88 }); console.log(out, (fs.statSync(out).size / 1024 | 0) + " KB"); await b.close(); srv.close();
