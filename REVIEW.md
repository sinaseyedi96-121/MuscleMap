# MuscleMap v1: independent review (Phase 3)

**Date:** 2026-12-11

**What I reviewed**

- `data/muscles.json`: 56 muscles.
- `data/anatomy/`: 13 SVGs (2 body maps, 11 detail figures), each in surface and deep view.
- `data/exercises/`: 40 exercises with 109 variations, 86 mistakes and 45 source citations (21 different papers).
- `data/poses/`: 258 poses (5 animation frames per exercise and 86 wrong/right pairs).
- `src/i18n/en.ts`: quick pass.
- `LICENSE`, `LICENSE-CONTENT`, `CREDITS.md`, the README licenses section, the About text and the 10 photos in `data/photos/`.

Findings R1 to R23 describe `data/muscles.json` and `data/exercises/` as they were before the lead started fixing them.

**How**

- Rules: `docs/build/BUILD-PROMPT.md` sections 1, 3 and 6, `CONTRIBUTING.md` and `src/schema/`.
- `npm run validate`: passes (0 errors; 5 warnings that a variation emphasizes a muscle missing from the exercise's lists: barbell and hammer curl wrist extensors, side plank QL and gluteus medius, single-leg RDL gluteus medius. These are legitimate and not reported).
- Anatomy: rendered with `npm run figures:preview -- --only=anatomy`, and with my own labelled renderer (`.preview/review/render-anatomy.mjs`, labels "common name / id") because the built-in labels only appear on the first image (R3). SVG structure checked with `.preview/review/svg-structure.mjs`.
- Sources: every one of the 21 papers opened on PubMed or doi.org (abstracts through the NCBI E-utilities API, full text where open access) and compared with the exact text it is attached to.
- Roles, instructions and mistakes: judged against mainstream biomechanics and EMG literature and strength-coaching consensus.
- Poses: rendered with `npm run figures:preview -- --only=poses` and checked one exercise at a time.
- Photos: source pages read through the Wikimedia Commons API (author, license, license reviews, embedded metadata); each local file compared with the original.

## Summary

**Re-check round (2026-12-11):** 24 of the 25 findings are fixed. One was partly fixed (R11: the two calf-raise toe-direction notes); the lead completed it afterwards, so all 25 are now fixed. The fixes introduced no new problems. `npm run validate` passes with 6 warnings; the new one (adductor longus in the wide-stance card but not in the squat's base lists) is intended. I checked the owner's choices: R6, R9 (three cards now `limited`, three `strong` as undoubted anatomy and mechanics), R14 (plank and Pallof press roles) and R24 (the "“Title” by Author" credit on the exercise and About pages). All four are sound.

**First round:** 25 findings: **0 critical, 1 major, 13 minor, 11 nit**. Three of them (R6, R12, R14) are marked `check`, because I could not confirm them from the abstracts alone.

| Area | Critical | Major | Minor | Nit |
|---|---|---|---|---|
| 1. Muscles | 0 | 0 | 0 | 2 |
| 2. Anatomy drawings | 0 | 0 | 1 | 0 |
| 3. Exercises | 0 | 1 | 11 | 8 |
| 4. Pose figures | 0 | 0 | 0 | 0 |
| 5. UI text | 0 | 0 | 0 | 0 |
| 6. Licenses and credits | 0 | 0 | 1 | 1 |

No finding could lead to injury. The safety texts, fixes and pose figures are sound, every cited paper exists with correct citation details, and the photos are properly licensed. The most important findings:

1. **R4 (major), deadlift styles.** The cards show the conventional style working the glutes, hamstrings and lower back more than sumo, but the two cited studies found no difference in those muscles (only more quad activity in sumo). The cards' own notes say "similar".
2. **R13, R6 (minor), variation figures that contradict their sources.** The push-up cards highlight the chest for wide hands, but not for narrow hands, the opposite of the cited study. The wide-stance squat card emphasizes the adductor magnus, the one adductor the cited study found unchanged.
3. **R24 (minor), photo credits in the app have no title.** CC BY 2.0 asks for the title where one is given; `CREDITS.md` has the titles, the app does not.
4. **R9 (minor), evidence levels.** Six cards (hanging leg raise, lateral raise height) are rated `moderate` although their notes say there are no direct studies, which the contract requires for that level.
5. **R14 (minor, check), plank roles.** The transversus abdominis is listed as a prime mover and the external oblique only as secondary. Mechanics point the other way, and the cited EMG study did not measure the transversus abdominis.

---

## 1. Muscles

### R1 · nit · fixed
- **Location:** `data/muscles.json`, `tibialis-anterior.function`
- **Problem:** "It lifts the toes and the front of the foot". The tibialis anterior lifts the front of the foot by bending the ankle (dorsiflexion); lifting the toes themselves is the job of the toe extensors.
- **Fix:** "It lifts the front of the foot by bending the ankle and controls the foot as it lands."

### R2 · nit · fixed
- **Location:** `data/muscles.json`, `triceps-lateral-head.function`
- **Problem:** "The outer head of the triceps that forms the horseshoe shape on the back of the arm." The horseshoe is formed by the lateral and long heads together; the lateral head is its outer side.
- **Fix:** "The outer head of the triceps; with the long head it forms the horseshoe shape on the back of the arm. It straightens the elbow."

### Checked, no problems
- The 56 IDs match the list in BUILD-PROMPT section 3 one to one.
- Names: every entry has a common name and an English anatomical name; no Latin forms ("Deltoid, anterior part", "Trapezius, descending part").
- Splits: deltoid (3 parts), pectoralis major (2 heads), biceps (2), triceps (3), trapezius (3), quadriceps (4), hamstrings (4), gastrocnemius (2), adductors (magnus, longus, brevis, plus gracilis and pectineus).
- `layer`: the 15 deep muscles are exactly the ones section 3 marks deep (plus adductor brevis, correctly deep), with infraspinatus and teres minor superficial as the owner approved. `view` correct for all 56.
- `function` and `advancedNote` for all 56 (apart from R1 and R2).
- Shared common names ("Adductors" ×3, "Inner hamstring" ×2) are merged in lists by `joinNames` in `src/components/ui.tsx`, so they do not repeat on screen.

---

## 2. Anatomy drawings

### R3 · minor · fixed
- **Location:** `scripts/preview-figures.ts` (anatomy label script); the check CONTRIBUTING.md asks for ("every muscle gets its own color and label in `.preview/anatomy/…`").
- **Problem:** Only the first image rendered (`body-back-surface.png`) gets muscle labels. Every later image in `.preview/anatomy/` (for example `body-front-surface.png` and all detail figures) has none. The injected label script declares `const names` at the top level and the page is reused, so from the second render on it throws "Identifier 'names' has already been declared" and draws nothing. Not user-facing, but the documented check for the drawings cannot show which shape is which muscle.
- **Fix:** Wrap the injected script in an IIFE (`(() => { … })();`) or open a new page per render.

### Checked, no problems
- Structure of all 13 SVGs: layer groups in the right order, one `data-muscle` group per muscle, `id` only in the body maps, `data-anchor` on every detail group, erector spinae parts with `data-part` and `data-part-anchor` in `detail-lower-back.svg`, every muscle on the layer its `layer` field says.
- Coverage: `body-front.svg` has all 35 front/both muscles, `body-back.svg` all 34 back/both muscles; every detail figure holds at least the CONTRIBUTING minimum list for its region.
- Visual check of all 13 figures in surface and deep view, for position, shape and layer: the three deltoid parts, both pectoral heads, pectoralis minor, serratus anterior (digitations), biceps (long head outer, short head inner), brachialis, the triceps heads, brachioradialis and the forearm groups, the trapezius parts, rhomboids, lats, teres major and minor, infraspinatus, supraspinatus, subscapularis (drawn as the projection of the shoulder blade's front surface, which is plausible), rectus abdominis, external oblique (fiber direction), internal oblique and transversus abdominis (shown on opposite sides of the core detail, a design choice), the erector spinae columns (iliocostalis outer, longissimus middle, spinalis inner, correctly labelled), multifidus, quadratus lumborum, the three glutes, TFL, iliopsoas, the adductor group, gracilis, pectineus, sartorius, the four quadriceps, the four hamstrings, both gastrocnemius heads (medial head reaching lower), soleus and tibialis anterior.
- The four owner-approved decisions are drawn as described. No question for the owner.

---

## 3. Exercises

### R4 · major · fixed
- **Location:** `data/exercises/conventional-deadlift.json`, `variations[0]` (`conventional`: `emphasis`, `explanation`) and `variations[1]` (`sumo`: `emphasis`, `evidenceNote`).
- **Problem:** The Style cards show the glutes, hamstrings and spinal erectors as "Emphasized" for the conventional style but only as "Also working" for sumo, and the conventional explanation says the forward lean makes "the hips, hamstrings and lower back do a large share of the work". Side by side this tells people that the conventional style works the posterior chain more. The two cited studies do not show that. The EMG study (Escamilla 2002) found more vastus medialis, vastus lateralis and tibialis anterior activity in sumo and more medial gastrocnemius activity in conventional, but no style difference for the hamstrings, gluteus maximus or back muscles. The kinetics study (Escamilla 2000) found no significant difference in hip moments. The cards' own notes say "similar hip demands" and "similar back-muscle activity", so the figures and the explanation contradict the evidence they cite, at level `moderate`. Also, the sumo note's "A more upright torso shortens the lever on the lower back" is reasonable mechanics, but neither paper reports lower-back moments.
- **Fix:** Let the Style cards differ only where the studies found a difference. In `sumo`, keep the quads primary and also make gluteus maximus, the hamstrings and erector spinae primary, as in `conventional` (the quads then stand out as the sumo difference). In `conventional`, either drop "so the hips, hamstrings and lower back do a large share of the work" or say that the extra lower-back load is reasoning from the torso angle, and that the EMG study found similar hamstring, glute and back-muscle activity. Mark the lower-back lever sentence in the sumo note as reasoning ("in theory"). The trap-bar card is fine: Swinton 2011 supports lower hip and lower-back moments and a higher knee moment.

### R5 · minor · fixed
- **Location:** `data/exercises/barbell-bench-press.json`, `variations[1]` (`medium-grip`).`evidenceNote`
- **Problem:** "Most bench press studies use a grip close to this width, and they consistently show the chest as the main mover with the front delts and triceps assisting." The only source, Lehman 2005, measured both pectoral heads, the biceps and the lateral triceps in isometric holds at narrow, mid and wide grips. It did not measure the front delts, and one paper cannot carry "most studies … consistently". The claim is mainstream; the note just credits the source with more than it shows.
- **Fix:** Say what the source found, for example: "One EMG study of isometric holds at narrow, medium and wide grips found the triceps more active and the mid chest slightly less active as the grip narrowed; the front delts were not measured." Base the front-delt part on anatomy, or add a source that measured the deltoid.

### R6 · minor · check · fixed
- **Location:** `data/exercises/barbell-back-squat.json`, `variations[3]` (`wide-stance`): `emphasis.primary`, `evidenceNote`
- **Problem:** The card emphasizes `adductor-magnus`. Of the two cited studies, only Paoli 2009 measured the adductor magnus, and it found no stance-width effect on it. McCaw 1999 found a stance effect on the adductor longus (stance × phase interaction). The note also says both studies "agree … that glute activity rises with a wide stance". Paoli found more gluteus maximus activity at the widest stance, but the McCaw abstract reports only a load × stance interaction for the gluteus maximus, without a direction. Check the full text before saying "agree".
- **Fix:** Emphasize `adductor-longus` (the muscle where a stance effect was found) and move `adductor-magnus` to secondary. Reword the note: "One study found more glute activity at the widest stance and no change in the adductor magnus; the other found that stance width changed adductor longus and glute activity."

### R7 · minor · fixed
- **Location:** `data/exercises/leg-extension.json`, `variations[0]` (`seat-upright`).`explanation`, against `steps.advanced[1]`
- **Problem:** The card says that with the seat upright "the rectus femoris is slack at the hip and the three vasti do most of the work". The advanced text says the leg extension "works the rectus femoris hard", and most machines have an upright seat. With the hip bent the rectus femoris works at a shorter length, but it is not slack: it is strongly active in an ordinary seated leg extension.
- **Fix:** "With the seat upright the hip is bent, so the rectus femoris works at a shorter length and the vasti take a larger share."

### R8 · minor · fixed
- **Location:** `data/exercises/dumbbell-lateral-raise.json`, `steps.advanced[3]` and `variations[3]` (`above-shoulder-height`).`explanation`
- **Problem:** "Above shoulder height the shoulder blade must rotate upward, so the upper traps and serratus anterior join in" and "Raising the arms higher brings in the upper traps and serratus". The shoulder blade rotates upward throughout arm elevation (about one degree for every two at the shoulder joint, the scapulohumeral rhythm), so these muscles work below shoulder height too; the exercise itself lists them as secondary. "Join in" suggests they start only above shoulder height.
- **Fix:** "Above shoulder height the shoulder blade has to rotate further upward, so the upper traps and serratus anterior work harder."

### R9 · minor · fixed
- **Location:** `data/exercises/hanging-leg-raise.json`, `variations[0]` to `variations[3]` (all `evidence: moderate`); `data/exercises/dumbbell-lateral-raise.json`, `variations[2]` (`to-shoulder-height`) and `variations[3]` (`above-shoulder-height`), both `moderate`.
- **Problem:** CONTRIBUTING defines `moderate` as "some direct studies (EMG, muscle-growth or MRI) point the same way". Each of these six notes says the claim rests on lever mechanics or anatomy "rather than direct comparisons" (or "follows from basic shoulder mechanics"), and none has sources. The level does not match the contract.
- **Fix:** Use `limited` for how the work shifts between muscles (the main claim of each card), or `strong` only where the card's claim is undoubted mechanics (for example "straight legs are a longer lever"); or add direct studies.

### R10 · minor · fixed
- **Location:** `data/exercises/barbell-bench-press.json`, `mistakes[0]` (`elbows-flared`).`whyRisky`; `data/exercises/incline-dumbbell-press.json`, `mistakes[0]` (`elbows-flared`).`whyRisky`
- **Problem:** Both end with a claim about the chest: "with less help from the chest" and "the chest loses some of its leverage". The mainstream reason to avoid a 90° flare is the shoulder position at the bottom under load, which both texts already give. That a flare reduces the chest's share is not established (it is often said to do the opposite), so the clause weakens an otherwise sound explanation.
- **Fix:** Drop the chest clause from both.

### R11 · minor · fixed
- **Location:** `data/exercises/standing-calf-raise.json`, `variations[2]` (`toes-out`) and `variations[3]` (`toes-in`): `explanation`, `evidenceNote`; `steps.advanced[3]`
- **Problem:** The notes say "the differences were small", the explanations "The effect is small", and the advanced text says toe direction changes the share "only slightly". The cited 9-week study (Nunes 2020) found about twice the growth in the favored head (medial head +8.4 % with toes out vs +3.8 % with toes in; lateral head +9.1 % with toes in vs +5.5 % with toes out) and concluded that head-specific growth "may be obtained selectively". It trained calf raises on a seated leg-press machine, not standing raises. `limited` is the right level; "small" undersells the source.
- **Fix:** "One EMG study and one 9-week study (calf presses on a leg-press machine) found more work and about twice the growth in the favored head; this has not been repeated." In `steps.advanced[3]`, "somewhat" instead of "only slightly".
- **Re-check:** The explanations and `steps.advanced[3]` are fixed. Still to do: both `evidenceNote`s (`variations[2]`, `variations[3]`) still say "the differences were small" and do not mention that the 9-week study used a leg-press machine.
- **Lead, after the re-check:** both evidenceNotes now read "One EMG study and one 9-week study in young men (calf raises on a leg-press machine) found more activity and up to about twice the growth in the favored head. The finding has not been repeated."

### R12 · minor · check · fixed
- **Location:** `data/exercises/parallel-bar-dip.json`, `steps.advanced[2]`
- **Problem:** "Going below upper arms parallel to the floor greatly increases the stretch on the front of the shoulder (shoulder extension) without adding much work for the chest or triceps." The first half is mainstream. The second half has no source and is doubtful: a deeper dip takes the chest and triceps through a longer range, at longer muscle lengths.
- **Fix:** Keep the shoulder point and drop the rest: "Going below upper arms parallel to the floor adds a lot of stretch on the front of the shoulder (shoulder extension); go only as deep as your shoulders stay comfortable."

### R13 · minor · fixed
- **Location:** `data/exercises/push-up.json`, `variations[0]` (`wide-hands`) and `variations[2]` (`narrow-hands`): `emphasis`
- **Problem:** The texts are honest, but the recolored figures show the opposite of the cited study for the chest. The wide card shows the chest as "Emphasized"; the narrow card shows it only as "Also working". Cogley 2005 found both chest and triceps activity higher with the narrow hand position than with the wide one, and the narrow card's own explanation says so.
- **Fix:** In `narrow-hands`, make both pectoralis major heads primary along with the triceps. The wide card can keep the chest primary (it is still the main mover) without the triceps.

### R14 · minor · check · fixed
- **Location:** `data/exercises/plank.json`, `muscles.primary` and `variations[0]` (`front-plank`).`emphasis` (`transversus-abdominis` primary, `external-oblique` secondary). Same pattern, smaller concern: `data/exercises/pallof-press.json`, `muscles.primary`.
- **Problem:** CONTRIBUTING defines primary as prime movers. In the front plank the job is to resist the extension moment (hips sagging toward the floor). The transversus abdominis has horizontal fibers and almost no leverage for that; it stiffens the trunk by raising intra-abdominal pressure. The external oblique, which plank EMG studies usually find about as active as the rectus abdominis, is only secondary. The cited study (Ekstrom 2007) measured the rectus abdominis and external oblique, not the transversus abdominis. Marked `check`: the abstract gives no per-muscle values for the prone bridge and I could not open the full text.
- **Fix:** Make `external-oblique` primary with the rectus abdominis, and move `transversus-abdominis` (and `internal-oblique`) to secondary or stabilizer, in both the base lists and the front-plank card.

### R15 · minor · fixed
- **Location:** `data/exercises/barbell-bench-press.json`, `steps.beginner[1]` against `variations[1]` (`medium-grip`) and `variations[2]` (`close-grip`) explanations
- **Problem:** The steps say to grip "a little wider than shoulder-width". The medium-grip card calls "about one and a half times shoulder-width" "a good default grip", and the close grip is "about shoulder-width". A beginner who follows the steps ends up near the close grip, not at the default the cards recommend.
- **Fix:** Use one default in both places, for example in the steps: "Grip the bar about one and a half times shoulder-width apart…".

### R16 · nit · fixed
- **Location:** `data/exercises/overhead-cable-triceps-extension.json`, `variations[1]` (`arms-at-sides`): `explanation` ("the long head is not stretched") and `evidenceNote` ("grew less in every head"); `data/exercises/cable-triceps-pushdown.json`, `steps.advanced[0]` ("is not stretched").
- **Problem:** With the arm at the side the long head is still lengthened at the bottom by the bent elbow, just much less than overhead. Maeo 2023 measured the long head and the lateral and medial heads together, so "every head" says more than the study measured.
- **Fix:** "is much less stretched"; "grew less, both in the long head and in the other two heads (measured together)".

### R17 · nit · fixed
- **Location:** `data/exercises/incline-dumbbell-curl.json`, `variations[0]` (`incline`).`explanation`
- **Problem:** "the long head of the biceps, which crosses the shoulder" suggests that the short head does not. Both heads cross the shoulder (`muscles.json` says so); the long head starts above the joint and is stretched more.
- **Fix:** "the long head of the biceps, which starts above the shoulder joint, is stretched more" (as in `steps.advanced[0]`).

### R18 · nit · fixed
- **Location:** `data/exercises/barbell-back-squat.json`, `variations[5]` (`full-squat`).`emphasis.secondary`
- **Problem:** Lists `rectus-femoris` as "Also working", while the note says the rectus femoris "did not grow in either group" and the half-squat card does not list it. The depth cards are built on that growth study, so the figure hints at a difference the study did not find.
- **Fix:** Drop `rectus-femoris` from the full-squat card, or list it on both depth cards.

### R19 · nit · fixed
- **Location:** `data/exercises/parallel-bar-dip.json`, `variations[0]` (`forward-lean`).`emphasis.primary`
- **Problem:** Includes `pectoralis-major-clavicular` (upper chest), while the base lists have it as secondary, and `steps.advanced[3]` and the card's note tie the forward lean to the lower chest fibers.
- **Fix:** Move `pectoralis-major-clavicular` to secondary on that card.

### R20 · nit · fixed
- **Location:** `data/exercises/conventional-deadlift.json`, `steps.advanced[2]` ("A bar a few centimeters forward greatly raises the load on them") and `mistakes[1]` (`bar-away`).`whyRisky` ("Every centimeter … puts a much larger load on them")
- **Problem:** Overstated. A few centimeters lengthen the lever on the hips and lower back by a modest fraction; the advice to keep the bar close is right without the intensifiers.
- **Fix:** "noticeably raises the load on them"; "the farther the bar drifts forward, the larger the load on them".

### R21 · nit · fixed
- **Location:** `data/exercises/barbell-back-squat.json`, `steps.beginner[4]`; `data/exercises/goblet-squat.json`, `steps.beginner[3]` and `cues.other[1]`
- **Problem:** "Sit down between your hips" does not describe a movement (the hips are what sits down). The usual cue is "sit down between your heels" or "between your knees".
- **Fix:** "Sit down between your heels".

### R22 · nit · fixed
- **Location:** `data/exercises/barbell-curl.json`, `mistakes[0]` (`leaning-back`).`whyRisky`
- **Problem:** "Repeated, uncontrolled arching under load is a common source of lower-back discomfort" predicts a health outcome. CONTRIBUTING: "Say why something raises the load on a joint; do not predict injuries."
- **Fix:** "…moves much of the effort to the lower back and hips and arches the lower back under load, and the biceps get less of the work."

### R23 · nit · fixed
- **Location:** `aliases` in `data/exercises/barbell-hip-thrust.json` ("glute bridge", "barbell glute bridge"), `data/exercises/romanian-deadlift.json` ("stiff-leg deadlift") and `data/exercises/bulgarian-split-squat.json` ("split squat")
- **Problem:** Each names a different exercise (the glute bridge is done with the shoulders on the floor; the stiff-leg deadlift starts each rep from the floor with straighter knees; the split squat keeps the rear foot on the floor). Search finds the related exercise, but the page then presents it as the same one.
- **Fix:** Drop these aliases, or keep them and say in the summary that the named exercise is a close relative (for example "The glute bridge is the same movement with your shoulders on the floor.").

### Checked, no problems
- Roles (primary, secondary, stabilizers) of all 40 exercises, apart from R4, R13 and R14.
- Steps and cues of all 40: sound, mainstream, imperative and plain (apart from R15 and R21).
- All 109 variations: claims and evidence levels, apart from the findings above. The owner-approved "no meaningful variation" notes (overhead cable triceps extension, Pallof press) and the other `variationNote`s are honest.
- All 45 citations (21 papers): every paper exists, and authors, year, title, journal, volume and pages match PubMed exactly; every link opens the right paper. Every number in the app is in its source: Kubo 2019 (17 men, "more than twice"), Maeo 2023 (21 adults, about 1.5 times), Maeo 2021, Kinoshita 2023, Swinton 2011 (19 powerlifters), Escamilla 2000 (torso 5 to 10 degrees more upright), McGill 1996, Ekstrom 2007, Cogley 2005 (40 people), Lusk 2010, Youdas 2010, Signorile 2002, Riemann 2011, Nunes 2020 (9 weeks, young men), Paoli 2009, McCaw 1999, Lehman 2005, Trebs 2010, Rodríguez-Ridao 2020 and Glassbrook 2017.
- All 86 mistakes: `whyRisky` and `fix` are mainstream and safe, with no fear language (apart from R10, R20 and R22).
- `region`, `detailRegion` (shows a primary muscle), `equipment`, `difficulty` and the remaining aliases of all 40.

---

## 4. Pose figures

No findings.

### Checked, no problems
- Rendered all 40 exercises with `npm run figures:preview -- --only=poses` (`.preview/poses/<exercise-id>.png`): 5 animation frames each and all 86 wrong/right pairs, 258 poses in total.
- Animations: each one shows the movement correctly from start to end, with a plausible path, joint angles and equipment (bar over mid-foot in the deadlift, bar to the lower chest in the bench press, upper arm still in the curls and extensions, shins vertical at the top of the hip thrust, rear knee down in the lunges, the plank shown as getting up from the knees, and so on).
- Wrong/right pairs: every wrong figure shows its fault and every right figure the fix, and the ring sits on the joint named in the mistake's `joint` (or its `focus` point) in all 86 pairs. Top views (bench press, incline press, push-up, skull crusher) and front views (knees caving, thumbs down, elbows flaring) are used where a side view could not show the fault.
- Not errors, for information: a few faults are small at card size (hips lifting in `leg-curl/hips-lifting-wrong`, torso twist in `one-arm-dumbbell-row/twisting-wrong`, lean in `pallof-press/leaning-away-wrong`); each is drawn correctly.

---

## 5. UI text (`src/i18n/en.ts`, quick pass)

No findings.

### Checked, no problems
- Education-only disclaimer: in the footer on every page ("For education only, not medical advice.") and in full on the About page (not medical advice, does not replace a coach, physiotherapist or doctor; stop and get advice if an exercise hurts).
- Factual claims: role definitions and evidence-level help match CONTRIBUTING; the privacy text matches the code (no cookies, analytics or external requests found in `index.html` or `src/`; only the Beginner/Advanced choice is stored, in `localStorage`); the license lines match the license files (see section 6).
- No Latin forms (the erector part names iliocostalis, longissimus and spinalis are the English anatomical names, as the owner approved). No fear language or hype; "Avoid injury", "Joint at risk" and "Why it is risky" are the section names BUILD-PROMPT section 2 asks for.

---

## 6. Licenses and credits

### R24 · minor · fixed
- **Location:** `src/pages/ExercisePage.tsx` (`PhotoFigure`) and `src/pages/AboutPage.tsx` (photo credits); `media.photos` in the exercise files (`PhotoSchema` in `src/schema/exercise.ts` has no title field)
- **Problem:** The credits shown in the app give the author, license with link, source link and changes, but not the title of the photo. Seven of the ten photos are CC BY 2.0, whose attribution clause (section 4b) asks for "the title of the Work if supplied", and every one of them has a title on its source page. `CREDITS.md` has the titles, and the app's credit links to the source page that shows the title (the same form as the credit line Wikimedia Commons suggests), so I do not count this as a license breach. But the attribution in the app is not complete by the checklist in the brief (title, author, source, license, changes).
- **Fix:** Add an optional `title` to `PhotoSchema` and `media.photos` (copy it from `CREDITS.md`) and show it in both credit lines, for example: "“Girl doing lat pulldown exercise” by Tyler Read, CC BY 2.0, via Wikimedia Commons. Changes: …".

### R25 · nit · fixed
- **Location:** `data/exercises/reverse-pec-deck.json`, `media.photos[0].credit` ("Shixart1985"), and its row in `CREDITS.md`
- **Problem:** The credit matches the Commons page ("own work" by Shixart1985, CC BY 2.0), so it is allowed. But the file's embedded metadata names the photographer as Nenad Stojković (Artist and Credit fields, a link to his own site, and a CC BY 2.0 notice), and the Commons license reviews of the other three Stojković photos show that "shixart1985" is the handle of his Flickr account. So the About page credits the same photographer under two different names. Naming him also covers the case where the Commons uploader is not the photographer.
- **Fix:** Credit "Nenad Stojković (Shixart1985)" in `media.photos` and `CREDITS.md`.

### Checked, no problems
- `LICENSE`: standard MIT text. `LICENSE-CONTENT`: CC BY 4.0 for the anatomy SVGs, pose figures, exercise and muscle text and data, and documentation; it excludes the third-party photos and points to `CREDITS.md`. The README licenses section and the About page say the same.
- The 10 photos in `data/photos/` against their `media.photos` entries and the `CREDITS.md` table (no `manifest.json` any more), one by one: barbell-back-squat, barbell-overhead-press and cable-crossover (Nenad Stojkovic, CC BY 2.0); lat-pulldown and walking-lunge (Tyler Read, CC BY 2.0, credit linked to www.ptpioneer.com as the author asks); pull-up (PTPioneer, CC BY 2.0, linked); reverse-pec-deck (Shixart1985, CC BY 2.0; see R25); cable-triceps-pushdown, overhead-cable-triceps-extension and preacher-curl (U.S. Marine Corps photographers, public domain, PD-USGov-Military).
  - Source pages opened through the Wikimedia Commons API: author and license match the app and `CREDITS.md` for all 10; the six Flickr-based files passed Commons' Flickr license review as CC BY 2.0.
  - Same image: compared each local file with the Commons original (`.preview/photo-compare.mjs`, grayscale difference after scaling, plus a visual check of the two cropped ones). All 10 are the same images; the eight marked uncropped have the original's aspect ratio, and the two marked "Cropped" are crops of the original.
  - Changes as stated: all are WebP, 1200 px wide, 44 to 160 KB.
  - No CC BY-SA photo, so no share-alike duty. No NC or ND license.
  - Served locally: bundled from `data/photos/` with `import.meta.glob`; no Wikimedia or Flickr image URL anywhere in `src/`, `data/` or `index.html`.
  - None comes from free-exercise-db or wrkout.
  - Each photo shows the named exercise in the stated phase, with acceptable form.
