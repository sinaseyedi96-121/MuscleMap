# Contributing to MuscleMap

MuscleMap is data-driven. **Adding an exercise means adding data and figure files, not changing code.** This file is the contract every contributor (human or AI) follows. `npm run validate` enforces most of it.

## Folder layout

```
data/
  muscles.json               the 56 muscles (canonical IDs)
  exercises/<id>.json        one file per exercise
  anatomy/                   body-front.svg, body-back.svg, detail-<region>.svg
  poses/<exercise-id>/       pose figures: start, end, <mistake-id>-wrong, <mistake-id>-right
  photos/<exercise-id>/      open-licensed photos (.webp only)
src/
  schema/                    zod schemas: the data contract
  lib/pose/                  pose-figure renderer (pure functions, returns SVG strings)
  i18n/en.ts                 every UI string
  styles/tokens.css          colors and other design tokens
scripts/                     validate.ts, preview-figures.ts, lib/
  anatomy/                   generator of data/anatomy/*.svg (npm run anatomy:build)
  media/                     authoring helpers for the pose figures
tests/unit, tests/e2e        Vitest and Playwright
CREDITS.md                   every third-party file: author, source, license
```

## Commands

Node 22 or newer.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:5173/MuscleMap/ |
| `npm run validate` | All data checks. The build runs it and fails on any error. |
| `npm run validate:partial` | Same checks, but missing files are warnings (work in progress). |
| `npm run validate:partial -- --only=poses,photos` | Report only some areas: `muscles`, `exercises`, `anatomy`, `poses`, `photos`. |
| `npm test` | Unit tests, including the data checks. |
| `npm run test:e2e` | Playwright smoke tests at 390×844 and desktop. |
| `npm run figures:preview` | Renders pose and anatomy figures to PNG in `.preview/` so you can check them by eye. Add `-- --only=poses`, `-- --only=anatomy` or `-- --filter=<text>`. |
| `npm run build` | Validate, type-check and build to `dist/`. |

## Adding an exercise

1. Copy `data/exercises/barbell-curl.json` (the reference example) to `data/exercises/<id>.json` and fill it in, following [Exercises](#exercises).
2. Add the pose figures in `data/poses/<id>/` (see [Pose figures](#pose-figures)).
3. Optional: add open-licensed photos in `data/photos/<id>/` and list them in `CREDITS.md` (see [Photos](#photos)).
4. Run `npm run figures:preview -- --only=poses --filter=<id>` and look at `.preview/poses/<id>.png`.
5. Run `npm run validate` and `npm test`.

## Muscles

`data/muscles.json` is the single list of muscles. Every SVG region and every exercise uses these IDs.

- IDs are permanent, lowercase kebab-case (`biceps-short-head`). Never rename one; add a new one instead.
- `commonName` is the gym name ("Front delt"). `anatomicalName` is the **English** anatomical name ("Deltoid, anterior part"). No Latin forms such as "pars clavicularis".
- The app shows "Common name (Anatomical name)". When both are the same (e.g. "Brachialis") it shows the name once with the `parentGroup` as a tag.
- `layer`: `superficial` or `deep`. `view`: which body map(s) it appears on: `front`, `back` or `both`.
- `function`: 1 to 2 plain sentences. `advancedNote` (optional): origin, insertion and other detail for Advanced mode.

## Exercises

The schema is `src/schema/exercise.ts`. Field by field:

| Field | Rule |
|---|---|
| `id` | kebab-case, the same as the file name. |
| `name`, `aliases` | Common gym name; aliases are other names people search for ("skull crusher"). |
| `equipment` | One or more of barbell, dumbbell, cable, machine, bodyweight. |
| `region` | chest, back, shoulders, arms, legs or core (used by the filter). |
| `difficulty` | 1 = beginner-friendly, 2 = intermediate, 3 = technical or strength-demanding. |
| `summary` | 1 to 2 sentences, at most 320 characters. |
| `steps.beginner` | 3 to 10 short imperative steps in plain words ("Stand with your feet hip-width apart."). Always shown. |
| `steps.advanced` | 2 to 8 extra biomechanics points shown in Advanced mode. Not a rewrite of the steps. |
| `muscles` | `primary` = prime movers; `secondary` = clearly assist; `stabilizers` = hold a joint or the trunk still. Each muscle in one role only. No percentages. |
| `variations` | At least 2 that really change which muscles do the work, otherwise fewer plus a `variationNote` that says so honestly. Each has `label`, optional `group` (row heading such as "Stance width"), `emphasis` (muscles this variation emphasizes: recolored in its figure), a one-line `explanation`, `evidence`, `evidenceNote` (why that level) and `sources` only if actually verified. |
| `mistakes` | 2 to 4. Each has `title`, `joint` (back, shoulder, knee, elbow, wrist or neck), `whyRisky`, `fix`, `figureWrong`, `figureRight` and optional `focus` (skeleton points to circle). |
| `cues` | Short form cues grouped by `back`, `shoulders`, `knees`, `other`. At least 2 in total. |
| `media` | `photos` (see [Photos](#photos)) and/or `animation` `{ start, end, mid? }`. At least one of them. |
| `detailRegion` | Which detail illustration opens as Image 2. It must show at least one primary muscle. |

### Accuracy rules (this is a public app)

- No invented EMG percentages, studies or citations. Use Primary / Secondary / Stabilizer.
- Every variation gets an evidence level, and the text is honest when the effect is small or the evidence mixed:
  - `strong`: consistent findings from several good studies, or basic anatomy and mechanics that are not in doubt (a two-joint muscle is shortened when it is bent at both joints).
  - `moderate`: some direct studies (EMG, muscle-growth or MRI) point the same way, but with small samples or short-term measures.
  - `limited`: little or mixed research; a plausible idea, not a fact (e.g. "wide grip builds lat width", "toes in or out on calf raises").
  - `anecdotal`: coaching experience only.
- Add `sources` only for papers you have actually checked (full citation; URL optional). Otherwise leave the field out.
- Safety text follows mainstream strength-coaching and physiotherapy consensus. Describe what to do ("let your knees travel forward in line with your toes"), not fear ("never let your knees pass your toes", "this will destroy your back"). Say why something raises the load on a joint; do not predict injuries. No medical or rehab advice.

### Writing style

American English. Plain words, short sentences, second person. Sentence case for titles ("Letting the hips sag"). Explain a technical term the first time it appears in Advanced text. No exclamation marks, no hype.

## Anatomy SVGs

The shipped SVGs are generated: the muscle outlines live in `scripts/anatomy/` (`front.ts`, `back.ts`, `details.ts`) and `npm run anatomy:build` writes `data/anatomy/`. To change a figure, change the model and rebuild; do not edit the generated files by hand. Any SVG that follows the structure below passes the checks, however it was made.

Files in `data/anatomy/`:

- `body-front.svg` and `body-back.svg`: one stylized but anatomically faithful figure. `viewBox="0 0 400 920"`, standing in anatomical position (palms forward), centered on x = 200, top of the head at about y = 20, soles at about y = 900. The front view faces you, so the figure's right side is on **your left**; the back view is seen from behind, so its right side is on **your right**. Both files use the same outline.
- `detail-<region>.svg` for the 11 regions in `DETAIL_REGIONS` (`src/schema/constants.ts`): shoulder, chest, upper-arm, forearm, upper-back, lower-back, core, hip, thigh-front, thigh-back, lower-leg. Free viewBox (about 600 wide works well on phones). One file may hold several views side by side, each in a `<g data-panel="front|back|side">`.

Structure (layer order matters: later layers are drawn on top):

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 920">
  <g data-layer="silhouette"> body outline, head, hands, feet, visible bones and tendons (not muscles) </g>
  <g data-layer="superficial">
    <g id="biceps-long-head" data-muscle="biceps-long-head"> <path d="…"/> <path d="…"/> </g>
    …
  </g>
  <g data-layer="details"> fiber-direction lines and outlines for surface muscles (no fill) </g>
  <g data-layer="deep">
    <g id="brachialis" data-muscle="brachialis"> … </g>
  </g>
  <g data-layer="deep-details"> lines for deep muscles </g>
</svg>
```

Rules (the validator checks the ones in bold):

- **One group per muscle per figure: `<g data-muscle="<id>">` holding the closed shapes of that muscle, left and right side together.** Only muscle shapes go inside it (no lines, no other muscles, no nesting).
- **In body maps the group also has `id="<id>"`. That is the only place ids are allowed.**
- **In detail SVGs every muscle group has `data-anchor="x,y"`**: a point inside the most visible part of the muscle, where the app puts its label dot. If a muscle appears in two panels, each group needs its own anchor.
- **A muscle sits in the layer that matches its `layer` in `muscles.json`.** The app hides the deep layer in surface view and fades the surface layer when "Show deep layer" is on.
- **Body maps include every muscle whose `view` is front/both (front map) or back/both (back map)**, deep ones too: the app only shows a deep muscle (as a dashed overlay) when an exercise uses it.
- **Every muscle appears in at least one detail SVG.** A detail SVG should show every muscle of its region that an exercise there could highlight.
- **The erector spinae is one group; in `detail-lower-back.svg` its three columns are separate shapes inside it, each with `data-part="iliocostalis|longissimus|spinalis"` and `data-part-anchor="x,y"`.**
- **Not allowed: `<script>`, `<style>`, `style=""` attributes, event attributes (`on…`), `<text>` (labels come from the app), `<image>`, `<use>`, links or any external reference.** Use only `svg`, `title`, `desc`, `g`, `path`, `polygon`, `polyline`, `ellipse`, `circle`, `rect`, `line`.
- Give shapes neutral presentation attributes so the files look right on their own: muscles `fill="#3a404c" stroke="#0b0d11" stroke-width="1"`, silhouette `fill="#1b1f27"`. The app overrides them with CSS.
- Shapes must be anatomically faithful: origin, insertion, fiber direction and size relative to the neighbors. Check them against public-domain plates such as Gray's *Anatomy of the Human Body* (1918) on Wikimedia Commons. Neighboring muscles in a layer share edges: no gaps, no overlaps.
- Coordinates with at most 1 decimal; aim for under 150 KB per file.
- Check your work with `npm run figures:preview -- --only=anatomy`: every muscle gets its own color and label in `.preview/anatomy/<file>-surface.png` and `-deep.png`.

Detail SVG contents (minimum):

| Region | Muscles |
|---|---|
| shoulder | all three deltoid parts, supraspinatus, infraspinatus, teres minor, teres major, subscapularis (front and back panels) |
| chest | both pectoralis major heads, pectoralis minor, serratus anterior, front delt |
| upper-arm | biceps long and short heads, brachialis, all three triceps heads, brachioradialis (front and back panels) |
| forearm | brachioradialis, wrist and finger flexors, wrist and finger extensors (front and back panels) |
| upper-back | all three trapezius parts, rhomboids, latissimus dorsi, teres major, infraspinatus, teres minor, supraspinatus, rear delt |
| lower-back | erector spinae (3 columns), multifidus, quadratus lumborum, latissimus dorsi (lower part) |
| core | rectus abdominis, external oblique, internal oblique, transversus abdominis, serratus anterior |
| hip | gluteus maximus, medius and minimus, tensor fasciae latae, iliopsoas, adductor magnus, longus and brevis, gracilis, pectineus (front and back panels) |
| thigh-front | rectus femoris, all three vasti, sartorius, tensor fasciae latae, adductor longus and brevis, pectineus, gracilis, iliopsoas (lower part) |
| thigh-back | biceps femoris long and short heads, semitendinosus, semimembranosus, adductor magnus, gracilis, gluteus maximus (lower part) |
| lower-leg | both gastrocnemius heads, soleus, tibialis anterior (front and back panels) |

## Pose figures

Simple mannequin figures for the start/end animation and the wrong-vs-right mistake pairs. Every figure is a small JSON file in `data/poses/<exercise-id>/`, drawn by `src/lib/pose` in one consistent style. Schema: `src/schema/pose.ts`. You can write the JSON by hand; the existing figures were made with the kinematics helpers in `scripts/media/` (one module per exercise, `npx tsx scripts/media/build-poses.ts <id>`), which keep bone lengths exact.

Names:

- `start.json`, `end.json` (and `mid.json` if needed): the looping animation. The exercise refers to them as `"<id>/start"` and `"<id>/end"` (and `"<id>/mid"`).
- `<mistake-id>-wrong.json` and `<mistake-id>-right.json` for every mistake.

Coordinates:

- Centimeters for a 178 cm mannequin. **x points right, y points UP, the floor is y = 0.**
- `"view": "side"`: the figure faces right, so its right side (`…R` joints) is nearest to you. Give the core joints and the right side; the left side is copied with a small offset unless you give **all** left joints (do that whenever the far limbs differ, e.g. lunges, one-arm rows). `"facing": "left"` mirrors the drawing.
- `"view": "front"`: the figure faces you, so its right side (`…R` joints, negative x) is on your left. All joints are required.
- `handR`/`handL` (knuckles) are optional; without them the hand continues the forearm.
- Start from `STANDING_SIDE` or `STANDING_FRONT` in `src/lib/pose/skeleton.ts`. Bones can look shorter than `BONE_LENGTH` (pointing toward you) but never longer; the validator rejects anything longer than 1.2 × length + 2 cm.

Props (`props`, drawn behind or in front of the body with `layer`): `pad` (bench, seat, backrest), `frame` (metal tube), `box`, `barbell` (side view: plate seen end-on; front view: whole bar, `angle` to rotate), `dumbbell` (`orientation` end or side), `cable` (from hand to pulley, with `handle`), `roller` (leg-machine pads), `bar` (fixed bar seen end-on), `stack` (weight stack). Points can be coordinates, a joint name, `{ "joint": "wristR", "dx": 0, "dy": 3 }`, `{ "mid": ["wristR", "handR"] }` or `{ "along": ["kneeR", "ankleR"], "t": 0.7, "off": -6 }`, so props follow the body. `along` puts the point on a bone: `t` of the way from the first joint to the second, then `off` cm to the side (positive = 90° counter-clockwise from the first→second direction). Use it for props that must turn with a limb, such as a leg-curl pad.

Marks (`marks`), used sparingly: `arrow`, `line` (e.g. a dashed vertical over mid-foot), `angle` (arc with a short label such as "45°"), `label` (at most 40 characters, e.g. "Seen from above").

Rules:

- A mistake pair uses the same view, props and framing; only what the mistake is about changes. The app circles the joint at risk (`focus`, or the default for `joint`: back → lumbar, shoulder/elbow/wrist/knee → the near-side joint, both sides in front view, neck → neck).
- Use the view that shows the fault best: side for spine angle, bar path and depth; front for knees caving in, elbow flare and leaning sideways. For a lifter lying on a bench seen from above, use the front view with `"floor": false` and a "Seen from above" label.
- Animation keyframes share view, facing and props. The motion rotates each bone around the joint that moves least; if a bone turns more than about 150°, add a `mid` keyframe.
- Check every figure with `npm run figures:preview -- --only=poses --filter=<id>`: feet on the floor, hands on the bar, joints bending the right way, the fault obvious at phone size.

## Photos

Photos are optional; the pose animation covers exercises without one.

- Only files whose license is stated for that specific file and that you have checked yourself on the source page. Prefer public domain and CC0; CC BY and CC BY-SA are fine with full attribution. Accepted values are in `PHOTO_LICENSES` (`src/schema/constants.ts`).
- Not allowed: unclear or missing licenses, "free to use" without a license, NC or ND licenses, images from `yuhonas/free-exercise-db` / `wrkout/exercises.json` (scraped from commercial sites), and anything hotlinked.
- Download the original, then crop, resize to at most 1200 px wide and convert to WebP (under 250 KB). Store it as `data/photos/<exercise-id>/<name>.webp`.
- Record each photo in the exercise (`media.photos`: `src`, `alt`, `phase`, `title`, `credit`, `license`, `licenseUrl`, `sourceUrl`, `changes`, plus `creditUrl` when the author asks for a link, such as their website) **and** in `CREDITS.md` with its path, title, author, source URL, license and changes. CC BY-SA photos stay under the same license after your changes.

## Colors and accessibility

Defined in `src/styles/tokens.css`; checked with a color-vision simulation.

| Role | Color | Second cue |
|---|---|---|
| Primary | `#e8442e` red-orange | solid fill, thick white outline |
| Secondary | `#ffe066` yellow | diagonal hatching |
| Stabilizer | `#3e9bff` blue | dots, dashed outline |
| Inactive | `#2c323c` dark grey | none |

- Every muscle figure has a legend. Deep muscles get a dashed outline and "(deep)" in the legend.
- Muscle regions are focusable (Tab), have an `aria-label` with the full muscle name, and open with Enter or Space. Tap targets are at least 44 px; small muscles are also listed in a "muscles in this area" list.
- Text contrast meets WCAG AA.

## UI strings

All user-facing strings live in `src/i18n/en.ts`. Do not hard-code text in components.

## Licenses

- Code: MIT (`LICENSE`).
- Original illustrations, pose figures, text and data: CC BY 4.0 (`LICENSE-CONTENT`).
- Third-party photos keep their own licenses, listed in `CREDITS.md`.
