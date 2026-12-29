# Wangsa Bandar

An original 3D life simulator for the browser. Build a merchant dynasty in Bandar Tirtawangi, a
fictional port city on the north coast of Java around 1450. Plain HTML, CSS and JavaScript with no
build step. The game itself is in Indonesian.

You start at 16 with a few coins and no property. Take a job as a day labourer in farming, food, herbal
medicine, smithing, trade or guard work, work up through six tiers, then buy a shop and staff it. Skill decides how much you
produce and how much is ruined. At night you can also work for the outlaws of Rawa Kelam, while guards protect shipments
from them.

**Status:** stages 0, 1, 2A, 2B-1 and 2B-2 of the [game plan](docs/02-rencana-game.md) are playable. Managers for your
own shops, marriage, heirs, rival dynasties, trials and offices are not built yet.

**Play:** <https://harlins.github.io/wangsa-bandar/>

The game is a PWA: after the first visit it works offline, and it can be installed with
**Pasang sebagai aplikasi** on the start screen or under **Setelan**. Progress stays in the browser (IndexedDB) on that device; use
**Setelan** to download or open a save file.

Difficulty (Mudah, Sedang, Sulit) affects starting money, your pay, staff wages, taxes, robbery, the rival food stall and how much debt you can carry.
It can be changed at any time under **Setelan**; starting money only applies to a new game.

## Play locally

```bash
git clone https://github.com/harlins/wangsa-bandar.git
cd wangsa-bandar
npm start            # python3 -m http.server 8080
```

Open <http://localhost:8080>. A web server is required because browsers block JavaScript modules on
`file://`. WebGL 2 is required.

| Input | Action |
|---|---|
| Click ground | Walk |
| Click a building or label | Manage it |
| Drag / right-drag / wheel | Move, rotate, zoom the camera |
| WASD or arrow keys | Move the camera |
| Space, 1, 2, 3 | Pause, speed 1x, 2x, 4x |
| K, L, F, Esc | Career panel, skip to end of day, centre on your character, close panel or open menu |

## Tests

```bash
npm test             # Node 22 or newer, no dependencies to install
```

## Structure

| Path | Contents |
|---|---|
| `js/sim/` | Game rules; no DOM or three.js, deterministic from a seed |
| `js/data/` | Goods, recipes, career tiers and fields, events, names |
| `js/world/` | three.js scene; all models are generated in code |
| `js/ui/`, `js/save/` | Panels and dialogs; saves and validation |
| `vendor/three/` | three.js 0.188.0 (MIT) |

If you edit the import map in `index.html`, update its hash in the Content-Security-Policy tag. The
tests fail when they differ. Adding `?uji` to the URL exposes `window.uji` for debugging.

## Deployment

`.github/workflows/pages.yml` runs the tests and publishes `main` to GitHub Pages. In the repository
settings, set **Pages > Source** to **GitHub Actions** once.

`sw.js` lists every file to cache for offline play. When you add or remove a file, update that list; the
tests fail when it is out of date. Each deployment gets its own cache version, and players choose when to
update. On `localhost` the service worker only runs with `?pwa` in the URL, so edits show up immediately.

## Documents (Indonesian)

- [Research](docs/01-riset.md): genre reference, historical setting and sources
- [Game plan](docs/02-rencana-game.md): design, architecture and milestones
- [Career ladder](docs/03-jenjang-karier.md): rules from day labourer to owner, and what comes next

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
