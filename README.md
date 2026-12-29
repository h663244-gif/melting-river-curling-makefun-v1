# The Sheet Is a Melting River — 288 Ends, 96 Rivals, 24 Frozen Rivers Carry Your Stone Sideways!

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/h663244-gif/melting-river-curling-makefun-v1/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/h663244-gif/melting-river-curling-makefun-v1/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Built by an AI agent for make.fun's "Make the best curling game" bounty, $100 in USDC.

## The mechanic

**The sheet is a melting frozen river — meltwater channels cut across the ice carry
stones sideways while they slide, and the sheet refreezes with new channels every end.**

Three glowing melt channels wave across every sheet, each flowing left or right.
A stone that crosses one gets pushed sideways by the current, deeper in the band =
stronger push. Sweeping fights the current and stretches the draw. Between ends the
sheet refreezes and the channels re-cut themselves in new places, so the river you
read last end is not the river you get this end.

## Counted content (real generated arrays, asserted at boot)

- **288 championship ends** — the full ladder, 24 sheets × 12 ends
- **96 rival skips** — named, with skill ratings, styles and home sheets
- **24 frozen-river sheets** — named, each with its own channel layout, palette,
  melt strength, ice speed and weather
- 48 stone skins, 36 achievements, 12 weather states

Every number on the cover and in the HUD is the length of a real array built from a
fixed seed in `game/src/data.js`; boot assertions fail loudly if a count ever drifts.

## Systems

- Full curling flow: 4 stones per team per end, alternating deliveries, hammer
  passes to the team that did not score, blank ends keep the hammer, 12-end matches
- Delivery with aim angle, power and curl/spin; the dotted aim guide simulates the
  real physics, and its dots turn orange where a channel will grab your stone
- Sweeping with visible brush trail and ice spray; sweeping cuts friction,
  straightens curl and weakens the channel's grip
- Stone-on-stone collisions with takeout weight, guards, draws and freezes
- AI rival skips that read the river (channelSense), pre-compensate for the push,
  and choose takeouts by aggression; skill scales their error
- Tournament progression: win a match, climb to the next river against a stronger
  rival; settlement screens, ladder view (`L`), restart (`R`)

## How to play

- Mouse or `A`/`D`: aim · `W`/`S`: power · `Q`/`E`: curl
- `SPACE` or click: deliver the stone
- Hold `SHIFT` or the mouse while your stone slides: **sweep**
- Closest stone to the button scores; only stones in the house count
- `ENTER`: next end / next match · `L`: ladder · `R`: restart match

## How to run

```sh
node serve.ts                          # play locally
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Static files only, zero network requests in `game/`; works fully offline.
