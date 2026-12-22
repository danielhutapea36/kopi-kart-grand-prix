# Kopi Kart — Grand Prix Warung

An original top-down 2D kart racer, built for make.fun's **"Make the best kart racer game"** bounty. No borrowed names, characters, art, music or levels: the whole game is an Indonesian coffee warung turned into a Grand Prix.

## The story

At sunset in Medan, the warung kopi regulars settle their oldest argument — whose brew is fastest — the only honest way: eight karts, three laps around **Sirkuit Senja Kopi**, and the first across the line takes the trophy (and free coffee for a month). You drive **Tubruk**, the house blend, against seven rivals named after the menu: Es Kopi Susu, V60, Gula Aren, Kopi Luwak, Cold Brew, French Press and Moka Pot.

## How to play

Serve the game folder with any static server and open `game/index.html` in desktop Chrome. No build step, no network request, no account.

```sh
node serve.ts        # then open http://localhost:8080
```

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Use the held item (also starts the race) |
| P | Pause / resume |
| R | Restart the race |
| M | Mute / unmute |
| Click | Start the race |

## The race

- **8 karts on a grid**, two columns behind a chequered start line; you are the red Tubruk kart, tagged KAMU.
- **3 laps** of a winding circuit with red-and-white kerbs, warung stalls and coffee trees at the edge. The lap counter, your position, race time, speed and a lap-progress bar sit on the HUD; a minimap tracks all eight karts.
- **Items**: six golden `?` boxes sit on the track and respawn after a few seconds. Driving through one gives you one of three pickups:
  - **Biji Kopi Turbo** — a 2.5 s speed boost, with flames from the exhaust.
  - **Gula Batu** — a shield that blocks oil slicks for 6 s, shown as a blue ring.
  - **Es Batu** — drops an oil slick behind you; any kart without a shield that hits it spins out.
- **The finish**: cross the line after lap 3 and the results screen shows the full standings with times. Finish first and the warung erupts.
- **The rivals drive the track themselves**: they follow the racing line, slow for corners, recover when pushed off the tarmac, pick up items and use them.
- Off the tarmac your kart slows to less than half speed, so the racing line matters.

## Decisions

- **Plain canvas, no engine.** A kart racer lives or dies on its driving feel; a dependency-free canvas game keeps the whole thing offline, deterministic and easy to read.
- **Fixed-step simulation (1/60 s).** The world advances in identical steps whatever the frame rate, so `?seed=N` always stages the same race — that is how the screenshots are made, by playing the real rules forward with an autopilot.
- **One file per job.** `track.js` owns the circuit, `kart.js` the physics and the AI driver, `items.js` the pickups, `world.js` the race rules, `render.js` everything you see, `input.js` the keys, `sound.js` the bleeps, `shots.js` the staged scenes, `main.js` the loop. The judge's source outline reads like the game's table of contents.
- **Synthesised sound only.** Countdown beeps, pickup chimes and the finish fanfare are WebAudio oscillators — no audio files, no network.
- **Screenshots are real renders.** Each one is the game itself, staged by `?shot=start|play|finish|results&seed=1` and captured headless in Chrome; nothing is edited or composited. See `shots.json` for the exact URLs.

## Files

```
main.ts                  the hand-in program: copies game/ + screenshots/ to /output
                         and writes /output/dossier.json (Node 22, stdlib only)
serve.ts                 tiny static server for local play (node serve.ts)
shots.json               the four screenshot scenes and their URLs
game/
  index.html             the page: one canvas, one module script
  src/
    config.js            constants: speeds, items, the eight racers
    random.js            seeded PRNG (mulberry32)
    track.js             the Sirkuit Senja Kopi centreline and geometry
    kart.js              kart physics, collisions, the AI driver
    items.js             item boxes, pickups, oil slicks
    world.js             race state, laps, positions, the finish line
    render.js            track, karts, HUD, minimap, title and results screens
    input.js             keyboard and mouse
    sound.js             WebAudio bleeps
    shots.js             staged screenshot scenes with an autopilot
    main.js              boot and the game loop
vendor/
  makefun-game.ts        the kit's dossier library, unchanged
screenshots/            1-start, 2-play, 3-finish, 4-results
```

## License

MIT — see `LICENSE`.
