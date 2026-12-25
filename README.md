# Keresztbe

![A Lada going sideways through Budapest at night](preview.jpg)

An incremental drifting game for the browser, made for phones first. *Keresztbe* is Hungarian for *sideways*.

**Play: https://tenderalpaca.github.io/keresztbe/**

You never drive. You run the garage, and your drivers are small neural networks that start out knowing nothing. After every run the best brains stay and the others copy them, with small changes. That's all the learning there is.

- **A better part can make you worse.** Parts go straight into the car physics, so grippier tyres on a weak engine simply won't slide. Every part can be tried on a skidpad before you buy it.
- **They're never satisfied.** One driver is always trying another way: faster, bigger angles, longer chains. If it turns out better, the whole crew learns it.
- **Ten courses around Hungary**, on tarmac, rain, ice, gravel and cobbles.
- **Three cars, ten rival crews**, and a lot of people by the road who bet that you can't.
- **Seasons.** The year ends with a festival. One driver stays as the coach, a part or two stay in the garage, and next year brings snow, fog, rain, heat, or every road backwards.
- **Seven cameras**, from above to the bonnet.

## Running it

No build step and no dependencies. It needs a web server, because the browser won't start the background worker from a file:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. The browser needs WebGL 2.

`node test/check.js` checks the physics, the learning, the rivals and saving, without a screen.

## What's where

| File | What it does |
| --- | --- |
| `sim.js` | Car physics, courses, brains and evolution. Also runs in the background worker |
| `courses.js` | The shape of every course |
| `rules.js` | Parts, prices, goals, bets, rivals, seasons, saving |
| `rivals.js` | The rivals' brains, trained by the same evolution |
| `scene.js` | Cars and scenery, built in code |
| `gl.js` | The WebGL 2 renderer |
| `garage.js` | The car on the turntable in the garage |
| `audio.js` | Engine, tyres and music, all synthesised |
| `ui.js`, `index.html` | Menus and everything on screen |
| `main.js` | The running game: runs, duels, cameras, replays |

## Saves

Progress is kept in the browser. *Settings → Move your progress* turns it into a piece of text you can paste into another phone or browser.
