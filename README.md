# Muscle

Muscle shows which muscles a gym exercise works, what changes when you switch the grip, stance or setup, and what to use instead. It covers 124 exercises and 56 muscles on an interactive body map.

**Live app:** https://sinaseyedi96-121.github.io/MuscleMap/

![Muscle on a phone: the body map, the muscles an exercise works, and a wrong-versus-right figure](docs/screenshot.png)

## What it does

- **Body map.** Tap a muscle on the front or back of the body to see what it does and which exercises train it. Turn on the deep layer to see the muscles underneath.
- **The answer first.** Every exercise page opens with the main muscles, the helpers and up to three substitutes for the equipment you have, each with its trade-off.
- **124 exercises.** Dumbbell, cable and machine versions of a movement are separate exercises, linked to each other. Each one has a cover image and a looping 3D figure that shows how to do it: switch between front, side, back, top and an angled view, drag to turn it, or double-tap for the next angle. The figure shows the muscles in the same colors as the body map, and they stay in place as it moves and turns: red for the main workers, yellow hatching for the helpers, blue dots for the stabilizers and gray for the rest. A switch hides them. Playback controls let you pause, slow it down, step frame by frame, pick a tempo and scrub a repetition timeline that marks the concentric (lifting), eccentric (lowering) and isometric (holding) parts, with a breathing cue for each. The hands show which way the palms face, and a Hands button zooms in on the grip and the wrists. It lists the muscles that do the main work, the ones that help, and the ones that hold you steady. You can zoom in on the individual heads of each muscle.
- **Variations.** What changes with standing or seated, the arm angle, the cable height, a wide or close grip, the stance and so on, each with its own looping 3D figure. Pick any two setups to see them side by side and read what changes, what stays, why, and how sure that is. Colors show a muscle's *role*; “a bit more” and “a bit less” show where a setup *shifts* the work. Each variation has an evidence label: strong, moderate, limited or anecdotal.
- **Tendons.** A switch adds 16 tendons to the body map. Tap one to see what it connects, how to train it, which exercises load it (heavy and slow, long holds, or springy) and how sure the science is. Exercise pages can show the tendons they train on the map and on the moving figure.
- **Pain guide.** 14 common pains from neck to heel: warning signs, common causes, how to lower the risk, what to change while it hurts, exercises that have helped in studies, and gentler swaps. Each says how sure the science is. It is general information, not a diagnosis.
- **Light and dark.** Follows your device, or pick one with the sun and moon button.
- **Common mistakes.** Each has a wrong-versus-right figure, why it matters, and how to fix it.
- **Go deeper when you want.** Collapsible panels hold the biomechanics, extra muscle detail and the reason for each evidence label. In the zoomed muscle view you can show the deep layer or label the individual muscle heads.
- **My week.** Plan exercises (and the setup you use) with sets, reps and load for each day, in kg or lb. A body map and a table show how many weekly sets each muscle gets and which muscles nothing covers. The counts are a rough guide (primary muscles count 1 set, secondary muscles half a set), not a measurement. The plan is saved only in your browser; you can copy it out as a backup or paste it into another one.
- **Back works as expected.** Back returns to where you were: the same list with your filters, the same muscle, the same scroll position.
- **Works offline.** Add it to your Home Screen; pages and figures you have opened work without a connection.
- **Private.** No accounts, cookies, analytics or tracking; your plan stays in localStorage. There is no backend; everything runs in your browser.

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

## Tasks and ideas

**Status: planning only. Every item below is pending explicit approval from the project owner.**

### Mandatory approval protocol for AI coding assistants

Before implementing any task or idea in this section, an AI assistant (including ChatGPT, Codex, Claude Code, or any other coding agent) must ask the project owner for explicit approval of that specific task and its scope. Explain the proposed approach, affected files, dependencies/assets and licensing, expected effort, and relevant trade-offs. Wait for approval before editing code or data, downloading or importing assets, installing dependencies, or committing/pushing changes for the task. Approval of one task does not authorize another task or a broader scope. The checklist is a backlog, not an instruction to execute it. Keep current behavior intact until the corresponding change is approved. After approved implementation, report tests, limitations and changes; mark the task complete only after verification.

### Product direction and interface

- [x] **Remove Beginner/Advanced modes.** Replace the global experience-level switch with one interface; make deep muscle views, biomechanics and evidence explanations available to everyone through optional panels or layer controls. Preserve existing educational content and review saved preferences and tests. Do not remove exercise-level difficulty metadata unless separately approved.
- [ ] **Detailed, muscle-first anatomical 3D model.** Prototype a reusable articulated model with individual muscle heads, realistic shapes and visible fiber detail; prioritize superficial and exercise-relevant deep muscles. Facial realism, veins, arteries, nerves, internal organs and decorative anatomical detail are out of scope. Use a simple neutral head and only the skeletal structure required for movement and attachments. Evaluate Three.js/glTF and Blender, with correctly licensed assets such as Z-Anatomy or BodyParts3D; verify attribution and derivative-asset requirements before import.
- [x] **Separate tendon category and layer.** *(Done with simplified shapes on the body map and the current mannequin, for the tendons an exercise trains.)* Add exercise-relevant tendons as distinct selectable structures with their own visibility toggle, neutral contrasting material, muscle/bone attachment information and, where feasible, synchronized motion. Do not classify tendons as primary, secondary or stabilizing muscles. Avoid unsupported tendon-force or injury-risk estimates.
- [x] **Animated muscle-role coloring.** *(Done on the current mannequin with simplified muscle shapes, for every exercise and variation animation; a detailed anatomical model is still open.)* Connect the existing exercise muscle IDs and motion data to the 3D model: primary red, secondary yellow, stabilizers blue, other muscles gray. Keep colors consistent with the existing body map. Retain rotation, zoom, camera presets, grip detail, equipment, variation comparisons and wrong-versus-right demonstrations. Distinguish muscle roles from measured activation.
- [ ] **Muscle deformation.** Investigate visually plausible shortening, lengthening and bulging, including eccentric and isometric phases; separate illustrative geometry from physiological measurements. Do not invent activation percentages or muscle forces.
- [ ] **Anatomical layer controls.** Provide superficial/deep muscle layers, isolation, transparency and optional tendon and skeletal views; keep the default focused on muscles, not a medical atlas.

### Exercise learning and biomechanics

- [ ] **Interactive exercise setup.** Add adjustable grip width/type, stance, elbow angle, bench inclination and cable height where appropriate. Update poses and qualitative muscle emphasis only when supported by evidence; define valid ranges and prevent implausible poses.
- [x] **Exercise phase and playback analysis.** Add pause, slow motion, frame stepping, a repetition timeline, concentric/eccentric/isometric explanations, breathing cues and configurable tempo where relevant.
- [ ] **Biomechanics view.** Explore joint angles, external resistance directions, moment arms and leverage. Clearly distinguish calculated, estimated and illustrative quantities; validate assumptions and preserve evidence labels. Treat scientific muscle-force/activation simulation as a separate optional research task requiring explicit approval and validation.
- [x] **Personal workout muscle map.** Let users plan/log exercises, sets and repetitions (optionally load), and visualize weekly muscle coverage and possible gaps. Label any training-volume weighting as a heuristic, not a physiological measurement. Prefer local storage and preserve the no-account/no-tracking approach unless separately approved.
- [ ] **Camera-based form analysis (later-stage idea).** Evaluate on-device pose estimation and comparison with reference movements; make feedback opt-in and limited to observable technique, with privacy and accuracy checks. Do not claim diagnosis or guaranteed injury prevention.

### Suggested implementation and validation sequence (not authorized)

- [ ] Audit existing animation/data interfaces and asset licenses; choose a prototype asset and renderer after approval.
- [ ] Prototype the reusable rig and muscle-color mapping on barbell curl, squat, bench press and lat pulldown before expanding scope. Verify joint motion, equipment contacts, muscle mapping, camera views and visual quality.
- [ ] Evaluate tendon and muscle deformation on the prototype; expand only after the owner reviews the results.
- [ ] Extend validated animation support across all exercises, variations and mistake demonstrations. Preserve current renderer as a fallback until the replacement is proven.
- [ ] Benchmark model size, loading time and mobile rendering performance; optimize meshes and textures, lazy-load assets, and run data validation, unit tests, build and desktop/mobile Playwright tests.

### Competitor references for future review

These are research references, not permission to copy proprietary models, code, animations or content. Review their actual capabilities and licenses before using any external asset.

- [Muscle & Motion](https://www.muscleandmotion.com/strength-training-app/) — anatomical exercise animation, technique and biomechanics.
- [ManyHand](https://manyhand.com/muscle-workout/) — interactive 3D exercises and muscle maps.
- [MoveAnatomy](https://moveanatomy.com/) — adjustable exercise setups and interactive musculoskeletal motion.
- [AnatomyScope](https://anatomyscope.com/) — rotatable muscle models and exercise highlighting.
- [Musclip](https://musclip.com/en/) — 3D exercise animation assets.
- [Muscle Lab](https://arhaan05.github.io/muscle-lab/) — exercise demos and routine analysis.
- [Kinoku](https://kinoku.app/tools/exercise-galaxy) — exercise similarity and muscle coverage.
- [MuscleWiki](https://musclewiki.com/) — exercise discovery and video library.
- [StrengthLog](https://www.strengthlog.com/) — workout logging and muscle coverage.
- [Complete Anatomy](https://3d4medical.com/) and [Visible Body](https://www.visiblebody.com/) — anatomical detail, attachments and muscle motion references.

## Licenses

- Code: [MIT](LICENSE).
- Original illustrations (anatomy drawings and pose figures), text and data: [CC BY 4.0](LICENSE-CONTENT).
- Photos from other people keep their own licenses. [CREDITS.md](CREDITS.md) and the app's About page list the author, source and license of each one.
