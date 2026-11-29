// news-image-20261128 -- Saturday 28 November 2026 world news, one page.
// Node 22, standard library only: no canvas package, no system fonts, no network.
// Renders a 1024x1024 flat-vector newspaper front page with a hand-written
// 5x7 bitmap font (scaled) and a hand-written PNG encoder (zlib + CRC32).
// Deterministic: same input -> same bytes on every run.
// Run:  node main.ts            (writes ./entry.png)
//       MAKEFUN_OUTPUT_DIR=out node main.ts   (writes out/entry.png)
// The grader runs it as `node /bot/main.ts` from another CWD with
// MAKEFUN_OUTPUT_DIR=/output, so the output dir comes from the env only.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;

// ---- palette ----
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 229];
const CREAM2: RGB = [238, 231, 214];
const INK: RGB = [17, 17, 17];
const GREY: RGB = [90, 88, 80];
const LGREY: RGB = [160, 156, 146];
const RED: RGB = [185, 28, 28];
const DRED: RGB = [140, 20, 20];
const NAVY: RGB = [30, 58, 95];
const NAVY2: RGB = [44, 78, 128];
const TEAL: RGB = [14, 116, 110];
const GOLD: RGB = [198, 158, 60];
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
const SKY: RGB = [32, 48, 84];
const SKY2: RGB = [214, 226, 235];
const SAND: RGB = [222, 200, 150];
const GREEN: RGB = [34, 120, 60];
const ORANGE: RGB = [234, 120, 20];
const YELLOW: RGB = [245, 190, 40];

// ---- canvas: Uint8Array RGB ----
const buf = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}

function px(x: number, y: number, c: RGB): void {
  if (0 <= x && x < W && 0 <= y && y < H) {
    const o = (y * W + x) * 3;
    buf[o] = c[0];
    buf[o + 1] = c[1];
    buf[o + 2] = c[2];
  }
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let o = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      buf[o] = c[0];
      buf[o + 1] = c[1];
      buf[o + 2] = c[2];
      o += 3;
    }
  }
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  rect(x, y, t, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGB, fill = true): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const d = (xx - cx) * (xx - cx) + (yy - cy) * (yy - cy);
      if (fill) {
        if (d <= r * r) px(xx, yy, c);
      } else if (Math.abs(d - r * r) <= r * 2) {
        px(xx, yy, c);
      }
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let yy = cy - ry; yy <= cy + ry; yy++) {
    for (let xx = cx - rx; xx <= cx + rx; xx++) {
      const v = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2;
      if (v <= 1.0) px(xx, yy, c);
    }
  }
}

function poly(points: number[][], c: RGB): void {
  if (points.length < 3) return;
  const ys = points.map((p) => p[1]);
  const yMin = Math.max(0, Math.min(...ys));
  const yMax = Math.min(H, Math.max(...ys) + 1);
  for (let yy = yMin; yy < yMax; yy++) {
    const xs: number[] = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[(i + 1) % n];
      if ((y0 <= yy && yy < y1) || (y1 <= yy && yy < y0)) {
        if (y1 !== y0) xs.push(x0 + ((yy - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let xx = Math.floor(xs[i]); xx <= Math.floor(xs[i + 1]); xx++) px(xx, yy, c);
    }
  }
}

function border(x: number, y: number, w: number, h: number, c: RGB, t = 2): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

// ---- 5x7 bitmap font: 7 rows of 5 chars, '1' = on ----
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  // lowercase: x-height rows 2-5, ascenders rows 0-1, descenders row 6
  a: ["00000", "01110", "00001", "01111", "10001", "01111", "00000"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "01110", "10001", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "01110", "10001", "11111", "10000", "10001", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "00010", "10010"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "01110", "10001", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  q: ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "01111", "10000", "01110", "00001", "10001", "01110"],
  t: ["01000", "01000", "11110", "01000", "01000", "01000", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10001", "01111"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "*": ["00000", "10101", "01110", "10101", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function text_w(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function draw_text(x: number, y: number, s: string, scale: number, c: RGB, bold = false): number {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row[col] === "1") {
          rect(cx + col * scale, y + r * scale, scale, scale, c);
          if (bold) rect(cx + col * scale + 1, y + r * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
  return cx;
}

// ---- xy-scaled bitmap text: the "normal" face. Same 6-unit advance as the
// stroke font, so all wrapping math is unchanged; only the glyphs differ. ----
function text_w_xy(s: string, sx: number): number {
  return s.length * 6 * sx - sx;
}

function draw_text_xy(x: number, y: number, s: string, sx: number, sy: number, c: RGB, bold = false): number {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row[col] === "1") {
          rect(Math.round(cx + col * sx), Math.round(y + r * sy), Math.max(1, Math.round(sx)), Math.max(1, Math.round(sy)), c);
          if (bold) rect(Math.round(cx + col * sx) + 1, Math.round(y + r * sy), Math.max(1, Math.round(sx)), Math.max(1, Math.round(sy)), c);
        }
      }
    }
    cx += 6 * sx;
  }
  return cx;
}

// ---- smooth vector font ("tulisan biasa"): letters as thick paths + arcs ----
// A plain rounded sans, drawn by hand: em 12 wide, cap height 12 (y 0..12),
// x-height 8 (y 4..12), descender to 15. Stroke weight 2 units. Every glyph
// is a list of paths; arcs are expanded to points at definition time.
function arcpts(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): number[][] {
  const pts: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

type SGlyph = { a: number; p: number[][][] };
const SMOOTH: Record<string, SGlyph> = {
  A: { a: 12, p: [[[1, 12], [6, 0], [11, 12]], [[3.8, 8], [8.2, 8]]] },
  B: { a: 11, p: [[[1, 0], [1, 12]], arcpts(1, 3, 8, 3, -90, 90, 8), arcpts(1, 9, 8.5, 3, -90, 90, 8)] },
  C: { a: 11, p: [arcpts(6, 6, 5, 6, 50, 310, 14)] },
  D: { a: 11, p: [[[1, 0], [1, 12]], arcpts(1, 6, 8, 6, -90, 90, 10)] },
  E: { a: 10, p: [[[1, 0], [1, 12]], [[1, 0], [9, 0]], [[1, 6], [7, 6]], [[1, 12], [9, 12]]] },
  F: { a: 10, p: [[[1, 0], [1, 12]], [[1, 0], [9, 0]], [[1, 6], [7, 6]]] },
  G: { a: 11, p: [arcpts(6, 6, 5, 6, 50, 310, 14), [[7, 6], [10, 6], [10, 10]]] },
  H: { a: 11, p: [[[1, 0], [1, 12]], [[10, 0], [10, 12]], [[1, 6], [10, 6]]] },
  I: { a: 6, p: [[[3, 0], [3, 12]], [[1, 0], [5, 0]], [[1, 12], [5, 12]]] },
  J: { a: 10, p: [[[8, 0], [8, 9]], arcpts(5, 9, 3, 3, 0, 180, 8)] },
  K: { a: 11, p: [[[1, 0], [1, 12]], [[10, 0], [1.5, 6.5]], [[3, 6], [10, 12]]] },
  L: { a: 10, p: [[[1, 0], [1, 12]], [[1, 12], [10, 12]]] },
  M: { a: 12, p: [[[1, 12], [1, 0], [6, 7], [11, 0], [11, 12]]] },
  N: { a: 11, p: [[[1, 12], [1, 0], [10, 12], [10, 0]]] },
  O: { a: 12, p: [arcpts(6, 6, 5, 6, 0, 360, 16)] },
  P: { a: 10, p: [[[1, 0], [1, 12]], arcpts(1, 3.5, 8, 3.5, -90, 90, 8)] },
  Q: { a: 12, p: [arcpts(6, 6, 5, 6, 0, 360, 16), [[7, 7], [11, 12]]] },
  R: { a: 11, p: [[[1, 0], [1, 12]], arcpts(1, 3.5, 8, 3.5, -90, 90, 8), [[3, 7], [10, 12]]] },
  S: { a: 11, p: [[[9, 1], [6, 0], [3, 1], [2, 3], [3, 5], [6, 6], [9, 7], [10, 9], [9, 11], [6, 12], [3, 11]]] },
  T: { a: 11, p: [[[1, 0], [10, 0]], [[5.5, 0], [5.5, 12]]] },
  U: { a: 11, p: [[[1, 0], [1, 8]], arcpts(5.5, 8, 4.5, 4, 180, 360, 8), [[10, 8], [10, 0]]] },
  V: { a: 11, p: [[[1, 0], [5.5, 12], [10, 0]]] },
  W: { a: 12, p: [[[1, 0], [3, 12], [6, 6], [9, 12], [11, 0]]] },
  X: { a: 11, p: [[[1, 0], [10, 12]], [[10, 0], [1, 12]]] },
  Y: { a: 11, p: [[[1, 0], [5.5, 6], [10, 0]], [[5.5, 6], [5.5, 12]]] },
  Z: { a: 10, p: [[[1, 0], [9, 0], [1, 12], [9, 12]]] },
  a: { a: 11, p: [arcpts(6, 8, 4, 4, 0, 360, 12), [[10, 4], [10, 12]]] },
  b: { a: 11, p: [[[1, 0], [1, 12]], arcpts(1, 8, 8, 4, -90, 90, 8)] },
  c: { a: 10, p: [arcpts(6, 8, 4.5, 4, 50, 310, 12)] },
  d: { a: 11, p: [arcpts(6, 8, 4, 4, 0, 360, 12), [[10, 0], [10, 12]]] },
  e: { a: 10, p: [arcpts(6, 8, 4.5, 4, 50, 310, 12), [[1.5, 8], [9.5, 8]]] },
  f: { a: 7, p: [[[6, 2], [4, 0], [4, 12]], [[2, 4], [6, 4]]] },
  g: { a: 11, p: [arcpts(6, 8, 4, 4, 0, 360, 12), [[10, 4], [10, 13], [7, 15]]] },
  h: { a: 11, p: [[[1, 0], [1, 12]], arcpts(5, 8, 4, 4, 180, 360, 8), [[9, 8], [9, 12]]] },
  i: { a: 6, p: [[[3, 4], [3, 12]], [[3, 1]]] },
  j: { a: 6, p: [[[4, 4], [4, 13], [2, 15]], [[4, 1]]] },
  k: { a: 11, p: [[[1, 0], [1, 12]], [[10, 4], [1, 8]], [[2.5, 7.5], [10, 12]]] },
  l: { a: 6, p: [[[3, 0], [3, 12]]] },
  m: { a: 14, p: [[[1, 4], [1, 12]], arcpts(4, 8, 3, 4, 180, 360, 6), [[7, 8], [7, 12]], arcpts(10, 8, 3, 4, 180, 360, 6), [[13, 8], [13, 12]]] },
  n: { a: 11, p: [[[1, 4], [1, 12]], arcpts(5, 8, 4, 4, 180, 360, 8), [[9, 8], [9, 12]]] },
  o: { a: 11, p: [arcpts(6, 8, 4.5, 4, 0, 360, 12)] },
  p: { a: 11, p: [[[1, 4], [1, 15]], arcpts(1, 8, 8, 4, -90, 90, 8)] },
  q: { a: 11, p: [arcpts(6, 8, 4, 4, 0, 360, 12), [[10, 4], [10, 15]]] },
  r: { a: 7, p: [[[1, 4], [1, 12]], [[1, 4], [4, 4], [6, 6]]] },
  s: { a: 10, p: [[[8.5, 5], [6, 4], [3.5, 5], [2.5, 6.5], [3.5, 8], [6, 8.5], [8.5, 9.5], [9.5, 10.5], [8.5, 11.5], [6, 12], [3.5, 11.5]]] },
  t: { a: 7, p: [[[4, 0], [4, 12]], [[2, 5], [6, 5]], [[4, 12], [6, 11]]] },
  u: { a: 11, p: [[[1, 4], [1, 8]], arcpts(5.5, 8, 4.5, 4, 180, 360, 8), [[10, 8], [10, 4]]] },
  v: { a: 11, p: [[[1, 4], [5.5, 12], [10, 4]]] },
  w: { a: 14, p: [[[1, 4], [3.5, 12], [7, 7], [10.5, 12], [13, 4]]] },
  x: { a: 11, p: [[[1, 4], [10, 12]], [[10, 4], [1, 12]]] },
  y: { a: 11, p: [[[1, 4], [5.5, 10], [10, 4]], [[5.5, 10], [5.5, 14], [3, 15]]] },
  z: { a: 10, p: [[[1, 4], [9, 4], [1, 12], [9, 12]]] },
  "0": { a: 12, p: [arcpts(6, 6, 5, 6, 0, 360, 16)] },
  "1": { a: 11, p: [[[5.5, 0], [5.5, 12]], [[3, 2], [5.5, 0]], [[3, 12], [8, 12]]] },
  "2": { a: 11, p: [arcpts(6, 3, 4, 3, 180, 360, 8), [[10, 3], [2, 12]], [[2, 12], [10, 12]]] },
  "3": { a: 11, p: [arcpts(2, 3, 8, 3, -90, 90, 8), arcpts(2, 9, 8, 3, -90, 90, 8)] },
  "4": { a: 11, p: [[[8, 0], [8, 12]], [[1, 8], [10, 8]], [[8, 0], [1, 8]]] },
  "5": { a: 11, p: [[[9, 0], [2, 0], [2, 5]], arcpts(2, 8.5, 7, 3.5, -90, 90, 8)] },
  "6": { a: 11, p: [[[9, 0], [5, 0], [2, 3], [1.5, 8]], arcpts(6, 8, 4.5, 4, 0, 360, 12)] },
  "7": { a: 11, p: [[[1, 0], [10, 0]], [[10, 0], [4, 12]]] },
  "8": { a: 11, p: [arcpts(6, 3.5, 4, 3.5, 0, 360, 12), arcpts(6, 8.5, 4.5, 3.5, 0, 360, 12)] },
  "9": { a: 11, p: [arcpts(6, 5, 4.5, 4, 0, 360, 12), [[10, 5], [10, 12]]] },
  ",": { a: 6, p: [[[3, 9], [3, 12], [1.5, 14]]] },
  ".": { a: 6, p: [[[3, 11]]] },
  ":": { a: 6, p: [[[3, 4]], [[3, 9]]] },
  ";": { a: 6, p: [[[3, 4]], [[3, 9], [3, 12], [1.5, 14]]] },
  "-": { a: 8, p: [[[1, 6], [8, 6]]] },
  "/": { a: 8, p: [[[7, 0], [1, 12]]] },
  "(": { a: 6, p: [arcpts(8, 6, 3, 6, 90, 270, 8)] },
  ")": { a: 6, p: [arcpts(0, 6, 3, 6, -90, 90, 8)] },
  " ": { a: 6, p: [] },
};

function smooth_w(s: string, sx: number): number {
  let w = 0;
  for (const ch of s) w += (SMOOTH[ch]?.a ?? 6) * sx;
  return w - sx;
}

function draw_smooth(x: number, y: number, s: string, sx: number, sy: number, c: RGB, bold = false): number {
  const w = Math.max(1, Math.round(1.6 * sx)) + (bold ? 1 : 0);
  let cx = x;
  for (const ch of s) {
    const g = SMOOTH[ch];
    if (g) {
      for (const path of g.p) {
        const pts = path.map(([px_, py_]) => [Math.round(cx + px_ * sx), Math.round(y + py_ * sy)] as [number, number]);
        stroke_path(pts, w, c);
      }
    }
    cx += (g?.a ?? 6) * sx;
  }
  return cx;
}

// Round-brush stroke: stamp discs along the path so curves and diagonals come
// out smooth instead of stepped squares (the old thick_line look).
function stroke_path(pts: [number, number][], w: number, c: RGB): void {
  const r = Math.ceil(w / 2);
  const step = Math.max(1, w / 3);
  const stamp = (x: number, y: number) => circle(Math.round(x), Math.round(y), r, c);
  if (pts.length === 1) {
    stamp(pts[0][0], pts[0][1]);
    return;
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k <= n; k++) stamp(x0 + (dx * k) / n, y0 + (dy * k) / n);
  }
}

// ---- stroke font: thin single-stroke caps, smoother than the 5x7 blocks ----
// Glyphs on a 5x7 grid (x 0..4, y 0..6); each glyph is a list of strokes.
const STROKE: Record<string, number[][][]> = {
  A: [[[0, 6], [2, 0], [4, 6]], [[1, 4], [3, 4]]],
  B: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [3, 2], [0, 2]], [[0, 2], [3, 2], [4, 3], [4, 5], [3, 6], [0, 6]]],
  C: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [4, 5], [3, 6], [0, 6]]],
  E: [[[0, 0], [0, 6]], [[0, 0], [4, 0]], [[0, 3], [3, 3]], [[0, 6], [4, 6]]],
  F: [[[0, 0], [0, 6]], [[0, 0], [4, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3], [2, 3]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[2, 0], [2, 6]], [[0, 0], [4, 0]], [[0, 6], [4, 6]]],
  J: [[[3, 0], [3, 5], [2, 6], [1, 6], [0, 5]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0, 3]], [[1, 3], [4, 6]]],
  L: [[[0, 0], [0, 6]], [[0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  P: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]],
  Q: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], [[2, 4], [4, 6]]],
  R: [[[0, 0], [0, 6]], [[0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]], [[2, 3], [4, 6]]],
  S: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  W: [[[0, 0], [1, 6], [2, 3], [3, 6], [4, 0]]],
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  "0": [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  "1": [[[2, 0], [2, 6]], [[1, 1], [2, 0]], [[0, 6], [4, 6]]],
  "2": [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 6], [4, 6]]],
  "3": [[[0, 0], [3, 0], [4, 1], [3, 2], [1, 2]], [[3, 2], [4, 3], [4, 5], [3, 6], [0, 6]]],
  "4": [[[0, 0], [0, 4], [4, 4]], [[3, 0], [3, 6]]],
  "5": [[[4, 0], [0, 0], [0, 2], [3, 2], [4, 3], [4, 5], [3, 6], [0, 6]]],
  "6": [[[3, 0], [1, 0], [0, 2], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3], [3, 2], [1, 2]]],
  "7": [[[0, 0], [4, 0], [2, 6]]],
  "8": [[[1, 0], [3, 0], [4, 1], [3, 2], [1, 2], [0, 1], [1, 0]], [[1, 2], [3, 2], [4, 3], [4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 2]]],
  "9": [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 3], [1, 2], [3, 2]]],
  ".": [[[2, 6], [2, 6]]],
  "·": [[[2, 3], [2, 3]]],
  ",": [[[2, 5], [1, 6]]],
  ":": [[[2, 2], [2, 2]], [[2, 4], [2, 4]]],
  ";": [[[2, 2], [2, 2]], [[2, 4], [1, 6]]],
  "'": [[[2, 0], [1, 2]]],
  '"': [[[1, 0], [1, 1]], [[3, 0], [3, 1]]],
  "!": [[[2, 0], [2, 4]], [[2, 6], [2, 6]]],
  "?": [[[1, 1], [2, 0], [3, 0], [4, 1], [4, 2], [3, 3], [2, 3]], [[2, 6], [2, 6]]],
  "-": [[[0, 3], [4, 3]]],
  "/": [[[4, 0], [0, 6]]],
  "(": [[[2, 0], [1, 1], [1, 5], [2, 6]]],
  ")": [[[2, 0], [3, 1], [3, 5], [2, 6]]],
  "%": [[[0, 0], [0, 1]], [[4, 5], [4, 6]], [[4, 0], [0, 6]]],
  $: [[[2, 0], [2, 6]], [[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  "&": [[[3, 0], [2, 0], [1, 1], [1, 2], [2, 3], [3, 3], [4, 4], [3, 5], [2, 5], [1, 6]]],
  "*": [[[2, 0], [2, 6]], [[0, 2], [4, 2]]],
  "+": [[[2, 1], [2, 5]], [[0, 3], [4, 3]]],
  "=": [[[0, 2], [4, 2]], [[0, 4], [4, 4]]],
  "#": [[[1, 0], [1, 6]], [[3, 0], [3, 6]], [[0, 2], [4, 2]], [[0, 4], [4, 4]]],
  "@": [[[4, 2], [3, 1], [1, 1], [0, 2], [0, 4], [1, 5], [3, 5], [4, 4], [3, 3], [2, 3]]],
  _: [[[0, 6], [4, 6]]],
  // lowercase: x-height y 2..6, ascenders to 0, descenders to 8
  a: [[[1, 2], [3, 2], [4, 3], [4, 6], [1, 6], [0, 5], [0, 3], [1, 2]], [[4, 2], [4, 6]]],
  b: [[[0, 0], [0, 6]], [[0, 4], [3, 4], [4, 5], [3, 6], [0, 6]]],
  c: [[[4, 3], [3, 2], [1, 2], [0, 3], [0, 5], [1, 6], [3, 6], [4, 5]]],
  d: [[[4, 0], [4, 6]], [[4, 4], [1, 4], [0, 5], [1, 6], [3, 6], [4, 5]]],
  e: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 3], [1, 2], [3, 2], [4, 3], [4, 4], [0, 4]]],
  f: [[[2, 0], [1, 0], [1, 6]], [[0, 2], [3, 2]]],
  g: [[[1, 2], [3, 2], [4, 3], [4, 6], [1, 6], [0, 5], [0, 3], [1, 2]], [[4, 6], [4, 8], [2, 8], [1, 7]]],
  h: [[[0, 0], [0, 6]], [[0, 3], [3, 3], [4, 4], [4, 6]]],
  i: [[[2, 2], [2, 6]], [[2, 0], [2, 0]]],
  j: [[[3, 2], [3, 7], [2, 8], [1, 8], [0, 7]], [[3, 0], [3, 0]]],
  k: [[[0, 0], [0, 6]], [[4, 2], [0, 4]], [[1, 4], [4, 6]]],
  l: [[[2, 0], [2, 6]]],
  m: [[[0, 6], [0, 2], [1, 2], [2, 3], [2, 6]], [[2, 3], [3, 2], [4, 3], [4, 6]]],
  n: [[[0, 6], [0, 2], [3, 2], [4, 3], [4, 6]]],
  o: [[[1, 2], [3, 2], [4, 3], [4, 5], [3, 6], [1, 6], [0, 5], [0, 3], [1, 2]]],
  p: [[[0, 2], [0, 8]], [[0, 4], [3, 4], [4, 5], [3, 6], [0, 6]]],
  q: [[[4, 2], [4, 8]], [[4, 4], [1, 4], [0, 5], [1, 6], [3, 6], [4, 5]]],
  r: [[[0, 6], [0, 2]], [[0, 3], [2, 3], [3, 4], [4, 5]]],
  s: [[[4, 2], [3, 2], [1, 2], [0, 3], [0, 4], [1, 4], [3, 4], [4, 5], [3, 6], [1, 6], [0, 6]]],
  t: [[[2, 1], [2, 6]], [[0, 3], [4, 3]]],
  u: [[[0, 2], [0, 5], [1, 6], [3, 6], [4, 5], [4, 2]]],
  v: [[[0, 2], [2, 6], [4, 2]]],
  w: [[[0, 2], [1, 6], [2, 4], [3, 6], [4, 2]]],
  x: [[[0, 2], [4, 6]], [[4, 2], [0, 6]]],
  y: [[[0, 2], [2, 5], [4, 2]], [[2, 5], [2, 8], [1, 8], [0, 7]]],
  z: [[[0, 2], [4, 2], [0, 6], [4, 6]]],
  " ": [],
};

function stroke_w(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function thick_line(x0: number, y0: number, x1: number, y1: number, c: RGB, w: number): void {
  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < w; dy++) {
      line(x0 + dx, y0 + dy, x1 + dx, y1 + dy, c);
    }
  }
}

// ---- bold serif face: the STROKE glyphs, drawn heavy with a round brush ----
// The screenshot the user sent (a top news-29 entry) sets the type: a proper
// bold newspaper serif — thick verticals, thin horizontals, serif feet.
// Same glyphs as the thin v2 stroke face, but each segment gets its own
// weight by orientation (vertical 0.55u, horizontal 0.3u, diagonal 0.45u),
// stamped with the round brush, plus small serif feet at vertical-stem ends.
// The user said the type was far too thick twice (v7, v8), so the weights
// and feet keep getting thinner until the page reads like the reference.
function serif_w(s: string, sx: number): number {
  return s.length * 6 * sx - sx;
}

function draw_serif(x: number, y: number, s: string, sx: number, sy: number, c: RGB, bold = false): number {
  const wv = Math.max(1, Math.round(0.55 * sx)) + (bold ? 1 : 0);
  const wh = Math.max(1, Math.round(0.3 * sx)) + (bold ? 1 : 0);
  const wd = Math.max(1, Math.round(0.45 * sx)) + (bold ? 1 : 0);
  const foot_w = Math.max(1, Math.round(0.35 * sx));
  const foot_half = 0.6 * sx;
  let cx = x;
  for (const ch of s) {
    const strokes = STROKE[ch] ?? [];
    for (const stroke of strokes) {
      // round the points like draw_smooth does: px() ignores fractional
      // indices, so unrounded points draw nothing and leave ghost dots.
      const pts = stroke.map(([px_, py_]) => [Math.round(cx + px_ * sx), Math.round(y + py_ * sy)] as [number, number]);
      for (let i = 0; i + 1 < pts.length; i++) {
        const dx = stroke[i + 1][0] - stroke[i][0];
        const dy = stroke[i + 1][1] - stroke[i][1];
        const w = dx === 0 ? wv : dy === 0 ? wh : wd;
        stroke_path([pts[i], pts[i + 1]], w, c);
        if (dx === 0 && Math.abs(dy) >= 3) {
          // serif feet at both ends of a vertical stem
          for (const p of [pts[i], pts[i + 1]]) {
            stroke_path([[p[0] - foot_half, p[1]], [p[0] + foot_half, p[1]]], foot_w, c);
          }
        }
      }
      // round the joints between segments
      for (let i = 1; i + 1 < pts.length; i++) {
        circle(pts[i][0], pts[i][1], Math.ceil(wd / 2), c);
      }
      if (pts.length === 1) circle(pts[0][0], pts[0][1], Math.ceil(wv / 2), c);
    }
    cx += 6 * sx;
  }
  return cx;
}

function serif_para(x: number, y: number, s: string, sx: number, sy: number, max_w: number, c: RGB, lh?: number, bold = false): number {
  const lineH = lh ?? 15 * sy + 2;
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const t = (cur + " " + wd).trim();
    if (serif_w(t, sx) <= max_w) cur = t;
    else {
      if (cur) lines.push(cur);
      cur = wd;
    }
  }
  if (cur) lines.push(cur);
  for (const ln of lines) {
    draw_serif(x, y, ln, sx, sy, c, bold);
    y += lineH;
  }
  return y;
}

function draw_stroke_text(x: number, y: number, s: string, scale: number, c: RGB, bold = false): number {
  s = s.toUpperCase();
  let w: number;
  if (scale === 1) w = bold ? 2 : 1;
  else w = (scale <= 3 ? 2 : 3) + (bold ? 1 : 0);
  let cx = x;
  for (const ch of s) {
    const strokes = STROKE[ch] ?? [];
    for (const stroke of strokes) {
      const pts = stroke.map(([px_, py_]) => [cx + px_ * scale, y + py_ * scale] as [number, number]);
      for (let i = 0; i + 1 < pts.length; i++) {
        // serif-like contrast: vertical stems one pixel thicker than horizontals
        const seg_w = pts[i][0] === pts[i + 1][0] ? w + 1 : w;
        thick_line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, seg_w);
        if (pts[i][0] === pts[i + 1][0] && scale >= 2) {
          // serif feet at both ends of a vertical stem
          const foot = Math.floor(scale / 2) + 1;
          const ft = scale <= 3 ? 1 : 2;
          for (const fy of [pts[i][1], pts[i + 1][1]]) {
            thick_line(pts[i][0] - foot, fy, pts[i][0] + foot, fy, c, ft);
          }
        }
      }
      if (pts.length === 1) rect(pts[0][0], pts[0][1], w, w, c);
    }
    cx += 6 * scale;
  }
  return cx;
}

// ---- mixed-case text: same stroke glyphs + lowercase, separate x/y scale ----
// The winner's masthead is a tall condensed mixed-case serif; the stroke font
// is wide (advance 6 units per 7-unit cap height), so a big one-line date
// only fits with a narrow x scale and a tall y scale.
function mixed_w(s: string, sx: number): number {
  return smooth_w(s, sx);
}

function draw_mixed(x: number, y: number, s: string, sx: number, sy: number, c: RGB, bold = false): number {
  // v4: "tulisan biasa" — the smooth vector face, not the blocky bitmap face.
  return draw_smooth(x, y, s, sx, sy, c, bold);
}

function mixed_para(x: number, y: number, s: string, sx: number, sy: number, max_w: number, c: RGB, lh?: number, bold = false): number {
  const lineH = lh ?? 15 * sy + 2;
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const t = (cur + " " + wd).trim();
    if (mixed_w(t, sx) <= max_w) cur = t;
    else {
      if (cur) lines.push(cur);
      cur = wd;
    }
  }
  if (cur) lines.push(cur);
  for (const ln of lines) {
    draw_mixed(x, y, ln, sx, sy, c, bold);
    y += lineH;
  }
  return y;
}

function stroke_para(x: number, y: number, s: string, scale: number, max_w: number, c: RGB, lh?: number, bold = false): number {
  const lineH = lh ?? 9 * scale;
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const t = (cur + " " + wd).trim();
    if (stroke_w(t, scale) <= max_w) cur = t;
    else {
      if (cur) lines.push(cur);
      cur = wd;
    }
  }
  if (cur) lines.push(cur);
  for (const ln of lines) {
    draw_stroke_text(x, y, ln, scale, c, bold);
    y += lineH;
  }
  return y;
}

function para(x: number, y: number, s: string, scale: number, max_w: number, c: RGB, lh?: number, bold = false): number {
  // v3: bitmap face (same wrapping as the stroke version it replaces).
  const lineH = lh ?? 9 * scale;
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const t = (cur + " " + wd).trim();
    if (text_w(t, scale) <= max_w) cur = t;
    else {
      if (cur) lines.push(cur);
      cur = wd;
    }
  }
  if (cur) lines.push(cur);
  for (const ln of lines) {
    draw_text(x, y, ln, scale, c, bold);
    y += lineH;
  }
  return y;
}

function center_text(y: number, s: string, scale: number, c: RGB, bold = false): void {
  draw_text(Math.floor((W - text_w(s, scale)) / 2), y, s, scale, c, bold);
}

// ---- PNG encoder (zlib + CRC32) ----
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function png_chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function png_bytes(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let yy = 0; yy < H; yy++) {
    raw[yy * (1 + W * 3)] = 0;
    Buffer.from(buf.buffer, yy * W * 3, W * 3).copy(raw, yy * (1 + W * 3) + 1);
  }
  const comp = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    png_chunk("IHDR", ihdr),
    png_chunk("IDAT", comp),
    png_chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- flat-vector scenes (heroes) ----
function scene_kunar(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [232, 222, 200]);
  // grey smoke puffs behind the blast
  circle(x + q(w * 0.8), y + q(h * 0.2), q(w * 0.045), [150, 148, 142]);
  circle(x + q(w * 0.86), y + q(h * 0.1), q(w * 0.032), [150, 148, 142]);
  circle(x + q(w * 0.72), y + q(h * 0.28), q(w * 0.028), [150, 148, 142]);
  // school: white walls, red roof, navy door and windows
  const sx = x + q(w * 0.04);
  const sy = y + q(h * 0.42);
  const sw = q(w * 0.34);
  const sh = q(h * 0.38);
  poly([[sx, sy], [sx + sw, sy], [sx + sw + q(w * 0.02), sy + q(h * 0.12)], [sx - q(w * 0.02), sy + q(h * 0.12)]], RED);
  rect(sx, sy + q(h * 0.12), sw, sh, WHITE);
  border(sx, sy + q(h * 0.12), sw, sh, NAVY, 2);
  rect(sx + q(sw * 0.44), sy + q(h * 0.26), q(sw * 0.16), q(sh * 0.55), NAVY);
  rect(sx + q(sw * 0.1), sy + q(h * 0.18), q(sw * 0.14), q(sh * 0.3), NAVY);
  rect(sx + q(sw * 0.76), sy + q(h * 0.18), q(sw * 0.14), q(sh * 0.3), NAVY);
  // explosion burst beside the school
  const bx = x + q(w * 0.66);
  const by = y + q(h * 0.4);
  const Rr = q(h * 0.34);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const r1 = i % 2 === 0 ? Rr : q(Rr * 0.55);
    poly(
      [
        [bx, by],
        [bx + q(Math.cos(a - 0.22) * r1), by + q(Math.sin(a - 0.22) * r1)],
        [bx + q(Math.cos(a + 0.22) * r1), by + q(Math.sin(a + 0.22) * r1)],
      ],
      ORANGE
    );
  }
  circle(bx, by, q(Rr * 0.38), YELLOW);
  circle(bx, by, q(Rr * 0.19), WHITE);
  // rubble
  for (const rx of [0.42, 0.6, 0.86]) {
    poly([[x + q(w * rx), y + h - 8], [x + q(w * rx) + 8, y + h - 18], [x + q(w * rx) + 16, y + h - 8]], [120, 112, 98]);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_drones(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, SKY);
  // stars
  for (const [fx, fy] of [[0.07, 0.12], [0.24, 0.25], [0.48, 0.09], [0.72, 0.18], [0.9, 0.11], [0.15, 0.34], [0.38, 0.3], [0.62, 0.09], [0.82, 0.32], [0.32, 0.14], [0.56, 0.34]] as [number, number][]) {
    px(x + q(w * fx), y + q(h * fy), WHITE);
    px(x + q(w * fx) + 1, y + q(h * fy), WHITE);
  }
  // moon
  circle(x + q(w * 0.88), y + q(h * 0.22), q(w * 0.05), YELLOW);
  circle(x + q(w * 0.85), y + q(h * 0.17), q(w * 0.013), [230, 180, 40]);
  circle(x + q(w * 0.9), y + q(h * 0.28), q(w * 0.01), [230, 180, 40]);
  // three drone silhouettes (dark ellipse + body + rotor dots)
  for (const [fx, fy, s] of [[0.22, 0.34, 1], [0.5, 0.52, 1], [0.34, 0.64, 0.7]] as [number, number, number][]) {
    const dx = x + q(w * fx);
    const dy = y + q(h * fy);
    ellipse(dx, dy, q(w * 0.07 * s), q(h * 0.07 * s), [12, 16, 28]);
    rect(dx - q(w * 0.022 * s), dy - 3, q(w * 0.044 * s), 6, [60, 70, 95]);
    circle(dx - q(w * 0.062 * s), dy - 2, 2, [120, 130, 145]);
    circle(dx + q(w * 0.062 * s), dy - 2, 2, [120, 130, 145]);
    // dotted trail
    for (let i = 1; i <= 5; i++) px(dx - q(w * (0.08 + i * 0.022) * s), dy + 2, LGREY);
  }
  // city skyline below
  rect(x, y + h - 22, w, 22, [20, 30, 55]);
  for (const [fx, fh] of [[0.03, 12], [0.16, 18], [0.3, 10], [0.44, 16], [0.62, 12], [0.78, 18], [0.9, 10]] as [number, number][]) {
    rect(x + q(w * fx), y + h - 22 - fh, q(w * 0.075), fh, [20, 30, 55]);
  }
  for (const fx of [0.05, 0.18, 0.32, 0.46, 0.64, 0.8, 0.93]) {
    rect(x + q(w * fx), y + h - 16, 4, 4, YELLOW);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_taiwan(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [214, 226, 235]);
  circle(x + q(w * 0.9), y + q(h * 0.2), q(w * 0.045), YELLOW);
  // two warplanes crossing the sky
  for (const [fx, fy] of [[0.58, 0.18], [0.72, 0.34]] as [number, number][]) {
    const jx = x + q(w * fx);
    const jy = y + q(h * fy);
    poly([[jx, jy], [jx + q(w * 0.11), jy + q(h * 0.07)], [jx + q(w * 0.02), jy + q(h * 0.11)]], [40, 48, 64]);
    poly([[jx + q(w * 0.03), jy - q(h * 0.07)], [jx + q(w * 0.06), jy + q(h * 0.07)], [jx + q(w * 0.04), jy + q(h * 0.09)]], [40, 48, 64]);
  }
  // ballot box with a checked ballot
  const bx = x + q(w * 0.1);
  const by = y + q(h * 0.38);
  const bw = q(w * 0.24);
  const bh = q(h * 0.44);
  rect(bx, by, bw, bh, TEAL);
  border(bx, by, bw, bh, INK, 2);
  rect(bx + q(bw * 0.36), by - q(h * 0.07), q(bw * 0.28), q(h * 0.13), WHITE);
  border(bx + q(bw * 0.36), by - q(h * 0.07), q(bw * 0.28), q(h * 0.13), INK, 2);
  line(bx + q(bw * 0.4), by - q(h * 0.02), bx + q(bw * 0.48), by + q(h * 0.03), RED);
  line(bx + q(bw * 0.48), by + q(h * 0.03), bx + q(bw * 0.6), by - q(h * 0.05), RED);
  rect(bx + q(bw * 0.24), by + q(bh * 0.55), q(bw * 0.52), q(h * 0.09), WHITE);
  draw_text(bx + q(bw * 0.28), by + q(bh * 0.56), "VOTE", 1, INK, true);
  // flag poles below
  for (const fx of [0.48, 0.6, 0.72, 0.84]) {
    const fx_ = x + q(w * fx);
    vline(fx_, y + q(h * 0.58), q(h * 0.24), INK, 2);
    poly([[fx_, y + q(h * 0.58)], [fx_ + q(w * 0.05), y + q(h * 0.63)], [fx_, y + q(h * 0.68)]], RED);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

// ---- flat-vector scenes (mid cards): one drawn scene per card ----
function scene_ship(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [214, 226, 235]);
  circle(x + q(w * 0.85), y + q(h * 0.18), q(w * 0.04), YELLOW);
  // cargo ship: navy hull, gold + white + red containers
  const hy = y + q(h * 0.52);
  poly([[x + q(w * 0.06), hy], [x + q(w * 0.94), hy], [x + q(w * 0.86), hy + q(h * 0.22)], [x + q(w * 0.14), hy + q(h * 0.22)]], NAVY);
  rect(x + q(w * 0.14), hy - q(h * 0.22), q(w * 0.18), q(h * 0.22), GOLD);
  rect(x + q(w * 0.36), hy - q(h * 0.16), q(w * 0.18), q(h * 0.16), WHITE);
  rect(x + q(w * 0.58), hy - q(h * 0.22), q(w * 0.18), q(h * 0.22), [200, 60, 50]);
  for (const fx of [0.06, 0.3, 0.54, 0.78]) {
    poly([[x + q(w * fx), y + h - 8], [x + q(w * fx) + 6, y + h - 13], [x + q(w * fx) + 12, y + h - 8]], [40, 90, 120]);
  }
  rect(x, y + h - 6, w, 6, [40, 90, 120]);
}

function scene_missile(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [70, 82, 120]);
  circle(x + q(w * 0.82), y + q(h * 0.2), q(w * 0.035), [245, 220, 160]);
  // skyline
  for (const [fx, fh] of [[0.04, 0.3], [0.2, 0.45], [0.38, 0.26], [0.56, 0.4], [0.74, 0.3], [0.88, 0.36]] as [number, number][]) {
    rect(x + q(w * fx), y + h - q(h * fh) - 8, q(w * 0.1), q(h * fh), [30, 38, 60]);
  }
  // incoming missile with flame trail
  const mx = x + q(w * 0.3);
  const my = y + q(h * 0.22);
  line(mx, my, mx + q(w * 0.1), my + q(h * 0.14), WHITE);
  line(mx, my, mx + q(w * 0.2), my + q(h * 0.28), [255, 200, 120]);
  poly([[mx + q(w * 0.02), my], [mx + q(w * 0.06), my - 5], [mx + q(w * 0.05), my + 6]], [220, 60, 40]);
  // interceptor streak up
  line(x + q(w * 0.62), y + q(h * 0.85), x + q(w * 0.55), y + q(h * 0.35), YELLOW);
  circle(x + q(w * 0.55), y + q(h * 0.33), 3, YELLOW);
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_msf(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [232, 222, 200]);
  // aid tent: white canvas, red cross
  const tx = x + q(w * 0.14);
  const ty = y + q(h * 0.3);
  const tw = q(w * 0.5);
  const th = q(h * 0.5);
  poly([[tx, ty + q(th * 0.4)], [tx + q(tw * 0.5), ty], [tx + tw, ty + q(th * 0.4)]], [200, 60, 50]);
  rect(tx, ty + q(th * 0.4), tw, q(th * 0.6), WHITE);
  border(tx, ty + q(th * 0.4), tw, q(th * 0.6), NAVY, 2);
  rect(tx + q(tw * 0.42), ty + q(th * 0.55), q(tw * 0.16), q(th * 0.3), RED);
  rect(tx + q(tw * 0.32), ty + q(th * 0.65), q(tw * 0.36), q(th * 0.12), RED);
  // flag pole with red cross
  vline(x + q(w * 0.78), y + q(h * 0.18), q(h * 0.5), INK, 2);
  rect(x + q(w * 0.78), y + q(h * 0.18), q(w * 0.12), q(h * 0.16), WHITE);
  border(x + q(w * 0.78), y + q(h * 0.18), q(w * 0.12), q(h * 0.16), RED, 1);
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_parliament(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [238, 231, 214]);
  // dome + columns + steps
  const cx = x + q(w * 0.5);
  const by = y + h - 10;
  circle(cx, y + q(h * 0.34), q(w * 0.09), TEAL);
  rect(cx - q(w * 0.09), y + q(h * 0.34), q(w * 0.18), q(h * 0.08), TEAL);
  rect(x + q(w * 0.16), y + q(h * 0.42), q(w * 0.68), q(h * 0.32), [210, 195, 165]);
  border(x + q(w * 0.16), y + q(h * 0.42), q(w * 0.68), q(h * 0.32), INK, 2);
  for (const fx of [0.24, 0.38, 0.52, 0.66]) {
    rect(x + q(w * fx), y + q(h * 0.46), q(w * 0.03), q(h * 0.24), WHITE);
  }
  rect(x + q(w * 0.12), by - 4, q(w * 0.76), 4, INK);
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_ballot(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [214, 226, 235]);
  // ballot box, big
  const bx = x + q(w * 0.3);
  const by = y + q(h * 0.3);
  const bw = q(w * 0.4);
  const bh = q(h * 0.5);
  rect(bx, by, bw, bh, NAVY2);
  border(bx, by, bw, bh, INK, 2);
  rect(bx + q(bw * 0.3), by - q(h * 0.12), q(bw * 0.4), q(h * 0.14), WHITE);
  border(bx + q(bw * 0.3), by - q(h * 0.12), q(bw * 0.4), q(h * 0.14), INK, 2);
  line(bx + q(bw * 0.36), by - q(h * 0.04), bx + q(bw * 0.46), by + q(h * 0.04), RED);
  line(bx + q(bw * 0.46), by + q(h * 0.04), bx + q(bw * 0.6), by - q(h * 0.08), RED);
  rect(bx + q(bw * 0.2), by + q(bh * 0.6), q(bw * 0.6), q(h * 0.1), WHITE);
  // flags on both sides
  for (const fx of [0.06, 0.84]) {
    const fx_ = x + q(w * fx);
    vline(fx_, y + q(h * 0.2), q(h * 0.6), INK, 2);
    poly([[fx_, y + q(h * 0.2)], [fx_ + q(w * 0.09), y + q(h * 0.27)], [fx_, y + q(h * 0.34)]], RED);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_reichstag(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [238, 231, 214]);
  // glass dome + long facade
  const cx = x + q(w * 0.5);
  circle(cx, y + q(h * 0.42), q(w * 0.1), [120, 170, 200]);
  rect(cx - q(w * 0.1), y + q(h * 0.42), q(w * 0.2), q(h * 0.06), [120, 170, 200]);
  rect(x + q(w * 0.08), y + q(h * 0.48), q(w * 0.84), q(h * 0.28), [200, 185, 150]);
  border(x + q(w * 0.08), y + q(h * 0.48), q(w * 0.84), q(h * 0.28), INK, 2);
  for (const fx of [0.16, 0.3, 0.44, 0.58, 0.72, 0.84]) {
    rect(x + q(w * fx), y + q(h * 0.52), q(w * 0.03), q(h * 0.2), WHITE);
  }
  // euro coin
  circle(x + q(w * 0.88), y + q(h * 0.2), q(w * 0.05), GOLD);
  draw_text(x + q(w * 0.88) - 3, y + q(h * 0.2) - 3, "E", 1, INK, true);
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_scales(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [238, 231, 214]);
  const cx = x + q(w * 0.5);
  const top = y + q(h * 0.14);
  const bot = y + q(h * 0.82);
  rect(cx - 1, top, 2, bot - top, INK);
  rect(x + q(w * 0.28), top, q(w * 0.44), 3, INK);
  poly([[cx - q(w * 0.2), top + 4], [cx - q(w * 0.13), top + 4], [cx - q(w * 0.165), top + q(h * 0.3)]], GOLD);
  poly([[cx + q(w * 0.13), top + 4], [cx + q(w * 0.2), top + 4], [cx + q(w * 0.165), top + q(h * 0.3)]], GOLD);
  rect(cx - q(w * 0.14), bot - 4, q(w * 0.28), 4, INK);
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_pagoda(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [245, 225, 190]);
  circle(x + q(w * 0.8), y + q(h * 0.2), q(w * 0.045), [240, 120, 40]);
  // three-tier pagoda
  const cx = x + q(w * 0.42);
  for (let i = 0; i < 3; i++) {
    const tw = q(w * (0.34 - i * 0.07));
    const ty = y + q(h * (0.28 + i * 0.18));
    rect(cx - q(tw / 2), ty, tw, q(h * 0.1), [150, 40, 30]);
    poly([[cx - q(tw / 2) - 6, ty], [cx + q(tw / 2) + 6, ty], [cx + q(tw / 2), ty + q(h * 0.06)], [cx - q(tw / 2), ty + q(h * 0.06)]], [120, 30, 25]);
  }
  rect(cx - 3, y + q(h * 0.2), 6, q(h * 0.1), GOLD);
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_storm(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [70, 82, 110]);
  // house
  const hx = x + q(w * 0.12);
  const hy = y + q(h * 0.42);
  poly([[hx, hy], [hx + q(w * 0.2), hy - q(h * 0.18)], [hx + q(w * 0.4), hy]], RED);
  rect(hx + q(w * 0.04), hy, q(w * 0.32), q(h * 0.34), WHITE);
  rect(hx + q(w * 0.16), hy + q(h * 0.16), q(w * 0.08), q(h * 0.18), NAVY);
  // storm cloud + lightning
  ellipse(x + q(w * 0.68), y + q(h * 0.26), q(w * 0.16), q(h * 0.14), [40, 48, 64]);
  ellipse(x + q(w * 0.56), y + q(h * 0.32), q(w * 0.1), q(h * 0.1), [40, 48, 64]);
  ellipse(x + q(w * 0.8), y + q(h * 0.32), q(w * 0.1), q(h * 0.1), [40, 48, 64]);
  poly([[x + q(w * 0.68), y + q(h * 0.34)], [x + q(w * 0.6), y + q(h * 0.56)], [x + q(w * 0.66), y + q(h * 0.56)], [x + q(w * 0.62), y + q(h * 0.72)], [x + q(w * 0.74), y + q(h * 0.46)], [x + q(w * 0.68), y + q(h * 0.46)]], YELLOW);
  // rain
  for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    line(x + q(w * fx), y + q(h * 0.6), x + q(w * fx) - 3, y + q(h * 0.75), [150, 180, 210]);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_quake(x: number, y: number, w: number, h: number): void {
  const q = (v: number) => Math.round(v);
  rect(x, y, w, h, [238, 231, 214]);
  // cracked tower
  const bx = x + q(w * 0.3);
  const by = y + q(h * 0.14);
  const bw = q(w * 0.34);
  const bh = q(h * 0.62);
  rect(bx, by, bw, bh, [180, 170, 150]);
  border(bx, by, bw, bh, INK, 2);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      rect(bx + q(bw * (0.14 + c * 0.28)), by + q(bh * (0.12 + r * 0.26)), q(bw * 0.12), q(bh * 0.1), [90, 100, 120]);
    }
  }
  // zigzag crack
  const cx0 = bx + q(bw * 0.5);
  line(cx0, by, cx0 - 6, by + q(bh * 0.3), INK);
  line(cx0 - 6, by + q(bh * 0.3), cx0 + 6, by + q(bh * 0.55), INK);
  line(cx0 + 6, by + q(bh * 0.55), cx0 - 4, by + bh, INK);
  // dust + rubble
  circle(x + q(w * 0.78), y + q(h * 0.3), q(w * 0.05), [200, 195, 185]);
  circle(x + q(w * 0.86), y + q(h * 0.42), q(w * 0.035), [200, 195, 185]);
  poly([[x + q(w * 0.72), y + h - 8], [x + q(w * 0.72) + 10, y + h - 20], [x + q(w * 0.72) + 20, y + h - 8]], [120, 112, 98]);
  rect(x, y + h - 8, w, 8, SAND);
}

function tag(right: number, y: number, s: string, c: RGB): number {
  const w = Math.round(plain_w(s, 1.5)) + 12;
  const x = Math.round(right - w);
  rect(x, y, w, 14, c);
  draw_plain(x + 6, y + 2, s, 1.5, 1.5, WHITE, false);
  return w;
}

const HERO_H = 236;

function hero(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, num: number, place: string, field: string, headline: string, body: string, why: string, tag_s: string, tag_c: RGB): void {
  border(x, y, w, HERO_H, LGREY, 2);
  scene(x + 2, y + 2, w - 4, 88);
  rect(x, y + 88, w, 16, NAVY);
  draw_text(x + 8, y + 93, `${num} / ${place} / ${field}`, 1, WHITE, true);
  let yy = y + 108;
  yy = mixed_para(x + 8, yy, headline, 2, 3, w - 16, INK, 28, true);
  yy += 2;
  yy = mixed_para(x + 8, yy, body, 1.5, 2, w - 16, GREY, 18);
  yy += 3;
  draw_text(x + 8, yy, "WHY IT MATTERS", 1, RED, true);
  yy += 9;
  yy = mixed_para(x + 8, yy, why, 1, 1, w - 16, INK, 9, true);
  tag(x + w - 78, y + 91, tag_s, tag_c);
}

function icon_draw(x: number, y: number, s: number, field: string, c: RGB): void {
  // small flat-vector icon, ~40x40 box at (x,y), accent colour c.
  // keyed by the card's field so each of the 12 cards gets its own picture.
  if (field === "CHESS") {
    for (let r = 0; r < 4; r++) {
      for (let cc = 0; cc < 4; cc++) {
        if ((r + cc) % 2 === 0) rect(x + cc * 10, y + r * 10, 10, 10, INK);
      }
    }
    circle(x + 15, y + 12, 5, WHITE);
    rect(x + 12, y + 18, 6, 8, WHITE);
    rect(x + 8, y + 26, 14, 4, WHITE);
  } else if (field === "MIGRATION") {
    circle(x + 12, y + 10, 6, c);
    rect(x + 9, y + 17, 6, 14, c);
    rect(x + 4, y + 20, 5, 12, c);
    rect(x + 15, y + 20, 5, 12, c);
    poly([[x + 22, y + 14], [x + 38, y + 14], [x + 38, y + 20], [x + 22, y + 20]], c);
    poly([[x + 38, y + 8], [x + 38, y + 26], [x + 30, y + 17]], c);
  } else if (field === "LAW") {
    rect(x + 19, y + 4, 2, 30, c);
    rect(x + 6, y + 8, 28, 3, c);
    poly([[x + 4, y + 11], [x + 12, y + 11], [x + 8, y + 20]], c);
    poly([[x + 28, y + 11], [x + 36, y + 11], [x + 32, y + 20]], c);
    rect(x + 14, y + 34, 12, 3, c);
  } else if (field === "ENVIRONMENT") {
    poly([[x + 4, y + 18], [x + 36, y + 18], [x + 30, y + 30], [x + 10, y + 30]], c);
    rect(x + 14, y + 8, 4, 10, c);
    rect(x + 22, y + 6, 4, 12, c);
    for (const wx of [x + 2, x + 14, x + 26]) {
      poly([[wx, y + 34], [wx + 4, y + 31], [wx + 8, y + 34]], [40, 90, 120]);
    }
  } else if (field === "POLITICS") {
    poly([[x + 6, y + 16], [x + 20, y + 4], [x + 34, y + 16]], c);
    rect(x + 8, y + 16, 24, 16, c);
    for (const px_ of [x + 11, x + 18, x + 25]) rect(px_, y + 20, 4, 12, WHITE);
    rect(x + 4, y + 32, 32, 3, c);
  } else if (field === "LABOUR") {
    rect(x + 6, y + 14, 28, 20, c);
    poly([[x + 6, y + 14], [x + 20, y + 4], [x + 34, y + 14]], c);
    rect(x + 12, y + 20, 5, 6, WHITE);
    rect(x + 22, y + 20, 5, 6, WHITE);
    rect(x + 4, y + 34, 32, 3, c);
  } else if (field === "SPORT") {
    circle(x + 20, y + 20, 14, c);
    poly([[x + 8, y + 12], [x + 20, y + 20], [x + 32, y + 12]], WHITE);
    poly([[x + 8, y + 28], [x + 20, y + 20], [x + 32, y + 28]], WHITE);
    rect(x + 2, y + 6, 6, 2, c);
    rect(x + 32, y + 34, 6, 2, c);
  } else if (field === "DEFENCE") {
    poly([[x + 20, y + 4], [x + 34, y + 10], [x + 34, y + 22], [x + 20, y + 36], [x + 6, y + 22], [x + 6, y + 10]], c);
    poly([[x + 14, y + 12], [x + 20, y + 9], [x + 26, y + 12], [x + 26, y + 22], [x + 20, y + 28], [x + 14, y + 22]], WHITE);
  } else if (field === "DISASTER") {
    poly([[x + 20, y + 4], [x + 28, y + 16], [x + 34, y + 14], [x + 30, y + 28], [x + 20, y + 36], [x + 10, y + 28], [x + 6, y + 14], [x + 12, y + 16]], [220, 80, 20]);
    poly([[x + 20, y + 18], [x + 24, y + 24], [x + 20, y + 30], [x + 16, y + 24]], YELLOW);
  } else if (field === "WAR") {
    poly([[x + 20, y + 4], [x + 26, y + 14], [x + 24, y + 30], [x + 16, y + 30], [x + 14, y + 14]], c);
    poly([[x + 14, y + 18], [x + 8, y + 26], [x + 14, y + 24]], c);
    poly([[x + 26, y + 18], [x + 32, y + 26], [x + 26, y + 24]], c);
    circle(x + 20, y + 12, 3, WHITE);
    poly([[x + 16, y + 32], [x + 20, y + 38], [x + 24, y + 32]], [220, 80, 20]);
  } else if (field === "SHIP") {
    // cargo ship on waves
    poly([[x + 2, y + 20], [x + 38, y + 20], [x + 32, y + 32], [x + 8, y + 32]], c);
    rect(x + 8, y + 8, 10, 12, GOLD);
    rect(x + 22, y + 12, 10, 8, WHITE);
    for (const wx of [x + 2, x + 14, x + 26]) {
      poly([[wx, y + 38], [wx + 4, y + 35], [wx + 8, y + 38]], [40, 90, 120]);
    }
  } else if (field === "AID") {
    // red cross in a white disc
    circle(x + 20, y + 20, 16, WHITE);
    border(x + 4, y + 4, 32, 32, c, 2);
    rect(x + 17, y + 9, 6, 22, RED);
    rect(x + 9, y + 17, 22, 6, RED);
  } else if (field === "VOTE") {
    // ballot box with a checked ballot
    rect(x + 8, y + 16, 24, 20, c);
    border(x + 8, y + 16, 24, 20, INK, 2);
    rect(x + 14, y + 8, 12, 10, WHITE);
    border(x + 14, y + 8, 12, 10, INK, 2);
    line(x + 16, y + 13, x + 19, y + 16, RED);
    line(x + 19, y + 16, x + 24, y + 10, RED);
    rect(x + 14, y + 24, 12, 4, WHITE);
  } else if (field === "STORM") {
    // cloud with a lightning bolt
    ellipse(x + 20, y + 16, 14, 9, [90, 110, 130]);
    ellipse(x + 12, y + 18, 8, 6, [90, 110, 130]);
    ellipse(x + 28, y + 18, 8, 6, [90, 110, 130]);
    poly([[x + 22, y + 22], [x + 16, y + 34], [x + 21, y + 34], [x + 18, y + 40], [x + 26, y + 28], [x + 21, y + 28]], YELLOW);
  } else {
    circle(x + 20, y + 20, 14, c);
    draw_text(x + 16, y + 15, "?", 2, WHITE, true);
  }
}

const CARD_H = 150;

function card(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, num: number, place: string, field: string, headline: string, body: string, tag_s: string, tag_c: RGB, bar_c: RGB): void {
  border(x, y, w, CARD_H, LGREY, 2);
  scene(x + 2, y + 2, w - 4, 62);
  draw_text(x + 6, y + 68, `${num} / ${place} / ${field}`, 1, bar_c, true);
  let yy = y + 82;
  yy = mixed_para(x + 6, yy, headline, 2, 2, w - 12, INK, 20, true);
  yy += 1;
  yy = mixed_para(x + 6, yy, body, 1, 1, w - 12, GREY, 9, true);
  tag(x + w - 62, y + CARD_H - 14, tag_s, tag_c);
}

// ---- page (v3): "THE WORLD TODAY" — my own template, numbers-first ----
// Masthead is the paper's name, not the date; one lead story, two secondaries,
// six giant numbers, then the rest of the day as a flat numbered list. No map,
// no hero grid, no region tabs, no UTC strip — the winner's structure,
// deliberately not copied. All text is the normal 5x7 bitmap face.

function lead(x: number, y: number, w: number, h: number): void {
  border(x, y, w, h, LGREY, 2);
  scene_kunar(x + 2, y + 2, 340, h - 4);
  const tx = x + 356;
  const tw = w - 356 - 14;
  draw_serif(tx, y + 8, "1 / LEAD - KUNAR, SOUTH ASIA", 1.5, 1.5, RED, false);
  tag(x + w - 4, y + 6, "REPORTED", NAVY);
  let yy = y + 22;
  yy = serif_para(tx, yy, "School blast kills 10 pupils", 3, 4, tw, INK, 50, true);
  yy += 10;
  yy = serif_para(tx, yy, "Blast by a school in Kunar; 110 hurt, mostly children. Toll reports differ: 7 to 10 killed.", 2, 2, tw, GREY, 32, false);
  yy += 10;
  draw_serif(tx, yy, "WHY IT MATTERS", 1.5, 1.5, RED, false);
  yy += 12;
  yy = serif_para(tx, yy, "Mining explosives stored beside a school.", 2, 2, tw, INK, 32, false);
}

function secondary(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, num: number, place: string, field: string, headline: string, body: string, tag_s: string, tag_c: RGB): void {
  border(x, y, w, 172, LGREY, 2);
  scene(x + 2, y + 2, w - 4, 84);
  rect(x, y + 86, w, 16, NAVY);
  draw_serif(x + 8, y + 91, `${num} / ${place} / ${field}`, 1.5, 1.5, WHITE, false);
  tag(x + w - 4, y + 88, tag_s, tag_c);
  let yy = y + 112;
  yy = serif_para(x + 8, yy, headline, 2, 3, w - 16, INK, 24, true);
  yy += 5;
  yy = serif_para(x + 8, yy, body, 1.5, 1.5, w - 16, GREY, 25, false);
}

function numcell(x: number, y: number, v: string, label: string, story: string, accent: RGB): void {
  border(x, y, 330, 96, LGREY, 2);
  rect(x, y, 6, 96, accent);
  draw_serif(x + 16, y + 8, v, 6, 6, accent, true);
  draw_serif(x + 16, y + 56, label, 1.5, 1.5, INK, false);
  serif_para(x + 16, y + 72, story, 1.5, 1.5, 300, GREY, 25, false);
}

// ---- v10: a plain, ordinary sans ("biasa aja") ----
// Same STROKE glyphs, but no serif feet and no thick/thin contrast: one
// even stroke, a normal weight (0.55u, +1 when bold). The user said the
// serif was still too thick twice, then asked for a normal font.
function plain_w(s: string, sx: number): number {
  return s.length * 6 * sx - sx;
}

function draw_plain(x: number, y: number, s: string, sx: number, sy: number, c: RGB, bold = false): number {
  const w = Math.max(1, Math.round(0.55 * sx)) + (bold ? 1 : 0);
  let cx = x;
  for (const ch of s) {
    const strokes = STROKE[ch] ?? [];
    for (const stroke of strokes) {
      const pts = stroke.map(([px_, py_]) => [Math.round(cx + px_ * sx), Math.round(y + py_ * sy)] as [number, number]);
      for (let i = 0; i + 1 < pts.length; i++) {
        stroke_path([pts[i], pts[i + 1]], w, c);
      }
      if (pts.length === 1) circle(pts[0][0], pts[0][1], Math.ceil(w / 2), c);
    }
    cx += 6 * sx;
  }
  return cx;
}

function plain_para(x: number, y: number, s: string, sx: number, sy: number, max_w: number, c: RGB, lh?: number, bold = false): number {
  const lineH = lh ?? 15 * sy + 2;
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const t = (cur + " " + wd).trim();
    if (plain_w(t, sx) <= max_w) cur = t;
    else {
      if (cur) lines.push(cur);
      cur = wd;
    }
  }
  if (cur) lines.push(cur);
  let yy = y;
  for (const ln of lines) {
    draw_plain(x, yy, ln, sx, sy, c, bold);
    yy += lineH;
  }
  return yy;
}

// ---- v7: the top news-29 entry's layout, with 28 Nov stories ----
// Red numbered circle on a scene, white number centred.
function num_circle(x: number, y: number, n: number, r: number, sx: number): void {
  circle(x, y, r, DRED);
  const s = String(n);
  draw_plain(x - Math.floor(plain_w(s, sx) / 2), y - Math.floor(3.5 * sx), s, sx, sx, WHITE, true);
}

// Big hero card (2 across): scene + number + dark bar, kicker + tag,
// headline, body, WHY IT MATTERS, source. Fixed height 224.
function hero_card(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, num: number, bar: string, kicker: string, tag_s: string, tag_c: RGB, headline: string, body: string, why: string, source: string): void {
  const h = 224;
  border(x, y, w, h, LGREY, 2);
  scene(x + 2, y + 2, w - 4, 88);
  num_circle(x + 16, y + 16, num, 11, 1.5);
  rect(x + 2, y + 74, w - 4, 16, NAVY);
  draw_plain(Math.floor(x + w / 2 - plain_w(bar, 1.5) / 2), y + 77, bar, 1.5, 1.5, WHITE, true);
  draw_plain(x + 8, y + 96, kicker, 1.5, 1.5, RED, false);
  tag(x + w - 4, y + 94, tag_s, tag_c);
  let yy = y + 110;
  yy = plain_para(x + 8, yy, headline, 2, 3, w - 16, INK, 24, true);
  yy += 2;
  yy = plain_para(x + 8, yy, body, 1.5, 1.5, w - 16, GREY, 18, false);
  yy += 2;
  draw_plain(x + 8, yy, "WHY IT MATTERS", 1.5, 1.5, RED, false);
  yy += 12;
  yy = plain_para(x + 8, yy, why, 1.5, 1.5, w - 16, INK, 18, false);
  yy += 2;
  draw_plain(x + 8, yy, source, 1.5, 1.5, GREY, false);
}

// Small card (3 across): same shape, shorter. Fixed height 162.
function small_card(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, num: number, bar: string, kicker: string, tag_s: string, tag_c: RGB, headline: string, body: string, source: string): void {
  const h = 162;
  border(x, y, w, h, LGREY, 2);
  scene(x + 2, y + 2, w - 4, 56);
  num_circle(x + 13, y + 13, num, 9, 1);
  rect(x + 2, y + 44, w - 4, 14, NAVY);
  draw_plain(Math.floor(x + w / 2 - plain_w(bar, 1.5) / 2), y + 46, bar, 1.5, 1.5, WHITE, true);
  draw_plain(x + 8, y + 62, kicker, 1.5, 1.5, RED, false);
  tag(x + w - 4, y + 60, tag_s, tag_c);
  let yy = y + 78;
  yy = plain_para(x + 8, yy, headline, 1.5, 3, w - 16, INK, 24, true);
  yy += 2;
  yy = plain_para(x + 8, yy, body, 1.5, 1.5, w - 16, GREY, 18, false);
  yy += 2;
  draw_plain(x + 8, yy, source, 1.5, 1.5, GREY, false);
}

function build(): void {
  border(0, 0, W, H, RED, 3);
  // top bar: paper name + counts
  draw_plain(12, 10, "THE WORLD TODAY", 1.5, 1.5, INK, false);
  const counts = "40 DATED STORIES · 10 REGIONS";
  draw_plain(W - 12 - plain_w(counts, 1.5), 10, counts, 1.5, 1.5, INK, false);
  hline(4, 24, W - 8, INK, 2);
  // masthead: the date, huge bold serif, left-aligned (sy 5: wider, more
  // open letters than the condensed 6,6 — the user said the type was too thick)
  draw_plain(12, 30, "Saturday 28 November 2026", 6, 5, INK, true);
  // subhead: the three leads, red
  draw_plain(12, 78, "Kunar school blast kills 10 · Russia claims 1,246 drones down · Taiwan votes.", 2, 2, RED, false);
  hline(12, 96, 1000, INK, 2);
  // stats row: four big red numbers
  const stats: [string, string][] = [
    ["10 · 110", "dead and hurt in Kunar"],
    ["1,246", "drones Russia says downed"],
    ["22", "Taiwan cities vote"],
    ["556BN", "euros in German budget"],
  ];
  for (let i = 0; i < stats.length; i++) {
    const cx = 12 + i * 250;
    if (i > 0) line(cx, 102, cx, 150, LGREY);
    draw_plain(cx + 8, 102, stats[i][0], 4, 4, RED, true);
    draw_plain(cx + 8, 136, stats[i][1], 1.5, 1.5, GREY, false);
  }
  // region tabs: the six biggest regions
  const tabs: [string, RGB][] = [
    ["MIDDLE EAST 9", ORANGE],
    ["EUROPE 8", NAVY2],
    ["N. AMERICA 8", NAVY],
    ["E EUROPE 3", RED],
    ["AFRICA 3", TEAL],
    ["S. AMERICA 3", GREEN],
  ];
  let tx = 12;
  for (const [t, c] of tabs) {
    const tw = Math.round(plain_w(t, 1.5)) + 16;
    rect(tx, 156, tw, 22, c);
    draw_plain(tx + 8, 161, t, 1.5, 1.5, WHITE, false);
    tx += tw + 6;
  }
  // two heroes
  hero_card(12, 184, 496, scene_kunar, 1, "10 KILLED · 110 HURT", "KUNAR · DISASTER", "REPORTED", ORANGE, "School blast kills 10 pupils", "Blast by a school in Kunar; 110 hurt, mostly children. Toll reports differ: 7 to 10 killed.", "Mining explosives stored beside a school.", "REUTERS");
  hero_card(516, 184, 496, scene_drones, 2, "1,246 DOWNED · CLAIM", "KYIV-MOSCOW · WAR", "CLAIM", DRED, "Russia: 1,246 drones down", "Record haul claimed; Kyiv offers Black Sea truce. Moscow says all 1,246 downed overnight.", "Moscow's claim, if true, is a record haul.", "REUTERS");
  // three small cards
  small_card(12, 414, 328, scene_taiwan, 3, "22 CITIES VOTE", "TAIPEI · ELECTION", "REPORTED", ORANGE, "Taiwan votes, China sends jets", "Elections in 22 cities; nuclear referendum too.", "REUTERS · AP");
  small_card(348, 414, 328, scene_ballot, 8, "SPAIN VOTES", "MADRID · ELECTION", "FORECAST", TEAL, "Spain votes Sunday", "Voters choose a new parliament; the far right may decide it.", "REUTERS");
  small_card(684, 414, 328, scene_parliament, 7, "LABOR OUT", "VICTORIA · POLITICS", "REPORTED", ORANGE, "Labor out after 12 years", "Labor's long run ends; the Coalition sweeps the state.", "AAP");
  // three more small cards
  small_card(12, 582, 328, scene_msf, 6, "2 MSF STAFF KILLED", "GAZA CITY · WAR", "REPORTED", ORANGE, "2 MSF staff killed in Gaza", "Two MSF staff killed; funerals held in Gaza City.", "MSF · REUTERS");
  small_card(348, 582, 328, scene_missile, 5, "MISSILES DOWNED", "RIYADH · WAR", "REPORTED", ORANGE, "Missile at Riyadh stopped", "Saudi defences stop Houthi missiles over Riyadh.", "REUTERS");
  small_card(684, 582, 328, scene_storm, 12, "POWER TO 400K", "US EAST COAST · STORM", "REPORTED", ORANGE, "Storm cuts power to 400K", "A storm cuts power to 400,000 on the US East Coast.", "AP");
  // the rest of the day: 32 more stories, three columns
  draw_plain(12, 750, "ALSO ON SATURDAY 28 NOVEMBER - 32 MORE DATED STORIES", 2, 2, INK, true);
  hline(12, 768, 1000, INK, 2);
  const rest: [number, string, string][] = [
    [4, "Gulf of Oman", "US disables ship"],
    [9, "Berlin", "Record budget passes"],
    [10, "Kenya", "Cult leader guilty"],
    [11, "Magway", "Myanmar wedding strike"],
    [13, "California", "Quake M5.0"],
    [14, "Kuwait", "Summons Iran envoy"],
    [15, "Taipei", "KMT holds Taipei"],
    [16, "Tallinn", "Estonia shuts border"],
    [17, "Sudan", "Maqanza retaken"],
    [18, "Falklands", "18-3 vote"],
    [19, "Kyiv", "Drone attack"],
    [20, "Taiz", "Airstrike kills 11"],
    [21, "Gaza", "1.3M face floods"],
    [22, "El Hierro", "14 dead"],
    [23, "Hormuz", "Drone downed"],
    [24, "Seattle", "Amazon strike"],
    [25, "Wall St", "Stocks rally"],
    [26, "Nyon", "UEFA probe"],
    [27, "Manila", "Typhoon alert"],
    [28, "Geneva", "Hunger warning"],
    [29, "New York", "Macy's parade redo"],
    [30, "Washington", "Trump holds line"],
    [31, "Jerusalem", "Unity offer"],
    [32, "Lima", "Helo crash kills 8"],
    [33, "Peru", "El Nino floods"],
    [34, "Canary Is", "8 bodies on boat"],
    [35, "Kyiv", "Zelensky hits Trump"],
    [36, "Washington", "Denies cloud hack"],
    [37, "Kampala", "Ebola vaccine trial"],
    [38, "Jeddah", "Houthi strikes"],
    [39, "Paris", "S&P keeps France A+"],
    [40, "Washington", "SpaceX 1M sats"],
  ];
  for (let i = 0; i < rest.length; i++) {
    const [n, place, head] = rest[i];
    const col = Math.floor(i / 11);
    const row = i % 11;
    draw_plain(12 + col * 336, 774 + row * 15, `${n} ${place}: ${head}`, 1.5, 1.5, INK, false);
  }
  // DATE CHECK
  const dy = 946;
  border(12, dy, 1000, 60, RED, 3);
  draw_plain(20, dy + 4, "DATE CHECK", 2, 2, RED, true);
  draw_plain(20, dy + 21, "CONFIRMED: official count or several outlets · OFFICIAL: an authority's word · REPORTED: one outlet", 1.5, 1.5, INK, false);
  draw_plain(20, dy + 33, "CLAIM: one side. LEFT OUT: KUWAIT STRIKE (27 NOV) / BLACK FRIDAY (27 NOV) / HAMAS REPLY (27 NOV).", 1.5, 1.5, INK, false);
  draw_plain(20, dy + 45, "SCENES ARE DRAWINGS, NOT PHOTOGRAPHS. SOURCES: REUTERS / AP / AFP / XINHUA / BBC.", 1.5, 1.5, RED, false);
}


function main(): void {
  build();
  const data = png_bytes();
  const outdir = process.env["MAKEFUN_OUTPUT_DIR"] || "/output";
  try {
    fs.mkdirSync(outdir, { recursive: true });
    const out = path.join(outdir, "entry.png");
    fs.writeFileSync(out, data);
    console.log(`saved ${out} ${data.length} bytes ${W}x${H}`);
    return;
  } catch {
    // fall through to local fallback
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const out = path.join(here, "entry.png");
  fs.writeFileSync(out, data);
  console.log(`saved ${out} ${data.length} bytes ${W}x${H}`);
}

main();
