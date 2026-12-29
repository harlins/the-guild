# Wangsa Bandar

An original 3D life simulator for the browser. Build a merchant dynasty in Bandar Tirtawangi, a
fictional port city on the north coast of Java around 1450. Plain HTML, CSS and JavaScript with no
build step. The game itself is in Indonesian.

**Status:** stages 0 and 1 of the [game plan](docs/02-rencana-game.md) are playable. Marriage, heirs,
rival dynasties, titles, offices and sea trade are not built yet.

## Play locally

```bash
git clone https://github.com/harlins/the-guild.git
cd the-guild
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
| F, Esc | Centre on your character, close panel or open menu |

## Tests

```bash
npm test             # Node 22 or newer, no dependencies to install
```

## Structure

| Path | Contents |
|---|---|
| `js/sim/` | Game rules; no DOM or three.js, deterministic from a seed |
| `js/data/` | Goods, recipes, buildings, names |
| `js/world/` | three.js scene; all models are generated in code |
| `js/ui/`, `js/save/` | Panels and dialogs; saves and validation |
| `vendor/three/` | three.js 0.188.0 (MIT) |

If you edit the import map in `index.html`, update its hash in the Content-Security-Policy tag. The
tests fail when they differ. Adding `?uji` to the URL exposes `window.uji` for debugging.

## Deployment

`.github/workflows/pages.yml` runs the tests and publishes `main` to GitHub Pages. In the repository
settings, set **Pages > Source** to **GitHub Actions** once.

## Documents (Indonesian)

- [Research](docs/01-riset.md): genre reference, historical setting and sources
- [Game plan](docs/02-rencana-game.md): design, architecture and milestones

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
