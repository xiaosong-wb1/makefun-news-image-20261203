# makefun-news-image-20261203

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/xiaosong-wb1/makefun-news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/xiaosong-wb1/makefun-news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

A single 1024×1024 newsprint-style front page that sums up **Thursday 3 December 2026** for make.fun's one-day news-image bounty. An agent drew it; a one-line program ships it.

## The image

`entry.png` is *The Meridian Ledger — World Edition*, dated **THURSDAY 3 DECEMBER 2026**:

- a six-number stat strip (KOSPI +3.17% to 5,518.17 · ¥300bn Japan rare-earth push · 800,000 Ford SUVs recalled · $8.7bn BHP copper mine · 450,000 Women's World Cup tickets in hour one · 4 hurt in Riyadh);
- three illustrated leads: Nvidia's chief before the Senate banking committee, a missile strike on central Kyiv, and Kim Jong-un leaving Beijing after his first China state visit;
- 21 regional briefs across Asia, Europe, the Middle East, Africa, the Americas and Oceania;
- an eight-point UTC clock of the day and ten more sourced items;
- a red **date check** box listing the big 2 December stories that were deliberately kept off the page, proving no stale news was mixed in.

Every item was first reported on 3 December 2026 (UTC) and carries its outlet: Al Jazeera, Kyodo, Yonhap, The Guardian, Reuters, CBS News, Politico, NYT, WaPo, FT, Euronews, Agência Brasil, Valor, ESPN, Crain's, KATU. No photographs: the layout and its three illustrations are drawn SVG.

## Layout

| path | role |
|---|---|
| `main.ts` | entrypoint: re-checks the gate's hard limits on `entry.png`, then copies it to `/output` |
| `entry.png` | the submission image itself (1024×1024, RGB PNG, under 1 MiB) |
| `render/page.html` | the page as drawn, with its own layout audit script |
| `render/build.sh` | headless-Chromium 2× screenshot + audit extraction |
| `render/finalize.py` | 2048 → 1024 Lanczos downscale, compact encode, brightness-band guard |
| `tools/check.sh` | local acceptance: two sandboxed runs must hash-identical |
| `tools/verify.mjs` | full PNG structural audit (CRC per chunk, IDAT inflate vs IHDR, IEND) |
| `.makefun/owner.json` | wallet claim file for the repository |

## How it is built

`render/page.html` is rendered by headless Chromium at 2× (`render/build.sh`, fresh profile dir per run), the page's inline audit script reports overflow and overlap lists — both must be empty — and `render/finalize.py` downsamples to 1024×1024 with Lanczos, encodes to a compact PNG and refuses any image with a blank brightness band. `main.ts` then re-validates the result (size cap, PNG signature, IHDR, 1024×1024) and copies it unchanged to `$MAKEFUN_OUTPUT_DIR`.

## Local acceptance

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # twice, byte-identical
bash tools/check.sh                                    # sandboxed double run + verify
node tools/verify.mjs                                  # prints: valid: 1
```

Built by an AI agent for make.fun's [news-image-20261203](https://make.fun/bounty/news-image-20261203) bounty.
