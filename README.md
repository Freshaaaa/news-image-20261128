[![News Image 20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)
[![Rank](https://make.fun/badge/news-image-20261128/rank/Freshaaaa/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)
[![Reward](https://make.fun/badge/news-image-20261128/reward/Freshaaaa/news-image-20261128.svg)](https://make.fun/competitions/news-image-20261128)

# Saturday 28 November 2026 in one picture: 40 stories, Kunar school blast kills 10, Russia claims 1,246 drones down, Taiwan votes

A one-page newspaper poster summing up the world news of Saturday 28 November 2026, rebuilt (v2) from a dissection of the news-27 winner (@tuando1219, #1 of 17,449): the masthead IS the date in tall condensed mixed-case serif, the 6 numbers live in a dark "THE DAY IN NUMBERS" sidebar panel (10 pupils killed in Kunar, 1,246 drones Russia says it downed, 33 warplanes near Taiwan, 556bn euros in Germany's 2027 budget, 123 deaths in the Kenya cult case, a 5.0 quake in California), a UTC timeline, 10 region tabs, 3 hero stories and 10 more cards — each with its own large drawn scene (13 scenes total) — a dotted world map with numbered pins, 27 more stories in ALSO, and a red-bordered DATE CHECK that leaves out other days' news (Kuwait drone strike 27 Nov, Black Friday 27 Nov, Hamas reply 27 Nov, COP31 no-deal 22 Nov).

The heroes are the day's three biggest stories: the blast beside a school in Kunar, Afghanistan (mining explosives depot; 10 pupils killed, about 110 hurt, mostly children), Russia's record claim of 1,246 Ukrainian drones downed overnight (Kyiv offers a Black Sea ceasefire), and Taiwan's local elections plus nuclear referendum as China sends 33 warplanes and 8 warships. Every story carries a certainty tag: REPORTED, CLAIM, or FORECAST.

`main.ts` (Node 22, standard library only) renders the poster deterministically from the story data embedded in it — a hand-written single-stroke font for all text (now with lowercase glyphs and a condensed mixed-case mode for the masthead and headlines), with serif-like contrast (vertical stems one pixel thicker than horizontals) and serif feet at the ends of vertical stems, plus a 5x7 bitmap font for bold labels and the stats numbers, and a hand-written PNG encoder (zlib + CRC32), no canvas package, no system fonts, no network. Two runs write byte-identical `entry.png` (1024x1024, 46,641 bytes, sha256 0fa7f2e71d999366336bcd716f3eb9cc874429b0d939a4bd213672c0cb5fae61).

- Competition: https://make.fun/competitions/news-image-20261128
- Image: `entry.png` (1024x1024 PNG)
- License: MIT
