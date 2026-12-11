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
