# MuscleMap v2: independent review, round 1 (content)

**Date:** 2026-12-11

**What I reviewed**

- The 44 new exercises in `data/exercises/`: 157 variations, 93 mistakes and 23 source citations.
- The changes to the 40 v1 exercises (`git diff 6f55eb6 f53859f -- data/exercises/`): `family` on all 40, 25 new variation cards, 2 removed cards (deadlift trap bar, plank side plank), 2 changed alias lists, a changed plank advanced text, and the new `pose` references.
- The v2 variation rule (PLAN-v2.md "Decisions") across all 84 exercises, plus families and shared aliases.
- `docs/build/v2/pose-plan.json`: 83 entries.

Not in this round: pose figures, photos, anatomy.

**How**

- Rules: `docs/build/BUILD-PROMPT.md` sections 1, 3 and 6, `CONTRIBUTING.md`, `src/schema/` and PLAN-v2.md. I compared every new text with the kinds of mistakes in `REVIEW.md` (v1).
- `npm run validate:partial -- --only=exercises`: no errors and 20 warnings. Each warning is a variation that emphasizes a muscle missing from the base lists. All 20 are intended (they are listed in the content agent's notes), and I do not report them.
- Sources: I opened all 11 papers cited in the new or changed cards. I fetched each abstract through the NCBI E-utilities API and compared it with the exact text it supports. The papers are McAllister 2013, Pizzari 2014, Boren 2011, Marchetti 2011, Gullett 2009, Del Monte 2020, Saeterbakken 2013, Rodríguez-Ridao 2020, Trebs 2010, Swinton 2011 and Youdas 2010. I checked Maeo 2023, Ekstrom 2007 and McGill 1996 against the v1 review, because their text is the text already verified there.
- Roles, steps, cues and mistakes: judged against mainstream biomechanics, EMG literature and strength-coaching consensus.
- Pose plan: read entry by entry. I also cross-checked it by script against the exercise files (`.preview/v2-review/plancheck.mjs`): mistake ids, variation `pose` references and focus joints.

## Summary

**17 findings: 0 critical, 0 major, 7 minor, 10 nit.** One minor finding (V5) is marked `check`.

| Area | Critical | Major | Minor | Nit |
|---|---|---|---|---|
| 1. New exercises | 0 | 0 | 3 | 8 |
| 2. Changes to the v1 exercises | 0 | 0 | 1 (V5) | 0 |
| Shared by 1 and 2 (V4) | 0 | 0 | 1 | 0 |
| 3. Variation rule | 0 | 0 | 1 | 0 |
| 4. Pose plan | 0 | 0 | 1 | 2 |

No finding could lead someone to hurt themselves. Every cited paper exists, has correct citation details and supports the text attached to it. The numbers in the notes (Saeterbakken: about 10 %, 15 % and 24 %; McAllister: 50, 100 and 200 % grips; Boren: 24 people, 18 exercises) are all in the abstracts. The safety texts follow the v1 style: they describe what to do and avoid fear language.

The most important findings:

1. **V6 (minor), wrong ring position in the mistake figures.** For nine mistakes the pose plan puts the ring on the pelvis or the upper back, but the exercise JSON has no `focus`, so the app will circle the lower back. This matters most for the front squat "elbows dropping" mistake, where the fault is a rounded upper back.
2. **V4 (minor), figures that claim more than their text.** Several cards make the triceps, the quads or the front delts "Emphasized", while their text says these muscles "may do a little more" or that "the same muscles work". This is the same kind of mismatch as v1 R13.
3. **V5 (minor, check), lean-away lateral raise.** The card's effects (the arm starts across the body and the delt is loaded at the bottom) only happen if the torso tilts away from the working arm. "Leaning away, holding a post" usually describes the opposite tilt. The pose plan follows the text, so the figure needs a precise setup.
4. **V2 (minor), straight-arm pulldown.** The shrugging mistake gives a wrong reason: raised shoulders put the lats on a stretch, not in a "slack position".
5. **V7 (minor), variation rule.** Three cards still present another exercise as a variation (straight-bar deadlift, back squat, cable pushdown). The deadlift's trap-bar card was removed for the same reason.


> **Lead, round 1 fixes:** all 17 findings fixed as suggested. V4: the chest stays primary and the triceps/front delts/vasti are secondary; push-up knees and hands-raised copy the base roles. V5: the card now describes the common set-up (hold a post with the free hand, hang the body away from it, so the torso tilts toward the working arm) with the matching mechanics; the plan and figure follow it. V6: `focus` added to all nine mistakes (thorax for the front squat, pelvis for the rest). V7: comparison cards are allowed and documented in CONTRIBUTING ("One exercise or a variation?"); the deadlift's trap-bar card is back, labelled "Trap bar (its own exercise)". V12: alias dropped. V14: the advanced point is replaced. V15: renamed to "Dumbbell shoulder press" (id kept). V16/V17: plan wording fixed.

---

## 1. New exercises

### V1 · minor · check · fixed
- **Location:** `data/exercises/dumbbell-pullover.json`, `muscles.secondary` (`serratus-anterior`)
- **Problem:** The serratus anterior is listed as a muscle that clearly assists. On the working (pulling) phase the arms come down from overhead and the shoulder blade rotates downward. The serratus is an upward rotator, so it works at most eccentrically, holding the shoulder blade against the ribs. The idea that the pullover "trains the serratus" is old bodybuilding lore, not established, and the cited EMG study measured only the chest and the lats.
- **Fix:** Move `serratus-anterior` to `stabilizers` (it holds the shoulder blade against the ribcage), or drop it.

### V2 · minor · fixed
- **Location:** `data/exercises/straight-arm-pulldown.json`, `mistakes[1]` (`shoulders-shrugging`).`whyRisky`
- **Problem:** "…hangs the load on the shoulder joint instead of on the lats, which start the next rep from a slack position." When the stack pulls the shoulder girdle up with the arms overhead, the lats are lengthened, not slack. The real issue is that the rep then starts with the shoulder blades pulled up and forward, so the first part of the pull is a shoulder-blade movement (depression) rather than a lat-driven arm sweep, and the shoulder joint sits at the end of its range under the cable's pull.
- **Fix:** "Letting the stack pull your shoulders up toward your ears at the top leaves the shoulder at the end of its range under load, and each rep starts with a shrug instead of a pull from the lats."

### V3 · minor · fixed
- **Location:** `data/exercises/bird-dog.json`, `steps.advanced[3]`
- **Problem:** "Long, steady holds are the usual way to progress." This contradicts the exercise's own step 4 ("Hold for two or three seconds"). It also contradicts the mainstream approach associated with this exercise: McGill's bird dog uses short holds of about 8 to 10 seconds, repeated, and progresses with more repetitions or small extra challenges, not with long holds. The sentence before it, that the back muscles work at fairly low levels in EMG studies, is fine.
- **Fix:** "…which suits endurance and control rather than strength. Progress with more repetitions of short holds (up to about 10 seconds), or by drawing small squares with the hand and foot, rather than with long holds."

### V8 · nit · fixed
- **Location:** `data/exercises/dumbbell-step-up.json`, `steps.advanced[3]`
- **Problem:** "Lowering slowly with the working leg doubles the useful work per rep" is a number with no source.
- **Fix:** "Lowering slowly with the working leg adds useful work to every rep; dropping down wastes it."

### V9 · nit · fixed
- **Location:** `data/exercises/dumbbell-fly.json`, `mistakes[1]` (`elbows-locked`).`whyRisky`
- **Problem:** "a strain on the inside of the elbow". With the palms facing up at the bottom of the fly, a straight arm loads the front of the elbow (the elbow crease and the biceps tendon), not the inner (medial) side, which "inside" suggests.
- **Fix:** "…which puts a strain on the front of the elbow and the front of the shoulder…"

### V10 · nit · fixed
- **Location:** `data/exercises/barbell-shrug.json`, `variations[1]` (`wide-grip`).`explanation`; `data/exercises/dumbbell-shrug.json`, `steps.advanced[4]` and `variations[1]` (`arms-out`).`explanation`
- **Problem:** "tilts the shoulder blades upward". The movement meant is upward rotation (the cited Pizzari study is titled "…upward rotator muscles of the scapula"). In anatomy, "tilt" is a different scapular movement.
- **Fix:** "turns the shoulder blades slightly upward (upward rotation)".

### V11 · nit · fixed
- **Location:** `data/exercises/bird-dog.json`, `mistakes[0]` (`back-arching`).`whyRisky`
- **Problem:** "Raising the leg above hip height can only happen by arching the lower back." The hip itself can extend about 10 to 20 degrees past straight, so "only" is too strong. The cable kickback text gets this right ("straight or just behind you").
- **Fix:** "Raising the leg well above hip height mostly comes from arching the lower back…"

### V12 · nit · fixed
- **Location:** `data/exercises/kettlebell-swing.json`, `aliases` ("American kettlebell swing") against `steps.advanced[4]`
- **Problem:** The alias sends people searching for the American swing to a page that describes the chest-height swing and says most coaches stop there. This is the kind of alias v1 R23 removed, although the page does explain the difference here.
- **Fix:** Drop the alias, or keep it and make sure `steps.advanced[4]` stays (it explains the difference).

### V13 · nit · fixed
- **Location:** `data/exercises/kettlebell-swing.json`, `muscles.secondary` and `variations[1]` (`squat-swing`).`emphasis.primary`; `data/exercises/glute-bridge.json`, `variations[0]` (`feet-closer`).`emphasis.primary`
- **Problem:** These list `vastus-lateralis` and `vastus-medialis` without `vastus-intermedius`. Every other exercise treats the three vasti as one unit (all knee extensors). The figures will show the deep vastus as inactive.
- **Fix:** Add `vastus-intermedius` wherever the other two vasti are listed.

### V14 · nit · fixed
- **Location:** `data/exercises/nordic-hamstring-curl.json`, `steps.beginner[5]` and `steps.advanced[4]`
- **Problem:** The two steps repeat the same advice (start with few sets because of soreness). CONTRIBUTING: advanced points are "not a rewrite of the steps".
- **Fix:** Drop `steps.advanced[4]`, or replace it with a new point (for example, that the Nordic loads the hamstrings at long lengths while they lengthen).

### V15 · nit · fixed
- **Location:** `data/exercises/seated-dumbbell-shoulder-press.json`, `name` and `id`, against the new `variations` "Standing" card
- **Problem:** The exercise is called "Seated dumbbell shoulder press", but it now has a "Standing" posture card. Under the v2 rule, posture is a variation, so the name contradicts one of its own cards. The barbell press handles this better ("Standing (this exercise)" plus "Seated").
- **Fix:** Rename the exercise to "Dumbbell shoulder press" and add the alias "seated dumbbell shoulder press". The id can stay (CONTRIBUTING says ids are permanent). Or keep the name and relabel the card "Standing (other setup)".

### Checked, no problems
- **Roles** for all 44, against biomechanics and EMG literature:
  - Pressing: chest primary; front delts and triceps secondary; rotator cuff stabilizers.
  - Pulling: lats, mid traps and rhomboids primary in the rows; lats in the vertical pull.
  - Shrugs: upper traps. Upright row: side delts and upper traps.
  - Squat patterns: vasti and glute max. Hinges: glutes, hamstrings and erectors.
  - Curls: biceps, with brachialis and brachioradialis secondary. Triceps work in its exercises; wrist flexors in the wrist curl.
  - Adductors in the adduction machine; hamstrings in the Nordic curl.
  - Core: anti-extension (rectus abdominis and external oblique), lateral (obliques, QL, glute med) and rotation (both obliques).
  - Apart from V1 and V13, nothing to report.
- **Steps and cues** for all 44: safe set-ups (safety arms, spotters, the Gravitron dismount, dumping a failed front squat, catching yourself in the Nordic) and correct breathing and ranges. Knee wording follows the rule ("knees travel forward in line with your toes"). There is no fear language and no medical advice.
- **Mistakes** (93): every `whyRisky` gives a mechanism without predicting an injury, and every `fix` is mainstream. This includes the upright-row "pull to the chin" text (internal rotation plus elevation), the elbows-flared and too-deep press faults, the bench-dip depth limit and the good morning's soft knees. Apart from V2, V9 and V11, nothing to report.
- **Evidence levels:**
  - `moderate` is used only where a direct study exists. The exceptions are the unsourced "consistent with EMG studies" grip cards on the curls, the same pattern accepted in v1.
  - `strong` is used for undoubted mechanics (lever length, share of bodyweight, basic anatomy).
  - Cards that rest on reasoning are `limited` or `anecdotal`, and say so.
  - Indirect evidence is labelled honestly. For example, the barbell-shrug wide grip is `limited` because Pizzari tested arms at 30° out, not a wide grip. The kettlebell squat-swing note says the study did not measure the quads.
- **Sources** (23 citations, 11 papers): every one exists and supports its text. See How.
- **Aliases, equipment, difficulty, `detailRegion`, family:** all consistent with PLAN-v2. Every `detailRegion` shows a primary muscle (for example, `lower-back` for the bird dog's erector spinae).
- **v1 mistakes not repeated:** I saw no notes that credit a source with more than it measured (R5), no `moderate` level without a study (R9), and no fear or injury predictions (R22). The leg-press "hips curling" fix is reused in the hack squat; I accept it as reviewed in v1.

---

## 2. Changes to the 40 v1 exercises

### V5 · minor · check · fixed
- **Location:** `data/exercises/dumbbell-lateral-raise.json`, `variations[6]` (`leaning-away`): `label`, `explanation`; `docs/build/v2/pose-plan.json`, `dumbbell-lateral-raise.variations.leaning-away`
- **Problem:** The explanation is right for one setup only. The side delt has to work with the arm beside the body, and the arm starts slightly across the body, only if the torso tilts *away from the working arm*. That is the side-lying raise, standing. The usual "lean-away" set-up is different: you hold a post with the free hand and hang your body away from it, which tilts the torso *toward* the working arm. Then a hanging dumbbell starts slightly out to the side, and the effect is the opposite. The card's text ("leaning your body away from the working arm") and the plan ("left hand on the post, left arm straight, whole body leaning 15–20° to the left") agree with each other. But "Standing, leaning away (holding a post)" will make many readers, and possibly the pose agent, picture the other set-up. The plan also leaves out where the feet are. With a straight left arm and the body leaning toward the post, the feet must stand a step away from the post and the arm must push. The cable version (`cable-lateral-raise/leaning-away`) is fine: there, the cable pulls the hand across the body.
- **Fix:** Describe the set-up without ambiguity in the card and the plan. For example, label "Leaning toward a support (working arm on the high side)". In the plan: "feet about a step to the right of the post, left hand braced on the post at about chest height, torso tilted 15–20° to the left, right arm hanging slightly across the body at the start". Or, if the common hang-away version is meant, rewrite the explanation (the peak load moves higher in the arc; the bottom gets lighter) and flip the plan.

### Checked, no problems
- `family` on all 40 matches PLAN-v2.
- The removed deadlift trap-bar card and the "trap bar deadlift" and "hex bar deadlift" aliases are now on the new `trap-bar-deadlift` page. The removed plank side-plank card, alias and advanced text now live on the new `side-plank` page. `barbell-hip-thrust` no longer has the "glute bridge" alias (v1 R23 still holds).
- New cards:
  - The overhead-press and dumbbell-press seated/standing cards match Saeterbakken 2013 exactly: posterior delt about 25 % and 24 % lower seated; medial delt 15 % lower seated with dumbbells; standing dumbbell 1RM about 10 % lower; the barbell medial-delt and triceps differences are trends.
  - The barbell-curl grip-width cards are honestly `anecdotal`.
  - The hammer-curl arm-path, push-up decline, cable-crossover mid-height, seated-cable-row and one-arm-row support cards are also fine.
  - The hip-thrust stance cards and the lateral-raise standing and seated cards are fine.
- The new `pose` references point to plan entries. The cross-references to other exercises' keyframes are flagged as reuses in the plan.

---

## Shared by 1 and 2

### V4 · minor · fixed
- **Location:**
  - `data/exercises/dumbbell-bench-press.json`, `variations[1]` (`neutral-grip`).`emphasis.primary`
  - `data/exercises/machine-chest-press.json`, `variations[3]` (`vertical-handles`).`emphasis.primary`
  - `data/exercises/incline-dumbbell-press.json`, `variations[3]` (`neutral-grip`).`emphasis.primary`
  - `data/exercises/glute-bridge.json`, `variations[0]` (`feet-closer`).`emphasis.primary`
  - `data/exercises/push-up.json`, `variations[3]` (`knees`) and `variations[4]` (`hands-elevated`): `emphasis`
- **Problem:** The recolored figure shows these muscles as "Emphasized" (primary), while the text is much weaker:
  - The neutral-grip and vertical-handle cards are `anecdotal` and say the triceps (and front delts) "may do a little more", yet all three triceps heads are primary next to the chest.
  - The bridge card says the quads "help a little", yet two vasti are primary.
  - The push-up knee and incline cards say "the same muscles work". But they make the triceps primary and drop or demote the upper chest, unlike the push-up's base roles (chest primary, triceps and front delts secondary).
  
  Side by side, the figures suggest a clear shift that the text and the evidence do not claim. This is the same mismatch as v1 R13.
- **Fix:**
  - Neutral grip and vertical handles: keep the chest primary and put the triceps (and front delts) in `secondary`. The text already explains the possible small shift.
  - Glute bridge feet closer: keep `gluteus-maximus` primary and move the vasti (all three, see V13) to `secondary`.
  - Push-up knees and hands elevated: copy the base roles. Primary: both chest heads. Secondary: front delts and the three triceps heads.

---

## 3. Variation rule (PLAN-v2 "Decisions")

### V7 · minor · fixed
- **Location:** `data/exercises/trap-bar-deadlift.json`, `variations[1]` (`straight-bar`); `data/exercises/front-squat.json`, `variations[1]` (`bar-on-back`); `data/exercises/dumbbell-overhead-triceps-extension.json`, `variations[1]` (`arms-at-sides`)
- **Problem:** The v2 rule says different equipment means a separate exercise, and the plan names front vs back squat as separate exercises. These three cards present another exercise as a variation of this one: the straight-bar deadlift, the back squat, and the cable pushdown (another exercise and other equipment). The group labels ("compared with the straight-bar deadlift", "compared with the back squat", "compared with pushdowns") make the comparison honest. But the content agent removed the deadlift's trap-bar card for exactly this reason, so the rule is now applied in one direction only. With family links on every page, these cards also duplicate the "Same movement, other equipment or setup" links. The comparison content itself is sound and well sourced (Swinton, Gullett, Maeo). The v1 cards of this kind (overhead cable extension vs pushdown, standing vs seated calf raise, incline curl vs standing curl) are also outside the rule. They were reviewed in v1, so I only note them.
- **Fix (lead decision):** Either allow "comparison" cards explicitly in CONTRIBUTING and PLAN-v2, and restore the trap-bar card on the deadlift for symmetry. Or move each comparison into an advanced step plus the family link, and keep only true posture, grip, stance or setup cards. In both cases, keep the sources.

### Checked, no problems
- Every new exercise differs from its family siblings in equipment, or it is a classic lift logged under its own name (incline vs flat press, front vs back squat, hammer and concentration curl, Nordic vs machine leg curl). I found no near-duplicate pages that would confuse a user.
- Variations inside the new exercises are all posture, angle, height, grip, stance, range, handle or attachment, assistance, or one vs two arms. None is a different piece of equipment.
- Shared aliases ("shrug", "bicep curl", "triceps dip", "pec fly", "overhead triceps extension", "incline press", "rear delt fly") point to exercises of the same family. Search then lists both, which is useful (content agent's question 4). Only V12 is a problem.
- Families: 7 exercises share `hip-hinge`, including the 45° back extension and the kettlebell swing. That is broad for "Same movement, other equipment or setup", but it follows the plan. No finding.

---

## 4. Pose plan (`docs/build/v2/pose-plan.json`)

### V6 · minor · fixed
- **Location:** `focus` in the plan against the exercise JSON:
  - `front-squat.mistakes.elbows-dropping` (plan: `thorax`)
  - `pelvis` in the plan for: `trap-bar-deadlift.hips-shooting-up`, `hack-squat.hips-curling`, `inverted-row.sagging-hips`, `nordic-hamstring-curl.hips-piking`, `side-plank.hips-sagging`, `ab-wheel-rollout.hips-piking`, `bird-dog.hips-rotating`, `cable-glute-kickback.hip-rotating`
- **Problem:** The app draws the ring from the mistake's `focus` in the exercise JSON, or from the default for `joint` (back → `lumbar`), not from the plan. None of these nine mistakes has a `focus` in the JSON, so the app will circle the lower back where the plan expects the upper back or pelvis. For the front squat this shows the wrong thing: the fault is the upper back rounding as the elbows drop. For the pelvis cases, a ring on the lower back is acceptable for the sagging and curling faults, but not for the hip-rotation faults (bird dog, kickback) or the hips-rising-first fault.
- **Fix:** Add `"focus": ["thorax"]` to `front-squat` `mistakes[0]`. Add `"focus": ["pelvis"]` at least to the `bird-dog` `hips-rotating`, `cable-glute-kickback` `hip-rotating` and `trap-bar-deadlift` `hips-shooting-up` mistakes. For the rest, either add the focus or change the plan to `lumbar`, so that the plan and the app agree.

### V16 · nit · fixed
- **Location:** `inverted-row.start`
- **Problem:** "Bar about 100 cm above the floor … body about 30° above horizontal." With straight arms hanging from the bar (about 60 cm) and heels on the floor, a 100 cm bar gives a body angle of about 15 to 20°. 30° needs a bar at about 130 cm. The pose agent will have to break one of the two numbers.
- **Fix:** "Bar at about waist height (about 100 cm), body about 15–20° above horizontal", or keep 30° with "bar at about 130 cm (lower ribs)".

### V17 · nit · fixed
- **Location:** `glute-bridge.variations.feet-farther` ("knees bent only about 120–130° (less bent)"); `barbell-hip-thrust.variations.feet-farther` ("knees bent only about 110–120°")
- **Problem:** The rest of the plan gives knee bend as flexion ("knees bent about 90°", "knees bent about 30–40°"). Here the numbers are the inside joint angle, so "bent 120–130°" reads as more bent than the 90° default, the opposite of what is meant.
- **Fix:** "knee angle about 120–130° (bent only about 50–60°)", and the same for the hip thrust.

### Checked, no problems
- Coverage: the plan has an entry for every new exercise. Every mistake id has a wrong and a right description, every variation with a `pose` has an entry, and no entry is extra (checked by script).
- Start and end keyframes match the steps for all 44. Examples: the T-bar anchor is behind the lifter; the cable lateral raise uses the far hand with the cable across the front; the dead bug lowers the right arm and the left leg; the kettlebell backswing is high between the thighs.
- Wrong and right pairs show the fault named in the mistake, in a view that shows it: side view for spine angle, depth and torso swing; front view for knees caving, elbow flare and shrugging; top view for arm paths on benches.
- The variation descriptions say which keyframe changes and what differs. The cross-references reuse existing keyframes where that is the honest picture.
- The one-joint focus defaults that the plan only restates (shoulder, elbow, wrist, knee, neck and lumbar) agree with the defaults in `src/lib/pose/skeleton.ts`.

---

# Round 2: figures and photos

**Date:** 2026-12-12

**What I reviewed**

- The 3D pose figures of all 84 exercises in `data/poses/` (the animation keyframes, every wrong and right mistake pair, every variation figure, and the cover), each seen from all five cameras.
- The 11 photos added in commit 7ad7586, with their `media.photos` entries and their `CREDITS.md` rows.
- A quick pass over the built app.

**How**

- `npm run validate`: no errors. The 20 warnings are the intended ones from round 1.
- I rendered the figures with `npx tsx scripts/media/preview3d.ts --all` (sheets in `.preview/3d/`). For close-ups I used `--big` and a zoom helper (`.preview/v2-review/r2f1/zoom.ts`) that draws chosen pairs from any camera with the app's rings.
- The first pass over the 84 sheets was split across three helper agents, 28 exercises each. Their notes are in `.preview/v2-review/r2-figs-{1,2,3}.md` and quote joint coordinates from the pose files. I re-rendered and checked several of their major findings myself; all held up. These were the shoulder-press arch, dead bug, bench-dip depth, preacher-curl lockout, seated rear-delt fly and front-squat elbows. Each finding below gives what is visible and what the JSON text asks for.
- Photos:
  - **Source pages.** I read each source page: Wikimedia Commons through its API (author, license template, description), Flickr from the photo page (license link, owner's real name, the credit line the author asks for).
  - **Same image.** I placed each local WebP next to the source image (`.preview/v2-review/photos-{a,b,c}.png`).
  - **File checks.** I checked file size, width, phase and alt text.
- App:
  - I built it into `.preview/v2-review/dist` and drove it with Playwright (Edge) at 390×844 (screenshots: `.preview/v2-review/app-*.png`).
  - Steps: the exercise list with cover images, scrolling, opening an exercise, the view buttons, dragging the figure, and Back.

## Round 2 summary

> **Lead, round 2 fixes:** all 31 findings addressed. Figures V18–V43 were redrawn by two fix agents and checked from all five cameras. Two partial items: V30 (the wrist-curl ring still covers the small hand, so the pair also has "fully back" / "about 45°" labels; the ring stays on the wrist, the joint at risk) and V43 (barbell plates run off the frame in the front and back views of the close-grip figure, by design: the frame follows the body). The deadlift cover now uses the side view, which shows the whole bar. Photos and labels V44–V48: fixed.

**31 findings: 0 critical, 11 major, 9 minor, 11 nit.**

| Area | Critical | Major | Minor | Nit |
|---|---|---|---|---|
| 5. Pose figures | 0 | 11 | 9 | 6 |
| 6. Photos | 0 | 0 | 0 | 4 |
| 7. App | 0 | 0 | 0 | 1 |

No figure shows an unsafe technique as the right one, and no photo breaks a license. Most of the 84 exercises are drawn well: the animations, equipment and covers are correct for 49 of them with no finding at all. The majors fall into four patterns:

1. **Wrong figures that lean back through a fixed backrest or column (V18, 5 exercises).** The whole straight torso tips back about the hips, so the upper back and head pass through the pad. The lower-back arch the mistake is about is not drawn.
2. **Faults that are not visible.** Wrong and right look nearly the same in the default camera:
   - a see-through plate covers the bent wrist (V19, 3 presses);
   - the neck barely tilts (V23);
   - the pelvis and lower back do not round (V24);
   - the upper back does not round (V25);
   - the elbow angles differ by 6° (V26).
3. **Wrong figures that show something else:**
   - the dead bug's pelvis floats in the air (V20);
   - the "too deep" bench dip stops at the recommended depth (V21);
   - the kickback "arching to kick higher" leans back with the leg unchanged (V22);
   - the seated rear-delt fly kneels with its legs through the bench (V27).
4. **Default cameras that hide the fault (V28):** the woodchop's long arms point at the camera, the leg-press platform covers the knees, and the lateral-raise machine's pivots are hidden.

The photos are all correctly licensed, served locally and the same image as the source. Only credit-detail nits remain.

## 5. Pose figures

### V18 · major · fixed
- **Location:** wrong figures that lean through equipment. All of these are in the default side camera, and in the three-quarter camera too:
  - `machine-shoulder-press/arching-back-wrong`
  - `seated-dumbbell-shoulder-press/arching-back-wrong`
  - `leg-extension/hips-lifting-wrong`
  - `dumbbell-overhead-triceps-extension/arching-back-wrong`
  - `lat-pulldown/leaning-far-back-wrong`
- **Problem:** In each, the torso tips back as one straight block, 26° to 51° behind vertical, around a pelvis that stays roughly in place. The back pad or machine column does not move, so the upper back, neck and head pass 12 to 25 cm through it (for example, the shoulder-press head is at z = -41 with the pad at about z = -29; the lat-pulldown head is at z = -54 with the column at z = -50). The texts describe something else:
  - "pushing the chest up and the lower back away from the pad … arches the lower back" (shoulder presses, overhead extension);
  - "letting the hips rise off the seat" (leg extension).
  
  None of these figures draws a curved lower back. The overhead-extension figure also loses its dumbbell: the hands end up behind the head, so the dumbbell is drawn inside it. This is a physical impossibility in the camera the app opens with, and the fault itself is not shown.
- **Fix:**
  - Seated presses and overhead extension: keep the shoulder blades (and head) on the pad, slide the pelvis a few cm forward, and bend the lumbar segment forward so that a clear gap opens between the lower back and the pad, with the ribs pushed up.
  - Leg extension: lift the pelvis up and forward off the seat with the back still against the pad.
  - Lat pulldown: either move the column about 25 cm further back in every figure, or reduce the lean to about 35–40°. That is still clearly more than the 23° right figure.
  - A pose-check rule for body points behind a `pad` or `frame` would catch this pattern.

### V19 · major · fixed
- **Location:** the `wrists-bent-back` pairs of `barbell-bench-press`, `barbell-overhead-press` and `incline-barbell-bench-press` (side camera, default)
- **Problem:** The pose data is right: the wrong hand is tipped about 60–65° back and the right hand is straight. But in the exact side view the bar points at the camera, so the see-through end plate (about 45 cm across) is drawn centered over the hands, and the ring sits on top of it. Wrong and right look the same at app size. From the front, back and top the bend lies along the line of sight and cannot be seen either. The whole point of the pair ("the bar sits behind the forearms and levers the wrist backward") is invisible.
- **Fix:** Give both figures of each pair a camera that moves the plate off the wrist while keeping the wrist nearly in profile, for example `{ "yaw": 60, "pitch": 5 }`. Or shorten the bar (no plates) for these pairs only. Making the bend a little larger, with the knuckles pointing toward the head, also helps.

### V20 · major · fixed
- **Location:** `dead-bug/back-arching-wrong` (side, default)
- **Problem:** The whole pelvis is lifted about 13 cm off the floor (pelvis y = 24 against 11 in the right figure) with both legs in the air. The hips float with nothing under them, and the trunk slopes up toward them like a reverse bridge. The text and plan ask for "the pelvis tips forward and the lower back arches off the floor". The non-working right leg also leaves its 90/90 position.
- **Fix:** Keep the sacrum and the upper back on the floor (pelvis and thorax y about 11). Tilt the pelvis forward and raise only the lumbar point to about 16–18 cm, so that a gap shows under the lower back. Keep the right leg as in `start`.

### V21 · major · fixed
- **Location:** `bench-dip/too-deep-wrong` and `-right` (side, default)
- **Problem:**
  - The wrong figure's upper arm is about horizontal (about 5° above parallel). That is exactly the depth the fix recommends ("Lower until your upper arms are about parallel to the floor").
  - The right figure is above parallel (about 17° below).
  - "Too deep" reads only from the lower hips. The text says "until the upper arms point steeply upward behind you".
  
  A user comparing the pair learns the wrong limit.
- **Fix:** In the wrong figure, lower the shoulders relative to the hands so the elbow sits clearly above the shoulder (upper arm about 30–40° above horizontal, elbow bent well past 90°). In the right figure, put the upper arm about parallel.

### V22 · major · fixed
- **Location:** `cable-glute-kickback/overarching-wrong` (side, default)
- **Problem:** The working leg is the same as in the right figure (knee and ankle within 1–2 cm). The only change is the torso thrown back about 25° behind vertical while the hands still hold the frame. This reads as "leaning back", not as the title "Arching the lower back to kick higher" ("the leg can only go higher if the lower back arches").
- **Fix:** Keep the torso at the right figure's lean, raise the working leg clearly higher behind (thigh 30–40° above the right figure's), and bend the lumbar chain into visible extension.

### V23 · major · fixed
- **Location:** `assisted-pull-up/neck-craning-wrong` and `pull-up/neck-craning-wrong` (side, default)
- **Problem:** In both, the head tilts back only about 13°, against about 9° in the right figure. The visible difference is that the whole body hangs 9–10 cm lower. The figures read as "not pulling high enough", not as "reaching up with the chin … bends the neck sharply backward" (the assisted version's chin is not even over the handles).
- **Fix:** Keep the body at about the right figure's height. Push the head forward and tip it back about 35–45°, so the chin pokes over the bar or handles while the chest stays well below them.

### V24 · major · fixed
- **Location:** `hack-squat/hips-curling-wrong` and `leg-press/hips-curling-wrong` (side, default)
- **Problem:** The fault ("the hips roll forward off the back pad / up off the seat and round the lower back") is not drawn. In the hack squat the pelvis is only 2.4 cm further from the pad than in the right figure, and the lumbar and thorax points are the same distance from it. In the leg press the pelvis rises 1.4 cm and the lumbar and thorax points are identical. The only difference in both is a deeper knee bend.
- **Fix:** In the wrong figures, tilt the pelvis backward and move it 5–10 cm off the seat or pad, curving the lumbar segment away from the backrest, with the thorax and shoulders still on the pad. Keep the right figures as they are.

### V25 · major · fixed
- **Location:** `front-squat/elbows-dropping-wrong` (side, default); the same camera for `start`, `end` and the right figure
- **Problem:** The text says the bar "rolls forward on the shoulders and pulls the upper back into a rounded position". In the figure:
  - The thorax moves back only about 5 cm compared with the right figure.
  - The trunk angle (7°) is the same as in the right figure.
  - The bar does not move forward.
  - The dropped elbows show only dimly through the see-through plate, which is drawn over the head, shoulders and upper chest in every exact side view, the very place the fault and the ring are.
  
  From the front the dropped elbows are clear, but the rounding is still not.
- **Fix:**
  - Pose: bend the upper spine clearly forward (about 25–30°), tip the trunk to about 20–25°, and move the bar 4–5 cm forward of the shoulders.
  - Camera: use a slightly turned side camera (about yaw 65–70) for this pair and for the side views of `start` and `end`, so the plate no longer covers the rack position.

### V26 · major · fixed
- **Location:** `preacher-curl/dropping-to-lockout-wrong` and `-right` (side, default)
- **Problem:** The two figures are practically identical: elbow 171° in the wrong figure, 165° in the right one (which is the start pose). Nothing else differs. "Letting the weight drop into a locked elbow" against "stop when your arm is almost straight" cannot be seen.
- **Fix:** Put the wrong elbow fully straight (a few degrees of overextension is allowed in wrong figures) and the right elbow clearly soft (about 145–150°). A short "locked" or "soft" label, as in the leg press, would help.

### V27 · major · fixed
- **Location:** `dumbbell-rear-delt-fly/var-seated-bent-over` (three-quarter, default, and side)
- **Problem:** The knees are 13 cm above the floor with the shins lying flat on it, and the thighs run down from the seat through the bench pad. The figure reads as kneeling on the floor with its legs through the bench, not as "sitting on the end of a bench and leaning your chest toward your thighs".
- **Fix:** Use the seated legs of `dumbbell-shrug/var-seated` (knees at about seat height, shins about vertical, feet flat), then fold the chest down toward the thighs without passing through them.

### V28 · major · fixed
- **Location:**
  - `cable-woodchop/pulling-with-arms` pair (front, default)
  - `leg-press/knees-caving` pair (front, default)
  - `machine-lateral-raise/pivot-misaligned` pair (front, default)
- **Problem:** The default camera hides the fault:
  - **Woodchop:** the right figure's long arms point at the camera and look short, so it looks like the bent-arm wrong figure. The difference shows only from the top and three-quarter cameras.
  - **Leg press:** the opaque platform covers the knees and shins, so only the rings and toe tips show.
  - **Lateral raise:** the machine's pivots are hidden behind the shoulders, so the wrong figure shows only hiked shoulders and is nearly a copy of `shrugging-wrong`. The misalignment ("the machine's arms swing around a different point than your shoulders") reads only from the side.
- **Fix:**
  - Woodchop: set the pair's camera to three-quarter or top.
  - Leg press: use the top camera, or draw the platform see-through in this view.
  - Lateral raise: use the side camera for the pivot pair (pivot clearly above the shoulder in the wrong figure, level with it in the right one), and keep the shoulders level in the wrong figure so it does not duplicate the shrug.

### V29 · minor · fixed
- **Location:** the `knees-caving-wrong` figures of `front-squat`, `hack-squat`, `goblet-squat` and `glute-bridge` (front, default)
- **Problem:** The knees go to or near the midline (front squat x = ±3, hack squat ±2, goblet squat ±7, glute bridge ±5 cm). Given the limb thickness they overlap and pass through each other, and the two red rings merge into one blob. The fault still reads, but the overlap is impossible and untidy.
- **Fix:** Put the knee centers at about x = ±9–10, still well inside the feet, so they nearly touch without overlapping.

### V30 · minor · fixed
- **Location:**
  - `barbell-curl/wrists-bent-back` pair (all cameras)
  - `preacher-curl/wrists-bent-back` pair (side, default)
  - `concentration-curl/wrist-curling` pair (side, default)
  - `barbell-wrist-curl/too-heavy-bounce` pair (side, default)
- **Problem:**
  - In each pair the hand angle is right in the data, but at app size it hides under the ring fill, behind a plate, or is a small stub. So wrong and right are hard to tell apart.
  - The barbell-curl pair also uses a bare bar without plates, unlike every other barbell-curl figure.
  - The concentration-curl bend is partly sideways, which the side camera foreshortens. The plan asked for a close view.
- **Fix:**
  - Use a camera that shows the hand in profile and clear of the plate (for example yaw 60, or the three-quarter camera for the preacher curl).
  - Use a closer framing for the wrist curl and the concentration curl.
  - Use the normal loaded bar in the barbell-curl pair.
  - Optionally, put the ring on the forearm so the hand stays visible.

### V31 · minor · fixed
- **Location:**
  - `cable-crunch/var-twisting` (three-quarter, default)
  - `leg-extension/var-toes-in` and `var-toes-out` (front, default)
  - `leg-press/var-wide-stance` (front, default)
  - `push-up/var-narrow-hands` (front, default)
- **Problem:** The change the card describes is hard or impossible to see in the default camera:
  - The crunch's rotation reads only from the top and front.
  - The leg-extension feet are end-on blobs with a slight tilt, so in and out look alike.
  - The leg-press platform hides the wide feet.
  - The push-up's hands under the chest are hidden behind the head, and from the top they are under the torso.
- **Fix:**
  - Cable crunch: front camera, or more trunk rotation.
  - Leg extension: top camera, and about a 30° turn.
  - Leg press: top camera.
  - Push-up: a low camera (about yaw 35, pitch 5) that sees the hands between the arms, or a short "hands under chest" label.

### V32 · minor · fixed
- **Location:** covers of `cable-lateral-raise` (end, three-quarter), `dumbbell-overhead-triceps-extension` (end, three-quarter) and `conventional-deadlift` (start, three-quarter)
- **Problem:**
  - Cable lateral raise: the raised arm points at the viewer and looks like it hangs down, so the exercise is not recognizable.
  - Overhead extension: the dumbbell and forearms are hidden behind the head.
  - Deadlift: the framing fits the body, not the bar, so the far plate is cut off at the edge. The same body-only framing drops the plates in the deadlift's front and back views.
- **Fix:**
  - Cable lateral raise: `media.cover` `{ "pose": "cable-lateral-raise/end", "view": "front" }`.
  - Overhead extension: `{ "pose": "dumbbell-overhead-triceps-extension/end", "view": "side" }`.
  - Deadlift: include the barbell in the framing bounds.

### V33 · minor · fixed
- **Location:** `leg-press/locking-knees-wrong` and `-right` (side, default)
- **Problem:** The wrong knee is 174° and the right knee 168°, so only the "locked" and "soft" labels tell them apart. The text says "a knee pushed slightly backward is held at the end of its range" against "straight but soft".
- **Fix:** Wrong at about 180–185° (slight overextension is allowed in wrong figures), right at about 160°.

### V34 · minor · fixed
- **Location:** `hip-adduction-machine/slumped-wrong` and `hip-abduction-machine/slumped-wrong` (side, default; the two figures are identical)
- **Problem:** The pelvis slides 8 cm forward and the spine curves only slightly. The torso stays vertical about 12 cm in front of the back pad, with the head poked forward. It reads as "sitting forward away from the pad" rather than "sliding the hips forward and rounding the lower back".
- **Fix:** Slide the pelvis 12–15 cm forward with a clear backward tilt. Let the upper back rest against the pad (trunk 15–20° behind vertical) with the lower back visibly rounded, so the gap between the lower back and the pad shows the slump.

### V35 · minor · fixed
- **Location:** `dumbbell-rear-delt-fly/start` and `end`, and the right figures that reuse them (front and back cameras; front is the default)
- **Problem:** The knees bend about 48° but bow outward (knee x = -27 with hip and ankle near -10) and sit behind the ankles. From the front and back the legs form a diamond. Step 2 says "Bend your knees slightly".
- **Fix:** Bend the knees about 15–20° forward over the toes (knee slightly in front of the ankle, x about ±12).

### V36 · minor · fixed
- **Location:** `plank/sagging-hips-wrong` (side, default); `push-up/var-feet-elevated` (side, default)
- **Problem:**
  - Plank: the pelvis sinks to the floor (y = 10 cm, knees at 16 cm), so it reads as lying down or a cobra rather than a plank with sagging hips.
  - Push-up: at the bottom of the decline push-up the head rests on the floor line, in front of the hands.
- **Fix:**
  - Plank: lift the pelvis to about 18–22 cm, clearly below the head-to-heel line but off the floor.
  - Push-up: stop the bottom a few cm higher, as in `push-up/end`, where the head is at 18 cm.

### V37 · minor · fixed
- **Location:** every `leg-press` figure (side camera)
- **Problem:** The sled and platform sit well away from the diagonal rail drawn below them, so the platform reads as floating.
- **Fix:** Put the rail under the sled, or add a carriage frame from the platform to the rail.

### V38 · nit · fixed
- **Location:** `push-up/elbows-flared-right` (top, default), angle mark
- **Problem:** The mark says "35°", while the fix says "Keep your elbows about 45 degrees from your body".
- **Fix:** Draw the right figure at about 45° and label it "45°".

### V39 · nit · fixed
- **Location:** every `dumbbell-triceps-kickback` figure (side, default)
- **Problem:** The supporting left knee is at y = 41.7, below the pad top (44), so it sinks into the bench. The shin rises toward the ankle instead of lying on the pad.
- **Fix:** Knee at about y = 49 and the shin along the pad.

### V40 · nit · check · fixed
- **Location:** `goblet-squat` figures, side camera (default for most)
- **Problem:** The vertical dumbbell is drawn a few cm in front of the knuckles (center z = 20, hands z ≈ 17–19), so it seems to float rather than be cupped against the chest. It reads fine from the front and three-quarter cameras.
- **Fix:** Move the dumbbell 3–4 cm back so its top head sits in the palms against the breastbone.

### V41 · nit · fixed
- **Location:** `hip-abduction-machine/rocking-wrong` and `slumped-wrong` (side and three-quarter)
- **Problem:** The footrests move with the feet: 12 cm forward and 4 cm up in `rocking-wrong`, and down to the floor in `slumped-wrong`. Footrests are fixed parts of the machine.
- **Fix:** Keep the footrests where they are in `start`.

### V42 · nit · fixed
- **Location:** `crunch/sitting-all-the-way-up-wrong` (side, default)
- **Problem:** The title is "…with the feet held" and the text says "Hooking the feet", but the feet simply rest on the floor as in the right figure. The main fault (sitting all the way up) is clear.
- **Fix:** Add a foot anchor (a `roller` or `bar` prop over the insteps) to the wrong figure, or accept it as it is.

### V43 · nit · fixed
- **Location:** `ab-wheel-rollout/back-sagging-wrong` (side); `barbell-bench-press/var-close-grip` (front and back); the `barbell-wrist-curl` cover
- **Problem:**
  - Ab wheel: the sag is right in the data, but the trunk is drawn almost straight, so it reads mostly as "shoulders higher".
  - Bench press close grip: the front and back views crop the plates off.
  - Wrist curl cover: the only moving part (the hand) is tiny in a full seated figure.
- **Fix:**
  - Ab wheel: a little more lumbar extension.
  - Close grip: include the bar in the framing.
  - Wrist curl: a closer framing or a three-quarter cover.

### Checked, no problems
- Animations, equipment and covers of the 49 exercises without a finding:
  - **Chest:** dumbbell bench press, incline dumbbell press, machine chest press, cable crossover, pec deck, dumbbell fly.
  - **Shoulders:** face pull, dumbbell front and lateral raise, reverse pec deck, barbell upright row.
  - **Back:** barbell and dumbbell shrug, bent-over, chest-supported, one-arm, T-bar, machine and seated cable rows, inverted row, straight-arm pulldown, dumbbell pullover, back extension.
  - **Arms:** dumbbell, hammer, cable and incline curls; pushdown, overhead cable and lying triceps extensions; parallel-bar dip.
  - **Legs:** back squat, Bulgarian split squat, walking lunge, step-up, Romanian deadlift, good morning, trap-bar deadlift, hip thrust, cable pull-through, kettlebell swing, leg curl, Nordic curl, both calf raises.
  - **Core:** hanging leg raise, Pallof press, side plank, bird dog.
- `dumbbell-lateral-raise/var-leaning-away` now matches the card. The left hand holds the post at hip height, the body hangs away from it and tilts about 15° toward the working arm, and the arm is level with the floor at about 105° to the torso. Round 1's V5 is fixed in the figure too.
- Rings: every mistake ring sits on its `focus` or `joint` default, including the round-1 V6 additions (thorax for the front squat, pelvis for the hip faults).
- Mistake pairs share their props and framing, apart from V30 (bare bar) and V41 (footrests).
- No checker errors are printed on any sheet.

## 6. Photos (commit 7ad7586)

### V44 · nit · fixed
- **Location:** `data/exercises/one-arm-dumbbell-row.json`, `media.photos[0].credit`; the `CREDITS.md` row for `one-arm-dumbbell-row/end.webp`
- **Problem:** The Flickr page asks: "Please credit: Eric Astrauskas, Spec. Hon. B.A. (Kinesiology), Personal Trainer in Toronto, www.PTinTO.com". The credit leaves out "Spec. Hon. B.A. (Kinesiology)". CC BY 2.0 needs the author's name, which is given, so this is not a license breach. The other Astrauskas credits copy each page's requested wording exactly.
- **Fix:** Use the requested credit line in both places.

### V45 · nit · check · fixed
- **Location:** `data/exercises/dumbbell-curl.json`, `media.photos[0].credit` ("U.S. Marine Corps photo by Cpl. Courtney C. White"); the `CREDITS.md` row
- **Problem:** The Commons page gives the author as "Cpl. Courtney C. White" and uses the generic `PD-USGov-Military` tag. Its ID template says the image "was released by the United States Air Force" (ID 110816-F-2786W-001). The file name and the subject's shirt point to the Marine Corps, so the credit is probably right, but the source does not state "U.S. Marine Corps photo". The public-domain status is not in doubt.
- **Fix:** Either credit it as on the source ("Photo by Cpl. Courtney C. White, U.S. military"), or keep it and note the reason in `CREDITS.md`.

### V46 · nit · fixed
- **Location:** `data/exercises/dumbbell-triceps-kickback.json`, `media.photos[0]` (source title "Dumbbell Kickback Palm Down")
- **Problem:** The photo shows a palm-down kickback, while step 2 says "palm facing in" and the exercise has no palm-down variation. The form is otherwise good (knee and hand on the bench, back flat, arm in line with the body). A beginner may copy the grip.
- **Fix:** Mention the grip in the alt text or caption ("palm turned down, a common alternative"), or add a short grip note to the steps.

### V47 · nit · fixed
- **Location:** `data/photos/dumbbell-lateral-raise/end.webp`
- **Problem:** The crop keeps part of the source's black letterbox band at the bottom of the image.
- **Fix:** Crop the band off (a few px higher). Update `changes` if needed.

### Checked, no problems
- **License:** all 11 photos have a license that allows reuse, checked on the source page:
  - Public domain (U.S. military works, `PD-USGov-Military-Marines`, `-Air Force`, `-Army` and `PD-USGov-Military` templates on Commons): bench press, dumbbell curl, incline dumbbell press, trap-bar deadlift.
  - CC BY 2.0 on Flickr: cable curl, chest-supported row, deadlift, lateral raise, kickback, one-arm row (Eric Astrauskas) and side plank (Tyler Read).
- **Author:** every author matches the source.
- **Attribution:** title, author, source link, license with link and changes are complete in both `media.photos` and `CREDITS.md`. `creditUrl` is set where the author asks for a link (PTinTO.com, and ptpioneer.com, which says "Must attribute with link to").
- **Same image:** every local file is the source image, with only cropping, resizing and conversion, as stated.
- **Files:** WebP, served locally (no hotlinking), at most 1200 px wide, at most 221 KB. No images from free-exercise-db or wrkout.
- **Form and phase:** form is good in all 11. Phase and alt text match the image: bench press with a spotter, a single-arm cable curl, a standing chest-supported row on an incline bench, a deadlift lockout, a dumbbell curl, a lateral raise, a kickback, an incline press, a one-arm row, a forearm side plank and a hex-bar deadlift.

## 7. App (quick look)

### V48 · nit · fixed
- **Location:** `src/i18n/en.ts`, `equipment.other` = "Other (trap bar, ab wheel)", shown by `src/components/ui.tsx` (exercise cards) and `src/pages/ExercisePage.tsx` (equipment line and family links)
- **Problem:** The filter label is reused as the equipment name, so the ab-wheel card reads "Core · Other (trap bar, ab wheel) · Intermediate" and the trap-bar page says the same.
- **Fix:** Use a short label for cards and pages ("Other", or a per-exercise name such as "Ab wheel" and "Trap bar"), and keep the long text only in the filter.

### Checked, no problems
- The build succeeds and there are no console errors.
- The exercise list shows a cover figure on every card.
- The view buttons (Front, Side, Top, 3/4, Reset) switch the camera; dragging turns the figure; Pause works.
- Back from an exercise returns to the list at the same scroll position (2500 px before and after) with the same query.
