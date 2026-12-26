// Can every room be crossed with what the pegs and a few knots allow? And, just as important, does plain Ink fail?
import { Worker, isMainThread, parentPort } from "node:worker_threads"; import { availableParallelism } from "node:os";
import { plan } from "./planner.mjs";
// [room, from, goal, options, note, form at the start]
// tied: remembered shapes. met: owners met so far (hare 1, umbrella 2, bell 3, carp 4, scissors 5, moth 6). ink: true = plain Ink may pass.
export const ROUTES = [
  ["F1", [9, 18], [9, 9.4, 5, 1.6], { land: true }, "teapot up to the cloud"], ["F1", [9, 18], [15, 6.4, 3, 1.6], { land: true }, "spark"], ["F1", [9, 18], [32, 14, 2, 4], { ink: true, flags: { moon: true } }, "out, once the moon is up"],
  ["F1", [17, 18], [19, 19, 3, 2], { tied: ["bell", "carp"], met: 4, flags: { moon: true } }, "KNOT: down through the stage"], ["F1", [20, 21], [27, 19, 4, 2], { tied: ["bell", "carp"], met: 4, flags: { moon: true } }, "KNOT: along the ink"], ["F1", [29, 21], [17, 14, 7, 3], { tied: ["bell", "carp"], met: 4, cut: true, flags: { moon: true } }, "and out again"],
  ["F2", [1, 18], [30, 15, 3, 3], { ink: true }, "sizes"], ["F2", [30, 18], [50, 14, 2, 4], { ink: true, open: "all" }],
  ["F3", [1, 18], [42, 14, 2, 4], { ink: true }, "first fights"], ["F3", [25, 20.9], [38, 14, 4, 4], { met: 5 }, "up through the paper"], ["F3", [24, 18], [30, 8, 5, 4], { tied: ["hare"] }, "spark"],
  ["T1", [20, 22], [0, 0, 2, 3], {}, "to the orchard"], ["T1", [46, 22], [46, 0, 6, 1], { tied: ["hare"], met: 1 }, "to the roofs"], ["T1", [31, 22], [30, 24, 4, 2], { tied: ["bell"], met: 3 }, "down to the ink"],
  ["O1", [43, 25], [11, 22, 7, 3], { land: true }, "roll over the pins"], ["O1", [14, 25], [0, 13, 2, 3], {}, "up and out"], ["O1", [12, 25], [30, 22, 12, 3], { land: true }, "back again"], ["O1", [40, 25], [35, 7, 4, 3], { tied: ["hare"] }, "spark"],
  ["O2", [24, 36], [0, 15, 2, 4], {}, "up the hollow tree"], ["O2", [4, 19], [24, 2, 2, 4], { met: 1 }, "hare way up"], ["O3", [46, 19], [6, 15, 4, 4], { open: "all", ink: true }],
  ["O4", [3, 14], [38, 2, 4, 3], { tied: ["hare"], met: 1, land: true }, "KNOT over the boughs"], ["O4", [38, 5], [44, 22, 2, 3], { ink: true }, "and down"],
  ["T2", [49, 34], [62, 17, 2, 3], { met: 1 }, "to rainmarket"], ["T2", [49, 34], [0, 8, 2, 3], { met: 1 }, "to the orchard side"], ["T2", [49, 34], [20, 0, 5, 1], { met: 1, open: "all" }, "to the lamp door"],
  ["R1", [1, 20], [46, 17, 2, 3], { tied: ["hare"], met: 1 }], ["R1", [46, 20], [0, 17, 2, 3], { tied: ["hare"], met: 1 }, "back"], ["R1", [26, 20], [25, 5, 3, 3], { tied: ["hare"], met: 1 }, "spark"],
  ["R2", [1, 20], [20, 0, 6, 1], { met: 2 }, "up the draft"], ["R2", [4, 20], [6, 27, 5, 3], { met: 2, open: "all", ink: true }, "down the drain"], ["R3", [22, 45], [0, 16, 2, 4], { met: 2 }, "chimney"], ["R3", [22, 45], [26, 3, 3, 3], { met: 2 }, "spark"],
  ["R4", [46, 20], [6, 16, 4, 4], { open: "all", ink: true }], ["R4", [20, 20], [4, 0, 5, 1], { tied: ["scissors"], met: 5, open: "all" }, "out through the roof"],
  ["B1", [8, 5], [26, 13, 3, 3], { met: 2, land: true }, "float one way"], ["B1", [26, 16], [3, 29, 3, 3], { tied: ["umbrella"], met: 2, land: true }, "float the other"], ["B1", [4, 32], [0, 42, 2, 4], { ink: true }],
  ["B2", [46, 20], [33, 11, 5, 3], { met: 2, land: true }, "up the tower"], ["B2", [35, 14], [4, 22, 5, 2], { tied: ["umbrella"], met: 2 }, "the long way across"], ["B2", [35, 14], [14, 5, 4, 3], { tied: ["umbrella"], met: 2 }, "spark"],
  ["B3", [6, 4], [36, 17, 6, 4], { tied: ["umbrella"], met: 2, land: true }, "over the pit"], ["B3", [46, 21], [78, 17, 2, 4], { met: 3, open: "all", ink: true }],
  ["B4", [1, 85], [17, 61, 6, 4], { met: 3 }], ["B4", [19, 65], [3, 56, 9, 3], { tied: ["hare"], met: 3, land: true }], ["B4", [6, 59], [3, 38, 8, 3], { met: 3, land: true }], ["B4", [8, 41], [14, 23, 9, 3], { met: 3, echo: 1, land: true, ink: true }, "rung steps"], ["B4", [18, 26], [0, 1, 2, 3], { met: 3 }],
  ["I1", [31, 20], [18, 13, 3, 3.1], { met: 3, echo: 1, land: true }, "ring, then through the gloom"], ["I1", [19, 16], [14, 7, 4, 3.1], { tied: ["hare"], met: 3, echo: 1, land: true }, "and over the wall"], ["I1", [15, 10], [3, 21, 6, 3.1], { ink: true }, "down the far side"], ["I1", [12, 24], [10, 26, 4, 2], { met: 3, open: "all", ink: true }], ["I2", [11, 8], [26, 4, 3, 3], { met: 3 }, "up the draught"], ["I2", [27, 7], [38, 19, 4, 4], { ink: true }, "and down to Sable"],
  ["I2", [40, 23], [0, 17, 3, 11], { met: 4 }], ["I3", [57, 27], [36, 14, 8, 7], { tied: ["carp"] }, "swim", "carp"], ["I3", [40, 18], [24, 11, 9, 7], { tied: ["carp"] }, "swim", "carp"], ["I3", [28, 15], [14, 24, 13, 9], { tied: ["carp"] }, "swim", "carp"], ["I3", [22, 26], [0, 22, 3, 12], { tied: ["carp"] }, "swim", "carp"], ["I3", [28, 17], [21, 3, 4, 2], { tied: ["carp"] }, "spark", "carp"],
  ["I4", [45, 14], [40, 0, 4, 2], { met: 4, open: "all" }, "swim", "carp"], ["C1", [42, 27], [0, 22, 2, 4], { met: 4 }, "", "carp"], ["C1", [2, 26], [38, 22, 6, 4], { met: 4 }, "back"],
  ["C2", [34, 26], [19, 22, 5, 4], { met: 4, ink: true }], ["C2", [10, 26], [34, 8, 2, 4], { met: 5 }], ["C2", [33, 12], [3, 4, 4, 3], { tied: ["scissors"], met: 5 }, "spark"], ["C1", [1, 12], [46, 8, 2, 4], { met: 5 }], ["C1", [2, 12], [23, 2, 3, 3], { met: 5 }, "spark"],
  ["C4", [1, 12], [22, 14, 4, 4], { open: "all", ink: true }], ["C4", [24, 18], [40, 0, 4, 1], { met: 5, open: "all" }],
  ["A1", [6, 24], [24, 18, 3, 3], { tied: ["scissors"], met: 5, land: true }], ["A1", [25, 21], [46, 18, 2, 4], { tied: ["scissors", "umbrella"], met: 5 }], ["A2", [1, 30], [22, 10, 4, 4], { met: 5 }], ["A2", [24, 14], [0, 26, 2, 4], { met: 6, ink: true }], ["A1", [46, 22], [0, 6, 2, 4], { tied: ["moth"], met: 6, cut: true }],
  ["A3", [18, 10], [6, 74, 6, 2], { tied: ["moth"], met: 6, ink: true }], ["A3", [3, 62], [13, 59, 5, 5], { tied: ["scissors"], met: 6 }, "KNOT behind the card"], ["A3", [8, 74], [18, 6, 2, 4], { met: 6, limit: 900000 }, "fly back up"],
  ["L1", [18, 58], [29, 37, 9, 3], { tied: ["moth"], met: 6, land: true }], ["L1", [33, 39], [18, 35, 4, 4], { ink: true }], ["L1", [18, 39], [2, 22, 5, 3], { met: 5, open: ["ret1"] }], ["L1", [4, 25], [12, 15, 4, 4], { tied: ["scissors"], met: 5, open: ["ret1"] }], ["L1", [14, 19], [28, 0, 7, 2], { met: 4, open: ["ret1", "ret2"] }],
  ["L2", [31, 58], [16, 54, 4, 4], { met: 4 }, "", "carp"], ["L2", [18, 58], [2, 47, 9, 3], { met: 3, open: ["ret3"], echo: 1 }], ["L2", [4, 46], [2, 36, 6, 3], { echo: 1, ink: true }], ["L2", [5, 39], [12, 35, 4, 4], { ink: true }], ["L2", [14, 39], [22, 15, 4, 4], { met: 2, open: ["ret3", "ret4"] }],
  ["L2", [24, 19], [8, 0, 5, 1], { met: 1, open: ["ret3", "ret4", "ret5"] }], ["L3", [10, 24], [22, 20, 6, 4], { ink: true }],
];
function check(i, mode) {
  const [id, a, b, { ink, echo, ...o } = {}, note = "", form] = ROUTES[i], at = `${id} ${a.join()} -> ${b.slice(0, 2).join()} ${note}`, out = [], t = Date.now();
  const go = (x) => plan(id, { x: a[0], y: a[1], form: x.pegs === false ? undefined : form, size: 1 }, { x: b[0], y: b[1], w: b[2], h: b[3] }, { limit: 160000, ...o, ...x }), took = (r) => `${r.n} states ${Date.now() - t}ms`;
  if (mode === "way") { const r = go({ echo }); return { bad: !r.ok, text: `${r.ok ? "ok      " : "BLOCKED "} ${at} ${r.ok ? r.time.toFixed(1) + "s as " + [...new Set(r.path.map((s) => s.form + ["-", "", "+"][s.size]))].join(" ") : "closest " + JSON.stringify(r.best)} ${took(r)}`, path: r.path }; }
  // the other half: plain Ink, with every peg empty, must not get through
  if (ink || form === "carp") return null; const r = go({ tied: [], met: 0, pegs: false, limit: +process.env.INK || 45000 });
  return { bad: r.ok, text: r.ok ? `TOO EASY ${at} plain Ink does it in ${r.time.toFixed(1)}s` : `safe     ${at} Ink stuck at ${JSON.stringify(r.best)} ${took(r)}` };
}
// node test/routes.mjs [way|ink] [room ...]   shares the work between processors
if (!isMainThread) parentPort.on("message", ([i, mode]) => parentPort.postMessage([i, check(i, mode)]));
else if (process.argv[1].endsWith("routes.mjs")) {
  const args = process.argv.slice(2), modes = ["way", "ink"].includes(args[0]) ? [args.shift()] : ["way", "ink"], jobs = modes.flatMap((m) => ROUTES.map((r, i) => [i, m]).filter(([i]) => !args.length || args.includes(ROUTES[i][0]))); let fail = 0, n = 0;
  process.on("exit", () => { console.log(fail ? `${fail} of ${n} checks failed` : `all ${n} route checks pass`); if (fail) process.exitCode = 1; });
  const W = Array.from({ length: Math.min(4, availableParallelism()) }, () => new Worker(new URL(import.meta.url)));
  const next = (w) => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate(); };
  for (const w of W) { w.on("message", ([, r]) => { if (r) { n++; if (r.bad) fail++; if (r.bad || process.env.V) console.log(r.text); if (process.env.PATH_OUT && r.path) console.log(r.path.map((s) => `${s.a}@${s.x},${s.y}:${s.form}${s.size}`).join("\n")); } next(w); }); next(w); }
}
