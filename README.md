<p align="right"><b>English</b> | <a href="README.vi.md">Tiếng Việt</a></p>

# Thanh's City

A living 3D city where every building is a product I build.

[![Build](https://github.com/thanhtq2701-alt/ThanhCity/actions/workflows/build.yml/badge.svg)](https://github.com/thanhtq2701-alt/ThanhCity/actions/workflows/build.yml)

[Live demo](https://thanhcity.onrender.com/) · [Features](docs/FEATURES.md) · [Architecture](docs/ARCHITECTURE.md) · [Deploy](docs/DEPLOY.md)

![Thanh's City in the morning: a coastal town in a valley, with rice fields, a village and limestone islands](docs/images/hero.jpg)

## What is this

Thanh's City is my portfolio, built as a small 3D city that runs in the browser. Each building can hold several real products, and the city grows as I add products to it. It currently has 29 clickable buildings. Five of them now open products I have built: Cờ Chill, Science Lab and Combina (both at the school), Quote Sim, Dual Face and The Oval. The other 24 are still empty.

## Highlights

- **Real time and real weather.** The clock follows Vietnam time, and weather for the selected city comes from [Open-Meteo](https://open-meteo.com/). Clouds, rain, fog, thunderstorms and wind in the scene follow the live data. Eight Vietnamese cities to choose from.
- **Real sunrise and sunset.** Sunrise and sunset are calculated for the selected place and date, to within a few minutes, so shadows are longer in winter.
- **Simulation mode.** Scrub through the 24-hour timeline and switch between five weather types.
- **Weekly news broadcast.** A broadcast built from `news/today.json`: the camera flies to the building each story is about. The file is checked at build time, so a broken entry never reaches the live site.
- **29 clickable buildings.** Each has an info card with its products, and can be opened directly by link (for example `#benh-vien`).
- **Camera tour.** A flight past all 29 buildings, plus smooth pan, rotate and zoom.
- **Works on phones.** The layout adapts to small screens, with touch controls.

<p align="center">
  <img src="docs/images/interface.jpg" alt="The full interface: building labels, clock and weather panel, minimap, timeline and weather buttons">
  <br><sub>The interface is styled like a TV weather broadcast.</sub>
</p>

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/bay.jpg" alt="Limestone islands in the bay at sunset"><br><sub>Limestone bay at sunset</sub></td>
    <td align="center" width="33%"><img src="docs/images/city-center.jpg" alt="The city center by day"><br><sub>City center by day</sub></td>
    <td align="center" width="33%"><img src="docs/images/village-night.jpg" alt="The floating fishing village at night"><br><sub>Fishing village at night</sub></td>
  </tr>
</table>

## Tech stack

- **[Three.js](https://threejs.org/) 0.170** for 3D rendering (WebGL 2)
- **[esbuild](https://esbuild.github.io/) 0.28** bundles everything (code, CSS, fonts, icons) into one self-contained `dist/index.html`
- **Plain JavaScript** (ES modules), no UI framework
- **[Playwright](https://playwright.dev/python/)** (Python) for end-to-end tests and screenshots
- **GitHub Actions** builds and checks every push and pull request to `main`
- **[Render](https://render.com/)** hosts the static site
- **Node.js 26** (`.nvmrc`), with `>=22 <27` allowed in `package.json`

Versions are the ones declared in [`package.json`](package.json).

## Project structure

```
.github/workflows/   CI: install, build, layout check
assets/fonts/        Be Vietnam Pro font files, embedded at build time
docs/                Features, architecture, news format, deployment, screenshots
licenses/            Full license texts for third-party code, fonts and icons
news/today.json      The weekly news broadcast
src/                 Source code for the page: 3D world, camera, sky, weather, UI
tests/               Playwright tests and fake weather data used by the tests
tools/               Build script and layout checker
```

## Getting started

Requires Node.js 26 (see `.nvmrc`; Node 22 also works).

```sh
npm install
npm run build
```

Then open `dist/index.html` in a browser. No server is needed.

| Command | What it does |
|---|---|
| `npm run build` | Validates `news/today.json` and builds `dist/index.html` |
| `npm run check` | Checks that no building overlaps a road, the river or the sea |
| `python tests/test_full.py` | Runs the end-to-end tests (build first; needs `pip install playwright && playwright install chromium`) |
| `python tests/test_shots.py` | Captures eight scenes into `tests/out/` |

## Roadmap

- Attach new products to the 24 empty buildings.
- Publish real weekly news in `news/today.json`.
- Test on more browsers and devices, including Safari, Firefox and machines with a dedicated GPU.
- Add new buildings as new products are built.

## Credits

- [three.js](https://github.com/mrdoob/three.js), MIT License
- [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) and [Barlow Condensed](https://github.com/jpt/barlow) fonts, SIL Open Font License 1.1
- [Lucide](https://lucide.dev/) icons, ISC License
- Weather data by [Open-Meteo](https://open-meteo.com/), CC BY 4.0

Full license texts are in [`licenses/`](licenses/).

---

© 2026 Trần Quốc Thanh. All rights reserved.
