# MuscleMap

MuscleMap shows which muscles a gym exercise works, how grip and stance change that, and how to train without hurting your back, shoulders or knees. It covers 84 exercises and 56 muscles on an interactive body map.

**Live app:** https://sinaseyedi96-121.github.io/MuscleMap/ (works after the first deploy)

![MuscleMap on a phone: the body map, the muscles an exercise works, and a wrong-versus-right figure](docs/screenshot.png)

## What it does

- **Body map.** Tap a muscle on the front or back of the body to see what it does and which exercises train it. Turn on the deep layer to see the muscles underneath.
- **84 exercises.** Dumbbell, cable and machine versions of a movement are separate exercises, linked to each other. Each one has a cover image and a looping 3D figure that shows how to do it: switch between front, side, top and an angled view, or drag to turn it. The hands show which way the palms face, and a Hands button zooms in on the grip and the wrists. It lists the muscles that do the main work, the ones that help, and the ones that hold you steady. You can zoom in on the individual heads of each muscle.
- **Variations.** What changes with standing or seated, the arm angle, the cable height, a wide or close grip, the stance and so on, each with its own looping 3D figure, played in step so you can compare them from any side. Each variation has an evidence label: strong, moderate, limited or anecdotal.
- **Avoid injury.** Common mistakes, each with a wrong-versus-right figure, why it strains a joint, and how to fix it.
- **Beginner and Advanced.** Advanced mode adds deep muscles, biomechanics and the reason for each evidence label. Your choice is saved in your browser.
- **Back works as expected.** Back returns to where you were: the same list with your filters, the same muscle, the same scroll position.
- **Private.** No accounts, cookies, analytics or tracking. There is no backend; everything runs in your browser.

MuscleMap is for education only, not medical advice.

## Run it locally

You need Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Then open http://localhost:5173/MuscleMap/.

| Command | What it does |
|---|---|
| `npm test` | Unit tests, including every data check |
| `npm run test:e2e` | Playwright smoke tests on a phone screen (390×844) and on desktop. Run `npx playwright install chromium` once first. |
| `npm run build` | Checks the data, type-checks and builds the app into `dist/` |
| `npm run preview` | Serves the built app |

## Add an exercise

You don't need to change any code: the app picks up new files by itself.

1. Copy `data/exercises/barbell-curl.json` to `data/exercises/<id>.json` and fill it in. Take muscle IDs from `data/muscles.json`.
2. Add the 3D pose figures: write `scripts/media/poses3d/<id>.ts` with the kinematics kit in `scripts/media/fk3d.ts` (the other files there are examples) and run `npm run poses:build -- <id>`. It writes `start`, `end`, a `-wrong` and `-right` figure for each mistake, and the start and end of each variation to `data/poses/<id>/`. `npx tsx scripts/media/coverage.ts <id>` lists anything still missing.
3. Optional: add photos (open licenses, or the Unsplash or Pexels License) as `.webp` files in `data/photos/<id>/` and credit them in `CREDITS.md`.
4. Check the figures from every camera with `npm run poses:preview -- <id>` (it writes `.preview/3d/<id>.png`). Then run `npm run validate` and `npm test`.

[CONTRIBUTING.md](CONTRIBUTING.md) has the full data format: every field, the SVG and pose formats, the color rules, and the rules for evidence labels and sources.

## Deploy to GitHub Pages

`.github/workflows/deploy.yml` tests, builds and deploys the app on every push to `main`. You only need to set it up once: in the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**. The app is served under `/MuscleMap/`. If you rename the repository, change `base` in `vite.config.ts` to match.

## Licenses

- Code: [MIT](LICENSE).
- Original illustrations (anatomy drawings and pose figures), text and data: [CC BY 4.0](LICENSE-CONTENT).
- Photos from other people keep their own licenses. [CREDITS.md](CREDITS.md) and the app's About page list the author, source and license of each one.
