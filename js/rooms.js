// The town of Tallow, laid out on one grid of 32px tiles. Rooms meet where their openings line up.
import { Room } from "./room.js";
import { SOLID, PLAT, PIN, INK, PAPER, CARD, CRUMB, PLUG, LACE, GLOOM, ECHO, PLASTER } from "./tiles.js";

export const REGIONS = {
  stage: "The Footlights", square: "Tallow Square", orchard: "The Burrow Orchard", rain: "Rainmarket", belfry: "The Sunken Belfry",
  ink: "The Inkwell", cut: "The Cutting Room", attic: "The Star Loft", lamp: "The Lamp",
};
const R = [];
const room = (id, name, region, x, y, w, h, build, o = {}) => R.push({ id, name, region, x, y, w, h, build, ...o });

// ───────────── The Footlights: walking, the flame, and the one rule ─────────────
// One screen: the moon has come down across the way out. Up to the cloud as a teapot, down to the winch as a cartwheel.
room("F1", "An Empty Stage", "stage", -130, 4, 34, 22, (b) => b
  .c(2, 1, 29, 17).c(31, 14, 3, 4).p(9, 11, 5).p(15, 8, 3)
  .add("winch", 5, 18).add("moon", 28, 18, { flag: "moon" }).peg("teapot", 12, 18).peg("wheel", 8, 7.2, { hang: true }).peg("crown", 23, 18)
  .add("prompter", 15, 18, { say: "after", late: "cellar", when2: "had_carp", scene: true }).add("candle", 17, 18).add("spark", 16, 8)
  // under the stage: down like a bell, along like a fish
  .t(PLUG, 19, 18, 3, 1).c(19, 19, 3, 2).t(INK, 22, 19, 5, 2).c(27, 19, 4, 2).add("knot", 29, 21),
  { scene: "opening", frame: { x: 0, y: 0.6, w: 34, h: 18.75, floor: 18.3 } });
room("F2", "Small Talk", "stage", -96, 4, 52, 22, (b) => b
  .c(0, 14, 4, 4).c(3, 3, 10, 15).p(4, 15, 3).p(8, 12, 3).c(13, 17, 9, 1).c(22, 4, 28, 14).c(48, 14, 4, 4)
  .add("prompter", 5, 18, { say: "small" }).add("candle", 25, 18).add("prompter", 28, 18, { say: "great" })
  .add("plate", 32, 18, { w: 3, need: 2, flag: "f2plate" }).s(38, 4, 2, 10).add("gate", 38, 14, { w: 2, h: 4, flag: "f2plate" })
  .p(42, 15, 4).p(44, 12, 3).c(13, 9, 4, 4).add("spark", 15, 13));
room("F3", "The Unpinned", "stage", -44, 4, 44, 22, (b) => b
  .c(0, 14, 4, 4).c(3, 3, 39, 15).c(40, 14, 4, 4).c(10, 18, 9, 3).pins(10, 20, 9).t(LACE, 10, 17, 9, 1)
  .add("prompter", 6, 18, { say: "lace" }).foe("tack", 27, 18).foe("tack", 31, 18).foe("tack", 35, 18).foe("flit", 30, 11).add("candle", 38, 18).peg("wheel", 22, 18)
  .t(PAPER, 24, 18, 4, 2).c(24, 20, 4, 2).p(24, 21, 4).peg("scissors", 25, 21).p(30, 12, 5).add("spark", 32, 9).add("prompter", 20, 18, { say: "fight" }));

// ───────────── Tallow Square: the middle of everything ─────────────
room("T1", "Tallow Square", "square", 0, 0, 64, 26, (b) => b
  .c(2, 2, 60, 20).c(0, 18, 3, 4).c(0, 0, 8, 3).s(0, 3, 6, 2).c(46, 0, 6, 2)
  .p(8, 15, 6).p(3, 8, 5).p(6, 5, 4).s(53, 14, 9, 8).p(46, 8, 5).p(53, 4, 6).p(47, 1, 5)
  .t(CRUMB, 30, 22, 4, 4).add("candle", 20, 22, { home: true }).add("prompter", 43, 22, { say: "square" }).add("carousel", 32, 22).add("spark", 60, 14)
  .peg("teapot", 17, 22).peg("hare", 3, 22).peg("umbrella", 5, 22).peg("bell", 7, 22).peg("carp", 9, 22).peg("scissors", 11, 22).peg("moth", 13, 22).add("prompter", 15, 22, { say: "cloak", when: "had_hare" }));
room("T2", "Lamplighters' Roofs", "square", 0, -36, 64, 36, (b) => b
  .c(2, 2, 60, 32).c(46, 34, 6, 2).p(46, 34, 6)
  .c(0, 8, 3, 3).s(0, 11, 9, 3).s(8, 22, 7, 12).c(61, 17, 3, 3).s(55, 20, 9, 14).s(34, 28, 8, 6).p(46, 22, 5)
  .p(12, 8, 4).p(18, 5, 8).c(20, 0, 5, 2).add("gate", 20, 0, { w: 5, h: 2, flag: "lampdoor", need: "six" }).p(24, 10, 4)
  .c(50, 0, 6, 2).p(38, 22, 4).p(30, 16, 5).add("spark", 32, 16).add("candle", 58, 20).peg("hare", 44, 34).add("prompter", 26, 34, { say: "roofs" }).foe("flit", 30, 24).foe("flit", 44, 14).foe("inkpot", 36, 28));

// ───────────── The Burrow Orchard: the Hare ─────────────
room("O1", "Paper Apples", "orchard", -46, -22, 46, 26, (b) => b
  .c(2, 4, 42, 21).c(40, 22, 6, 3).c(0, 13, 9, 3).s(0, 16, 9, 9).p(11, 20, 4)
  .pins(19, 24, 10).foe("tack", 32, 25).foe("flit", 14, 11).add("candle", 43, 25).peg("wheel", 39, 25).peg("wheel", 11, 25).peg("teapot", 15, 25)
  .p(33, 19, 4).p(28, 14, 4).p(35, 10, 5).add("spark", 37, 10).add("prompter", 36, 25, { say: "orchard" }));
room("O2", "The Hollow Tree", "orchard", -72, -42, 26, 46, (b) => b
  .c(3, 2, 20, 40).c(22, 33, 4, 3).s(14, 36, 12, 10).c(1, 41, 13, 1).c(3, 42, 9, 2).c(12, 43, 9, 1).c(18, 41, 5, 3).add("spark", 21, 44)
  .p(3, 38, 4).p(8, 35, 3).p(10, 29, 4).t(LACE, 15, 26, 5, 1).t(LACE, 9, 23, 5, 1).s(0, 19, 7, 2).c(0, 15, 5, 4).peg("teapot", 20, 36)
  .p(12, 13, 5).p(5, 8, 4).c(20, 2, 6, 4).s(20, 6, 6, 3).p(13, 5, 4).foe("flit", 13, 20).foe("flit", 8, 30).add("candle", 2, 19).peg("hare", 5, 19));
room("O3", "Burdock's Gate", "orchard", -120, -42, 48, 24, (b) => b
  .c(3, 3, 42, 16).c(44, 15, 4, 4).p(12, 14, 6).p(30, 14, 6).p(21, 10, 6)
  .add("gate", 45, 15, { w: 1, h: 4, arena: "wolf" }).add("owner", 8, 19, { who: "hare", after: "wolf" }).peg("hare", 8, 19, { after: true }).add("knot", 15, 19, { after: "wolf" }).add("boss", 24, 19, { kind: "wolf", x0: 6, x1: 40 }));
room("O4", "High Boughs", "orchard", -46, -50, 46, 28, (b) => b
  .c(0, 10, 6, 4).c(2, 3, 42, 23).s(0, 14, 8, 14).pins(8, 25, 29).s(13, 8, 5, 20)
  .s(21, 3, 6, 6).s(21, 10, 6, 18).s(31, 13, 4, 15).p(38, 5, 4).add("knot", 39, 5).s(37, 25, 9, 3).c(42, 22, 4, 3)
  .p(8, 5, 3).add("spark", 9, 5).foe("inkpot", 33, 13).foe("flit", 29, 6).foe("ram", 40, 25).add("candle", 44, 25).add("prompter", 3, 14, { say: "boughs" }));

// ───────────── Rainmarket: the Umbrella ─────────────
room("R1", "Rainmarket Gutters", "rain", 64, -36, 48, 30, (b) => b
  .c(0, 17, 4, 3).c(2, 3, 44, 25).s(0, 20, 9, 10).s(14, 14, 6, 16).s(24, 20, 5, 10).s(33, 12, 6, 18).s(43, 20, 5, 10).c(44, 17, 4, 3)
  .pins(9, 27, 5).pins(20, 27, 4).pins(29, 27, 4).pins(39, 27, 4).foe("inkpot", 17, 14).foe("inkpot", 36, 12).foe("stilt", 26, 20).foe("flit", 30, 7).foe("flit", 12, 8)
  .p(24, 8, 4).add("spark", 26, 8).add("prompter", 5, 20, { say: "gutter" }));
room("R2", "The Last Tram", "rain", 112, -36, 32, 30, (b) => b
  .c(0, 17, 4, 3).c(2, 5, 28, 15).c(20, 0, 6, 5).c(6, 20, 5, 10).add("gate", 6, 20, { w: 5, h: 1, flag: "vane" })
  .add("candle", 4, 20).add("owner", 15, 20, { who: "umbrella" }).peg("umbrella", 15, 20, { after: true }).up(19, 0, 8, 20, 2).c(27, 17, 5, 3).add("gate", 30, 17, { w: 1, h: 3, flag: "rose" })
  .add("prompter", 27, 20, { say: "draft" }));
room("R3", "Chimney Breath", "rain", 112, -84, 32, 48, (b) => b
  .c(3, 3, 26, 42).c(20, 45, 6, 3).p(20, 45, 6).s(3, 42, 12, 3).up(19, 33, 8, 14, 2).s(8, 32, 9, 2).p(17, 32, 2).peg("umbrella", 21, 45)
  .up(3, 18, 5, 26, 2).pins(3, 35, 2).pins(6, 29, 2).pins(3, 24, 2).s(10, 20, 9, 2).pins(12, 41, 3).s(16, 12, 3, 8).up(20, 6, 6, 20, 1).s(20, 26, 9, 2).p(24, 6, 5).add("spark", 27, 6)
  .c(0, 16, 4, 4).s(0, 20, 3, 2).p(8, 20, 2).add("candle", 14, 20).foe("snuffling", 14, 28).foe("flit", 22, 16).foe("inkpot", 11, 32));
room("R4", "The Vane", "rain", 64, -84, 48, 24, (b) => b
  .c(2, 3, 44, 17).c(45, 16, 3, 4).p(9, 15, 6).p(33, 15, 6).p(20, 11, 8)
  .add("gate", 46, 16, { w: 1, h: 4, arena: "cock" }).peg("hare", 7, 20).peg("umbrella", 41, 20).add("boss", 24, 20, { kind: "cock", x0: 9, x1: 39 })
  .c(4, 0, 5, 3).t(PAPER, 4, 0, 5, 3).p(3, 9, 5).p(4, 3, 5));

// ───────────── The Sunken Belfry: the Bell ─────────────
room("B1", "The Drain", "belfry", 112, -6, 32, 50, (b) => b
  .c(6, 0, 5, 6).c(3, 5, 26, 41).s(11, 5, 3, 3).s(3, 10, 8, 2).peg("umbrella", 9, 10).add("prompter", 5, 10, { say: "drain" })
  .s(3, 22, 19, 3).pins(3, 21, 19).s(25, 16, 4, 2).s(9, 34, 20, 3).pins(9, 33, 20).s(3, 32, 3, 2)
  .c(0, 42, 4, 4).foe("flit", 18, 14).foe("snuffling", 14, 28).foe("stilt", 17, 46).add("candle", 8, 46).p(25, 40, 4).p(19, 40, 3).add("spark", 28, 40));
room("B2", "The Works", "belfry", 64, 20, 48, 24, (b) => b
  .c(44, 16, 4, 4).c(2, 3, 44, 17).c(10, 20, 28, 3).pins(10, 22, 28).s(33, 14, 5, 9).up(14, 8, 4, 14, 2)
  .c(4, 20, 5, 4).p(4, 20, 5).foe("stilt", 7, 20).foe("stilt", 40, 20).foe("flit", 26, 9).p(14, 8, 4).add("spark", 16, 8).peg("hare", 43, 20).add("prompter", 45, 20, { say: "works" }));
room("B3", "Tolliver's Hall", "belfry", 64, 44, 80, 26, (b) => b
  .c(4, 0, 5, 4).c(2, 3, 76, 18).c(0, 5, 5, 4).s(0, 9, 5, 2).p(5, 9, 3).p(4, 13, 5).p(9, 17, 4).add("gate", 1, 5, { w: 1, h: 4, flag: "bell" })
  .c(16, 21, 18, 2).pins(16, 22, 18).add("candle", 13, 21).add("candle", 37, 21).foe("flit", 25, 12).foe("stilt", 42, 21).add("owner", 46, 21, { who: "bell" }).peg("bell", 46, 21, { after: true })
  .add("plate", 56, 21, { w: 3, need: 3, flag: "b3plate" }).s(62, 3, 2, 14).add("gate", 62, 17, { w: 2, h: 4, flag: "b3plate" }).add("prompter", 53, 21, { say: "bell" })
  .t(CRUMB, 68, 21, 4, 2).c(68, 23, 10, 2).add("spark", 76, 25).c(77, 17, 3, 4));
room("B4", "The Rising", "belfry", 144, -20, 26, 92, (b) => b
  .c(0, 81, 4, 4).c(3, 2, 20, 83).c(0, 1, 5, 3).s(0, 4, 6, 2).peg("hare", 7, 85).add("prompter", 4, 85, { say: "rise" })
  .s(9, 79, 6, 1).s(17, 74, 6, 1).s(8, 70, 6, 1).s(16, 65, 7, 1)
  .s(3, 59, 9, 1).peg("umbrella", 7, 59).up(13, 38, 8, 23, 2).s(3, 41, 9, 1).peg("bell", 6, 41).pins(21, 50, 2)
  .t(ECHO, 14, 38, 5).t(ECHO, 6, 35, 5).t(ECHO, 14, 32, 5).t(ECHO, 6, 29, 5).s(14, 26, 9, 1).peg("hare", 19, 26)
  .s(4, 20, 6, 1).s(14, 15, 6, 1).s(6, 10, 6, 1).p(13, 6, 4).add("knot", 2, 4)
  .add("rising", 12, 89, { flag: "rose", to: 8 }));

// ───────────── The Inkwell: the Carp ─────────────
room("I1", "Below the Boards", "ink", 0, 26, 64, 28, (b) => b
  .c(30, 0, 4, 4).c(2, 4, 60, 20).p(30, 12, 4).s(24, 20, 16, 4).s(14, 10, 4, 14).t(ECHO, 18, 16, 3).p(41, 22, 2)
  .t(GLOOM, 21, 4, 2, 20).t(GLOOM, 43, 4, 2, 20).add("sconce", 7, 14, { set: "i1" }).add("sconce", 16, 7, { set: "i1" }).add("sconce", 50, 11, { set: "i1" })
  .add("gate", 10, 24, { w: 4, h: 1, flag: "i1" }).c(10, 24, 4, 4).t(LACE, 46, 19, 4).t(LACE, 52, 16, 4).c(60, 23, 4, 4).c(58, 23, 3, 4).add("gate", 62, 23, { w: 1, h: 4, flag: "bell" })
  .add("candle", 32, 20).peg("bell", 27, 20).peg("hare", 37, 20).foe("shy", 5, 24).foe("snuffling", 12, 8).foe("shy", 50, 24).foe("tack", 55, 24).add("spark", 54, 16).add("prompter", 34, 20, { say: "gloom" }), { dark: 0.86 });
room("I2", "Great-Aunt Sable", "ink", 0, 54, 64, 30, (b) => b
  .c(10, 0, 4, 4).c(6, 4, 54, 19).p(10, 8, 5).p(15, 13, 5).p(9, 18, 5).t(INK, 18, 23, 34, 5).s(30, 25, 5, 3).s(26, 7, 3, 16).up(20, 6, 6, 17, 2)
  .add("candle", 16, 23).peg("umbrella", 8, 23).add("prompter", 12, 23, { say: "sable" }).add("owner", 40, 23, { who: "carp" }).peg("carp", 40, 23, { after: true }).t(INK, 0, 17, 6, 11).t(INK, 6, 23, 12, 3).s(14, 23, 4, 7).t(INK, 6, 25, 12, 3)
  .foe("nib", 26, 26).foe("shy", 33, 23).foe("shy", 47, 23).p(54, 19, 6).p(48, 15, 4).add("spark", 57, 19).add("prompter", 51, 23, { say: "carp" }), { dark: 0.7 });
room("I3", "Veins", "ink", -60, 48, 60, 40, (b) => b
  .t(INK, 48, 20, 12, 14).c(34, 8, 14, 26).pins(34, 33, 14).t(INK, 36, 14, 8, 7).c(33, 8, 2, 6).pins(48, 29, 6).pins(54, 24, 6)
  .t(INK, 24, 10, 9, 9).t(INK, 27, 19, 1, 9).t(INK, 14, 24, 14, 10).s(18, 27, 5, 4).c(4, 6, 18, 14).pins(6, 19, 14).t(INK, 14, 19, 4, 5).t(INK, 8, 9, 5, 5).pins(24, 16, 3).pins(29, 13, 3).pins(24, 32, 4).pins(14, 27, 3)
  .t(INK, 0, 14, 5, 20).t(INK, 4, 28, 10, 2).s(4, 20, 1, 8).foe("nib", 52, 26).foe("nib", 28, 14).foe("nib", 20, 32).foe("nib", 40, 18).foe("flit", 40, 11)
  .t(INK, 27, 5, 2, 5).c(20, 3, 10, 2).add("spark", 23, 5).c(48, 16, 6, 4).add("candle", 50, 20).peg("carp", 52, 20), { dark: 0.6 });
room("I4", "The False Flame", "ink", -108, 56, 48, 28, (b) => b
  .t(INK, 2, 3, 46, 22).c(14, 8, 20, 9).s(20, 15, 8, 2).peg("carp", 24, 15).s(8, 20, 4, 2).s(36, 20, 4, 2).s(22, 22, 4, 1)
  .add("boss", 24, 14, { kind: "angler", x0: 4, x1: 44 }).t(INK, 40, 0, 4, 4).add("gate", 40, 1, { w: 4, h: 1, arena: "angler", ink: true }).add("gate", 46, 3, { w: 1, h: 22, arena: "angler", ink: true }), { dark: 0.72 });

// ───────────── The Cutting Room: the Scissors ─────────────
room("C1", "Selvage", "cut", -108, 26, 48, 30, (b) => b
  .c(2, 17, 44, 9).t(INK, 40, 26, 4, 4).c(0, 22, 4, 4).s(18, 19, 4, 7).add("candle", 37, 26).peg("crown", 30, 26).peg("teapot", 34, 26).peg("teapot", 15, 26).foe("shy", 24, 26).foe("shy", 26, 26).foe("shy", 12, 26).foe("stilt", 8, 26)
  .c(0, 8, 4, 4).c(2, 3, 46, 11).pins(8, 13, 31).s(0, 12, 8, 3).peg("scissors", 3, 12).p(13, 11, 3).p(23, 11, 3).t(PAPER, 19, 3, 2, 11).t(PAPER, 28, 3, 2, 11).p(33, 11, 3).s(39, 12, 9, 3).c(44, 8, 4, 4)
  .foe("flit", 25, 5).add("spark", 24, 5).add("prompter", 32, 26, { say: "cut" }));
room("C2", "Miss Pinch", "cut", -144, 26, 36, 30, (b) => b
  .c(32, 22, 4, 4).c(3, 14, 30, 12).s(16, 14, 2, 8).add("gate", 16, 22, { w: 2, h: 4, flag: "c2plate" }).add("plate", 20, 26, { w: 3, need: 5, flag: "c2plate" }).peg("bell", 29, 26).add("candle", 26, 26).foe("snuffling", 22, 17)
  .add("owner", 10, 26, { who: "scissors" }).peg("scissors", 10, 26, { after: true }).t(PAPER, 3, 11, 30, 3).p(4, 21, 5).p(11, 17, 5)
  .c(3, 3, 30, 8).c(30, 8, 6, 4).s(31, 12, 5, 2).p(24, 12, 5).add("thread", 23, 3, { len: 4, bw: 3, bh: 2, ly: 24 }).add("spark", 5, 6).p(3, 7, 4).t(CARD, 8, 3, 2, 8));
room("C4", "The Pattern", "cut", -60, 26, 48, 22, (b) => b
  .c(0, 8, 3, 4).c(2, 3, 44, 15).p(2, 12, 4).p(12, 13, 5).p(31, 13, 5).p(20, 9, 8).peg("hare", 9, 18).peg("scissors", 38, 18)
  .add("gate", 1, 8, { w: 1, h: 4, arena: "pattern" }).add("gate", 40, 0, { w: 4, h: 1, arena: "pattern" }).add("boss", 24, 18, { kind: "pattern", x0: 11, x1: 36, y0: 5 }).c(40, 0, 4, 3).p(38, 12, 6).p(40, 6, 4).p(40, 1, 4));

// ───────────── The Star Loft: the Moth ─────────────
room("A1", "Mobile of Small Planets", "attic", 64, -112, 48, 28, (b) => b
  .c(4, 24, 5, 4).p(4, 24, 5).c(2, 3, 44, 21).s(9, 24, 5, 4).c(14, 24, 28, 3).pins(14, 26, 28).s(42, 22, 6, 6).c(44, 18, 4, 4)
  .p(16, 19, 4).t(PAPER, 22, 3, 2, 23).p(24, 21, 3).foe("snuffling", 32, 10).foe("flit", 20, 12).foe("flit", 36, 12).peg("umbrella", 12, 24)
  .c(0, 6, 4, 4).s(0, 10, 5, 2).add("candle", 10, 24).add("spark", 25, 5).p(24, 5, 3).add("prompter", 7, 24, { say: "loft" }));
room("A2", "Lull's Orbit", "attic", 112, -120, 48, 36, (b) => b
  .c(0, 26, 4, 4).c(2, 3, 44, 30).s(2, 30, 14, 6).pins(16, 32, 30).p(18, 25, 4).mover(24, 24, 4, 6, 0, 5).s(20, 14, 8, 2).mover(35, 24, 4, 0, -9, 6).p(30, 14, 3)
  .add("owner", 24, 14, { who: "moth" }).peg("moth", 24, 14, { after: true }).peg("hare", 10, 30).add("candle", 6, 30).foe("snuffling", 36, 10).foe("flit", 27, 20).add("spark", 43, 6).p(42, 6, 3).foe("inkpot", 31, 14));
room("A3", "The Long Fall", "attic", 44, -112, 20, 76, (b) => b
  .c(16, 6, 4, 4).c(2, 3, 16, 71).c(6, 74, 6, 2).s(14, 10, 6, 2).s(2, 24, 8, 1).s(10, 38, 8, 1).s(2, 52, 8, 1).pins(2, 23, 3).pins(15, 37, 3).pins(2, 51, 3)
  .foe("flit", 10, 30).foe("snuffling", 8, 44).add("spark", 3, 62).p(2, 62, 4).s(12, 58, 6, 1).s(12, 64, 6, 1).t(CARD, 12, 59, 1, 5).add("knot", 16, 64).p(6, 74, 6).peg("moth", 8, 74).add("prompter", 5, 62, { say: "fall" }));

// ───────────── The Lamp: giving it all back ─────────────
room("L1", "What Is Owed", "lamp", 4, -96, 40, 60, (b) => b
  .c(16, 58, 5, 2).p(16, 58, 5).c(2, 41, 36, 17).add("candle", 12, 58).peg("moth", 8, 58)
  // moth: nothing to stand on, so fly
  .s(2, 39, 27, 2).c(29, 39, 9, 2).p(29, 39, 9).pins(23, 57, 13).add("return", 20, 39, { who: "moth", flag: "ret1" }).peg("scissors", 14, 39)
  // scissors
  .c(2, 21, 36, 18).s(8, 21, 2, 14).add("gate", 8, 35, { w: 2, h: 4, flag: "ret1" }).s(8, 19, 30, 2).p(2, 34, 3).p(4, 30, 3).t(PAPER, 2, 28, 6, 1).p(3, 25, 4).c(2, 20, 6, 1).t(PAPER, 2, 19, 6, 1).p(2, 22, 5)
  .c(2, 2, 36, 17).add("return", 14, 19, { who: "scissors", flag: "ret2" }).s(20, 2, 2, 13).add("gate", 20, 15, { w: 2, h: 4, flag: "ret2" })
  // carp
  .t(INK, 28, 0, 7, 15).t(INK, 27, 14, 9, 5).s(26, 12, 2, 3).c(22, 12, 4, 7).peg("carp", 24, 19));
room("L2", "The Heat of It", "lamp", 4, -156, 40, 60, (b) => b
  .c(2, 41, 36, 17).t(INK, 28, 56, 7, 4).add("return", 18, 58, { who: "carp", flag: "ret3" }).add("candle", 22, 58).peg("carp", 25, 58).s(12, 41, 2, 13).add("gate", 12, 54, { w: 2, h: 4, flag: "ret3" })
  // bell
  .c(2, 41, 10, 17).peg("bell", 9, 58).t(ECHO, 7, 55, 5).t(ECHO, 2, 52, 5).t(ECHO, 7, 49, 5).t(ECHO, 2, 46, 5).t(ECHO, 7, 43, 5).t(ECHO, 2, 41, 4).c(2, 39, 6, 2).p(2, 39, 6).s(8, 39, 30, 2)
  .c(2, 21, 36, 18).add("return", 14, 39, { who: "bell", flag: "ret4" }).peg("umbrella", 17, 39).s(20, 21, 2, 14).add("gate", 20, 35, { w: 2, h: 4, flag: "ret4" })
  // umbrella
  .up(30, 18, 7, 21, 2).pins(23, 38, 6).p(22, 36, 1).c(30, 19, 8, 2).s(2, 19, 26, 2).p(28, 19, 10)
  .c(2, 2, 36, 17).add("return", 24, 19, { who: "umbrella", flag: "ret5" }).s(15, 2, 2, 13).add("gate", 15, 15, { w: 2, h: 4, flag: "ret5" })
  // hare
  .peg("hare", 11, 19).p(9, 13, 5).p(3, 7, 5).c(8, 0, 5, 2).p(8, 1, 5));
room("L3", "The Wick", "lamp", 4, -184, 40, 28, (b) => b
  .c(8, 24, 5, 4).p(8, 24, 5).c(2, 3, 36, 21).add("return", 4, 24, { who: "hare", flag: "ret6" }).add("boss", 24, 24, { kind: "snuffer", x0: 5, x1: 35 }).p(16, 20, 4).p(26, 20, 4).peg("hare", 11, 24).add("candle", 14, 24).add("wick", 21, 24));

export const ROOMS = R;
export const byId = Object.fromEntries(R.map((r) => [r.id, r]));
// Which room holds this point in the world, in tiles?
export const roomAt = (x, y) => R.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

const plain = new Map();
Room.beyond = (gx, gy) => {
  const d = roomAt(gx, gy); if (!d) return false;
  if (!plain.has(d.id)) { plain.set(d.id, null); const keep = Room.beyond; Room.beyond = null; plain.set(d.id, new Room(d)); Room.beyond = keep; }
  const r = plain.get(d.id); return r.t[(gy - d.y) * d.w + gx - d.x] !== SOLID;
};
