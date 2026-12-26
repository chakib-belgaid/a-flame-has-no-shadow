// What the world is made of.
export const EMPTY = 0, SOLID = 1, PLAT = 2, PIN = 3, INK = 4, PAPER = 5, CARD = 6, CRUMB = 7,
  PLUG = 8, LACE = 9, GLOOM = 10, ECHO = 11, PLASTER = 12, GATE = 13, BLOCK = 14;
export const CHARS = " #-^~pPcCl%e*G=";
// Full walls, whatever else is going on. Ink, gloom and gates are decided per case.
export const WALL = new Set([SOLID, PAPER, CARD, CRUMB, PLUG, PLASTER, GATE, BLOCK]);
export const BREAKS = new Set([PAPER, CARD, CRUMB, PLUG, PLASTER]);
