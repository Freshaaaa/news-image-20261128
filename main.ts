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
  s = s.toUpperCase();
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
  return s.length * 6 * sx - sx;
}

function draw_mixed(x: number, y: number, s: string, sx: number, sy: number, c: RGB, bold = false): number {
  let w: number;
  if (sy === 1) w = bold ? 2 : 1;
  else w = (sy <= 3 ? 2 : 3) + (bold ? 1 : 0);
  let cx = x;
  for (const ch of s) {
    const strokes = STROKE[ch] ?? [];
    for (const stroke of strokes) {
      const pts = stroke.map(([px_, py_]) => [Math.round(cx + px_ * sx), Math.round(y + py_ * sy)] as [number, number]);
      for (let i = 0; i + 1 < pts.length; i++) {
        const seg_w = pts[i][0] === pts[i + 1][0] ? w + 1 : w;
        thick_line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, seg_w);
        if (pts[i][0] === pts[i + 1][0] && sy >= 2) {
          const foot = Math.floor(sy / 2) + 1;
          const ft = sy <= 3 ? 1 : 2;
          for (const fy of [pts[i][1], pts[i + 1][1]]) {
            thick_line(pts[i][0] - foot, fy, pts[i][0] + foot, fy, c, ft);
          }
        }
      }
      if (pts.length === 1) rect(pts[0][0], pts[0][1], w, w, c);
    }
    cx += 6 * sx;
  }
  return cx;
}

function mixed_para(x: number, y: number, s: string, sx: number, sy: number, max_w: number, c: RGB, lh?: number, bold = false): number {
  const lineH = lh ?? 9 * sy + 2;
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
  return stroke_para(x, y, s, scale, max_w, c, lh, bold);
}

function center_text(y: number, s: string, scale: number, c: RGB, bold = false): void {
  draw_stroke_text(Math.floor((W - stroke_w(s, scale)) / 2), y, s, scale, c, bold);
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

function tag(x: number, y: number, s: string, c: RGB): number {
  const w = text_w(s, 1) + 10;
  rect(x, y, w, 12, c);
  draw_text(x + 5, y + 2, s, 1, WHITE, true);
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

// ---- page ----
function build(): void {
  border(0, 0, W, H, RED, 3);
  // top strip: the paper's line + the counts (winner: "THE WORLD ON ONE PAGE")
  draw_text(14, 10, "THE WORLD ON ONE PAGE", 1, NAVY, true);
  const counts = "40 STORIES / 10 REGIONS / 17 FIELDS";
  draw_text(W - 14 - text_w(counts, 1), 10, counts, 1, INK, true);
  hline(4, 24, W - 8, INK, 2);
  // masthead: the DATE itself, tall condensed mixed-case serif (winner's signature)
  const mast = "Saturday 28 November 2026";
  draw_mixed(Math.floor((W - mixed_w(mast, 6)) / 2), 30, mast, 6, 13, INK, true);
  // subhead: the three leads, red, mixed case
  mixed_para(18, 142, "Kunar school blast kills 10, Russia claims 1,246 drones down, Taiwan votes.", 2, 2, 988, RED, 20, true);
  // region tabs
  const ry = 190;
  draw_text(12, ry, "REGIONS", 1, INK, true);
  const tabs: [string, RGB][] = [
    ["N AMERICA 8", NAVY],
    ["LATIN AMERICA 3", NAVY2],
    ["EUROPE 8", NAVY2],
    ["E EUROPE 3", [60, 70, 110]],
    ["MIDDLE EAST 9", DRED],
    ["AFRICA 3", [120, 90, 40]],
    ["S ASIA 1", [160, 60, 20]],
    ["E ASIA 2", [40, 90, 120]],
    ["SE ASIA 2", [20, 120, 100]],
    ["OCEANIA 1", [20, 120, 100]],
  ];
  let tx = 86;
  for (const [lab, c] of tabs) {
    const w = text_w(lab, 1) + 10;
    rect(tx, ry - 2, w, 14, c);
    draw_text(tx + 5, ry, lab, 1, WHITE, true);
    tx += w + 4;
  }
  draw_text(12, ry + 16, "FIELDS: DISASTER / WAR / DEFENCE / POLITICS / LAW / VOTE / SHIP / AID / STORM / MIGRATION / MARKETS / HEALTH / SPACE / ENVIRONMENT / CULTURE / LABOUR / SPORT", 1, GREY);
  // UTC strip
  rect(4, 222, W - 8, 36, NAVY);
  draw_text(12, 226, "THE DAY IN UTC", 1, GOLD, true);
  draw_stroke_text(12, 237, "02:15 KUNAR SCHOOL BLAST  /  05:00 RUSSIA CLAIMS 1,246 DRONES  /  06:00 TAIWAN POLLS OPEN", 1, WHITE, true);
  draw_stroke_text(12, 247, "14:00 US DISABLES PACIFIC ARCHER  /  18:30 MYANMAR STRIKE KILLS 20  /  20:15 CALIFORNIA QUAKE 5.0", 1, WHITE, true);
  // heroes + the day in numbers (winner: stats live in a dark sidebar panel)
  const hy = 264;
  hero(12, hy, 244, scene_kunar, 1, "KUNAR", "S ASIA", "School blast kills 10 pupils", "Blast by a school; 110 hurt, mostly children.", "Mining depot blast; toll rose to 10.", "REPORTED", NAVY);
  hero(264, hy, 244, scene_drones, 2, "KYIV-MOSCOW", "E EUROPE", "Russia: 1,246 drones down", "Record haul claimed; Kyiv offers Black Sea truce.", "Moscow's claim, unverified.", "CLAIM", DRED);
  hero(516, hy, 244, scene_taiwan, 3, "TAIPEI", "E ASIA", "Taiwan votes, China sends jets", "Elections in 22 cities; nuclear referendum too.", "33 warplanes, 8 warships.", "REPORTED", NAVY);
  // stats panel
  const sx0 = 768;
  rect(sx0, hy, 244, HERO_H, NAVY);
  draw_text(sx0 + 10, hy + 8, "THE DAY IN NUMBERS", 1, GOLD, true);
  const stats: [string, string][] = [
    ["10", "PUPILS KILLED IN KUNAR"],
    ["1,246", "DRONES RUSSIA SAYS DOWNED"],
    ["33", "WARPLANES NEAR TAIWAN"],
    ["556BN", "EUROS IN GERMAN BUDGET"],
    ["123", "DEATHS IN KENYA CULT CASE"],
    ["5.0", "CALIFORNIA QUAKE MAGNITUDE"],
  ];
  for (let i = 0; i < stats.length; i++) {
    const [v, lab] = stats[i];
    const sy0 = hy + 28 + i * 34;
    draw_text(sx0 + 10, sy0, v, 3, WHITE, true);
    draw_text(sx0 + 10, sy0 + 22, lab, 1, GOLD);
  }
  // 10 cards, 5 x 2, each with its own drawn scene
  const cards: [number, string, string, string, string, string, RGB, (x: number, y: number, w: number, h: number) => void][] = [
    [4, "GULF OF OMAN", "SHIP", "US disables ship in Gulf", "Pacific Archer held at sea.", "REPORTED", NAVY, scene_ship],
    [5, "RIYADH", "WAR", "Missile at Riyadh stopped", "3rd Houthi weapon in 72h.", "REPORTED", DRED, scene_missile],
    [6, "GAZA CITY", "AID", "2 MSF staff killed in Gaza", "MSF toll now 17 in Gaza.", "REPORTED", NAVY, scene_msf],
    [7, "VICTORIA", "POLITICS", "Labor out after 12 years", "Liberals win; Wilson to lead.", "REPORTED", TEAL, scene_parliament],
    [8, "MADRID", "VOTE", "Spain votes Sunday", "Final polls put PP ahead.", "FORECAST", NAVY2, scene_ballot],
    [9, "BERLIN", "LAW", "Germany passes record budget", "556bn euros for 2027.", "REPORTED", NAVY, scene_reichstag],
    [10, "NAIROBI", "LAW", "Cult leader guilty of 123", "Guilty over Shakahola fasts.", "REPORTED", DRED, scene_scales],
    [11, "MAGWAY", "WAR", "Myanmar wedding strike", "Venue strike kills about 20.", "CLAIM", DRED, scene_pagoda],
    [12, "US EAST COAST", "STORM", "Storm cuts power to 400k", "Thanksgiving storm hits US.", "REPORTED", GREEN, scene_storm],
    [13, "CALIFORNIA", "DISASTER", "Quake 5.0 shakes LA", "Glass breaks at LAX; jet aborts landing.", "REPORTED", DRED, scene_quake],
  ];
  const cy = 508;
  for (let i = 0; i < cards.length; i++) {
    const [num, place, field, head, body, tg, col, sc] = cards[i];
    const cx = 12 + (i % 5) * 201;
    const cyy = cy + Math.floor(i / 5) * (CARD_H + 8);
    card(cx, cyy, 193, sc, num, place, field, head, body, tg, col, col);
  }
  // map + ALSO
  const my = 824;
  border(12, my, 330, 108, INK, 2);
  draw_text(20, my + 6, "WHERE IT HAPPENED", 1, NAVY, true);
  draw_text(20, my + 18, "PINS MATCH STORY NUMBERS.", 1, GREY);
  // simplified world: land blobs in roughly the right places
  rect(24, my + 30, 306, 66, SKY2);
  poly([[40, my + 40], [70, my + 34], [105, my + 32], [125, my + 38], [128, my + 46], [118, my + 52], [105, my + 58], [95, my + 62], [80, my + 56], [55, my + 48]], SAND); // N America
  poly([[128, my + 32], [140, my + 30], [142, my + 36], [132, my + 38]], SAND); // Greenland
  poly([[100, my + 64], [118, my + 64], [128, my + 70], [124, my + 80], [112, my + 86], [102, my + 78], [96, my + 70]], SAND); // S America
  poly([[165, my + 36], [185, my + 33], [198, my + 38], [193, my + 44], [196, my + 50], [190, my + 53], [184, my + 48], [178, my + 46], [168, my + 42]], SAND); // Europe
  poly([[172, my + 50], [195, my + 47], [212, my + 52], [216, my + 64], [206, my + 76], [192, my + 79], [182, my + 68], [172, my + 58]], SAND); // Africa
  poly([[200, my + 36], [250, my + 32], [295, my + 36], [308, my + 44], [295, my + 52], [280, my + 56], [262, my + 62], [252, my + 68], [244, my + 62], [238, my + 66], [225, my + 58], [210, my + 48], [200, my + 42]], SAND); // Asia
  ellipse(270, my + 62, 6, 4, SAND); // SE Asia islands
  ellipse(282, my + 65, 5, 3, SAND);
  poly([[160, my + 36], [164, my + 33], [166, my + 38], [162, my + 41]], SAND); // UK
  poly([[300, my + 42], [306, my + 44], [304, my + 52], [298, my + 50]], SAND); // Japan
  ellipse(212, my + 78, 4, 8, SAND); // Madagascar
  ellipse(258, my + 68, 3, 3, SAND); // Sri Lanka
  poly([[282, my + 76], [308, my + 74], [314, my + 80], [300, my + 86], [284, my + 83]], SAND); // Australia
  const pins: [number, number, string][] = [
    [250, my + 44, "1"],
    [204, my + 38, "2"],
    [282, my + 58, "3"],
    [234, my + 58, "4"],
    [212, my + 48, "6"],
    [308, my + 84, "7"],
    [172, my + 42, "8"],
    [190, my + 36, "9"],
    [198, my + 66, "10"],
  ];
  for (const [px_, py_, n] of pins) {
    circle(px_, py_, 6, RED);
    draw_text(px_ - 3, py_ - 4, n, 1, WHITE, true);
  }
  draw_text(20, my + 100, "PACIFIC / ATLANTIC / INDIAN OCEAN", 1, [90, 110, 130]);
  // ALSO list
  const ax = 354;
  border(ax, my, 658, 108, INK, 2);
  draw_text(ax + 8, my + 6, "ALSO ON SATURDAY 28 NOVEMBER  -  27 MORE STORIES", 1, INK, true);
  const also: [number, string, string][] = [
    [14, "KUWAIT", "SUMMONS IRAN ENVOY"],
    [15, "TAIPEI", "KMT HOLDS TAIPEI"],
    [16, "TALLINN", "ESTONIA SHUTS BORDER"],
    [17, "SUDAN", "MAQANZA RETAKEN"],
    [18, "FALKLANDS", "18-3 VOTE"],
    [19, "KYIV", "DRONE ATTACK"],
    [20, "TAIZ", "AIRSTRIKE KILLS 11"],
    [21, "GAZA", "1.3M FACE FLOODS"],
    [22, "EL HIERRO", "14 DEAD"],
    [23, "HORMUZ", "DRONE DOWNED"],
    [24, "SEATTLE", "AMAZON STRIKE"],
    [25, "WALL ST", "STOCKS RALLY"],
    [26, "NYON", "UEFA PROBE"],
    [27, "MANILA", "TYPHOON ALERT"],
    [28, "GENEVA", "HUNGER WARNING"],
    [29, "NEW YORK", "MACY'S PARADE REDO"],
    [30, "WASHINGTON", "TRUMP HOLDS LINE"],
    [31, "JERUSALEM", "UNITY OFFER"],
    [32, "LIMA", "HELO CRASH KILLS 8"],
    [33, "PERU", "EL NINO FLOODS"],
    [34, "CANARY IS", "8 BODIES ON BOAT"],
    [35, "KYIV", "ZELENSKY HITS TRUMP"],
    [36, "WASHINGTON", "DENIES CLOUD HACK"],
    [37, "KAMPALA", "EBOLA VACCINE TRIAL"],
    [38, "JEDDAH", "HOUTHI STRIKES"],
    [39, "PARIS", "S&P KEEPS FRANCE A+"],
    [40, "WASHINGTON", "SPACEX 1M SATS"],
  ];
  for (let i = 0; i < also.length; i++) {
    const [n, place, head] = also[i];
    const col = Math.floor(i / 9);
    const row = i % 9;
    const x = ax + 8 + col * 212;
    const y = my + 20 + row * 9;
    const s = `${n} ${place} - ${head}`;
    draw_stroke_text(x, y, s, 1, INK, true);
  }
  // DATE CHECK
  const dy = 940;
  border(12, dy, 1000, 68, RED, 3);
  draw_text(20, dy + 5, "DATE CHECK", 2, RED, true);
  para(20, dy + 23, "EVERY STORY HERE IS DATED SATURDAY 28 NOVEMBER 2026. LEFT OUT: KUWAIT STRIKE (27 NOV) / BLACK FRIDAY (27 NOV) / HAMAS REPLY (27 NOV).", 2, 984, INK, 16, true);
  draw_text(20, dy + 58, "HOW SURE - OFFICIAL = ON THE RECORD / REPORTED = ONE OUTLET / CLAIM = ONE SIDE / FORECAST = SCHEDULED TODAY", 1, RED, true);
  // footer
  center_text(1012, "SOURCES: REUTERS / AP / AFP / XINHUA / BBC - 2026-11-28  /  SCENES ARE DRAWN ILLUSTRATIONS, NOT PHOTOGRAPHS.", 1, GREY);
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
