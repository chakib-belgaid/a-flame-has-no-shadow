// All sound is made here, live. One tune runs through the whole game: "the saying", five notes and an answer.
import { clamp } from "./util.js";
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const MODES = { min: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], maj: [0, 2, 4, 5, 7, 9, 11], phr: [0, 1, 3, 5, 7, 8, 10], lyd: [0, 2, 4, 6, 7, 9, 11], har: [0, 2, 3, 5, 7, 8, 11] };
// bpm, root, mode, chord roots as scale steps, plucks per bar, colour of the voices
const SONG = {
  title: { bpm: 60, root: 50, mode: "min", ch: [0, 5, 3, 4], den: 0.35, lead: "box", pad: 1 },
  stage: { bpm: 66, root: 50, mode: "min", ch: [0, 5, 3, 4], den: 0.4, lead: "box", pad: 0.9 },
  square: { bpm: 84, root: 50, mode: "dor", ch: [0, 3, 0, 4], den: 0.75, lead: "box", pad: 0.7, waltz: true },
  orchard: { bpm: 92, root: 55, mode: "dor", ch: [0, 6, 3, 0], den: 0.7, lead: "pluck", pad: 0.6, bass: 1 },
  rain: { bpm: 74, root: 47, mode: "min", ch: [0, 2, 5, 4], den: 0.85, lead: "glass", pad: 0.8 },
  belfry: { bpm: 60, root: 48, mode: "phr", ch: [0, 1, 0, 5], den: 0.45, lead: "bell", pad: 0.9, tick: 1 },
  ink: { bpm: 54, root: 44, mode: "har", ch: [0, 5, 1, 4], den: 0.35, lead: "glass", pad: 1.1 },
  cut: { bpm: 112, root: 52, mode: "har", ch: [0, 0, 3, 4], den: 0.8, lead: "pluck", pad: 0.5, tick: 1, bass: 1 },
  attic: { bpm: 63, root: 57, mode: "lyd", ch: [0, 1, 4, 0], den: 0.6, lead: "box", pad: 1 },
  lamp: { bpm: 78, root: 50, mode: "maj", ch: [0, 4, 5, 3], den: 0.65, lead: "box", pad: 1, bass: 1 },
  boss: { bpm: 138, root: 50, mode: "har", ch: [0, 0, 5, 4], den: 0.9, lead: "pluck", pad: 0.8, bass: 2, drum: 1 },
  chase: { bpm: 150, root: 48, mode: "phr", ch: [0, 1, 0, 1], den: 0.9, lead: "pluck", pad: 0.9, bass: 2, drum: 1 },
  hush: { bpm: 44, root: 50, mode: "min", ch: [0, 0], den: 0.12, lead: "glass", pad: 0.6 },
  gift: { bpm: 60, root: 50, mode: "maj", ch: [0, 3, 5, 4], den: 0.5, lead: "box", pad: 1.1 },
  final: { bpm: 144, root: 50, mode: "maj", ch: [5, 3, 0, 4], den: 1, lead: "box", pad: 1.1, bass: 2, drum: 1 },
  dawn: { bpm: 66, root: 50, mode: "maj", ch: [0, 3, 5, 3, 0, 4, 0, 0], den: 0.7, lead: "box", pad: 1.3, bass: 1 },
};
const SAYING = [[0, 7], [2, 9], [3, 8], [4, 11], [6, 9]], ANSWER = [[0, 4], [2, 3], [4, 0]]; // [beat in half-beats, scale step]
export class Sound {
  constructor() { this.music = 0.7; this.fx = 0.8; this.cur = "title"; this.back = "title"; this.bar = 0; this.last = {}; }
  start() {
    if (this.ac) { if (this.ac.state === "suspended") this.ac.resume().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const a = (this.ac = new AC()); a.resume?.().catch(() => {});
    const out = a.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(a.destination); this.mus = a.createGain(); this.sfxg = a.createGain(); this.mus.connect(out); this.sfxg.connect(out); this.levels();
    const n = a.sampleRate * 2.8, b = a.createBuffer(2, n, a.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; } this.rev = a.createConvolver(); this.rev.buffer = b; const rg = a.createGain(); rg.gain.value = 0.32; this.rev.connect(rg); rg.connect(this.mus); const rs = a.createGain(); rs.gain.value = 0.2; this.revs = a.createConvolver(); this.revs.buffer = b; this.revs.connect(rs); rs.connect(this.sfxg);
    const m = a.sampleRate, nb = (this.noise = a.createBuffer(1, m, m)), nd = nb.getChannelData(0); for (let i = 0; i < m; i++) nd[i] = Math.random() * 2 - 1; this.next = a.currentTime + 0.1; this.tm = setInterval(() => this.pump(), 60);
  }
  levels() { if (!this.ac) return; const t = this.ac.currentTime; this.mus.gain.setTargetAtTime(this.music * 1.5, t, 0.2); this.sfxg.gain.setTargetAtTime(this.fx * 1.7, t, 0.05); }
  hold(on) { if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch?.(() => {}); }
  region(r) { this.back = r; if (!this.lock) this.to(r); }
  mood(m) { this.lock = m; this.to(m || this.back); }
  to(s) { if (!SONG[s] || this.cur === s) return; this.cur = s; this.bar = 0; if (this.ac) this.next = Math.max(this.ac.currentTime + 0.05, Math.min(this.next, this.ac.currentTime + 0.5)); }
  duck() {}
  voice(kind, f, t, v, dur = 1) {
    const a = this.ac, g = a.createGain(), o = a.createOscillator(); let end = t + dur; g.connect(this.mus); g.connect(this.rev); o.frequency.value = f; g.gain.setValueAtTime(0, t);
    if (kind === "pad") { o.type = "sawtooth"; const l = a.createBiquadFilter(); l.type = "lowpass"; l.frequency.setValueAtTime(240, t); l.frequency.linearRampToValueAtTime(620, t + dur * 0.5); l.frequency.linearRampToValueAtTime(260, t + dur); const p = a.createOscillator(); p.type = "sawtooth"; p.frequency.value = f * 1.006; p.connect(l); o.connect(l); l.connect(g); g.gain.linearRampToValueAtTime(v, t + dur * 0.35); g.gain.linearRampToValueAtTime(0, t + dur * 1.15); end = t + dur * 1.2; p.start(t); p.stop(end); }
    else if (kind === "bass") { o.type = "triangle"; o.connect(g); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); }
    else { const P = { box: [["sine", 1, 1, 1.5], ["sine", 4.02, 0.28, 0.35], ["sine", 7.1, 0.09, 0.14]], pluck: [["triangle", 1, 1, 0.55], ["square", 1, 0.1, 0.16]], glass: [["sine", 1, 1, 2.2], ["sine", 2.76, 0.24, 1.2]], bell: [["sine", 1, 1, 2.8], ["sine", 2.4, 0.42, 1.9], ["sine", 3.9, 0.2, 1], ["sine", 0.5, 0.4, 3]] }[kind]; end = t + 3; P.forEach(([ty, m, k, d], i) => { const q = i ? a.createOscillator() : o, h = a.createGain(); q.type = ty; q.frequency.value = f * m; h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(v * k, t + 0.006); h.gain.exponentialRampToValueAtTime(0.0004, t + d); q.connect(h); h.connect(g); if (i) { q.start(t); q.stop(t + d + 0.05); } }); g.gain.setValueAtTime(1, t); }
    o.start(t); o.stop(end + 0.05);
  }
  hitn(t, f, v, d, q = 1, type = "bandpass", dst = this.mus) { const a = this.ac, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.8); s.stop(t + d + 0.02); return b; }
  pump() {
    const a = this.ac; if (!a || a.state !== "running") return; if (this.next < a.currentTime - 1) this.next = a.currentTime + 0.05;
    while (this.next < a.currentTime + 0.35) {
      const S = SONG[this.cur], M = MODES[S.mode], beats = S.waltz ? 3 : 4, half = 30 / S.bpm, len = beats * 2 * half, t = this.next, st = (k) => { const o = Math.floor(k / 7); return midi(S.root + M[((k % 7) + 7) % 7] + 12 * o); }, c = S.ch[this.bar % S.ch.length];
      if (this.bar % 2 === 0 || S.drum) for (const k of [c, c + 2, c + 4]) this.voice("pad", st(k), t, 0.034 * S.pad, len * (S.drum ? 1 : 2)); this.voice("bass", st(c - 7), t, 0.15 * (S.pad > 0.6 ? 1 : 0.8), len * 0.9);
      if (S.bass) for (let i = 0; i < beats * 2; i++) if (S.bass > 1 || i % 3 === 0) this.voice("bass", st(c - 7 + (i % 4 === 3 ? 4 : 0)), t + i * half, S.bass > 1 ? 0.11 : 0.08, half * 0.9);
      const tune = this.bar % 8; if (tune === 2 || tune === 6) for (const [b, k] of SAYING) this.voice(S.lead, st(k + (tune === 6 ? 0 : 0)), t + (b % (beats * 2)) * half, 0.1, 1); else if (tune === 3 || tune === 7) for (const [b, k] of ANSWER) this.voice(S.lead === "box" ? "pluck" : "box", st(k), t + b * half, 0.085, 1);
      else for (let i = 0; i < beats * 2; i++) if (Math.random() < S.den * (i % 2 ? 0.55 : 0.85)) this.voice(S.lead, st(c + [0, 2, 4, 7, 9, 11][Math.floor(Math.random() * 6)] + (S.waltz && i === 0 ? 0 : 0)), t + i * half + Math.random() * 0.012, 0.03 + Math.random() * 0.03, 1);
      if (S.tick) for (let i = 0; i < beats * 2; i++) this.hitn(t + i * half, i % 2 ? 3100 : 2300, 0.03, 0.04, 6); if (S.drum) for (let i = 0; i < 8; i++) { if (i % 4 === 0 || (i === 3 && this.bar % 2)) { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(130, t + i * half); o.frequency.exponentialRampToValueAtTime(44, t + i * half + 0.13); g.gain.setValueAtTime(0.42, t + i * half); g.gain.exponentialRampToValueAtTime(0.001, t + i * half + 0.24); o.connect(g); g.connect(this.mus); o.start(t + i * half); o.stop(t + i * half + 0.26); } if (i % 4 === 2) this.hitn(t + i * half, 1700, 0.13, 0.13, 0.8); this.hitn(t + i * half, 7600, 0.03, 0.035, 1, "highpass"); }
      this.next += len; this.bar++;
    }
  }
  tone(type, f0, f1, d, v, at = 0, wet = 0) { const a = this.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + d); o.connect(g); g.connect(this.sfxg); if (wet) g.connect(this.revs); o.start(t); o.stop(t + d + 0.03); }
  nz(f, f1, v, d, q = 1, type = "bandpass", at = 0) { const t = this.ac.currentTime + at, b = this.hitn(t, f, v * (type === "bandpass" ? 2.8 : type === "lowpass" ? 2 : 1), d, q, type, this.sfxg); b.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d); }
  play(n, x) {
    if (!this.ac || this.ac.state !== "running" || this.fx <= 0) return; const now = this.ac.currentTime; if (now - (this.last[n] || 0) < 0.045) return; this.last[n] = now; const s = typeof x === "number" ? [1.5, 1, 0.62][x] || 1 : 1, T = this.tone.bind(this), N = this.nz.bind(this), chime = (l, v = 0.13, d = 1.1) => l.forEach((m, i) => T("sine", midi(m), midi(m), d, v, i * 0.075, 1));
    ({
      jump: () => T("triangle", 210 * s, 400 * s, 0.13, 0.13), land: () => N(260 * s, 120, 0.3, 0.1, 0.8, "lowpass"), lash: () => N(1500 * s, 480, 0.28, 0.12, 1.2), kick: () => { N(700, 200, 0.4, 0.1); T("triangle", 180 * s, 70, 0.14, 0.24); }, cut: () => { N(4200, 1700, 0.24, 0.13, 3); T("square", 1900, 900, 0.06, 0.05); }, open: () => N(500, 1500, 0.4, 0.15, 0.7), slip: () => N(900, 260, 0.24, 0.17, 0.9),
      small: () => T("sine", 440, 1180, 0.13, 0.1), mid: () => T("sine", 420, 520, 0.12, 0.08), great: () => { T("triangle", 150, 62, 0.38, 0.32, 0, 1); T("sine", 90, 50, 0.5, 0.26); }, form: () => { T("triangle", 320, 180, 0.12, 0.1); T("triangle", 270, 540, 0.17, 0.1, 0.06, 1); }, no: () => T("square", 140, 110, 0.12, 0.05),
      bell: () => { for (const [m, v, d] of [[1, 0.24, 2.2], [2.4, 0.11, 1.5], [3.9, 0.07, 0.8], [0.5, 0.18, 2.6]]) T("sine", 230 * s * m, 228 * s * m, d, v, 0, 1); }, quake: () => { N(180, 50, 0.7, 0.4, 0.7, "lowpass"); T("sine", 90, 34, 0.34, 0.36); }, fall: () => T("sawtooth", 640, 130, 0.28, 0.06), splash: () => { N(620, 1500, 0.3, 0.2, 1.4); T("sine", 300, 620, 0.12, 0.08); }, dart: () => N(420, 1300, 0.24, 0.16, 1.6), flop: () => N(420, 210, 0.3, 0.09), dust: () => N(5200, 2600, 0.12, 0.4, 0.8), steam: () => N(3300, 5200, 0.22, 0.38, 0.6, "highpass"), bump: () => N(200, 90, 0.4, 0.12, 0.8, "lowpass"), bow: () => chime([74, 78, 81], 0.05),
      curtain: () => { N(420, 1500, 0.34, 1.9, 0.7); N(2600, 5200, 0.09, 1.7, 0.6, "highpass", 0.1); chime([50, 57, 62], 0.05, 1.6); }, thud: () => { N(210, 60, 0.55, 0.22, 0.8, "lowpass"); T("sine", 120, 52, 0.24, 0.24); },
      slips: () => { [81, 77, 74, 70, 65].forEach((m, i) => T("triangle", midi(m), midi(m - 1), 0.12, 0.07, i * 0.07)); N(1800, 500, 0.16, 0.5, 2); },
      winch: () => { const m = [62, 64, 65, 69, 67, 65, 69, 70, 72, 74, 72, 77, 76, 77, 79, 81, 84][clamp(x | 0, 0, 16)]; T("sine", midi(m), midi(m), 0.9, 0.12, 0, 1); T("sine", midi(m) * 4, midi(m) * 4, 0.2, 0.03); N(1500, 900, 0.1, 0.05, 3); },
      moonrise: () => { chime([62, 69, 74, 78, 81, 86], 0.12, 2.6); for (const m of [38, 50, 57, 62, 66]) T("triangle", midi(m), midi(m), 4.2, 0.075, 0.12, 1); [78, 81, 86, 90, 93, 98].forEach((m, i) => T("sine", midi(m), midi(m), 1.4, 0.05, 0.8 + i * 0.13, 1)); },
      hit: () => { N(1000, 260, 0.4, 0.09, 0.8); T("square", 260, 110, 0.08, 0.09); }, knot: () => { N(1800, 500, 0.12, 0.07); T("triangle", 392, 392, 0.09, 0.09); T("triangle", 587, 587, 0.2, 0.09, 0.09, 1); }, tap: () => T("triangle", 800, 600, 0.05, 0.08), hurt: () => { T("sawtooth", 260, 74, 0.32, 0.15); N(420, 120, 0.4, 0.22, 0.7); }, die: () => { T("sine", 420, 48, 1.3, 0.22, 0, 1); N(900, 90, 0.24, 0.9, 0.7); }, parry: () => { T("triangle", 1250, 1850, 0.22, 0.17, 0, 1); N(3400, 5200, 0.17, 0.08, 2); }, unpin: () => { N(2300, 600, 0.24, 0.24, 1); T("triangle", 520, 1050, 0.2, 0.07, 0, 1); }, mote: () => T("sine", 1250 + Math.random() * 500, 1900, 0.09, 0.05), rest: () => chime([69, 74, 77], 0.08), candle: () => chime([62, 69, 74, 78], 0.11), spark: () => chime([74, 78, 81, 86, 90], 0.1), borrow: () => { chime([50, 57, 62, 65, 69], 0.12, 1.8); T("sine", 74, 74, 2, 0.24, 0, 1); }, return: () => chime([69, 66, 62, 57, 50], 0.12, 1.8), plate: () => { T("square", 118, 74, 0.13, 0.13); N(320, 110, 0.4, 0.14, 0.8, "lowpass"); }, gate: () => { for (let i = 0; i < 5; i++) N(900 - i * 90, 380, 0.17, 0.06, 2, "bandpass", i * 0.055); }, rip: () => { N(3100, 1100, 0.5, 0.26, 0.6); N(5200, 2500, 0.2, 0.15, 1, "bandpass", 0.05); }, snip: () => { T("square", 2500, 1300, 0.04, 0.08); T("square", 2100, 1000, 0.05, 0.08, 0.07); }, crash: () => { N(420, 90, 0.8, 0.42, 0.6, "lowpass"); N(1900, 500, 0.24, 0.25); }, whisper: () => N(2500, 1900, 0.05, 0.22, 2.4), gutter: () => { N(1500, 280, 0.24, 0.42, 1); T("sine", 520, 190, 0.4, 0.09); }, flit: () => N(1900, 3100, 0.09, 0.13, 2), spit: () => { N(750, 1500, 0.24, 0.09, 1.4); }, stab: () => N(2800, 900, 0.24, 0.07, 2), growl: () => { T("sawtooth", 92, 62, 0.42, 0.13); }, howl: () => { T("sawtooth", 190, 370, 0.5, 0.08, 0, 1); T("sawtooth", 370, 215, 0.7, 0.08, 0.48, 1); }, crow: () => { T("sawtooth", 520, 840, 0.14, 0.07); T("sawtooth", 840, 610, 0.3, 0.07, 0.15, 1); }, wind: () => N(320, 900, 0.36, 2.2, 0.6), lure: () => chime([77, 78, 77], 0.08, 0.7), pole: () => N(480, 900, 0.17, 0.35, 1.5), cap: () => T("sine", 290, 680, 0.4, 0.1, 0, 1), pillar: () => { T("sawtooth", 62, 125, 0.32, 0.12); N(260, 700, 0.3, 0.3); }, bossdown: () => { N(320, 50, 0.9, 1.2, 0.5, "lowpass"); chime([50, 57, 62, 66, 69, 74], 0.13, 2.4); },
    })[n]?.();
  }
}
