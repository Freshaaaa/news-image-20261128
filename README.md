[![News Image 20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)
[![Rank](https://make.fun/badge/news-image-20261128/rank/Freshaaaa/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)
[![Reward](https://make.fun/badge/news-image-20261128/reward/Freshaaaa/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)

# Saturday 28 November 2026 in one picture: 40 stories, Kunar school blast kills 10, Russia claims 1,246 drones down, Taiwan votes

A one-page newspaper poster summing up the world news of Saturday 28 November 2026, built to my own template (v3, "THE WORLD TODAY") — numbers first, not a copy of any winner: the masthead is the paper's name in big plain type, one lead story (the Kunar school blast, with a large drawn scene), two secondary stories (Russia's drone claim, Taiwan's vote), then "THE DAY IN SIX NUMBERS" — 10 pupils killed in Kunar, 1,246 drones Russia says it downed, 33 warplanes near Taiwan, 556bn euros in Germany's 2027 budget, 123 deaths in the Kenya cult case, a 5.0 quake in California — and the remaining 34 stories as a flat numbered list, plus a red-bordered DATE CHECK that leaves out other days' news (Kuwait drone strike 27 Nov, Black Friday 27 Nov, Hamas reply 27 Nov, COP31 no-deal 22 Nov).

Every story carries a certainty tag: REPORTED, CLAIM, or FORECAST.

`main.ts` (Node 22, standard library only) renders the poster deterministically from the story data embedded in it — the display text (masthead, headlines, big numbers) uses a bold newspaper serif I drew myself: the single-stroke glyphs, each segment weighted by orientation (thick verticals, thin horizontals) and stamped with a round brush, with serif feet at vertical-stem ends, like the top news-29 entry's type. Body text uses a smooth vector sans, small all-caps labels and the 34-story list stay in the plain 5x7 bitmap face. A hand-written PNG encoder (zlib + CRC32), no canvas package, no system fonts, no network. Two runs write byte-identical `entry.png` (1024x1024, 36,583 bytes, sha256 291646d3eb9dc1f539ef3d10fabe1597e14cdc6e237194426d7e70a28a7c83cd).

- Competition: https://make.fun/competitions/news-image-20261128
- Image: `entry.png` (1024x1024 PNG)
- License: MIT
