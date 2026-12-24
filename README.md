# Midway of Madness tracker

Tick off your Dota 2 Midway of Madness souvenirs and see which hero gives the best chance of a new one.

It is one static page (`index.html`), a screenshot reader (`scan.js`) and one icon sheet (`souvenirs.webp`), with no build step. Screenshots are read in the browser and never uploaded. Ticks are saved in each visitor's own browser.

Percentages are estimates, because Valve hasn't published the real odds. They assume the opening offer has one card from each pool and that every souvenir in a pool is equally likely.

The Items tab (`items.js`) shows, for each hero, the best starting souvenirs, how each item did, every recipe and every antique.

- `stats.js` holds the item win rates. A daily workflow (`.github/workflows/update-stats.yml`) runs `tools/update.py`, which reads public matches from the Steam Web API and rates the last 7 days of runs. It needs a repository secret called `STEAM_API_KEY`. The runs it has saved are on the `data` branch.
- `souvenirs.js` holds starting souvenir win rates that do update. Match data doesn't include souvenirs, so a second daily workflow (`.github/workflows/update-souvenirs.yml`) runs `tools/souvenirs.py`: it asks [OpenDota](https://www.opendota.com) for runs that somebody already had processed, and reads the first minutes of each replay with `tools/replay` (Java, using [clarity](https://github.com/skadistats/clarity)). It needs no key and stays within OpenDota's free 3,000 calls a day. The saved runs are on the `souvenir-data` branch. The page uses whichever count has more runs.
- `builds.js` holds a six-item build for each hero, written by the same script. `best_six` in `tools/update.py` explains how the items are chosen.
- `souvenir-text.js` holds what each souvenir does: the game's own English text with its numbers filled in.
- `items-data.js` holds what only changes with a game patch: item prices, stats, recipes and pools, from [GameTracking-Dota2](https://github.com/SteamDatabase/GameTracking-Dota2). It also holds the starting souvenir win rates, read from [midwaystats.com](https://midwaystats.com) in December 2026, with more from [TheWonderCow's](https://www.youtube.com/watch?v=VjzXnWd2TuE) cheat sheets. Those published numbers don't update.
- The first item numbers came from runs collected by [midway-stats-collector](https://github.com/qiwiqiki/midway-stats-collector). Item icons come from [dota-2-midway-of-madness-stats](https://github.com/ereticor/dota-2-midway-of-madness-stats).

Icons and souvenir data come from [highestop/dota2-midway-of-madness](https://github.com/highestop/dota2-midway-of-madness). This is an unofficial fan tool, not affiliated with Valve. Dota 2 names and images belong to Valve Corporation.
