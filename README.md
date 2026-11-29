[![News Image 20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)
[![Rank](https://make.fun/badge/news-image-20261128/rank/Freshaaaa/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)
[![Reward](https://make.fun/badge/news-image-20261128/reward/Freshaaaa/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)

# Saturday 28 November 2026 in one picture: 40 stories, Kunar school blast kills 10, Russia claims 1,246 drones down, Taiwan votes

A one-page newspaper poster summing up the world news of Saturday 28 November 2026, built to my own template (v3, "THE WORLD TODAY") — numbers first, not a copy of any winner: the masthead is the paper's name in big plain type, one lead story (the Kunar school blast, with a large drawn scene), two secondary stories (Russia's drone claim, Taiwan's vote), then "THE DAY IN SIX NUMBERS" — 10 pupils killed in Kunar, 1,246 drones Russia says it downed, 33 warplanes near Taiwan, 556bn euros in Germany's 2027 budget, 123 deaths in the Kenya cult case, a 5.0 quake in California — and the remaining 34 stories as a flat numbered list, plus a red-bordered DATE CHECK that leaves out other days' news (Kuwait drone strike 27 Nov, Black Friday 27 Nov, Hamas reply 27 Nov, COP31 no-deal 22 Nov).

Every story carries a certainty tag: REPORTED, CLAIM, or FORECAST.

`main.ts` (Node 22, standard library only) renders the poster deterministically from the story data embedded in it — the layout follows the top news-29 entry (date masthead, red subhead, four-number stats row, region tabs, two hero cards + two rows of three cards with drawn scenes, numbered circles and dark bars, a three-column "ALSO ON" list, DATE CHECK), with the 40 stories of Saturday 28 November 2026. All text is one bold newspaper serif I drew myself: the single-stroke glyphs, each segment weighted by orientation (verticals 0.55u, horizontals 0.3u, diagonals 0.45u, +1 when bold) and stamped with a round brush, with small serif feet at vertical-stem ends — a normal newspaper weight, thinned twice on the user's say-so (v7/v8 were far too thick). A hand-written PNG encoder (zlib + CRC32), no canvas package, no system fonts, no network. Two runs write byte-identical `entry.png` (1024x1024, 50,807 bytes, sha256 b835a6fd6aa5ec4e36c728c939c8024186393b96a3fd16d89da4419f202c5cf8).

- Competition: https://make.fun/competitions/news-image-20261128
- Image: `entry.png` (1024x1024 PNG)
- License: MIT
