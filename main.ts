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
  rect(x, y, w, h, [232, 222, 200]);
  // grey smoke puffs behind the blast
  for (const [sx, sy, sr] of [[252, 18, 12], [262, 10, 9], [240, 26, 8]] as [number, number, number][]) {
    circle(x + sx, y + sy, sr, [150, 148, 142]);
  }
  // school: white walls, red roof, navy door and windows
  poly([[x + 14, y + 34], [x + 84, y + 34], [x + 96, y + 46], [x + 2, y + 46]], RED);
  rect(x + 8, y + 46, 84, 30, WHITE);
  border(x + 8, y + 46, 84, 30, NAVY, 2);
  rect(x + 42, y + 60, 14, 16, NAVY);
  rect(x + 16, y + 52, 12, 10, NAVY);
  rect(x + 72, y + 52, 12, 10, NAVY);
  // explosion burst beside the school
  const bx = x + 150;
  const by = y + 34;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const r1 = i % 2 === 0 ? 26 : 14;
    poly(
      [
        [bx, by],
        [bx + Math.round(Math.cos(a - 0.22) * r1), by + Math.round(Math.sin(a - 0.22) * r1)],
        [bx + Math.round(Math.cos(a + 0.22) * r1), by + Math.round(Math.sin(a + 0.22) * r1)],
      ],
      ORANGE
    );
  }
  circle(bx, by, 10, YELLOW);
  circle(bx, by, 5, WHITE);
  // cracked wall + rubble
  line(x + 100, y + 46, x + 112, y + 58, INK);
  line(x + 112, y + 58, x + 104, y + 68, INK);
  for (const rx of [x + 120, x + 190, x + 250]) {
    poly([[rx, y + h - 8], [rx + 8, y + h - 18], [rx + 16, y + h - 8]], [120, 112, 98]);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_drones(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  // stars
  for (const [sx, sy] of [[20, 10], [70, 22], [150, 8], [230, 16], [290, 10], [45, 30], [120, 26], [200, 8], [260, 28], [100, 12], [180, 30]] as [number, number][]) {
    px(x + sx, y + sy, WHITE);
    px(x + sx + 1, y + sy, WHITE);
  }
  // moon
  circle(x + 272, y + 20, 16, YELLOW);
  circle(x + 266, y + 16, 4, [230, 180, 40]);
  circle(x + 278, y + 26, 3, [230, 180, 40]);
  // three drone silhouettes (dark ellipse + body + rotor dots)
  for (const [dx, dy, s] of [[70, 30, 1], [160, 46, 1], [110, 58, 0]] as [number, number, number][]) {
    const sc = s === 1 ? 1 : 0.7;
    ellipse(x + dx, y + dy, Math.round(22 * sc), Math.round(6 * sc), [12, 16, 28]);
    rect(x + dx - Math.round(7 * sc), y + dy - 3, Math.round(14 * sc), 6, [60, 70, 95]);
    for (const rx of [-20, 20]) {
      circle(x + dx + Math.round(rx * sc), y + dy - 2, 2, [120, 130, 145]);
    }
    // dotted trail
    for (let i = 1; i <= 5; i++) px(x + dx - Math.round((26 + i * 7) * sc), y + dy + 2, LGREY);
  }
  // city skyline below
  rect(x, y + h - 22, w, 22, [20, 30, 55]);
  for (const [bx, bh] of [[10, 12], [50, 18], [95, 10], [140, 16], [200, 12], [250, 18], [295, 10]] as [number, number][]) {
    rect(x + bx, y + h - 22 - bh, 24, bh, [20, 30, 55]);
  }
  for (const wx of [16, 56, 101, 146, 206, 256, 301]) {
    rect(x + wx, y + h - 16, 4, 4, YELLOW);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function scene_taiwan(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [214, 226, 235]);
  circle(x + 282, y + 18, 14, YELLOW);
  // two warplanes crossing the sky
  for (const [jx, jy] of [[190, 16], [238, 30]] as [number, number][]) {
    poly([[x + jx, y + jy], [x + jx + 34, y + jy + 6], [x + jx + 6, y + jy + 10]], [40, 48, 64]);
    poly([[x + jx + 10, y + jy - 6], [x + jx + 18, y + jy + 6], [x + jx + 12, y + jy + 8]], [40, 48, 64]);
  }
  // ballot box with a checked ballot
  rect(x + 30, y + 34, 76, 40, TEAL);
  border(x + 30, y + 34, 76, 40, INK, 2);
  rect(x + 58, y + 28, 20, 12, WHITE);
  border(x + 58, y + 28, 20, 12, INK, 2);
  line(x + 62, y + 34, x + 67, y + 38, RED);
  line(x + 67, y + 38, x + 74, y + 30, RED);
  rect(x + 48, y + 52, 40, 8, WHITE);
  draw_text(x + 52, y + 53, "VOTE", 1, INK, true);
  // flag poles / crowd dots below
  for (const fx of [150, 190, 230, 270]) {
    vline(x + fx, y + 52, 22, INK, 2);
    poly([[x + fx, y + 52], [x + fx + 16, y + 57], [x + fx, y + 62]], RED);
  }
  rect(x, y + h - 8, w, 8, SAND);
}

function tag(x: number, y: number, s: string, c: RGB): number {
  const w = text_w(s, 1) + 10;
  rect(x, y, w, 12, c);
  draw_text(x + 5, y + 2, s, 1, WHITE, true);
  return w;
}

function hero(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, num: number, place: string, field: string, headline: string, body: string, why: string, tag_s: string, tag_c: RGB): void {
  border(x, y, w, 220, LGREY, 2);
  scene(x + 2, y + 2, w - 4, 80);
  rect(x, y + 82, w, 18, NAVY);
  draw_text(x + 8, y + 87, `${num}  •  ${place}  •  ${field}`, 1, WHITE, true);
  let yy = y + 106;
  yy = stroke_para(x + 8, yy, headline, 3, w - 16, INK, 24, true);
  yy += 2;
  yy = para(x + 8, yy, body, 2, w - 16, GREY, 18, true);
  yy += 4;
  draw_text(x + 8, yy, "WHY IT MATTERS", 1, RED, true);
  yy += 10;
  yy = para(x + 8, yy, why, 1, w - 16, INK, 10, true);
  tag(x + w - 78, y + 85, tag_s, tag_c);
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

function card(x: number, y: number, w: number, h: number, num: number, place: string, field: string, headline: string, body: string, tag_s: string, tag_c: RGB, icon_c: RGB): void {
  border(x, y, w, h, LGREY, 2);
  rect(x, y, w, 16, icon_c);
  draw_text(x + 6, y + 4, `${num}  •  ${place}  •  ${field}`, 1, WHITE, true);
  let yy = y + 20;
  icon_draw(x + w - 48, y + 20, 40, field, icon_c);
  yy = para(x + 6, yy, headline, 2, w - 68, INK, 18, true);
  yy += 1;
  yy = para(x + 6, yy, body, 1, w - 68, GREY, 9, true);
  tag(x + w - 62, y + h - 14, tag_s, tag_c);
}

// ---- page ----
function build(): void {
  border(0, 0, W, H, RED, 3);
  // top strip (date up here; the title is the masthead below)
  draw_text(14, 10, "SATURDAY 28 NOVEMBER 2026", 2, RED, true);
  draw_text(14, 26, "27 STORIES  /  7 REGIONS  /  EVERY ONE DATED", 1, INK, true);
  draw_text(W - 14 - text_w("PRESS TIME 03:00 WIB", 2), 10, "PRESS TIME 03:00 WIB", 2, INK, true);
  hline(4, 40, W - 8, INK, 2);
  // masthead: the paper's name, big serif (stroke font, scale 8 = ~56px)
  draw_stroke_text(Math.floor((W - stroke_w("THE WORLD IN ONE DAY", 8)) / 2), 48, "THE WORLD IN ONE DAY", 8, INK, true);
  // subhead
  para(18, 106, "KUNAR SCHOOL BLAST KILLS 7, RUSSIA CLAIMS 1,246 DRONES DOWN, TAIWAN VOTES.", 2, 988, RED, 18, true);
  // UTC strip
  rect(4, 144, W - 8, 34, NAVY);
  draw_text(12, 149, "THE DAY IN UTC", 1, GOLD, true);
  draw_stroke_text(12, 160, "02:15 KUNAR SCHOOL BLAST  /  05:00 RUSSIA CLAIMS 1,246 DRONES  /  06:00 TAIWAN POLLS OPEN", 1, WHITE, true);
  draw_stroke_text(12, 170, "00:30 IRAN DOWNS DRONE CLAIM  /  14:00 US DISABLES PACIFIC ARCHER  /  18:30 MYANMAR STRIKE KILLS 20", 1, WHITE, true);
  // stats row: 6 red numbers
  const stats: [string, string][] = [
    ["7", "PUPILS KILLED IN KUNAR"],
    ["1,246", "DRONES RUSSIA SAYS DOWNED"],
    ["33", "WARPLANES NEAR TAIWAN"],
    ["556BN", "EUROS IN GERMAN BUDGET"],
    ["123", "DEATHS IN KENYA CULT CASE"],
    ["400,000", "US HOMES DARK AFTER STORM"],
  ];
  const y0 = 182;
  rect(4, y0, W - 8, 40, WHITE);
  border(4, y0, W - 8, 40, INK, 2);
  for (let i = 0; i < stats.length; i++) {
    const [v, lab] = stats[i];
    const x = 8 + i * 170;
    draw_text(x, y0 + 4, v, 3, RED, true);
    draw_text(x, y0 + 28, lab, 1, INK);
    if (i) vline(x - 4, y0 + 4, 32, LGREY, 1);
  }
  // region tabs
  const ry = 228;
  draw_text(12, ry, "REGIONS", 1, INK, true);
  const tabs: [string, RGB][] = [
    ["AMERICAS 4", NAVY],
    ["EUROPE 8", NAVY2],
    ["MIDDLE EAST 7", DRED],
    ["S ASIA 2", [160, 60, 20]],
    ["E ASIA 3", [40, 90, 120]],
    ["OCEANIA 1", [20, 120, 100]],
    ["AFRICA 2", [120, 90, 40]],
  ];
  let tx = 86;
  for (const [lab, c] of tabs) {
    const w = text_w(lab, 1) + 10;
    rect(tx, ry - 2, w, 14, c);
    draw_text(tx + 5, ry, lab, 1, WHITE, true);
    tx += w + 4;
  }
  draw_text(12, ry + 16, "FIELDS: POLITICS / LAW / WAR / DEFENCE / DISASTER / SHIP / AID / VOTE / STORM / MIGRATION", 1, GREY);
  // heroes (same set the live top 3 lead with)
  const hy = 262;
  hero(12, hy, 328, scene_kunar, 1, "KUNAR", "ASIA", "SCHOOL BLAST KILLS 7 PUPILS", "Blast by a school; about 100 hurt, mostly children.", "Mining depot blast; reports say 7-10 killed.", "REPORTED", NAVY);
  hero(348, hy, 328, scene_drones, 2, "KYIV-MOSCOW", "EUROPE", "RUSSIA: 1,246 DRONES DOWN", "Record haul claimed; Kyiv offers Black Sea truce.", "The 1,246 figure is Moscow's claim, unverified.", "CLAIM", DRED);
  hero(684, hy, 328, scene_taiwan, 3, "TAIPEI", "EAST ASIA", "TAIWAN VOTES, CHINA SENDS JETS", "Elections in 22 cities; nuclear referendum too.", "Beijing flies 33 warplanes, sails 8 warships.", "REPORTED", NAVY);
  // 12 cards, 4 x 3
  const cards: [number, string, string, string, string, string, RGB][] = [
    [4, "GULF OF OMAN", "SHIP", "US DISABLES SHIP IN GULF", "Pacific Archer held at sea.", "REPORTED", NAVY],
    [5, "RIYADH", "WAR", "MISSILE AT RIYADH STOPPED", "3rd Houthi weapon in 72h.", "REPORTED", DRED],
    [6, "GAZA CITY", "AID", "2 MSF STAFF KILLED IN GAZA", "MSF toll now 17 in Gaza.", "REPORTED", NAVY],
    [7, "VICTORIA", "POLITICS", "LABOR OUT AFTER 12 YEARS", "Liberals win; Wilson to lead.", "REPORTED", TEAL],
    [8, "MADRID", "VOTE", "SPAIN VOTES SUNDAY", "Final polls put PP ahead.", "FORECAST", NAVY2],
    [9, "BERLIN", "LAW", "GERMANY PASSES RECORD BUDGET", "556bn euros for 2027.", "REPORTED", NAVY],
    [10, "NAIROBI", "LAW", "CULT LEADER GUILTY OF 123", "Guilty over Shakahola fasts.", "REPORTED", DRED],
    [11, "MAGWAY", "WAR", "MYANMAR WEDDING STRIKE", "Venue strike kills about 20.", "CLAIM", DRED],
    [12, "US EAST COAST", "STORM", "STORM CUTS POWER TO 400K", "Thanksgiving storm hits US.", "REPORTED", GREEN],
    [13, "TALLINN", "MIGRATION", "ESTONIA SHUTS RUSSIA BORDER", "Crossings shut from 1 Dec.", "REPORTED", NAVY2],
    [14, "KUWAIT CITY", "LAW", "KUWAIT SUMMONS IRAN ENVOY", "Drone killed 2 Italians.", "REPORTED", NAVY2],
    [15, "TAIPEI", "VOTE", "KMT HOLDS TAIPEI", "KMT doubles its councils.", "REPORTED", TEAL],
  ];
  const cy = 490;
  for (let i = 0; i < cards.length; i++) {
    const [num, place, field, head, body, tg, col] = cards[i];
    const cx = 12 + (i % 4) * 252;
    const cyy = cy + Math.floor(i / 4) * 82;
    card(cx, cyy, 244, 76, num, place, field, head, body, tg, col, col);
  }
  // map + ALSO
  const my = 744;
  border(12, my, 330, 172, INK, 2);
  draw_text(20, my + 6, "WHERE IT HAPPENED", 1, NAVY, true);
  draw_text(20, my + 18, "PINS MATCH STORY NUMBERS.", 1, GREY);
  // simplified world: land blobs in roughly the right places
  rect(24, my + 34, 306, 104, SKY2);
  poly([[40, my + 52], [70, my + 44], [105, my + 42], [125, my + 50], [128, my + 62], [118, my + 72], [105, my + 80], [95, my + 88], [80, my + 78], [55, my + 66]], SAND); // N America
  poly([[128, my + 40], [140, my + 38], [142, my + 46], [132, my + 48]], SAND); // Greenland
  poly([[100, my + 92], [118, my + 92], [128, my + 102], [124, my + 118], [112, my + 128], [102, my + 116], [96, my + 102]], SAND); // S America
  poly([[165, my + 48], [185, my + 44], [198, my + 50], [193, my + 58], [196, my + 66], [190, my + 70], [184, my + 64], [178, my + 62], [168, my + 56]], SAND); // Europe + Italy boot
  poly([[172, my + 68], [195, my + 64], [212, my + 72], [216, my + 88], [206, my + 108], [192, my + 112], [182, my + 96], [172, my + 82]], SAND); // Africa
  poly([[200, my + 48], [250, my + 42], [295, my + 48], [308, my + 60], [295, my + 72], [280, my + 78], [262, my + 86], [252, my + 96], [244, my + 88], [238, my + 94], [225, my + 82], [210, my + 66], [200, my + 56]], SAND); // Asia + India/Arabia
  ellipse(270, my + 88, 6, 4, SAND); // SE Asia islands
  ellipse(282, my + 92, 5, 3, SAND);
  poly([[160, my + 48], [164, my + 44], [166, my + 50], [162, my + 54]], SAND); // UK
  poly([[300, my + 56], [306, my + 58], [304, my + 70], [298, my + 68]], SAND); // Japan
  ellipse(212, my + 112, 4, 8, SAND); // Madagascar
  ellipse(258, my + 96, 3, 3, SAND); // Sri Lanka
  poly([[282, my + 108], [308, my + 106], [314, my + 116], [300, my + 124], [284, my + 120]], SAND); // Australia
  const pins: [number, number, string][] = [
    [250, my + 56, "1"],
    [204, my + 50, "2"],
    [282, my + 80, "3"],
    [234, my + 80, "4"],
    [212, my + 62, "6"],
    [308, my + 122, "7"],
    [172, my + 56, "8"],
    [190, my + 48, "9"],
    [198, my + 92, "10"],
  ];
  for (const [px_, py_, n] of pins) {
    circle(px_, py_, 6, RED);
    draw_text(px_ - 3, py_ - 4, n, 1, WHITE, true);
  }
  draw_stroke_text(30, my + 112, "PACIFIC", 1, [90, 110, 130], true);
  draw_stroke_text(140, my + 112, "ATLANTIC", 1, [90, 110, 130], true);
  draw_stroke_text(228, my + 128, "INDIAN OCEAN", 1, [90, 110, 130], true);
  draw_text(20, my + 140, "STORIES BY REGION: AMERICAS 4  /  EUROPE 8  /", 1, NAVY);
  draw_text(20, my + 152, "MIDDLE EAST 7  /  S ASIA 2  /  E ASIA 3  /", 1, NAVY);
  draw_text(20, my + 164, "OCEANIA 1  /  AFRICA 2", 1, NAVY);
  // ALSO list
  const ax = 354;
  border(ax, my, 658, 172, INK, 2);
  draw_text(ax + 8, my + 6, "ALSO ON SATURDAY 28 NOVEMBER  —  12 MORE STORIES", 1, INK, true);
  const also: [number, string, string][] = [
    [16, "SUDAN", "MAQANZA RETAKEN"],
    [17, "FALKLANDS", "18-3 VOTE"],
    [18, "KYIV", "DRONE ATTACK"],
    [19, "TAIZ", "AIRSTRIKE KILLS 11"],
    [20, "GAZA", "1.3M FACE FLOODS"],
    [21, "EL HIERRO", "14 DEAD"],
    [22, "HORMUZ", "DRONE DOWNED"],
    [23, "SEATTLE", "AMAZON STRIKE"],
    [24, "WALL ST", "STOCKS RALLY"],
    [25, "NYON", "UEFA PROBE"],
    [26, "MANILA", "TYPHOON ALERT"],
    [27, "GENEVA", "HUNGER WARNING"],
  ];
  for (let i = 0; i < also.length; i++) {
    const [n, place, head] = also[i];
    const col = i < 6 ? 0 : 1;
    const row = i < 6 ? i : i - 6;
    const x = ax + 8 + col * 330;
    const y = my + 24 + row * 18;
    let s = `${n} ${place} - ${head}`;
    if (stroke_w(s, 2) > 322) s = s.slice(0, 26);
    draw_stroke_text(x, y, s, 2, INK, true);
  }
  // DATE CHECK
  const dy = 924;
  border(12, dy, 1000, 76, RED, 3);
  draw_text(20, dy + 6, "DATE CHECK", 2, RED, true);
  para(20, dy + 26, "EVERY STORY HERE IS DATED SATURDAY 28 NOVEMBER 2026. LEFT OUT: KUWAIT STRIKE (27 NOV) / BLACK FRIDAY (27 NOV) / HAMAS REPLY (27 NOV).", 2, 984, INK, 18, true);
  draw_text(20, dy + 62, "HOW WE CHECKED - CONFIRMED = 2+ OUTLETS / OFFICIAL = ON THE RECORD / REPORTED = ONE OUTLET / CLAIM = ONE SIDE / FORECAST = SCHEDULED TODAY", 1, RED, true);
  // footer
  draw_stroke_text(20, 1006, "SOURCES: REUTERS / AP / AFP / XINHUA / BBC - 2026-11-28", 1, GREY, true);
  center_text(1010, "PICTURES AND MAP: ORIGINAL, DRAWN IN CODE.", 1, GREY);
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
