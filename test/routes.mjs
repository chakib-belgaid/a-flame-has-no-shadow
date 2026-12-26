import { plan } from "./planner.mjs";
const six = ["ink", "hare", "umbrella", "bell", "carp", "scissors", "moth"];
const upto = (n) => six.slice(0, n + 1);
// [room, from, goal, options, note]
export const ROUTES = [
  ["F1", [6, 18], [33, 14, 3, 4], {}], ["F1", [33, 18], [46, 7, 2, 4], { forms: ["teapot"] }],
  ["F2", [1, 11], [30, 15, 3, 3], {}], ["F2", [30, 18], [50, 14, 2, 4], { open: "all" }],
  ["F3", [1, 18], [42, 14, 2, 4], {}],
  ["T1", [1, 22], [0, 0, 2, 3], {}, "to the orchard"], ["T1", [20, 22], [46, 0, 6, 1], { forms: upto(1) }, "up to roofs"],
  ["O1", [44, 25], [0, 13, 2, 3], {}], ["O2", [24, 36], [0, 15, 2, 4], {}], ["O3", [46, 19], [6, 15, 4, 4], { open: "all" }],
  ["O2", [2, 19], [24, 2, 2, 4], { forms: upto(1) }, "hare way up"], ["O4", [1, 14], [13, 7, 5, 3], { forms: upto(1) }], ["O4", [15, 10], [23, 12, 5, 3], { forms: upto(1) }], ["O4", [25, 15], [33, 8, 5, 3], { forms: upto(1) }], ["O4", [35, 11], [44, 22, 2, 3], { forms: upto(1) }],
  ["T2", [2, 11], [62, 17, 2, 3], { forms: upto(1) }, "orchard side to rainmarket"], ["T2", [49, 34], [62, 17, 2, 3], { forms: upto(1) }, "square to rainmarket"],
  ["T2", [49, 34], [0, 8, 2, 3], { forms: upto(1) }, "square to orchard roof"], ["T2", [49, 34], [20, 0, 5, 1], { forms: upto(1), open: "all" }, "to the lamp door"],
  ["R1", [1, 20], [46, 17, 2, 3], { forms: upto(1) }], ["R1", [46, 20], [0, 17, 2, 3], { forms: upto(1) }, "back"],
  ["R2", [1, 20], [20, 0, 6, 1], { forms: upto(2) }, "up the draft"], ["R3", [22, 45], [0, 16, 2, 4], { forms: upto(2) }],
  ["R4", [46, 20], [6, 16, 4, 4], { open: "all" }], ["R2", [4, 20], [6, 27, 5, 3], { forms: upto(2), open: "all" }],
  ["B1", [8, 3], [0, 42, 2, 4], { forms: upto(2) }], ["B2", [46, 20], [4, 22, 5, 2], { forms: upto(2) }],
  ["B3", [6, 4], [44, 17, 4, 4], { forms: upto(2) }], ["B3", [46, 21], [78, 17, 2, 4], { forms: upto(3), open: "all" }],
  ["B4", [1, 85], [17, 60, 6, 4], { forms: upto(3) }], ["B4", [19, 64], [3, 56, 9, 3], { forms: upto(3) }], ["B4", [10, 59], [13, 38, 6, 3], { forms: ["ink", "umbrella"] }], ["B4", [10, 59], [6, 38, 6, 3], { forms: ["umbrella"] }], ["B4", [10, 41], [14, 22, 9, 3], { forms: upto(3), echo: 1 }], ["B4", [18, 25], [0, 1, 2, 3], { forms: upto(3) }],
  ["T1", [20, 22], [30, 24, 4, 2], { forms: upto(3) }, "slam into the inkwell"], ["I1", [31, 12], [10, 26, 4, 2], { forms: upto(3), open: "all" }],
  ["I1", [31, 12], [7, 12, 2, 12], { forms: upto(3) }], ["I2", [11, 8], [38, 19, 4, 4], { forms: upto(3) }],
  ["I2", [40, 23], [0, 17, 3, 11], { forms: upto(4) }], ["I3", [57, 27], [36, 14, 8, 7], { forms: ["carp"] }, "swim", "carp"], ["I3", [40, 18], [24, 11, 9, 7], { forms: ["carp"] }, "swim", "carp"], ["I3", [28, 15], [14, 24, 13, 9], { forms: ["carp"] }, "swim", "carp"], ["I3", [22, 26], [0, 22, 3, 12], { forms: ["carp"] }, "swim", "carp"],
  ["I4", [45, 14], [40, 0, 4, 2], { forms: upto(4), open: "all" }, "swim", "carp"], ["C1", [42, 27], [0, 22, 2, 4], { forms: upto(4) }, "", "carp"],
  ["C2", [34, 26], [8, 22, 4, 4], { forms: upto(4) }], ["C2", [10, 26], [34, 8, 2, 4], { forms: upto(5) }], ["C1", [1, 12], [46, 8, 2, 4], { forms: upto(5) }],
  ["C4", [1, 12], [22, 14, 4, 4], { open: "all" }], ["C4", [24, 18], [40, 0, 4, 1], { forms: upto(5), open: "all" }], ["F3", [25, 20.9], [38, 14, 4, 4], { forms: upto(5) }],
  ["R4", [20, 20], [4, 0, 5, 1], { forms: upto(5), open: "all" }], ["A1", [6, 24], [16, 17, 4, 2], { forms: upto(5) }], ["A1", [18, 19], [26, 14, 4, 2], { forms: upto(5) }], ["A1", [28, 16], [46, 18, 2, 4], { forms: upto(5) }],
  ["A2", [1, 30], [22, 10, 4, 4], { forms: upto(5) }], ["A2", [24, 14], [0, 26, 2, 4], { forms: upto(6) }], ["A1", [46, 22], [0, 6, 2, 4], { forms: upto(6) }],
  ["A3", [18, 10], [6, 74, 6, 2], { forms: upto(6) }], ["A3", [8, 74], [18, 6, 2, 4], { forms: upto(6), limit: 900000 }, "fly back up"],
  ["L1", [17, 58], [30, 36, 8, 3], { forms: ["moth"] }], ["L1", [33, 39], [18, 35, 4, 4], { forms: ["ink"] }], ["L1", [20, 39], [2, 23, 5, 3], { forms: upto(5), open: ["ret1"] }], ["L1", [4, 26], [12, 15, 4, 4], { forms: upto(5), open: ["ret1"] }], ["L1", [14, 19], [28, 0, 7, 2], { forms: upto(4), open: ["ret1", "ret2"] }],
  ["L2", [31, 58], [16, 54, 4, 4], { forms: upto(4) }, "", "carp"], ["L2", [18, 58], [2, 48, 9, 3], { forms: upto(3), open: ["ret3"], echo: 1 }], ["L2", [4, 51], [2, 36, 6, 3], { forms: ["ink"], echo: 1 }], ["L2", [5, 39], [12, 35, 4, 4], { forms: ["ink"] }], ["L2", [14, 39], [22, 15, 4, 4], { forms: upto(2), open: ["ret3", "ret4"] }],
  ["L2", [24, 19], [8, 0, 5, 1], { forms: upto(1), open: ["ret3", "ret4", "ret5"] }], ["L3", [10, 24], [22, 20, 6, 4], { forms: upto(1) }],
];
if (process.argv[1].endsWith("routes.mjs")) {
  const part = process.env.PART ? process.env.PART.split("/").map(Number) : [0, 1], only = process.argv.slice(2); let fail = 0;
  ROUTES.forEach(([id, a, b, o = {}, note = "", form], i) => {
    if (i % part[1] !== part[0] || (only.length && !only.includes(id))) return;
    const t = Date.now(), r = plan(id, { x: a[0], y: a[1], form, size: 1 }, { x: b[0], y: b[1], w: b[2], h: b[3] }, { limit: 160000, ...o });
    if (!r.ok) fail++;
    if (!r.ok || process.env.V) console.log(r.ok ? "ok  " : "FAIL", id, a.join(), "→", b.slice(0, 2).join(), note, r.ok ? r.time.toFixed(1) + "s" : "closest " + JSON.stringify(r.best), r.n + " states", Date.now() - t + "ms");
    if (process.env.PATH_OUT) console.log(r.path?.map((s) => `${s.a}@${s.x},${s.y}:${s.form[0]}${s.size}`).join("\n"));
  });
  console.log(fail ? fail + " routes blocked" : "all routes in this part pass"); process.exitCode = fail ? 1 : 0;
}
