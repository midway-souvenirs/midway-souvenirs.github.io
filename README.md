# Midway of Madness tracker

Tick off your Dota 2 Midway of Madness souvenirs and see which hero gives the best chance of a new one.

It is one static page (`index.html`), a screenshot reader (`scan.js`) and one icon sheet (`souvenirs.webp`), with no build step. Screenshots are read in the browser and never uploaded. Ticks are saved in each visitor's own browser.

Percentages are estimates, because Valve hasn't published the real odds. They assume the opening offer has one card from each pool and that every souvenir in a pool is equally likely.

The Items tab (`items.js`, `items-data.js`, `items.webp`, `heroes.webp`) shows how each hero did with each item, counted from 41,856 public runs on 12 December 2026. The runs come from the Steam Web API, collected by [midway-stats-collector](https://github.com/qiwiqiki/midway-stats-collector). `items-data.js` explains every number. Prices and item pools come from [GameTracking-Dota2](https://github.com/SteamDatabase/GameTracking-Dota2), and item icons from [dota-2-midway-of-madness-stats](https://github.com/ereticor/dota-2-midway-of-madness-stats).

Icons and souvenir data come from [highestop/dota2-midway-of-madness](https://github.com/highestop/dota2-midway-of-madness). This is an unofficial fan tool, not affiliated with Valve. Dota 2 names and images belong to Valve Corporation.
