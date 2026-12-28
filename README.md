<p align="right"><b>English</b> | <a href="README.vi.md">Tiếng Việt</a></p>

# Thanh's City

A small 3D city in the browser where visitors can try six web projects by Thanh Tran, a Grade 12 student in Hanoi, Vietnam. Signs on five of its buildings lead to the projects. AI tools wrote most of the code; [How it was built](#how-it-was-built) says who did what.

**[Open the city in English](https://thanhcity.onrender.com/?lang=en)** · [Vietnamese version](https://thanhcity.onrender.com/) · [![Build](https://github.com/thanhtq2701-alt/ThanhCity/actions/workflows/build.yml/badge.svg)](https://github.com/thanhtq2701-alt/ThanhCity/actions/workflows/build.yml)

![The city by day, with signs for Cờ Chill, Quote Sim, Science Lab, Dual Face and The Oval](docs/images/interface-en.jpg)

## Try this first

1. Open the [English version](https://thanhcity.onrender.com/?lang=en) and pick a project from the list. The camera flies to its building. No account is needed.
2. Click the "Open" button on the card to use that project.
3. Close the card, then drag the time slider and pick the storm icon to change the light and the weather. **Back to live** (on a phone, the clock) returns to the real time and weather in Hanoi, where it may be night.

| Project | What it is |
|---|---|
| [Cờ Chill](https://cochill.vn/?lang=en) | Learn Xiangqi (Chinese chess) |
| [Science Lab](https://science-phenomenons.onrender.com/?lang=en) | 81 science simulations, 6 of them in English |
| [Combina](https://combina-m17o.onrender.com/?lang=en) | Math exam problems turned into games |
| [Dual Face](https://thanhtq2701-alt.github.io/dualface/?lang=en) | Flappy Bird where the bird is your face |
| [The Oval](https://thanhtq2701-alt.github.io/the-oval/?lang=en) | Run a space station with hard choices (first made by a hackathon team of five) |
| [Quote Sim](https://quote-sim.onrender.com/) | Approve or reject price quotes drafted by a simulated agent (made-up data; the first load can take a minute) |

## Worth a look

- **The sun follows the real date.** [`src/sun.js`](src/sun.js) calculates sunrise and sunset for eight Vietnamese cities in about 30 lines, without a library or an API. On six test dates its times were within about a minute of the US Naval Observatory's.
- **Mistakes stop the build.** [`tools/build.mjs`](tools/build.mjs) refuses to build if a bulletin has an impossible date or names an unknown building, or if a project has no English text.
- **Signs stay readable while the camera turns.** `updateMarkers` in [`src/ui.js`](src/ui.js) lifts signs that would touch, and hides one that still touches another or would sit under the controls.

## How it was built

Plain JavaScript and [Three.js](https://threejs.org/), bundled by [esbuild](https://esbuild.github.io/) into one HTML file of about 1.2 MB. Live weather comes from Open-Meteo.

**What AI did.** AI tools, including Claude Code, wrote most of the code, tests and documentation. A rule in [`CLAUDE.md`](CLAUDE.md) keeps Claude's name out of commits and pull requests.

**What I did.** I come up with the projects and direct the work. I set the [roadmap](docs/ROADMAP.md) (in Vietnamese), write the weekly [bulletin](news/today.json) shown on the Vietnamese page and decide what gets merged.

**What nobody has checked yet.** No one outside the project has reviewed the code. The automated tests run only in Chromium, and phone sizes are emulated.

## Checks

Results on 28 December 2026, on Windows 11 with Intel Iris Xe graphics:

- `npm run build` builds `dist/index.html`.
- `npm run check` prints 5 layout notes, all intentional; any other one makes it fail.
- `python tests/test_full.py` passes 201 of 201 checks with `GPU=1`.

GitHub Actions runs the first two on every pull request to `main`. The browser tests run only on my computer.

## Limits

- The map needs WebGL 2. Without it, the page shows a plain list of the projects.
- On Intel Iris Xe graphics, the lowest quality level ran at 27 to 49 frames per second on 7 December 2026 (1440×900). The mountains added on 9 December made it 3 to 14% slower.
- Signs painted on the 3D buildings, the bulletin and the documents in `docs/` are in Vietnamese.

## Run it locally

You need Node.js 22 to 26. Build the page, then open `dist/index.html`; no server is needed.

```sh
npm install
npm run build
```

To run the tests, use PowerShell on Windows with Python 3 installed. They take about nine minutes:

```powershell
pip install playwright; playwright install chromium
$env:GPU = "1"
python tests/test_full.py
```

## Author and licence

Made by Thanh Tran ([GitHub](https://github.com/thanhtq2701-alt)). © 2026 Trần Quốc Thanh. All rights reserved.

Third-party work: [three.js](https://github.com/mrdoob/three.js) (MIT), [Lucide](https://lucide.dev/) icons (ISC), [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) and [Barlow Condensed](https://github.com/jpt/barlow) fonts (SIL OFL 1.1), weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Licence texts for the code, icons and fonts are in [`licenses/`](licenses/).
