# The Legend of Noho

A browser-based, Zelda-style action adventure set in downtown Northampton,
Massachusetts. Grab the sword, cut some bushes, find the three dungeon keys —
and defeat **The Chairman** at City Hall.

**Play it:** https://jeffehobbs.github.io/noho/

It's a PWA: install it to your home screen and it works fully offline.

## The world

- A 6×5-screen overworld of downtown Northampton, traversed screen by
  screen, Zelda-style.
- **Dungeons** based on local landmarks, each guarded by a boss and holding
  one of three keys:
  - **Smith College** — needs the **Torch**
  - **Forbes Library** — needs the **Amulet of Paradise**
  - **Thorne's** — needs the **Thorne's Gift Card**
- Three keys open the door at **City Hall**, where The Chairman waits.
- Enemies are northeastern liberal archetypes: academics, social workers,
  and nepotism babies. They drop hearts.
- Items hidden across the map: the **Boomerang**, the **Shield** (blocks
  frontal projectiles), the **Torch** (lights dungeon darkness), the
  **Amulet**, and a **Gift Card**. A Pumpkin Pie hides in a crate somewhere
  and grants a whole extra heart.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys | D-pad |
| Sword / interact / confirm | **X** or **Space** | **A** |
| Boomerang | **Z** | **B** |
| Map (whole town + your location) | **M**, **S**, or pause → MAP | **SELECT** (toggles) |
| Pause / start | **Enter** | **START** (toggles) |
| Resume / back / close map | **S** or **Esc** | **SELECT** or **A** |

The pause menu also has a **CONTROLS** entry listing every button.

Death is not game over: you wake up with full hearts and everything
you've found — at the start of town, or at the dungeon entrance if you
fell inside one.

## Development

No build step, no dependencies — plain ES2017+ JavaScript on a canvas.

```
index.html    shell + touch controls
style.css     page layout, pixel-perfect scaling
tiles.js      tile definitions + painters
sprites.js    procedural pixel-art sprites
world.js      overworld maps, dungeons, doors, items, NPCs, enemies
entities.js   player/enemy/boss/projectile factories + AI
audio.js      WebAudio chiptune sequencer + SFX
input.js      keyboard + touch input
main.js       game loop, states, rendering (the whole engine)
sw.js         service worker (offline PWA)
tools/        icon generator
```

Serve locally with any static server:

```sh
python3 -m http.server 8000
# open http://localhost:8000/
```

`G` is exposed on `window` for debugging. Save data lives in
`localStorage` under `noho-save-v1`.

When you change the app shell, bump the `?v=` tags in `index.html`,
`manifest.webmanifest`, and the `CACHE_NAME`/`SHELL` list in `sw.js`
together, so clients pick up the new cache.