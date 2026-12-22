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
4. Run `npx tsx scripts/media/preview3d.ts <id>` and look at `.preview/3d/<id>.png` (every camera).
5. Run `npm run validate` and `npm test`.

## Muscles

`data/muscles.json` is the single list of muscles. Every SVG region and every exercise uses these IDs.

- IDs are permanent, lowercase kebab-case (`biceps-short-head`). Never rename one; add a new one instead.
- `commonName` is the gym name ("Front delt"). `anatomicalName` is the **English** anatomical name ("Deltoid, anterior part"). No Latin forms such as "pars clavicularis".
- The app shows "Common name (Anatomical name)". When both are the same (e.g. "Brachialis") it shows the name once with the `parentGroup` as a tag.
- `layer`: `superficial` or `deep`. `view`: which body map(s) it appears on: `front`, `back` or `both`.
- `function`: 1 to 2 plain sentences. `advancedNote` (optional): origin, insertion and other detail, shown in a collapsed "More detail" panel.

## Tendons

`data/tendons.json`, schema in `src/schema/tendon.ts`. A tendon is its own category: never give it a muscle role, a force number or a promise about injuries. Each one needs a shape in both `scripts/anatomy/tendons.ts` (body map, then `npm run anatomy:build`) and `TENDON_PATCHES` in `src/lib/pose/muscles.ts` (3D figure). `exercises` lists the exercises that load it and how: `heavy` (slow and heavy), `hold` or `spring`. If no study measured the tendon itself, say so in `evidenceNote` and use `anecdotal`.

## Pain guide

`data/pains.json`, schema in `src/schema/pain.ts`; the general rules are in `en.pain`. It is education, not a diagnosis. Always list the signs that need a professional first (`checkFirst`). Never promise a cure or that something prevents pain; say what a study found and in how many people. Name an exercise as "used in the trial" only if you checked that. Swaps are coaching experience: say so in `evidenceNote`. If no trial tested the training, say that and use `anecdotal`.

## Exercises

The schema is `src/schema/exercise.ts`. Field by field:

| Field | Rule |
|---|---|
| `id` | kebab-case, the same as the file name. |
| `name`, `aliases` | Common gym name; aliases are other names people search for ("skull crusher"). |
| `family` | Movement family (kebab-case) shared with the exercises that do the same movement with other equipment or another setup, e.g. `lateral-raise`. Each page links the rest of its family. |
| `equipment` | One or more of barbell, dumbbell, cable, machine, kettlebell, bodyweight, other (trap bar, ab wheel). |
| `region` | chest, back, shoulders, arms, legs or core (used by the filter). |
| `difficulty` | 1 = beginner-friendly, 2 = intermediate, 3 = technical or strength-demanding. |
| `summary` | 1 to 2 sentences, at most 320 characters. |
| `steps.beginner` | 3 to 10 short imperative steps in plain words ("Stand with your feet hip-width apart."). Always shown. |
| `steps.advanced` | 2 to 8 extra biomechanics points, shown in a collapsed "Biomechanics" panel under the steps. Not a rewrite of the steps. |
| `muscles` | `primary` = prime movers; `secondary` = clearly assist; `stabilizers` = hold a joint or the trunk still. Each muscle in one role only. No percentages. |
| `variations` | At least 2 that really change which muscles do the work, otherwise fewer plus a `variationNote` that says so honestly. Each has `label`, optional `group` (row heading such as "Stance width"), `emphasis` (the **roles** of the muscles in this variation, recolored in its figure: a prime mover stays primary unless the movement itself changes), optional `shift` `{ more, less }` (muscles that work a bit more or less than in the standard setup; this is where a change of emphasis goes), a one-line `explanation`, `evidence`, `evidenceNote` (why that level), `sources` only if actually verified, and `animation` (its looping movement, see [Pose figures](#pose-figures)). |
| `mistakes` | 2 to 4. Each has `title`, `joint` (back, shoulder, knee, elbow, wrist or neck), `whyRisky`, `fix`, `figureWrong`, `figureRight` and optional `focus` (skeleton points to circle). |
| `cues` | Short form cues grouped by `back`, `shoulders`, `knees`, `other`. At least 2 in total. |
| `media` | `photos` (see [Photos](#photos)) and/or `animation` `{ start, end, mid?, phases }`. At least one of them. `phases` names what start → end is: `lift-first` (concentric, e.g. a curl), `lower-first` (eccentric, e.g. a squat or bench press), `hold` (getting into an isometric hold, e.g. a plank) or `trunk-hold` (the limbs move while the trunk holds still, e.g. a bird dog). It drives the phase labels, breathing cues and tempo of the playback controls. |
| `detailRegion` | Which detail illustration opens as Image 2. It must show at least one primary muscle. |

**One exercise or a variation?** Other equipment (dumbbell, cable, machine, barbell…) is a separate exercise, and so is a classic lift that people log under its own name and that changes the whole setup (incline vs flat press, front vs back squat). Posture (standing, seated), arm path angle, cable or pulley height, lean, grip, stance and range of motion are variations inside one exercise. A card may compare the exercise with a sibling exercise ("Bar (compared with the back squat)") when that comparison is useful; say so in the group or label, and keep the family link as the main way to reach the sibling.

### Accuracy rules (this is a public app)

- No invented EMG percentages, studies or citations. Use Primary / Secondary / Stabilizer.
- Every variation gets an evidence level, and the text is honest when the effect is small or the evidence mixed:
  - `strong`: consistent findings from several good studies, or basic anatomy and mechanics that are not in doubt (a two-joint muscle is shortened when it is bent at both joints).
  - `moderate`: some direct studies (EMG, muscle-growth or MRI) point the same way, but with small samples or short-term measures.
  - `limited`: little or mixed research; a plausible idea, not a fact (e.g. "wide grip builds lat width", "toes in or out on calf raises").
  - `anecdotal`: coaching experience only.
- Add `sources` only for papers you have actually checked (full citation; URL optional). Otherwise leave the field out.
- Safety text follows mainstream strength-coaching and physiotherapy consensus. Describe what to do ("let your knees travel forward in line with your toes"), not fear ("never let your knees pass your toes", "this will destroy your back"). Say why something raises the load on a joint; do not predict injuries. No medical or rehab advice outside the pain guide (see below).

### Writing style

American English. Plain words, short sentences, second person. Sentence case for titles ("Letting the hips sag"). Explain a technical term the first time it appears in biomechanics or detail text. No exclamation marks, no hype.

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
  <g data-layer="tendons"> body maps only: <g data-tendon="achilles"> closed shapes, left and right </g> … </g>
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

Simple 3D mannequin figures for the start/end animation, the wrong-vs-right mistake pairs, the variation figures and the cover image of every exercise. Every figure is a small JSON file in `data/poses/<exercise-id>/`, drawn by `src/lib/pose` in one consistent style from any camera: the app shows each figure in its author's default view and lets the reader switch to front, side, top or a 3/4 view, or drag to turn it. Schema: `src/schema/pose.ts`.

Names:

- `start.json`, `end.json` (and `mid.json` if needed): the looping animation, referred to as `"<id>/start"` and `"<id>/end"` (and `"<id>/mid"`).
- `<mistake-id>-wrong.json` and `<mistake-id>-right.json` for every mistake.
- `var-<variation-id>-start.json` and `var-<variation-id>-end.json`: the looping movement of a variation (`variation.animation`). Every variation has one, shown on its card and played in step with the other cards of its row. A variation that is the exercise exactly as its main animation shows it points at `"<id>/start"` / `"<id>/end"`; one that is another exercise of the app points at that exercise's keyframes. `variation.pose` (an optional still) is only needed for older single-figure variations.
- The cover image is the `end` keyframe in the 3/4 view unless the exercise sets `media.cover`, e.g. `{ "pose": "plank/start", "view": "side" }`.
- A variation card opens in its figure's default camera. When it reuses another animation but has to show something else (a grip, a wrist), set the card's own `view` (a preset) and/or `camera` `{ "yaw": 40, "pitch": 15 }` on the variation.
- `media.handsFirst: true` opens the animation, the variation cards and the mistake pairs zoomed in on the hands (the Hands button on), for exercises whose point is the grip or the wrist, such as the wrist curl.

Coordinates (centimetres, 178 cm mannequin), every point is `[x, y, z]`:

- **x = the figure's LEFT (+)**, so in the front view its right side (`…R` joints) is on your left; **y = up**, the floor is y = 0; **z = forward**, the way the figure faces when it stands in its default orientation.
- All joints are required except `handR` / `handL` (knuckles; without them the hand continues the forearm).
- One true length per bone (`BONE_LENGTH` in `src/lib/pose/skeleton.ts`); the validator allows ±1.5 cm. It also rejects elbows and knees bent the wrong way by more than 5° (15° in a `-wrong` figure, where a locked-out joint may be the point) and joints under the floor.
- `view` is the default camera: `front`, `side` (seen from the figure's right, facing right), `back`, `top` (from above; a standing figure's front points down the screen, a lifter lying face up has the head at the top) or `three-quarter` (front-right, a little from above). `camera: { "yaw": 30, "pitch": 10 }` fine-tunes it (yaw 0 = front, 90 = the figure's right; pitch 90 = from above).
- `floor: false` hides the floor (hanging figures).
- `palms: { "R": [x, y, z], "L": [x, y, z] }`: which way each palm faces (only the part across the hand counts). With it the hand is drawn flat, with a thumb and a warm-coloured palm, so the grip reads from every side, and the app offers a **Hands** close-up of the hands and wrists. Give both palms in every figure.

Props (`props`), placed with points that can be coordinates, a joint name, `{ "joint": "wristR", "dx": 0, "dy": 3, "dz": 0 }`, the average of 2–4 joints `{ "mid": ["wristR", "handR", "wristL", "handL"] }` (a bar in both palms), or `{ "along": ["kneeR", "ankleR"], "t": 0.7, "off": -6 }` (a point on a bone, `off` cm to the side in the direction axis × bone, axis default `[-1, 0, 0]`: in the side view positive `off` is 90° counter-clockwise from the bone) so props follow the body:
`pad` (bench, seat, backrest: centre line `from` → `to`, `thickness`, `width`, `widthAxis`), `frame` (metal tube), `box` (`at` = centre of its bottom, `size` [x, y, z]), `stack` (weight stack), `barbell` (`axis` default x, `length`, `plates`), `trapbar`, `dumbbell` (handle `axis`), `kettlebell` (`down` = direction from the handle to the bell), `plates` (a plate stack on a sleeve, e.g. T-bar), `wheel` (ab wheel), `cable` (hand → pulley, `handle`), `roller` (leg-machine pads, `axis`, `length`), `bar` (fixed bar, `axis`, `length`). Long props are cut into pieces and sorted by depth with the body; plates far in front of the body are drawn see-through.

Marks (`marks`), used sparingly: `arrow`, `line`, `angle` (arc with a short label such as "45°"), `label` (at most 40 characters). Marks are drawn **only in the default camera**: an angle is only true in the view it was measured in.

### Authoring with fk3d

Write figures with the kinematics kit, not by hand: one module per exercise, `scripts/media/poses3d/<id>.ts`, default-exporting `() => ({ start, end, "<mistake>-wrong": …, "var-<id>": … })`. See the three reference modules (`dumbbell-lateral-raise`, `barbell-back-squat`, `barbell-bench-press`).

```ts
import { figure } from '../fk3d';
const f = figure({ pelvis: [0, 92.6, 0], pitch: 4 })   // whole body: yaw / pitch (−90 = lying face up) / roll (90 = on its right side)
  .spine({ flex: 3 })                                  // trunk flexion (+ forward), side bend (+ left), twist (+ left); [lower, mid, upper] or one number
  .head({ flex: -6 })
  .shoulder('both', { elevate: 0, protract: -8 })      // shrug, shoulder blades forward / back
  .arm('both', { elev: 86, plane: 28, elbow: 14 })     // elev 0 hanging … 90 horizontal … 180 overhead; plane 0 = out to the side, 90 = forward
  .legTo('R', [-11, 7, 0], { foot: 'flat' })           // two-bone IK: ankle on a point, knee toward `pole`, foot flat
  .legTo('L', [11, 7, 0], { foot: 'flat' });
f.armTo('R', [-43, 110, -40], { pole: [-1, -1, 0.5], hand: [0, 1, 0] });  // wrist on a bar, elbow toward the pole
export default () => ({ end: f.pose('front', { note: '…', props: [{ type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: [0, 0, 1] }] }) });
```

Palms: `f.palm(side, grip)` before `.pose()`, with a forearm-relative grip that stays right through the rep: `'supinated'` (underhand), `'pronated'` (overhand), `'neutral'` (palms facing each other); or a world direction: `'up'`, `'down'`, `'forward'`, `'back'`, `'in'` (toward the midline), `'out'`, or a vector. Bend the wrist with the arm option `hand` (the hand's direction).

Also: `leg(side, { flex, abd, rot, knee, ankle, toeOut })`, `f.at(joint, point)` (move the whole figure), `f.j('kneeR')` and `f.frame('pelvis' | 'chest' | 'head')` (to place props). Arm angles are measured in the upper-trunk frame and leg angles in the pelvis frame, so a hip hinge is a forward `pitch` with matching hip `flex`.

```bash
npx tsx scripts/media/build-poses.ts <id>      # checks every pose (schema, bones, elbows/knees, floor, names) and writes data/poses/<id>/
npx tsx scripts/media/preview3d.ts <id>        # .preview/3d/<id>.png: every figure from front, side, back, top and 3/4
npx tsx scripts/media/preview3d.ts <id> --frames=5 --big
npx tsx scripts/media/preview3d.ts <id> --hands-only  # just the hands close-ups (default camera and 3/4)
npx tsx scripts/media/coverage.ts [ids]         # what is still missing: variation animations, palms, photos
```

Figures marked `"note": "auto-converted | …"` were lifted automatically from the old 2D format (`scripts/media/convert2d.ts`); replace them with an fk3d module (the old 2D generators in `scripts/media/legacy2d/poses/` explain the intended positions). The converter skips folders that have a `poses3d` module.

Rules:

- Look at every figure from all five cameras and the hands close-ups before you call it done: feet on the floor, hands on the bar, palms facing the right way, joints bending the right way, no limb through the body or a bench, the fault obvious at phone size in the default view.
- A mistake pair uses the same props and position; only what the mistake is about changes. Both figures always share one camera (the wrong figure's default view first). The app circles the joint at risk (`focus`, or the default for `joint`: back → lumbar, neck → neck, shoulder/elbow/wrist/knee → both sides, or the near (right) side when the default view is `side`).
- Grip and stance variations: choose the default view in which the change is plain, e.g. grips where the palms and wrists show (not behind a plate), stance width from the front.
- Choose the default view that shows the fault best: side for spine angle, bar path and depth; front for knees caving in and leaning sideways; top for elbow flare on a bench or the arm path of a raise.
- Animation keyframes share props. The motion turns each bone (in 3D) around the joint that moves least; if a bone turns more than about 150°, add a `mid` keyframe.

## Photos

Photos are optional; the pose animation covers exercises without one. A photo shows correct form only: never use a photo of a person to illustrate a mistake.

- Only files whose license is stated for that specific file and that you have checked yourself on the source page. Prefer public domain and CC0; CC BY and CC BY-SA are fine with full attribution. Free photos under the **Unsplash License** (not Unsplash+) or the **Pexels License** are also accepted: credit the photographer anyway. Accepted values are in `PHOTO_LICENSES` (`src/schema/constants.ts`).
- Not allowed: unclear or missing licenses, other "free to use" site licenses (e.g. Pixabay), NC or ND licenses, images from `yuhonas/free-exercise-db` / `wrkout/exercises.json` (scraped from commercial sites), and anything hotlinked.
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

### Muscles on the 3D figure

The animation and variation figures paint every muscle on the mannequin in its role color. Each muscle's shape is a patch in `src/lib/pose/muscles.ts` (`MUSCLE_PATCHES`): the segment it sits on (upper arm, forearm, thigh, shank or torso), a range along it and an angle range around it (0° front, 90° the side's own lateral, 180° back, −90° medial). A new muscle in `data/muscles.json` needs a patch there, and a deep one also goes in `DEEP_MUSCLES`; `npm test` checks both. The shapes are deliberately simple: they show where a muscle is, not its anatomy.
