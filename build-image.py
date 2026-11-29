#!/usr/bin/env python3
"""Draw the news-image-20261128 entry: one page summing up the world news
of Saturday 28 November 2026, rendered with PIL so every letter stays crisp
at 1024x1024. No network, no randomness, no clock: the same run always
writes the same bytes.

Built the way the news-20 entry was built (the user's reference: "use this
for everything"): real DejaVu fonts through PIL, a cream paper background,
a huge serif masthead with a red sub-headline naming the day's biggest
stories, 6 stat chips, 3 hero cards with tall, detailed, colourful banner
scenes, 8 small cards, a dotted world map with numbered pins, a THE VERDICT
box, a DATE CHECK box for stories deliberately left off, and a sources
footer. 40 stories total. Every story on the page happened, or was first
reported, on Saturday 28 November 2026.

No timeline strip: the 28 November stories carry no per-story clock times,
and times are never guessed.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

W, H = 1024, 1024
M = 20
CW = W - 2 * M  # 984 content width

PAPER = (250, 246, 236)
INK = (18, 18, 22)
BODY = (58, 56, 50)
GREY = (110, 106, 96)
NAVY = (16, 28, 56)
NAVY_SOFT = (30, 48, 88)
CRIMSON = (166, 25, 46)
RED = (178, 34, 34)
DRED = (140, 20, 20)
GOLD = (198, 154, 60)
CARD = (255, 255, 255)
RULE = (196, 188, 172)
PALE = (226, 232, 240)
TEAL = (14, 120, 120)
GREEN = (16, 120, 70)
BLUE = (36, 86, 170)
ORANGE = (200, 110, 20)
AMBER = (198, 138, 0)

SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF_I = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def f(path, size):
    return ImageFont.truetype(path, size)


def wrap(d, text, font, max_w):
    """Greedy word wrap; returns a list of lines, none wider than max_w."""
    out, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if d.textlength(trial, font=font) <= max_w:
            cur = trial
        else:
            if cur:
                out.append(cur)
            cur = word
    if cur:
        out.append(cur)
    return out


def fit_lines(d, text, font, max_w, max_lines, what):
    """Wrap text and assert it fits in max_lines; returns the lines."""
    lines = wrap(d, text, font, max_w)
    assert len(lines) <= max_lines, f"{what} needs {len(lines)} lines, max {max_lines}: {text!r}"
    return lines


def text(d, x, y, s, font, fill, anchor="la"):
    d.text((x, y), s, font=font, fill=fill, anchor=anchor)


def rrect(d, box, fill=None, outline=None, width=1, radius=4):
    d.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def hline(d, x0, x1, y, fill=RULE, width=1):
    d.line([(x0, y), (x1, y)], fill=fill, width=width)


def vgrad(d, box, top, bottom):
    """Vertical gradient fill inside box (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = box
    h = max(1, y1 - y0)
    for i in range(h):
        t = i / h
        c = tuple(int(top[j] + (bottom[j] - top[j]) * t) for j in range(3))
        d.line([(x0, y0 + i), (x1, y0 + i)], fill=c)


def star(d, cx, cy, r, fill):
    """Four-point sparkle."""
    d.polygon([(cx, cy - r), (cx + r * 0.28, cy - r * 0.28),
               (cx + r, cy), (cx + r * 0.28, cy + r * 0.28),
               (cx, cy + r), (cx - r * 0.28, cy + r * 0.28),
               (cx - r, cy), (cx - r * 0.28, cy - r * 0.28)], fill=fill)


def tag(d, x, y, label, bg=GREEN, fg=(255, 255, 255)):
    """Small pill tag (REPORTED / CLAIM / FORECAST). Returns its width."""
    font = f(SANS_B, 10)
    w = int(d.textlength(label, font=font)) + 12
    rrect(d, [x, y, x + w, y + 15], fill=bg, radius=3)
    d.text((x + 6, y + 2), label, font=font, fill=fg)
    return w

# ---------------------------------------------------------------- banners
# Scenes for the 28 November cards, drawn with PIL shapes. Each banner
# fills (x0, y0, x1, y1) and reads as a flat-vector news illustration.
def banner_kunar(d, x0, y0, x1, y1):
    """School blast in Kunar: a white school with a red roof, grey smoke
    puffs, an orange explosion burst beside it, rubble on the ground."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(232, 222, 200))
    for fx, fy, r in [(0.80, 0.20, 0.045), (0.86, 0.10, 0.032), (0.72, 0.28, 0.028)]:
        d.ellipse([x0 + int(w * fx) - int(w * r), y0 + int(h * fy) - int(w * r),
                   x0 + int(w * fx) + int(w * r), y0 + int(h * fy) + int(w * r)],
                  fill=(150, 148, 142))
    sx, sy = x0 + int(w * 0.04), y0 + int(h * 0.42)
    sw, sh = int(w * 0.34), int(h * 0.38)
    d.polygon([(sx, sy), (sx + sw, sy), (sx + sw + int(w * 0.02), sy + int(h * 0.12)),
               (sx - int(w * 0.02), sy + int(h * 0.12))], fill=(185, 28, 28))
    d.rectangle([sx, sy + int(h * 0.12), sx + sw, sy + int(h * 0.12) + sh], fill=(255, 255, 255))
    d.rectangle([sx, sy + int(h * 0.12), sx + sw, sy + int(h * 0.12) + sh], outline=(30, 58, 95), width=2)
    d.rectangle([sx + int(sw * 0.44), sy + int(h * 0.26), sx + int(sw * 0.60), sy + int(h * 0.26) + int(sh * 0.55)], fill=(30, 58, 95))
    d.rectangle([sx + int(sw * 0.10), sy + int(h * 0.18), sx + int(sw * 0.24), sy + int(h * 0.18) + int(sh * 0.30)], fill=(30, 58, 95))
    d.rectangle([sx + int(sw * 0.76), sy + int(h * 0.18), sx + int(sw * 0.90), sy + int(h * 0.18) + int(sh * 0.30)], fill=(30, 58, 95))
    bx, by = x0 + int(w * 0.66), y0 + int(h * 0.40)
    Rr = int(h * 0.34)
    for i in range(12):
        a = i * math.pi / 6
        r1 = Rr if i % 2 == 0 else int(Rr * 0.55)
        d.polygon([(bx, by),
                   (bx + int(math.cos(a - 0.22) * r1), by + int(math.sin(a - 0.22) * r1)),
                   (bx + int(math.cos(a + 0.22) * r1), by + int(math.sin(a + 0.22) * r1))],
                  fill=(234, 120, 20))
    d.ellipse([bx - int(Rr * 0.38), by - int(Rr * 0.38), bx + int(Rr * 0.38), by + int(Rr * 0.38)], fill=(245, 190, 40))
    d.ellipse([bx - int(Rr * 0.19), by - int(Rr * 0.19), bx + int(Rr * 0.19), by + int(Rr * 0.19)], fill=(255, 255, 255))
    for rx in [0.42, 0.60, 0.86]:
        d.polygon([(x0 + int(w * rx), y1 - 8), (x0 + int(w * rx) + 8, y1 - 18),
                   (x0 + int(w * rx) + 16, y1 - 8)], fill=(120, 112, 98))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_drones(d, x0, y0, x1, y1):
    """Night sky over Kyiv: stars, a yellow moon, three drone silhouettes
    with dotted trails, a lit city skyline below."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(32, 48, 84))
    for fx, fy in [(0.07, 0.12), (0.24, 0.25), (0.48, 0.09), (0.72, 0.18), (0.90, 0.11),
                   (0.15, 0.34), (0.38, 0.30), (0.62, 0.09), (0.82, 0.32), (0.32, 0.14), (0.56, 0.34)]:
        d.ellipse([x0 + int(w * fx) - 1, y0 + int(h * fy) - 1, x0 + int(w * fx) + 1, y0 + int(h * fy) + 1], fill=(255, 255, 255))
    d.ellipse([x0 + int(w * 0.83), y0 + int(h * 0.17), x0 + int(w * 0.93), y0 + int(h * 0.27)], fill=(245, 190, 40))
    for fx, fy, s in [(0.22, 0.34, 1.0), (0.50, 0.52, 1.0), (0.34, 0.64, 0.7)]:
        dx, dy = x0 + int(w * fx), y0 + int(h * fy)
        d.ellipse([dx - int(w * 0.07 * s), dy - int(h * 0.07 * s),
                   dx + int(w * 0.07 * s), dy + int(h * 0.07 * s)], fill=(12, 16, 28))
        d.rectangle([dx - int(w * 0.022 * s), dy - 3, dx + int(w * 0.022 * s), dy + 3], fill=(60, 70, 95))
        for i in range(1, 6):
            d.ellipse([dx - int(w * (0.08 + i * 0.022) * s) - 1, dy + 1,
                       dx - int(w * (0.08 + i * 0.022) * s) + 1, dy + 3], fill=(160, 156, 146))
    d.rectangle([x0, y1 - 22, x1, y1], fill=(20, 30, 55))
    for fx, fh in [(0.03, 12), (0.16, 18), (0.30, 10), (0.44, 16), (0.62, 12), (0.78, 18), (0.90, 10)]:
        d.rectangle([x0 + int(w * fx), y1 - 22 - fh, x0 + int(w * fx) + int(w * 0.075), y1 - 22], fill=(20, 30, 55))
    for fx in [0.05, 0.18, 0.32, 0.46, 0.64, 0.80, 0.93]:
        d.rectangle([x0 + int(w * fx), y1 - 16, x0 + int(w * fx) + 4, y1 - 12], fill=(245, 190, 40))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_taiwan(d, x0, y0, x1, y1):
    """Taiwan votes: a teal ballot box with a checked ballot, two warplanes
    crossing a pale sky, red flags below, a yellow sun."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(214, 226, 235))
    d.ellipse([x0 + int(w * 0.855), y0 + int(h * 0.155), x0 + int(w * 0.945), y0 + int(h * 0.245)], fill=(245, 190, 40))
    for fx, fy in [(0.58, 0.18), (0.72, 0.34)]:
        jx, jy = x0 + int(w * fx), y0 + int(h * fy)
        d.polygon([(jx, jy), (jx + int(w * 0.11), jy + int(h * 0.07)),
                   (jx + int(w * 0.02), jy + int(h * 0.11))], fill=(40, 48, 64))
    bx, by = x0 + int(w * 0.10), y0 + int(h * 0.38)
    bw, bh = int(w * 0.24), int(h * 0.44)
    d.rectangle([bx, by, bx + bw, by + bh], fill=(14, 116, 110))
    d.rectangle([bx, by, bx + bw, by + bh], outline=(17, 17, 17), width=2)
    d.rectangle([bx + int(bw * 0.36), by - int(h * 0.07), bx + int(bw * 0.64), by + int(h * 0.06)], fill=(255, 255, 255))
    d.line([(bx + int(bw * 0.40), by - int(h * 0.02)), (bx + int(bw * 0.48), by + int(h * 0.03))], fill=(185, 28, 28), width=2)
    d.line([(bx + int(bw * 0.48), by + int(h * 0.03)), (bx + int(bw * 0.60), by - int(h * 0.05))], fill=(185, 28, 28), width=2)
    d.rectangle([bx + int(bw * 0.24), by + int(bh * 0.55), bx + int(bw * 0.76), by + int(bh * 0.64)], fill=(255, 255, 255))
    d.text((bx + int(bw * 0.28), by + int(bh * 0.56)), "VOTE", font=f(SANS_B, 10), fill=(17, 17, 17))
    for fx in [0.48, 0.60, 0.72, 0.84]:
        fx_ = x0 + int(w * fx)
        d.line([(fx_, y0 + int(h * 0.58)), (fx_, y0 + int(h * 0.82))], fill=(17, 17, 17), width=2)
        d.polygon([(fx_, y0 + int(h * 0.58)), (fx_ + int(w * 0.05), y0 + int(h * 0.63)),
                   (fx_, y0 + int(h * 0.68))], fill=(185, 28, 28))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_ship(d, x0, y0, x1, y1):
    """A cargo ship on the Gulf of Oman: navy hull, gold, white and red
    containers, a yellow sun, blue waves below."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(214, 226, 235))
    d.ellipse([x0 + int(w * 0.81), y0 + int(h * 0.14), x0 + int(w * 0.89), y0 + int(h * 0.22)], fill=(245, 190, 40))
    hy = y0 + int(h * 0.52)
    d.polygon([(x0 + int(w * 0.06), hy), (x0 + int(w * 0.94), hy),
               (x0 + int(w * 0.86), hy + int(h * 0.22)), (x0 + int(w * 0.14), hy + int(h * 0.22))],
              fill=(30, 58, 95))
    d.rectangle([x0 + int(w * 0.14), hy - int(h * 0.22), x0 + int(w * 0.32), hy], fill=(198, 158, 60))
    d.rectangle([x0 + int(w * 0.36), hy - int(h * 0.16), x0 + int(w * 0.54), hy], fill=(255, 255, 255))
    d.rectangle([x0 + int(w * 0.58), hy - int(h * 0.22), x0 + int(w * 0.76), hy], fill=(200, 60, 50))
    for fx in [0.06, 0.30, 0.54, 0.78]:
        d.polygon([(x0 + int(w * fx), y1 - 8), (x0 + int(w * fx) + 6, y1 - 13),
                   (x0 + int(w * fx) + 12, y1 - 8)], fill=(40, 90, 120))
    d.rectangle([x0, y1 - 6, x1, y1], fill=(40, 90, 120))


def banner_missile(d, x0, y0, x1, y1):
    """A missile over Riyadh at dusk: a dark skyline, an incoming missile
    with a flame trail, a yellow interceptor streak rising to meet it."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(70, 82, 120))
    d.ellipse([x0 + int(w * 0.785), y0 + int(h * 0.165), x0 + int(w * 0.855), y0 + int(h * 0.235)], fill=(245, 220, 160))
    for fx, fh in [(0.04, 0.30), (0.20, 0.45), (0.38, 0.26), (0.56, 0.40), (0.74, 0.30), (0.88, 0.36)]:
        d.rectangle([x0 + int(w * fx), y1 - int(h * fh) - 8, x0 + int(w * fx) + int(w * 0.10), y1 - 8], fill=(30, 38, 60))
    mx, my = x0 + int(w * 0.30), y0 + int(h * 0.22)
    d.line([(mx, my), (mx + int(w * 0.10), my + int(h * 0.14))], fill=(255, 255, 255), width=2)
    d.line([(mx, my), (mx + int(w * 0.20), my + int(h * 0.28))], fill=(255, 200, 120), width=2)
    d.polygon([(mx + int(w * 0.02), my), (mx + int(w * 0.06), my - 5), (mx + int(w * 0.05), my + 6)], fill=(220, 60, 40))
    d.line([(x0 + int(w * 0.62), y0 + int(h * 0.85)), (x0 + int(w * 0.55), y0 + int(h * 0.35))], fill=(245, 190, 40), width=2)
    d.ellipse([x0 + int(w * 0.55) - 3, y0 + int(h * 0.33) - 3, x0 + int(w * 0.55) + 3, y0 + int(h * 0.33) + 3], fill=(245, 190, 40))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_msf(d, x0, y0, x1, y1):
    """An MSF aid tent in Gaza: white canvas, a red roof, a red cross on
    the front, a flag pole flying a white flag with a red cross."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(232, 222, 200))
    tx, ty = x0 + int(w * 0.14), y0 + int(h * 0.30)
    tw, th = int(w * 0.50), int(h * 0.50)
    d.polygon([(tx, ty + int(th * 0.40)), (tx + int(tw * 0.50), ty),
               (tx + tw, ty + int(th * 0.40))], fill=(200, 60, 50))
    d.rectangle([tx, ty + int(th * 0.40), tx + tw, ty + th], fill=(255, 255, 255))
    d.rectangle([tx, ty + int(th * 0.40), tx + tw, ty + th], outline=(30, 58, 95), width=2)
    d.rectangle([tx + int(tw * 0.42), ty + int(th * 0.55), tx + int(tw * 0.58), ty + int(th * 0.85)], fill=(185, 28, 28))
    d.rectangle([tx + int(tw * 0.32), ty + int(th * 0.65), tx + int(tw * 0.68), ty + int(th * 0.77)], fill=(185, 28, 28))
    d.line([(x0 + int(w * 0.78), y0 + int(h * 0.18)), (x0 + int(w * 0.78), y0 + int(h * 0.68))], fill=(17, 17, 17), width=2)
    d.rectangle([x0 + int(w * 0.78), y0 + int(h * 0.18), x0 + int(w * 0.90), y0 + int(h * 0.34)], fill=(255, 255, 255))
    d.rectangle([x0 + int(w * 0.78), y0 + int(h * 0.18), x0 + int(w * 0.90), y0 + int(h * 0.34)], outline=(185, 28, 28), width=1)
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_parliament(d, x0, y0, x1, y1):
    """A parliament house in Victoria: a teal dome, a stone facade with
    white columns, dark steps below."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(238, 231, 214))
    cx = x0 + int(w * 0.50)
    d.ellipse([cx - int(w * 0.09), y0 + int(h * 0.25), cx + int(w * 0.09), y0 + int(h * 0.43)], fill=(14, 116, 110))
    d.rectangle([cx - int(w * 0.09), y0 + int(h * 0.34), cx + int(w * 0.09), y0 + int(h * 0.42)], fill=(14, 116, 110))
    d.rectangle([x0 + int(w * 0.16), y0 + int(h * 0.42), x0 + int(w * 0.84), y0 + int(h * 0.74)], fill=(210, 195, 165))
    d.rectangle([x0 + int(w * 0.16), y0 + int(h * 0.42), x0 + int(w * 0.84), y0 + int(h * 0.74)], outline=(17, 17, 17), width=2)
    for fx in [0.24, 0.38, 0.52, 0.66]:
        d.rectangle([x0 + int(w * fx), y0 + int(h * 0.46), x0 + int(w * fx) + int(w * 0.03), y0 + int(h * 0.70)], fill=(255, 255, 255))
    d.rectangle([x0 + int(w * 0.12), y1 - 14, x0 + int(w * 0.88), y1 - 10], fill=(17, 17, 17))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_ballot(d, x0, y0, x1, y1):
    """A ballot box in Madrid: a big navy box with a white slot, a checked
    ballot, red flags on both sides."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(214, 226, 235))
    bx, by = x0 + int(w * 0.30), y0 + int(h * 0.30)
    bw, bh = int(w * 0.40), int(h * 0.50)
    d.rectangle([bx, by, bx + bw, by + bh], fill=(44, 78, 128))
    d.rectangle([bx, by, bx + bw, by + bh], outline=(17, 17, 17), width=2)
    d.rectangle([bx + int(bw * 0.30), by - int(h * 0.12), bx + int(bw * 0.70), by + int(h * 0.02)], fill=(255, 255, 255))
    d.line([(bx + int(bw * 0.36), by - int(h * 0.04)), (bx + int(bw * 0.46), by + int(h * 0.04))], fill=(185, 28, 28), width=2)
    d.line([(bx + int(bw * 0.46), by + int(h * 0.04)), (bx + int(bw * 0.60), by - int(h * 0.08))], fill=(185, 28, 28), width=2)
    d.rectangle([bx + int(bw * 0.20), by + int(bh * 0.60), bx + int(bw * 0.80), by + int(bh * 0.70)], fill=(255, 255, 255))
    for fx in [0.06, 0.84]:
        fx_ = x0 + int(w * fx)
        d.line([(fx_, y0 + int(h * 0.20)), (fx_, y0 + int(h * 0.80))], fill=(17, 17, 17), width=2)
        d.polygon([(fx_, y0 + int(h * 0.20)), (fx_ + int(w * 0.09), y0 + int(h * 0.27)),
                   (fx_, y0 + int(h * 0.34))], fill=(185, 28, 28))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_reichstag(d, x0, y0, x1, y1):
    """The Reichstag in Berlin: a glass dome, a long stone facade with
    white columns, a gold euro coin in the sky."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(238, 231, 214))
    cx = x0 + int(w * 0.50)
    d.ellipse([cx - int(w * 0.10), y0 + int(h * 0.32), cx + int(w * 0.10), y0 + int(h * 0.52)], fill=(120, 170, 200))
    d.rectangle([cx - int(w * 0.10), y0 + int(h * 0.42), cx + int(w * 0.10), y0 + int(h * 0.48)], fill=(120, 170, 200))
    d.rectangle([x0 + int(w * 0.08), y0 + int(h * 0.48), x0 + int(w * 0.92), y0 + int(h * 0.76)], fill=(200, 185, 150))
    d.rectangle([x0 + int(w * 0.08), y0 + int(h * 0.48), x0 + int(w * 0.92), y0 + int(h * 0.76)], outline=(17, 17, 17), width=2)
    for fx in [0.16, 0.30, 0.44, 0.58, 0.72, 0.84]:
        d.rectangle([x0 + int(w * fx), y0 + int(h * 0.52), x0 + int(w * fx) + int(w * 0.03), y0 + int(h * 0.72)], fill=(255, 255, 255))
    d.ellipse([x0 + int(w * 0.83), y0 + int(h * 0.15), x0 + int(w * 0.93), y0 + int(h * 0.25)], fill=(198, 158, 60))
    d.text((x0 + int(w * 0.88), y0 + int(h * 0.20)), "€", font=f(SANS_B, 12), fill=(17, 17, 17), anchor="mm")
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_scales(d, x0, y0, x1, y1):
    """Scales of justice in Kenya: a black pillar, a gold beam, two gold
    pans hanging, a dark base."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(238, 231, 214))
    cx = x0 + int(w * 0.50)
    top, bot = y0 + int(h * 0.14), y0 + int(h * 0.82)
    d.rectangle([cx - 1, top, cx + 1, bot], fill=(17, 17, 17))
    d.rectangle([x0 + int(w * 0.28), top, x0 + int(w * 0.72), top + 3], fill=(17, 17, 17))
    d.polygon([(cx - int(w * 0.20), top + 4), (cx - int(w * 0.13), top + 4),
               (cx - int(w * 0.165), top + int(h * 0.30))], fill=(198, 158, 60))
    d.polygon([(cx + int(w * 0.13), top + 4), (cx + int(w * 0.20), top + 4),
               (cx + int(w * 0.165), top + int(h * 0.30))], fill=(198, 158, 60))
    d.rectangle([cx - int(w * 0.14), bot - 4, cx + int(w * 0.14), bot], fill=(17, 17, 17))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


def banner_pagoda(d, x0, y0, x1, y1):
    """A pagoda in Myanmar: three red tiers with dark roofs, a gold spire,
    an orange sun in a warm sky."""
    w, h = x1 - x0, y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=(245, 225, 190))
    d.ellipse([x0 + int(w * 0.755), y0 + int(h * 0.155), x0 + int(w * 0.845), y0 + int(h * 0.245)], fill=(240, 120, 40))
    cx = x0 + int(w * 0.42)
    for i in range(3):
        tw = int(w * (0.34 - i * 0.07))
        ty = y0 + int(h * (0.28 + i * 0.18))
        d.rectangle([cx - tw // 2, ty, cx + tw // 2, ty + int(h * 0.10)], fill=(150, 40, 30))
        d.polygon([(cx - tw // 2 - 6, ty), (cx + tw // 2 + 6, ty),
                   (cx + tw // 2, ty + int(h * 0.06)), (cx - tw // 2, ty + int(h * 0.06))],
                  fill=(120, 30, 25))
    d.rectangle([cx - 3, y0 + int(h * 0.20), cx + 3, y0 + int(h * 0.30)], fill=(198, 158, 60))
    d.rectangle([x0, y1 - 8, x1, y1], fill=(222, 200, 150))


BANNERS = {
    "kunar": banner_kunar, "drones": banner_drones, "taiwan": banner_taiwan,
    "ship": banner_ship, "missile": banner_missile, "msf": banner_msf,
    "parliament": banner_parliament, "ballot": banner_ballot,
    "reichstag": banner_reichstag, "scales": banner_scales, "pagoda": banner_pagoda,
}


# ---------------------------------------------------------------- data
# The 40 dated stories of Saturday 28 November 2026: 3 heroes + 8 cards +
# 29 more in ALSO ON. Every card carries a REPORTED / CLAIM / FORECAST tag.
HEROES = [
    dict(num="1", place="KUNAR", field="DISASTER", banner="kunar",
         tag="REPORTED", tag_bg=GREEN,
         head="School blast kills 10 pupils",
         summ="Blast by a school in Kunar; 110 hurt, mostly children. Toll "
              "reports differ: 7 to 10 killed.",
         src="REUTERS"),
    dict(num="2", place="KYIV-MOSCOW", field="WAR", banner="drones",
         tag="CLAIM", tag_bg=DRED,
         head="Russia: 1,246 drones down",
         summ="Record haul claimed; Kyiv offers Black Sea truce. Moscow says "
              "all 1,246 downed overnight.",
         src="REUTERS"),
    dict(num="3", place="TAIPEI", field="ELECTION", banner="taiwan",
         tag="REPORTED", tag_bg=GREEN,
         head="Taiwan votes, China sends jets",
         summ="Elections in 22 cities; nuclear referendum too.",
         src="REUTERS · AP"),
]

SMALL = [
    dict(num="4", place="GULF OF OMAN", field="SHIP", banner="ship",
         tag="REPORTED", tag_bg=GREEN,
         head="US disables ship",
         summ="US forces disable a ship in the Gulf of Oman.",
         src="REUTERS"),
    dict(num="5", place="RIYADH", field="WAR", banner="missile",
         tag="REPORTED", tag_bg=GREEN,
         head="Missile at Riyadh stopped",
         summ="Saudi defences stop Houthi missiles over Riyadh.",
         src="REUTERS"),
    dict(num="6", place="GAZA CITY", field="WAR", banner="msf",
         tag="REPORTED", tag_bg=GREEN,
         head="2 MSF staff killed in Gaza",
         summ="Two MSF staff killed; funerals held in Gaza City.",
         src="MSF · REUTERS"),
    dict(num="7", place="VICTORIA", field="POLITICS", banner="parliament",
         tag="REPORTED", tag_bg=GREEN,
         head="Labor out after 12 years",
         summ="Labor's long run ends; the Coalition sweeps the state.",
         src="AAP"),
    dict(num="8", place="MADRID", field="ELECTION", banner="ballot",
         tag="FORECAST", tag_bg=TEAL,
         head="Spain votes Sunday",
         summ="Voters choose a new parliament; the far right may decide it.",
         src="REUTERS"),
    dict(num="9", place="BERLIN", field="BUDGET", banner="reichstag",
         tag="REPORTED", tag_bg=GREEN,
         head="Record budget passes",
         summ="Germany passes a record 556BN euro budget.",
         src="REUTERS"),
    dict(num="10", place="KENYA", field="CULT", banner="scales",
         tag="REPORTED", tag_bg=GREEN,
         head="Kenya cult leader guilty",
         summ="Cult leader found guilty; 123 victims.",
         src="REUTERS"),
    dict(num="11", place="MAGWAY", field="WAR", banner="pagoda",
         tag="CLAIM", tag_bg=DRED,
         head="Myanmar wedding strike",
         summ="A wedding is hit in a strike; claim unverified.",
         src="REUTERS"),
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
    (76, 38), (28, 54), (121, 25), (66, 15), (47, 17), (29, 34),
    (145, -38), (-4, 40), (10, 55), (38, -5), (99, 16),
]


# ---------------------------------------------------------------- layout
def draw_masthead(d, y):
    """Top line, huge serif date, date box, red sub-headline."""
    text(d, M, y, "THE WORLD IN ONE PICTURE", f(SANS_B, 12), CRIMSON)
    text(d, W - M, y, "40 STORIES  ·  EVERY ONE FROM SATURDAY 28 NOVEMBER",
         f(SANS_B, 12), GREY, anchor="ra")
    y += 22
    # fit the masthead to the width left of the date box
    msize = 58
    while d.textlength("Saturday 28 November 2026", font=f(SERIF, msize)) > (W - M - 96 - 8) - M:
        msize -= 1
    text(d, M, y, "Saturday 28 November 2026", f(SERIF, msize), INK)
    # date box, right
    bx0, bx1 = W - M - 96, W - M
    by0, by1 = y + 2, y + 58
    d.rectangle([bx0, by0, bx1, by1], outline=INK, width=2)
    text(d, (bx0 + bx1) // 2, by0 + 4, "NOVEMBER 2026", f(SANS_B, 10), INK, anchor="ma")
    text(d, (bx0 + bx1) // 2, by0 + 16, "28", f(SERIF, 26), INK, anchor="ma")
    text(d, (bx0 + bx1) // 2, by1 - 14, "SATURDAY", f(SANS_B, 10), INK, anchor="ma")
    y += 60
    text(d, M, y, "Kunar school blast kills 10  ·  Russia claims 1,246 drones down  ·  "
         "Taiwan votes",
         f(SERIF_I, 15), CRIMSON)
    y += 26
    hline(d, M, W - M, y, fill=INK, width=2)
    return y + 8


def draw_chips(d, y):
    cw = CW // 6
    for i, (num, label) in enumerate(CHIPS):
        x0 = M + i * cw
        text(d, x0 + 4, y, num, f(SANS_B, 24), CRIMSON)
        lines = fit_lines(d, label, f(SANS, 10), cw - 10, 2, f"chip {num}")
        yy = y + 28
        for ln in lines:
            text(d, x0 + 4, yy, ln, f(SANS, 10), BODY)
            yy += 12
        if i < 5:
            d.line([(x0 + cw - 2, y + 2), (x0 + cw - 2, y + 48)], fill=RULE, width=1)
    return y + 52


def draw_timeline(d, y):
    text(d, M, y, "THE DAY BY HOURS", f(SANS_B, 11), INK)
    y += 16
    x0, x1 = M + 6, W - M - 6
    hline(d, x0, x1, y + 4, fill=GREY, width=1)
    n = len(TIMELINE)
    for i, (tm, label) in enumerate(TIMELINE):
        cx = x0 + int((x1 - x0) * i / (n - 1))
        d.ellipse([cx - 4, y, cx + 4, y + 8], fill=CRIMSON)
        d.ellipse([cx - 4, y, cx + 4, y + 8], outline=(255, 255, 255), width=1)
        # first label left-anchored, last right-anchored, middles centred
        anchor = "ma"
        if i == 0:
            anchor = "la"
            cx = max(cx, x0)
        if i == n - 1:
            anchor = "ra"
            cx = min(cx, x1)
        text(d, cx, y + 10, tm, f(SANS_B, 10), INK, anchor=anchor)
        text(d, cx, y + 22, label, f(SANS, 9), BODY, anchor=anchor)
    return y + 34


def draw_hero(d, x0, y0, w, card):
    """One big hero card: tall banner, kicker, headline, summary, source."""
    h = 236
    x1 = x0 + w
    rrect(d, [x0, y0, x1, y0 + h], fill=CARD, outline=RULE, width=1, radius=2)
    bh = 110
    BANNERS[card["banner"]](d, x0 + 1, y0 + 1, x1 - 1, y0 + bh)
    d.rectangle([x0 + 1, y0 + bh, x1 - 1, y0 + bh + 2], fill=RULE)
    tag(d, x1 - 4 - (int(d.textlength(card["tag"], font=f(SANS_B, 10))) + 12), y0 + bh - 22, card["tag"], bg=card["tag_bg"])
    yy = y0 + bh + 8
    text(d, x0 + 10, yy, f"{card['num']}  ·  {card['place']}  ·  {card['field']}",
         f(SANS_B, 11), CRIMSON)
    text(d, x1 - 10, yy, card["src"], f(SANS_B, 10), GREY, anchor="ra")
    yy += 16
    lines = fit_lines(d, card["head"], f(SERIF, 21), w - 20, 2, f"hero {card['num']}")
    for ln in lines:
        text(d, x0 + 10, yy, ln, f(SERIF, 21), INK)
        yy += 24
    yy += 2
    lines = fit_lines(d, card["summ"], f(SANS, 12), w - 20, 3, f"hero summ {card['num']}")
    for ln in lines:
        text(d, x0 + 10, yy, ln, f(SANS, 12), BODY)
        yy += 15
    return h


def draw_small(d, x0, y0, w, card):
    """One small card: short banner, kicker, headline, summary, source."""
    h = 128
    x1 = x0 + w
    rrect(d, [x0, y0, x1, y0 + h], fill=CARD, outline=RULE, width=1, radius=2)
    bh = 52
    BANNERS[card["banner"]](d, x0 + 1, y0 + 1, x1 - 1, y0 + bh)
    tag(d, x1 - 4 - (int(d.textlength(card["tag"], font=f(SANS_B, 10))) + 12), y0 + bh - 20, card["tag"], bg=card["tag_bg"])
    yy = y0 + bh + 6
    text(d, x0 + 8, yy, f"{card['num']}  ·  {card['place']}  ·  {card['field']}",
         f(SANS_B, 9), CRIMSON)
    text(d, x1 - 8, yy, card["src"], f(SANS_B, 8), GREY, anchor="ra")
    yy += 13
    lines = fit_lines(d, card["head"], f(SERIF, 14), w - 16, 2, f"small {card['num']}")
    for ln in lines:
        text(d, x0 + 8, yy, ln, f(SERIF, 14), INK)
        yy += 17
    lines = fit_lines(d, card["summ"], f(SANS, 10), w - 16, 2, f"small summ {card['num']}")
    for ln in lines:
        text(d, x0 + 8, yy, ln, f(SANS, 10), BODY)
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


def draw_map(d, x0, y0, w, h):
    """Dotted world map (grid-sampled continent ellipses) + numbered pins."""
    x1, y1 = x0 + w, y0 + h
    d.rectangle([x0, y0, x1, y1], fill=(16, 28, 56))
    step = 7
    gx = x0 + 4
    while gx < x1 - 4:
        gy = y0 + 4
        while gy < y1 - 4:
            lon = (gx - x0) / w * 360.0 - 180
            lat = 75 - (gy - y0) / h * 130.0
            for clon, clat, rlon, rlat in CONTINENTS:
                if ((lon - clon) / rlon) ** 2 + ((lat - clat) / rlat) ** 2 <= 1:
                    d.ellipse([gx - 1, gy - 1, gx + 1, gy + 1], fill=(150, 160, 180))
                    break
            gy += step
        gx += step
    for i, (lon, lat) in enumerate(PINS, start=1):
        px, py = _lonlat_to_xy(x0, y0, w, h, lon, lat)
        px, py = int(px), int(py)
        d.ellipse([px - 8, py - 8, px + 8, py + 8], fill=CRIMSON)
        d.ellipse([px - 8, py - 8, px + 8, py + 8], outline=(255, 255, 255), width=1)
        d.text((px, py), str(i), font=f(SANS_B, 8), fill=(255, 255, 255), anchor="mm")
    return h


def draw_also_on(d, x0, y0, w, h):
    text(d, x0, y0, "ALSO ON SATURDAY 28 NOVEMBER", f(SANS_B, 11), INK)
    y = y0 + 16
    col_w = (w - 14) // 2
    half = (len(ALSO_ON) + 1) // 2
    for col in range(2):
        cx = x0 + col * (col_w + 14)
        yy = y
        for city, story in ALSO_ON[col * half:(col + 1) * half]:
            full = f"{city} — {story}"
            lines = fit_lines(d, full, f(SANS, 9), col_w, 2, f"also-on {city}")
            for ln in lines:
                # bold the city part on the first line
                if ln == lines[0]:
                    text(d, cx, yy, city, f(SANS_B, 9), INK)
                    rest = ln[len(city):]
                    text(d, cx + d.textlength(city, font=f(SANS_B, 9)), yy,
                         rest, f(SANS, 9), BODY)
                else:
                    text(d, cx, yy, ln, f(SANS, 9), BODY)
                yy += 11
            yy += 2
    return h


def draw_verdict(d, x0, y0, w, h):
    x1 = x0 + w
    d.rectangle([x0, y0, x1, y0 + h], fill=NAVY)
    text(d, x0 + 12, y0 + 10, "THE VERDICT  —  KUNAR", f(SANS_B, 11),
         (255, 255, 255))
    yy = y0 + 30
    lines = fit_lines(d, "A school blast kills 10 pupils and hurts 110 in Kunar. Mining "
                      "explosives were stored beside the school.",
                      f(SANS, 12), w - 24, 4, "verdict")
    for ln in lines:
        text(d, x0 + 12, yy, ln, f(SANS, 12), (235, 238, 245))
        yy += 16
    yy += 6
    hline(d, x0 + 12, x1 - 12, yy, fill=(90, 110, 150), width=1)
    yy += 8
    text(d, x0 + 12, yy, "HOW SURE ARE WE?", f(SANS_B, 10), (255, 206, 90))
    yy += 14
    for label, desc in [("REPORTED", "confirmed by named sources"),
                        ("CLAIM", "one side says, unverified"),
                        ("FORECAST", "poll, draft or schedule")]:
        text(d, x0 + 12, yy, label, f(SANS_B, 9), (255, 255, 255))
        text(d, x0 + 92, yy, desc, f(SANS, 9), (200, 208, 220))
        yy += 13
    return h


def draw_date_check(d, y):
    h = 44
    rrect(d, [M, y, W - M, y + h], outline=CRIMSON, width=2, radius=2)
    text(d, M + 10, y + 6, "DATE CHECK", f(SANS_B, 11), CRIMSON)
    msg = ("In the headlines today, but NOT Saturday's news, so left off this page: "
           "Kuwait strike, Thu 27 Nov  ·  Black Friday, Thu 27 Nov  ·  Hamas reply, "
           "Thu 27 Nov.")
    lines = fit_lines(d, msg, f(SANS, 11), CW - 120, 2, "date check")
    yy = y + 6
    for ln in lines:
        text(d, M + 108, yy, ln, f(SANS, 11), BODY)
        yy += 14
    return y + h


def draw_footer(d, y):
    msg = ("Every story here happened, or was first reported, on Saturday 28 November "
           "2026. Sources: Reuters · AP · AFP · Xinhua · BBC.")
    lines = fit_lines(d, msg, f(SANS, 9), CW, 1, "footer")
    text(d, M, y, lines[0], f(SANS, 9), GREY)
    return y + 14


# ---------------------------------------------------------------- main
def main():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    y = 6
    y = draw_masthead(d, y)
    y = draw_chips(d, y)
    y += 6
    # 3 hero cards
    gap = 12
    hw = (CW - 2 * gap) // 3
    for i, card in enumerate(HEROES):
        draw_hero(d, M + i * (hw + gap), y, hw, card)
    y += 236 + 8
    # 8 small cards: 2 rows of 4
    sw = (CW - 3 * gap) // 4
    for row in range(2):
        for col in range(4):
            card = SMALL[row * 4 + col]
            draw_small(d, M + col * (sw + gap), y + row * (128 + 8), sw, card)
    y += 2 * 128 + 8
    # bottom row: map + also-on + verdict
    y += 6
    text(d, M, y, "WHERE IT HAPPENED", f(SANS_B, 11), INK)
    y += 16
    bh = 216
    draw_map(d, M, y, 270, bh)
    draw_also_on(d, M + 282, y, 440, bh)
    draw_verdict(d, M + 734, y, CW - 734, bh)
    y += bh + 8
    y = draw_date_check(d, y)
    y += 8
    y = draw_footer(d, y)
    assert y <= H, f"page overflows: bottom y={y} > {H}"
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "entry.png")
    img.save(out, "PNG", optimize=True)
    size = os.path.getsize(out)
    assert size <= 1048576, f"entry.png {size} bytes exceeds 1 MiB"
    print(f"wrote {out} ({size} bytes)")


if __name__ == "__main__":
    main()
