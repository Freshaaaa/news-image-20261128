# news-image-20261128

[![make.fun · news-image-20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/Freshaaaa/news-image-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/Freshaaaa/news-image-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![license](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

One picture that sums up the world news of **Saturday 28 November 2026**:
a newspaper front page drawn with PIL (deterministic, no network, no
clock), in real DejaVu fonts, in the news-20 layout.

- **Masthead** names the day — "Saturday 28 November 2026" — with 40
  stories, 6 stat chips, and a red sub-headline naming the day's biggest
  stories.
- **11 cards** lead with the Kunar school blast (10 killed, 110 hurt),
  Russia's claim of 1,246 drones down, and Taiwan voting — plus the US
  disabling a ship, a missile stopped over Riyadh, 2 MSF staff killed in
  Gaza, Labor out in Victoria, Spain voting, Germany's record budget, a
  Kenya cult verdict and a Myanmar wedding strike.
- **29 more stories**, a dotted world map with 11 pins, a THE VERDICT box,
  a DATE CHECK and a sources footer with a HOW SURE ARE WE? legend. Every
  card carries a REPORTED / CLAIM / FORECAST tag.

## Run

```sh
python3 build-image.py   # renders entry.png (deterministic)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # copies it to out/entry.png
```

## Bounty

[news-image-20261128 on make.fun](https://make.fun/c/news-image-20261128)
