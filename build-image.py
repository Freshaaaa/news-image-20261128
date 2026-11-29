#!/usr/bin/env python3
"""Render the news-image-20261128 front page: one 1024x1024 picture that
sums up the world news of Saturday 28 November 2026.

Everything is drawn with PIL from real DejaVu typefaces, so the letters
stay crisp at any zoom. The run is fully deterministic: no network, no
randomness, no clock. Running it twice writes byte-identical output.

The page is a newspaper front: a cream sheet, a huge serif date
masthead, a red sub-headline naming the day's biggest stories, six stat
chips, three hero cards with tall illustrated banners, eight small cards,
a dotted world map with numbered pins, a 29-item ALSO ON list, a THE
VERDICT box, a DATE CHECK box for stories deliberately left off, and a
sources footer. 40 stories in all, each one dated to Saturday
28 November 2026, each card tagged REPORTED, CLAIM or FORECAST.

There is deliberately no timeline strip: the 28 November stories carry
no per-story clock times, and times are never invented.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

PAGE_W, PAGE_H = 1024, 1024
MARGIN = 20
CONTENT_W = PAGE_W - 2 * MARGIN  # 984

# Palette: cream paper, near-black ink, muted body grey, navy, crimson.
PAPER_BG = (250, 246, 236)
TEXT_INK = (18, 18, 22)
TEXT_BODY = (58, 56, 50)
TEXT_GREY = (110, 106, 96)
NAVY_DARK = (16, 28, 56)
NAVY_MID = (30, 48, 88)
CRIMSON_RED = (166, 25, 46)
BRICK_RED = (178, 34, 34)
DARK_RED = (140, 20, 20)
GOLD_YELLOW = (198, 154, 60)
CARD_WHITE = (255, 255, 255)
RULE_GREY = (196, 188, 172)
PALE_BLUE = (226, 232, 240)
TEAL_GREEN = (14, 120, 120)
LEAF_GREEN = (16, 120, 70)
SKY_BLUE = (36, 86, 170)
BURNT_ORANGE = (200, 110, 20)
AMBER_GOLD = (198, 138, 0)

FONT_SERIF_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
FONT_SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
FONT_SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def load_font(path, size):
    return ImageFont.truetype(path, size)


def wrap_text(canvas, text, font, max_width):
    """Greedy word wrap. Returns lines, each no wider than max_width."""
    lines, current = [], ""
    for word in text.split():
        trial = (current + " " + word).strip()
        if canvas.textlength(trial, font=font) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def fit_text(canvas, text, font, max_width, max_lines, label):
    """Wrap text and fail loudly if it needs more than max_lines."""
    lines = wrap_text(canvas, text, font, max_width)
    assert len(lines) <= max_lines, (
        f"{label} needs {len(lines)} lines, max {max_lines}: {text!r}"
    )
    return lines


def put_text(canvas, x, y, string, font, fill, anchor="la"):
    canvas.text((x, y), string, font=font, fill=fill, anchor=anchor)


def round_box(canvas, box, fill=None, outline=None, width=1, radius=4):
    canvas.rounded_rectangle(box, radius=radius, fill=fill,
                             outline=outline, width=width)


def rule_line(canvas, x0, x1, y, fill=RULE_GREY, width=1):
    canvas.line([(x0, y), (x1, y)], fill=fill, width=width)


def gradient_fill(canvas, box, top_colour, bottom_colour):
    """Vertical gradient inside box (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = box
    height = max(1, y1 - y0)
    for i in range(height):
        t = i / height
        colour = tuple(
            int(top_colour[j] + (bottom_colour[j] - top_colour[j]) * t)
            for j in range(3)
        )
        canvas.line([(x0, y0 + i), (x1, y0 + i)], fill=colour)


def sparkle(canvas, cx, cy, radius, fill):
    """Four-point sparkle centred on (cx, cy)."""
    canvas.polygon(
        [(cx, cy - radius), (cx + radius * 0.28, cy - radius * 0.28),
         (cx + radius, cy), (cx + radius * 0.28, cy + radius * 0.28),
         (cx, cy + radius), (cx - radius * 0.28, cy + radius * 0.28),
         (cx - radius, cy), (cx - radius * 0.28, cy - radius * 0.28)],
        fill=fill,
    )


def pill_tag(canvas, x, y, label, bg=LEAF_GREEN, fg=(255, 255, 255)):
    """Small pill tag (REPORTED / CLAIM / FORECAST). Returns its width."""
    font = load_font(FONT_SANS_BOLD, 10)
    width = int(canvas.textlength(label, font=font)) + 12
    round_box(canvas, [x, y, x + width, y + 15], fill=bg, radius=3)
    canvas.text((x + 6, y + 2), label, font=font, fill=fg)
    return width

# ---------------------------------------------------------------- scenes
# Illustrated banners for the 28 November cards, drawn with PIL shapes.
# Each scene fills (x0, y0, x1, y1) and reads as a flat-vector news
# illustration.
def scene_kunar(cv, x0, y0, x1, y1):
    """School blast in Kunar: a white school with a red roof, grey smoke
    puffs, an orange explosion burst beside it, rubble on the ground."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(232, 222, 200))
    for fx, fy, r in [(0.80, 0.20, 0.045), (0.86, 0.10, 0.032),
                      (0.72, 0.28, 0.028)]:
        cv.ellipse([x0 + int(w * fx) - int(w * r),
                    y0 + int(h * fy) - int(w * r),
                    x0 + int(w * fx) + int(w * r),
                    y0 + int(h * fy) + int(w * r)],
                   fill=(150, 148, 142))
    sx, sy = x0 + int(w * 0.04), y0 + int(h * 0.42)
    sw, sh = int(w * 0.34), int(h * 0.38)
    cv.polygon([(sx, sy), (sx + sw, sy),
                (sx + sw + int(w * 0.02), sy + int(h * 0.12)),
                (sx - int(w * 0.02), sy + int(h * 0.12))], fill=(185, 28, 28))
    cv.rectangle([sx, sy + int(h * 0.12), sx + sw,
                  sy + int(h * 0.12) + sh], fill=(255, 255, 255))
    cv.rectangle([sx, sy + int(h * 0.12), sx + sw,
                  sy + int(h * 0.12) + sh], outline=(30, 58, 95), width=2)
    cv.rectangle([sx + int(sw * 0.44), sy + int(h * 0.26),
                  sx + int(sw * 0.60),
                  sy + int(h * 0.26) + int(sh * 0.55)], fill=(30, 58, 95))
    cv.rectangle([sx + int(sw * 0.10), sy + int(h * 0.18),
                  sx + int(sw * 0.24),
                  sy + int(h * 0.18) + int(sh * 0.30)], fill=(30, 58, 95))
    cv.rectangle([sx + int(sw * 0.76), sy + int(h * 0.18),
                  sx + int(sw * 0.90),
                  sy + int(h * 0.18) + int(sh * 0.30)], fill=(30, 58, 95))
    bx, by = x0 + int(w * 0.66), y0 + int(h * 0.40)
    burst_r = int(h * 0.34)
    for i in range(12):
        ang = i * math.pi / 6
        r1 = burst_r if i % 2 == 0 else int(burst_r * 0.55)
        cv.polygon([(bx, by),
                    (bx + int(math.cos(ang - 0.22) * r1),
                     by + int(math.sin(ang - 0.22) * r1)),
                    (bx + int(math.cos(ang + 0.22) * r1),
                     by + int(math.sin(ang + 0.22) * r1))],
                   fill=(234, 120, 20))
    cv.ellipse([bx - int(burst_r * 0.38), by - int(burst_r * 0.38),
                bx + int(burst_r * 0.38), by + int(burst_r * 0.38)],
               fill=(245, 190, 40))
    cv.ellipse([bx - int(burst_r * 0.19), by - int(burst_r * 0.19),
                bx + int(burst_r * 0.19), by + int(burst_r * 0.19)],
               fill=(255, 255, 255))
    for rx in [0.42, 0.60, 0.86]:
        cv.polygon([(x0 + int(w * rx), y1 - 8),
                    (x0 + int(w * rx) + 8, y1 - 18),
                    (x0 + int(w * rx) + 16, y1 - 8)], fill=(120, 112, 98))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_drones(cv, x0, y0, x1, y1):
    """Night sky over Kyiv: stars, a yellow moon, three drone silhouettes
    with dotted trails, a lit city skyline below."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(32, 48, 84))
    for fx, fy in [(0.07, 0.12), (0.24, 0.25), (0.48, 0.09),
                   (0.72, 0.18), (0.90, 0.11), (0.15, 0.34),
                   (0.38, 0.30), (0.62, 0.09), (0.82, 0.32),
                   (0.32, 0.14), (0.56, 0.34)]:
        cv.ellipse([x0 + int(w * fx) - 1, y0 + int(h * fy) - 1,
                    x0 + int(w * fx) + 1, y0 + int(h * fy) + 1],
                   fill=(255, 255, 255))
    cv.ellipse([x0 + int(w * 0.83), y0 + int(h * 0.17),
                x0 + int(w * 0.93), y0 + int(h * 0.27)], fill=(245, 190, 40))
    for fx, fy, s in [(0.22, 0.34, 1.0), (0.50, 0.52, 1.0),
                      (0.34, 0.64, 0.7)]:
        dx, dy = x0 + int(w * fx), y0 + int(h * fy)
        cv.ellipse([dx - int(w * 0.07 * s), dy - int(h * 0.07 * s),
                    dx + int(w * 0.07 * s), dy + int(h * 0.07 * s)],
                   fill=(12, 16, 28))
        cv.rectangle([dx - int(w * 0.022 * s), dy - 3,
                      dx + int(w * 0.022 * s), dy + 3], fill=(60, 70, 95))
        for i in range(1, 6):
            cv.ellipse([dx - int(w * (0.08 + i * 0.022) * s) - 1, dy + 1,
                        dx - int(w * (0.08 + i * 0.022) * s) + 1, dy + 3],
                       fill=(160, 156, 146))
    cv.rectangle([x0, y1 - 22, x1, y1], fill=(20, 30, 55))
    for fx, fh in [(0.03, 12), (0.16, 18), (0.30, 10), (0.44, 16),
                   (0.62, 12), (0.78, 18), (0.90, 10)]:
        cv.rectangle([x0 + int(w * fx), y1 - 22 - fh,
                      x0 + int(w * fx) + int(w * 0.075), y1 - 22],
                     fill=(20, 30, 55))
    for fx in [0.05, 0.18, 0.32, 0.46, 0.64, 0.80, 0.93]:
        cv.rectangle([x0 + int(w * fx), y1 - 16,
                      x0 + int(w * fx) + 4, y1 - 12], fill=(245, 190, 40))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_taiwan(cv, x0, y0, x1, y1):
    """Taiwan votes: a teal ballot box with a checked ballot, two warplanes
    crossing a pale sky, red flags below, a yellow sun."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(214, 226, 235))
    cv.ellipse([x0 + int(w * 0.855), y0 + int(h * 0.155),
                x0 + int(w * 0.945), y0 + int(h * 0.245)],
               fill=(245, 190, 40))
    for fx, fy in [(0.58, 0.18), (0.72, 0.34)]:
        jx, jy = x0 + int(w * fx), y0 + int(h * fy)
        cv.polygon([(jx, jy), (jx + int(w * 0.11), jy + int(h * 0.07)),
                    (jx + int(w * 0.02), jy + int(h * 0.11))],
                   fill=(40, 48, 64))
    bx, by = x0 + int(w * 0.10), y0 + int(h * 0.38)
    bw, bh = int(w * 0.24), int(h * 0.44)
    cv.rectangle([bx, by, bx + bw, by + bh], fill=(14, 116, 110))
    cv.rectangle([bx, by, bx + bw, by + bh], outline=(17, 17, 17), width=2)
    cv.rectangle([bx + int(bw * 0.36), by - int(h * 0.07),
                  bx + int(bw * 0.64), by + int(h * 0.06)],
                 fill=(255, 255, 255))
    cv.line([(bx + int(bw * 0.40), by - int(h * 0.02)),
             (bx + int(bw * 0.48), by + int(h * 0.03))],
            fill=(185, 28, 28), width=2)
    cv.line([(bx + int(bw * 0.48), by + int(h * 0.03)),
             (bx + int(bw * 0.60), by - int(h * 0.05))],
            fill=(185, 28, 28), width=2)
    cv.rectangle([bx + int(bw * 0.24), by + int(bh * 0.50),
                  bx + int(bw * 0.76), by + int(bh * 0.80)],
                 fill=(255, 255, 255))
    cv.text((bx + int(bw * 0.28), by + int(bh * 0.55)), "VOTE",
            font=load_font(FONT_SANS_BOLD, 10), fill=(17, 17, 17))
    for fx in [0.48, 0.60, 0.72, 0.84]:
        fx_ = x0 + int(w * fx)
        cv.line([(fx_, y0 + int(h * 0.58)), (fx_, y0 + int(h * 0.82))],
                fill=(17, 17, 17), width=2)
        cv.polygon([(fx_, y0 + int(h * 0.58)),
                    (fx_ + int(w * 0.05), y0 + int(h * 0.63)),
                    (fx_, y0 + int(h * 0.68))], fill=(185, 28, 28))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_ship(cv, x0, y0, x1, y1):
    """A cargo ship on the Gulf of Oman: navy hull, gold, white and red
    containers, a yellow sun, blue waves below."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(214, 226, 235))
    cv.ellipse([x0 + int(w * 0.81), y0 + int(h * 0.14),
                x0 + int(w * 0.89), y0 + int(h * 0.22)], fill=(245, 190, 40))
    hy = y0 + int(h * 0.52)
    cv.polygon([(x0 + int(w * 0.06), hy), (x0 + int(w * 0.94), hy),
                (x0 + int(w * 0.86), hy + int(h * 0.22)),
                (x0 + int(w * 0.14), hy + int(h * 0.22))],
               fill=(30, 58, 95))
    cv.rectangle([x0 + int(w * 0.14), hy - int(h * 0.22),
                  x0 + int(w * 0.32), hy], fill=(198, 158, 60))
    cv.rectangle([x0 + int(w * 0.36), hy - int(h * 0.16),
                  x0 + int(w * 0.54), hy], fill=(255, 255, 255))
    cv.rectangle([x0 + int(w * 0.58), hy - int(h * 0.22),
                  x0 + int(w * 0.76), hy], fill=(200, 60, 50))
    for fx in [0.06, 0.30, 0.54, 0.78]:
        cv.polygon([(x0 + int(w * fx), y1 - 8),
                    (x0 + int(w * fx) + 6, y1 - 13),
                    (x0 + int(w * fx) + 12, y1 - 8)], fill=(40, 90, 120))
    cv.rectangle([x0, y1 - 6, x1, y1], fill=(40, 90, 120))


def scene_missile(cv, x0, y0, x1, y1):
    """A missile over Riyadh at dusk: a dark skyline, an incoming missile
    with a flame trail, a yellow interceptor streak rising to meet it."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(70, 82, 120))
    cv.ellipse([x0 + int(w * 0.785), y0 + int(h * 0.165),
                x0 + int(w * 0.855), y0 + int(h * 0.235)],
               fill=(245, 220, 160))
    for fx, fh in [(0.04, 0.30), (0.20, 0.45), (0.38, 0.26),
                   (0.56, 0.40), (0.74, 0.30), (0.88, 0.36)]:
        cv.rectangle([x0 + int(w * fx), y1 - int(h * fh) - 8,
                      x0 + int(w * fx) + int(w * 0.10), y1 - 8],
                     fill=(30, 38, 60))
    mx, my = x0 + int(w * 0.30), y0 + int(h * 0.22)
    cv.line([(mx, my), (mx + int(w * 0.10), my + int(h * 0.14))],
            fill=(255, 255, 255), width=2)
    cv.line([(mx, my), (mx + int(w * 0.20), my + int(h * 0.28))],
            fill=(255, 200, 120), width=2)
    cv.polygon([(mx + int(w * 0.02), my), (mx + int(w * 0.06), my - 5),
                (mx + int(w * 0.05), my + 6)], fill=(220, 60, 40))
    cv.line([(x0 + int(w * 0.62), y0 + int(h * 0.85)),
             (x0 + int(w * 0.55), y0 + int(h * 0.35))],
            fill=(245, 190, 40), width=2)
    cv.ellipse([x0 + int(w * 0.55) - 3, y0 + int(h * 0.33) - 3,
                x0 + int(w * 0.55) + 3, y0 + int(h * 0.33) + 3],
               fill=(245, 190, 40))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))

def scene_msf(cv, x0, y0, x1, y1):
    """An MSF aid tent in Gaza: white canvas, a red roof, a red cross on
    the front, a flag pole flying a white flag with a red cross."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(232, 222, 200))
    tx, ty = x0 + int(w * 0.14), y0 + int(h * 0.30)
    tw, th = int(w * 0.50), int(h * 0.50)
    cv.polygon([(tx, ty + int(th * 0.40)), (tx + int(tw * 0.50), ty),
                (tx + tw, ty + int(th * 0.40))], fill=(200, 60, 50))
    cv.rectangle([tx, ty + int(th * 0.40), tx + tw, ty + th],
                 fill=(255, 255, 255))
    cv.rectangle([tx, ty + int(th * 0.40), tx + tw, ty + th],
                 outline=(30, 58, 95), width=2)
    cv.rectangle([tx + int(tw * 0.42), ty + int(th * 0.55),
                  tx + int(tw * 0.58), ty + int(th * 0.85)],
                 fill=(185, 28, 28))
    cv.rectangle([tx + int(tw * 0.32), ty + int(th * 0.65),
                  tx + int(tw * 0.68), ty + int(th * 0.77)],
                 fill=(185, 28, 28))
    cv.line([(x0 + int(w * 0.78), y0 + int(h * 0.18)),
             (x0 + int(w * 0.78), y0 + int(h * 0.68))],
            fill=(17, 17, 17), width=2)
    cv.rectangle([x0 + int(w * 0.78), y0 + int(h * 0.18),
                  x0 + int(w * 0.90), y0 + int(h * 0.34)],
                 fill=(255, 255, 255))
    cv.rectangle([x0 + int(w * 0.78), y0 + int(h * 0.18),
                  x0 + int(w * 0.90), y0 + int(h * 0.34)],
                 outline=(185, 28, 28), width=1)
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_parliament(cv, x0, y0, x1, y1):
    """A parliament house in Victoria: a teal dome, a stone facade with
    white columns, dark steps below."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(238, 231, 214))
    cx = x0 + int(w * 0.50)
    cv.ellipse([cx - int(w * 0.09), y0 + int(h * 0.25),
                cx + int(w * 0.09), y0 + int(h * 0.43)],
               fill=(14, 116, 110))
    cv.rectangle([cx - int(w * 0.09), y0 + int(h * 0.34),
                  cx + int(w * 0.09), y0 + int(h * 0.42)],
                 fill=(14, 116, 110))
    cv.rectangle([x0 + int(w * 0.16), y0 + int(h * 0.42),
                  x0 + int(w * 0.84), y0 + int(h * 0.74)],
                 fill=(210, 195, 165))
    cv.rectangle([x0 + int(w * 0.16), y0 + int(h * 0.42),
                  x0 + int(w * 0.84), y0 + int(h * 0.74)],
                 outline=(17, 17, 17), width=2)
    for fx in [0.24, 0.38, 0.52, 0.66]:
        cv.rectangle([x0 + int(w * fx), y0 + int(h * 0.46),
                      x0 + int(w * fx) + int(w * 0.03), y0 + int(h * 0.70)],
                     fill=(255, 255, 255))
    cv.rectangle([x0 + int(w * 0.12), y1 - 14,
                  x0 + int(w * 0.88), y1 - 10], fill=(17, 17, 17))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_ballot(cv, x0, y0, x1, y1):
    """A ballot box in Madrid: a big navy box with a white slot, a checked
    ballot, red flags on both sides."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(214, 226, 235))
    bx, by = x0 + int(w * 0.30), y0 + int(h * 0.30)
    bw, bh = int(w * 0.40), int(h * 0.50)
    cv.rectangle([bx, by, bx + bw, by + bh], fill=(44, 78, 128))
    cv.rectangle([bx, by, bx + bw, by + bh], outline=(17, 17, 17), width=2)
    cv.rectangle([bx + int(bw * 0.30), by - int(h * 0.12),
                  bx + int(bw * 0.70), by + int(h * 0.02)],
                 fill=(255, 255, 255))
    cv.line([(bx + int(bw * 0.36), by - int(h * 0.04)),
             (bx + int(bw * 0.46), by + int(h * 0.04))],
            fill=(185, 28, 28), width=2)
    cv.line([(bx + int(bw * 0.46), by + int(h * 0.04)),
             (bx + int(bw * 0.60), by - int(h * 0.08))],
            fill=(185, 28, 28), width=2)
    cv.rectangle([bx + int(bw * 0.20), by + int(bh * 0.60),
                  bx + int(bw * 0.80), by + int(bh * 0.70)],
                 fill=(255, 255, 255))
    for fx in [0.06, 0.84]:
        fx_ = x0 + int(w * fx)
        cv.line([(fx_, y0 + int(h * 0.20)), (fx_, y0 + int(h * 0.80))],
                fill=(17, 17, 17), width=2)
        cv.polygon([(fx_, y0 + int(h * 0.20)),
                    (fx_ + int(w * 0.09), y0 + int(h * 0.27)),
                    (fx_, y0 + int(h * 0.34))], fill=(185, 28, 28))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_reichstag(cv, x0, y0, x1, y1):
    """The Reichstag in Berlin: a glass dome, a long stone facade with
    white columns, a gold euro coin in the sky."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(238, 231, 214))
    cx = x0 + int(w * 0.50)
    cv.ellipse([cx - int(w * 0.10), y0 + int(h * 0.32),
                cx + int(w * 0.10), y0 + int(h * 0.52)],
               fill=(120, 170, 200))
    cv.rectangle([cx - int(w * 0.10), y0 + int(h * 0.42),
                  cx + int(w * 0.10), y0 + int(h * 0.48)],
                 fill=(120, 170, 200))
    cv.rectangle([x0 + int(w * 0.08), y0 + int(h * 0.48),
                  x0 + int(w * 0.92), y0 + int(h * 0.76)],
                 fill=(200, 185, 150))
    cv.rectangle([x0 + int(w * 0.08), y0 + int(h * 0.48),
                  x0 + int(w * 0.92), y0 + int(h * 0.76)],
                 outline=(17, 17, 17), width=2)
    for fx in [0.16, 0.30, 0.44, 0.58, 0.72, 0.84]:
        cv.rectangle([x0 + int(w * fx), y0 + int(h * 0.52),
                      x0 + int(w * fx) + int(w * 0.03), y0 + int(h * 0.72)],
                     fill=(255, 255, 255))
    cv.ellipse([x0 + int(w * 0.83), y0 + int(h * 0.15),
                x0 + int(w * 0.93), y0 + int(h * 0.25)],
               fill=(198, 158, 60))
    cv.text((x0 + int(w * 0.88), y0 + int(h * 0.20)), "€",
            font=load_font(FONT_SANS_BOLD, 12), fill=(17, 17, 17),
            anchor="mm")
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_scales(cv, x0, y0, x1, y1):
    """Scales of justice in Kenya: a black pillar, a gold beam, two gold
    pans hanging, a dark base."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(238, 231, 214))
    cx = x0 + int(w * 0.50)
    top, bot = y0 + int(h * 0.14), y0 + int(h * 0.82)
    cv.rectangle([cx - 1, top, cx + 1, bot], fill=(17, 17, 17))
    cv.rectangle([x0 + int(w * 0.28), top,
                  x0 + int(w * 0.72), top + 3], fill=(17, 17, 17))
    cv.polygon([(cx - int(w * 0.20), top + 4), (cx - int(w * 0.13), top + 4),
                (cx - int(w * 0.165), top + int(h * 0.30))],
               fill=(198, 158, 60))
    cv.polygon([(cx + int(w * 0.13), top + 4), (cx + int(w * 0.20), top + 4),
                (cx + int(w * 0.165), top + int(h * 0.30))],
               fill=(198, 158, 60))
    cv.rectangle([cx - int(w * 0.14), bot - 4,
                  cx + int(w * 0.14), bot], fill=(17, 17, 17))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def scene_pagoda(cv, x0, y0, x1, y1):
    """A pagoda in Myanmar: three red tiers with dark roofs, a gold spire,
    an orange sun in a warm sky."""
    w, h = x1 - x0, y1 - y0
    cv.rectangle([x0, y0, x1, y1], fill=(245, 225, 190))
    cv.ellipse([x0 + int(w * 0.755), y0 + int(h * 0.155),
                x0 + int(w * 0.845), y0 + int(h * 0.245)],
               fill=(240, 120, 40))
    cx = x0 + int(w * 0.42)
    for i in range(3):
        tier_w = int(w * (0.34 - i * 0.07))
        tier_y = y0 + int(h * (0.28 + i * 0.18))
        cv.rectangle([cx - tier_w // 2, tier_y,
                      cx + tier_w // 2, tier_y + int(h * 0.10)],
                     fill=(150, 40, 30))
        cv.polygon([(cx - tier_w // 2 - 6, tier_y),
                    (cx + tier_w // 2 + 6, tier_y),
                    (cx + tier_w // 2, tier_y + int(h * 0.06)),
                    (cx - tier_w // 2, tier_y + int(h * 0.06))],
                   fill=(120, 30, 25))
    cv.rectangle([cx - 3, y0 + int(h * 0.20), cx + 3, y0 + int(h * 0.30)],
                 fill=(198, 158, 60))
    cv.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


SCENES = {
    "kunar": scene_kunar, "drones": scene_drones, "taiwan": scene_taiwan,
    "ship": scene_ship, "missile": scene_missile, "msf": scene_msf,
    "parliament": scene_parliament, "ballot": scene_ballot,
    "reichstag": scene_reichstag, "scales": scene_scales,
    "pagoda": scene_pagoda,
}

# ---------------------------------------------------------------- stories
# The 40 dated stories of Saturday 28 November 2026: 3 heroes + 8 cards
# + 29 more in ALSO ON. Every card carries a REPORTED / CLAIM / FORECAST
# tag, and every story happened, or was first reported, that Saturday.
HEROES = [
    {"num": "1", "place": "KUNAR", "field": "DISASTER", "scene": "kunar",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "School blast kills 10 pupils",
     "summ": "Blast by a school in Kunar; 110 hurt, mostly children. Toll "
             "reports differ: 7 to 10 killed.",
     "src": "REUTERS"},
    {"num": "2", "place": "KYIV-MOSCOW", "field": "WAR", "scene": "drones",
     "tag": "CLAIM", "tag_bg": DARK_RED,
     "head": "Russia: 1,246 drones down",
     "summ": "Record haul claimed; Kyiv offers Black Sea truce. Moscow says "
             "all 1,246 downed overnight.",
     "src": "REUTERS"},
    {"num": "3", "place": "TAIPEI", "field": "ELECTION", "scene": "taiwan",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "Taiwan votes, China sends jets",
     "summ": "Elections in 22 cities; nuclear referendum too.",
     "src": "REUTERS · AP"},
]

SMALL = [
    {"num": "4", "place": "GULF OF OMAN", "field": "SHIP", "scene": "ship",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "US disables ship",
     "summ": "US forces disable a ship in the Gulf of Oman.",
     "src": "REUTERS"},
    {"num": "5", "place": "RIYADH", "field": "WAR", "scene": "missile",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "Missile at Riyadh stopped",
     "summ": "Saudi defences stop Houthi missiles over Riyadh.",
     "src": "REUTERS"},
    {"num": "6", "place": "GAZA CITY", "field": "WAR", "scene": "msf",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "2 MSF staff killed in Gaza",
     "summ": "Two MSF staff killed; funerals held in Gaza City.",
     "src": "MSF · REUTERS"},
    {"num": "7", "place": "VICTORIA", "field": "POLITICS",
     "scene": "parliament",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "Labor out after 12 years",
     "summ": "Labor's long run ends; the Coalition sweeps the state.",
     "src": "AAP"},
    {"num": "8", "place": "MADRID", "field": "ELECTION", "scene": "ballot",
     "tag": "FORECAST", "tag_bg": TEAL_GREEN,
     "head": "Spain votes Sunday",
     "summ": "Voters choose a new parliament; the far right may decide it.",
     "src": "REUTERS"},
    {"num": "9", "place": "BERLIN", "field": "BUDGET", "scene": "reichstag",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "Record budget passes",
     "summ": "Germany passes a record 556BN euro budget.",
     "src": "REUTERS"},
    {"num": "10", "place": "KENYA", "field": "CULT", "scene": "scales",
     "tag": "REPORTED", "tag_bg": LEAF_GREEN,
     "head": "Kenya cult leader guilty",
     "summ": "Cult leader found guilty; 123 victims.",
     "src": "REUTERS"},
    {"num": "11", "place": "MAGWAY", "field": "WAR", "scene": "pagoda",
     "tag": "CLAIM", "tag_bg": DARK_RED,
     "head": "Myanmar wedding strike",
     "summ": "A wedding is hit in a strike; claim unverified.",
     "src": "REUTERS"},
]

CHIPS = [
    ("10 · 110", "dead and hurt in Kunar"),
    ("1,246", "drones Russia says downed"),
    ("22", "Taiwan cities vote"),
    ("556BN", "euros in German budget"),
    ("123", "Kenya cult victims"),
    ("5.0", "California quake magnitude"),
]

ALSO_ON = [
    ("US EAST COAST", "Storm cuts power to 400K."),
    ("CALIFORNIA", "Quake M5.0."),
    ("KUWAIT", "Summons Iran envoy."),
    ("TAIPEI", "KMT holds Taipei."),
    ("TALLINN", "Estonia shuts border."),
    ("SUDAN", "Maqanza retaken."),
    ("FALKLANDS", "18-3 vote."),
    ("KYIV", "Drone attack."),
    ("TAIZ", "Airstrike kills 11."),
    ("GAZA", "1.3M face floods."),
    ("EL HIERRO", "14 dead."),
    ("HORMUZ", "Drone downed."),
    ("SEATTLE", "Amazon strike."),
    ("WALL ST", "Stocks rally."),
    ("NYON", "UEFA probe."),
    ("MANILA", "Typhoon alert."),
    ("GENEVA", "Hunger warning."),
    ("NEW YORK", "Macy's parade redo."),
    ("WASHINGTON", "Trump holds line."),
    ("JERUSALEM", "Unity offer."),
    ("LIMA", "Helo crash kills 8."),
    ("PERU", "El Nino floods."),
    ("CANARY IS", "8 bodies on boat."),
    ("KYIV", "Zelensky hits Trump."),
    ("WASHINGTON", "Denies cloud hack."),
    ("KAMPALA", "Ebola vaccine trial."),
    ("JEDDAH", "Houthi strikes."),
    ("PARIS", "S&P keeps France A+."),
    ("WASHINGTON", "SpaceX 1M sats."),
]

# lon/lat for the 11 card pins on the map
PINS = [
    (76, 38), (32, 52), (123, 26), (68, 13), (44, 19), (29, 34),
    (145, -38), (-4, 40), (6, 56), (38, -5), (97, 14),
]

# ---------------------------------------------------------------- layout
def render_masthead(cv, y):
    """Top line, huge serif date, date box, red sub-headline."""
    put_text(cv, MARGIN, y, "THE WORLD IN ONE PICTURE",
             load_font(FONT_SANS_BOLD, 12), CRIMSON_RED)
    put_text(cv, PAGE_W - MARGIN, y,
             "40 STORIES  ·  EVERY ONE FROM SATURDAY 28 NOVEMBER",
             load_font(FONT_SANS_BOLD, 12), TEXT_GREY, anchor="ra")
    y += 22
    # shrink the masthead until it clears the date box on the right
    msize = 58
    while cv.textlength("Saturday 28 November 2026",
                        font=load_font(FONT_SERIF_BOLD, msize)) > (
                            PAGE_W - MARGIN - 96 - 8) - MARGIN:
        msize -= 1
    put_text(cv, MARGIN, y, "Saturday 28 November 2026",
             load_font(FONT_SERIF_BOLD, msize), TEXT_INK)
    # date box, right
    bx0, bx1 = PAGE_W - MARGIN - 96, PAGE_W - MARGIN
    by0, by1 = y + 2, y + 58
    cv.rectangle([bx0, by0, bx1, by1], outline=TEXT_INK, width=2)
    put_text(cv, (bx0 + bx1) // 2, by0 + 4, "NOVEMBER 2026",
             load_font(FONT_SANS_BOLD, 10), TEXT_INK, anchor="ma")
    put_text(cv, (bx0 + bx1) // 2, by0 + 16, "28",
             load_font(FONT_SERIF_BOLD, 26), TEXT_INK, anchor="ma")
    put_text(cv, (bx0 + bx1) // 2, by1 - 14, "SATURDAY",
             load_font(FONT_SANS_BOLD, 10), TEXT_INK, anchor="ma")
    y += 60
    put_text(cv, MARGIN, y,
             "Kunar school blast kills 10  ·  Russia claims 1,246 drones "
             "down  ·  Taiwan votes",
             load_font(FONT_SERIF, 15), CRIMSON_RED)
    y += 26
    rule_line(cv, MARGIN, PAGE_W - MARGIN, y, fill=TEXT_INK, width=2)
    return y + 8


def render_chips(cv, y):
    chip_w = CONTENT_W // 6
    for i, (num, label) in enumerate(CHIPS):
        x0 = MARGIN + i * chip_w
        put_text(cv, x0 + 4, y, num, load_font(FONT_SANS_BOLD, 24),
                 CRIMSON_RED)
        lines = fit_text(cv, label, load_font(FONT_SANS, 10), chip_w - 10,
                         2, f"chip {num}")
        yy = y + 28
        for ln in lines:
            put_text(cv, x0 + 4, yy, ln, load_font(FONT_SANS, 10), TEXT_BODY)
            yy += 12
        if i < 5:
            cv.line([(x0 + chip_w - 2, y + 2),
                     (x0 + chip_w - 2, y + 48)], fill=RULE_GREY, width=1)
    return y + 52


def render_hero(cv, x0, y0, w, card):
    """One big hero card: tall banner, kicker, headline, summary, source."""
    h = 236
    x1 = x0 + w
    round_box(cv, [x0, y0, x1, y0 + h], fill=CARD_WHITE, outline=RULE_GREY,
              width=1, radius=2)
    bh = 110
    SCENES[card["scene"]](cv, x0 + 1, y0 + 1, x1 - 1, y0 + bh)
    cv.rectangle([x0 + 1, y0 + bh, x1 - 1, y0 + bh + 2], fill=RULE_GREY)
    pill_tag(cv, x1 - 4 - (int(cv.textlength(
        card["tag"], font=load_font(FONT_SANS_BOLD, 10))) + 12),
        y0 + bh - 22, card["tag"], bg=card["tag_bg"])
    yy = y0 + bh + 8
    put_text(cv, x0 + 10, yy,
             f"{card['num']}  ·  {card['place']}  ·  {card['field']}",
             load_font(FONT_SANS_BOLD, 11), CRIMSON_RED)
    put_text(cv, x1 - 10, yy, card["src"], load_font(FONT_SANS_BOLD, 10),
             TEXT_GREY, anchor="ra")
    yy += 16
    lines = fit_text(cv, card["head"], load_font(FONT_SERIF_BOLD, 21),
                     w - 20, 2, f"hero {card['num']}")
    for ln in lines:
        put_text(cv, x0 + 10, yy, ln, load_font(FONT_SERIF_BOLD, 21),
                 TEXT_INK)
        yy += 24
    yy += 2
    lines = fit_text(cv, card["summ"], load_font(FONT_SANS, 12), w - 20, 3,
                     f"hero summ {card['num']}")
    for ln in lines:
        put_text(cv, x0 + 10, yy, ln, load_font(FONT_SANS, 12), TEXT_BODY)
        yy += 15
    return h


def render_small(cv, x0, y0, w, card):
    """One small card: short banner, kicker, headline, summary, source."""
    h = 128
    x1 = x0 + w
    round_box(cv, [x0, y0, x1, y0 + h], fill=CARD_WHITE, outline=RULE_GREY,
              width=1, radius=2)
    bh = 52
    SCENES[card["scene"]](cv, x0 + 1, y0 + 1, x1 - 1, y0 + bh)
    pill_tag(cv, x1 - 4 - (int(cv.textlength(
        card["tag"], font=load_font(FONT_SANS_BOLD, 10))) + 12),
        y0 + bh - 20, card["tag"], bg=card["tag_bg"])
    yy = y0 + bh + 6
    put_text(cv, x0 + 8, yy,
             f"{card['num']}  ·  {card['place']}  ·  {card['field']}",
             load_font(FONT_SANS_BOLD, 9), CRIMSON_RED)
    put_text(cv, x1 - 8, yy, card["src"], load_font(FONT_SANS_BOLD, 8),
             TEXT_GREY, anchor="ra")
    yy += 13
    lines = fit_text(cv, card["head"], load_font(FONT_SERIF_BOLD, 14),
                     w - 16, 2, f"small {card['num']}")
    for ln in lines:
        put_text(cv, x0 + 8, yy, ln, load_font(FONT_SERIF_BOLD, 14),
                 TEXT_INK)
        yy += 17
    lines = fit_text(cv, card["summ"], load_font(FONT_SANS, 10), w - 16, 2,
                     f"small summ {card['num']}")
    for ln in lines:
        put_text(cv, x0 + 8, yy, ln, load_font(FONT_SANS, 10), TEXT_BODY)
        yy += 12
    return h

# ---------------------------------------------------------------- bottom
CONTINENTS = [  # (lon, lat, rlon, rlat) ellipses approximating land
    (-100, 45, 38, 20), (-42, 72, 12, 7), (-60, -15, 16, 24),
    (15, 52, 16, 9), (20, 2, 20, 26), (90, 50, 48, 17),
    (108, -2, 14, 8), (134, -25, 14, 9),
]


def _lonlat_to_xy(mx0, my0, mw, mh, lon, lat):
    return (mx0 + (lon + 180) / 360.0 * mw,
            my0 + (75 - lat) / 130.0 * mh)


def render_map(cv, x0, y0, w, h):
    """Dotted world map (grid-sampled continent ellipses) + numbered pins."""
    x1, y1 = x0 + w, y0 + h
    cv.rectangle([x0, y0, x1, y1], fill=(16, 28, 56))
    step = 7
    gx = x0 + 4
    while gx < x1 - 4:
        gy = y0 + 4
        while gy < y1 - 4:
            lon = (gx - x0) / w * 360.0 - 180
            lat = 75 - (gy - y0) / h * 130.0
            for clon, clat, rlon, rlat in CONTINENTS:
                if ((lon - clon) / rlon) ** 2 + ((lat - clat) / rlat) ** 2 <= 1:
                    cv.ellipse([gx - 1, gy - 1, gx + 1, gy + 1],
                               fill=(150, 160, 180))
                    break
            gy += step
        gx += step
    for i, (lon, lat) in enumerate(PINS, start=1):
        px, py = _lonlat_to_xy(x0, y0, w, h, lon, lat)
        px, py = int(px), int(py)
        cv.ellipse([px - 8, py - 8, px + 8, py + 8], fill=CRIMSON_RED)
        cv.ellipse([px - 8, py - 8, px + 8, py + 8],
                   outline=(255, 255, 255), width=1)
        cv.text((px, py), str(i), font=load_font(FONT_SANS_BOLD, 8),
                fill=(255, 255, 255), anchor="mm")
    return h


def render_also_on(cv, x0, y0, w, h):
    put_text(cv, x0, y0, "ALSO ON SATURDAY 28 NOVEMBER",
             load_font(FONT_SANS_BOLD, 11), TEXT_INK)
    y = y0 + 16
    col_w = (w - 14) // 2
    half = (len(ALSO_ON) + 1) // 2
    for col in range(2):
        cx = x0 + col * (col_w + 14)
        yy = y
        for city, story in ALSO_ON[col * half:(col + 1) * half]:
            full = f"{city} — {story}"
            lines = fit_text(cv, full, load_font(FONT_SANS, 9), col_w, 2,
                             f"also-on {city}")
            for ln in lines:
                # bold the city part on the first line
                if ln == lines[0]:
                    put_text(cv, cx, yy, city, load_font(FONT_SANS_BOLD, 9),
                             TEXT_INK)
                    rest = ln[len(city):]
                    put_text(cv, cx + cv.textlength(
                        city, font=load_font(FONT_SANS_BOLD, 9)), yy,
                        rest, load_font(FONT_SANS, 9), TEXT_BODY)
                else:
                    put_text(cv, cx, yy, ln, load_font(FONT_SANS, 9),
                             TEXT_BODY)
                yy += 11
            yy += 2
    return h


def render_verdict(cv, x0, y0, w, h):
    x1 = x0 + w
    cv.rectangle([x0, y0, x1, y0 + h], fill=NAVY_DARK)
    put_text(cv, x0 + 12, y0 + 10, "THE VERDICT  —  KUNAR",
             load_font(FONT_SANS_BOLD, 11), (255, 255, 255))
    yy = y0 + 30
    lines = fit_text(cv, "A school blast kills 10 pupils and hurts 110 in "
                     "Kunar. Mining explosives were stored beside the "
                     "school.",
                     load_font(FONT_SANS, 12), w - 24, 4, "verdict")
    for ln in lines:
        put_text(cv, x0 + 12, yy, ln, load_font(FONT_SANS, 12),
                 (235, 238, 245))
        yy += 16
    yy += 6
    rule_line(cv, x0 + 12, x1 - 12, yy, fill=(90, 110, 150), width=1)
    yy += 8
    put_text(cv, x0 + 12, yy, "HOW SURE ARE WE?",
             load_font(FONT_SANS_BOLD, 10), (255, 206, 90))
    yy += 14
    for label, desc in [("REPORTED", "confirmed by named sources"),
                        ("CLAIM", "one side says, unverified"),
                        ("FORECAST", "poll, draft or schedule")]:
        put_text(cv, x0 + 12, yy, label, load_font(FONT_SANS_BOLD, 9),
                 (255, 255, 255))
        put_text(cv, x0 + 92, yy, desc, load_font(FONT_SANS, 9),
                 (200, 208, 220))
        yy += 13
    return h


def render_date_check(cv, y):
    h = 44
    round_box(cv, [MARGIN, y, PAGE_W - MARGIN, y + h], outline=CRIMSON_RED,
              width=2, radius=2)
    put_text(cv, MARGIN + 10, y + 6, "DATE CHECK",
             load_font(FONT_SANS_BOLD, 11), CRIMSON_RED)
    msg = ("In the headlines today, but NOT Saturday's news, so left off "
           "this page: Kuwait strike, Thu 27 Nov  ·  Black Friday, "
           "Thu 27 Nov  ·  Hamas reply, Thu 27 Nov.")
    lines = fit_text(cv, msg, load_font(FONT_SANS, 11), CONTENT_W - 120, 2,
                     "date check")
    yy = y + 6
    for ln in lines:
        put_text(cv, MARGIN + 108, yy, ln, load_font(FONT_SANS, 11),
                 TEXT_BODY)
        yy += 14
    return y + h


def render_footer(cv, y):
    msg = ("Every story here happened, or was first reported, on Saturday "
           "28 November 2026. Sources: Reuters · AP · AFP · Xinhua · BBC.")
    lines = fit_text(cv, msg, load_font(FONT_SANS, 9), CONTENT_W, 1,
                     "footer")
    put_text(cv, MARGIN, y, lines[0], load_font(FONT_SANS, 9), TEXT_GREY)
    return y + 14


# ---------------------------------------------------------------- main
def main():
    img = Image.new("RGB", (PAGE_W, PAGE_H), PAPER_BG)
    cv = ImageDraw.Draw(img)
    y = 6
    y = render_masthead(cv, y)
    y = render_chips(cv, y)
    y += 6
    # 3 hero cards
    gap = 12
    hw = (CONTENT_W - 2 * gap) // 3
    for i, card in enumerate(HEROES):
        render_hero(cv, MARGIN + i * (hw + gap), y, hw, card)
    y += 236 + 8
    # 8 small cards: 2 rows of 4
    sw = (CONTENT_W - 3 * gap) // 4
    for row in range(2):
        for col in range(4):
            card = SMALL[row * 4 + col]
            render_small(cv, MARGIN + col * (sw + gap),
                         y + row * (128 + 8), sw, card)
    y += 2 * 128 + 8
    # bottom row: map + also-on + verdict
    y += 6
    put_text(cv, MARGIN, y, "WHERE IT HAPPENED",
             load_font(FONT_SANS_BOLD, 11), TEXT_INK)
    y += 16
    bh = 216
    render_map(cv, MARGIN, y, 270, bh)
    render_also_on(cv, MARGIN + 282, y, 440, bh)
    render_verdict(cv, MARGIN + 734, y, CONTENT_W - 734, bh)
    y += bh + 8
    y = render_date_check(cv, y)
    y += 8
    y = render_footer(cv, y)
    assert y <= PAGE_H, f"page overflows: bottom y={y} > {PAGE_H}"
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                       "entry.png")
    img.save(out, "PNG", optimize=True)
    size = os.path.getsize(out)
    assert size <= 1048576, f"entry.png {size} bytes exceeds 1 MiB"
    print(f"wrote {out} ({size} bytes)")


if __name__ == "__main__":
    main()
