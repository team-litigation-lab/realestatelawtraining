# LSH Real Estate Law Track

Real Estate Law Training (5 days), on the standard LSH course engine: the Family Law / Closing Specialist build, in the CM and EA / PA format. Trainees sign in once on the LSH Training Portal (program `REAL ESTATE LAW`) and open the course from there.

The flow is Day cards → the day's **Before you start** objectives page → the day's steps, one at a time. Each slide of the deck is a step, followed by the Practice Lab, the Knowledge Check and the Handouts. The course also has 🧰 Know Your Tools, Presenter view with speaker's notes, the 🏅 Scorecard (the standard EA / PA `js/lsh-scorecard.js`) and Admin in the EA / PA sections.

| Day | Title | Slides | Practice Lab | Legal updates |
|---|---|---|---|---|
| 1 | Introduction to Real Estate Law & Client Intake | 127 | The Delgado File | 9 |
| 2 | Title Search, Due Diligence, and Property Research | 101 | The Okonkwo File | 9 |
| 3 | Drafting & Managing Real Estate Contracts | 131 | The Okafor File | 9 |
| 4 | Closing Preparation & Filing | 146 | The Whitcombe File | 10 |
| 5 | Post-Closing Tasks & Real Estate Disputes | 102 | The Herrera File | 9 |

- **Practice Lab:** each day has 5 activities on one client file at the fictional Langford Real Estate Law Group (Los Angeles), supervised by Atty. Rebecca Langford. Each activity takes about 10 minutes and mixes single-choice, select-all and ordering tasks. It is scored out of 100.
- **Knowledge Check:** each day has 20 questions, with feedback on every answer, scored out of 100. The pass mark is 80 on every graded piece.
- **Legal review (as of December 3, 2026, California and federal law):** slides that were outdated or wrong are corrected **in the original deck design**; only the wording changed. A corrected slide carries an **✎ Updated** badge in the deck that opens what changed and why, with its sources; the presenter sees it in the speaker's notes. Re-check the sources before each new cohort.
- **Look:** EA / PA dashboard (`css/lsh-eapa.css`), CM gold brand, and `css/re-bold.css`, the big-and-bold type standard on the dashboard, Objectives, Practice Lab, Knowledge Check and Scorecard.

## Edit content
Each day lives in `content/dayN.json`: the slide text and sections, the objectives (`learningOutcomes`), the legal `updates`, `practiceLab`, `knowledgeCheck` and `takeaways`. After any edit, rebuild:

    python3 scripts/build_course.py        # validates every day (counts, answer indexes, slide references, archived originals)
    python3 tools/build_platform.py        # writes decks/re-dayN, handouts, js/cs-course.js, js/re-practice.js, js/cs-decks.js

Use `--no-images` to skip re-encoding the slide images and the PDF handouts when only text changed.

## Slide corrections
- **Originals:** `assets/slides/original/dayN/K.webp` (never edited).
- **Corrections:** `content/slide_revisions/dayN.json`, text patches drawn over the original slide. `python3 tools/patch_bg.py N K X Y W H` gives a patch the slide's own background.
- **Re-render:** `python3 tools/revise_slides.py [N:K ...]` (Node with Playwright, plus Pillow), then `tools/build_platform.py`.
- **Day 3 banner:** `tools/fix_day3_header.py` removes the stray I from "IUnderstanding Real Estate Contracts" on 51 slides; `revise_slides.py` runs it after every re-render.

## Hosting
- **Worker:** `realestatelawtraining` (`wrangler.json`), at https://realestatelawtraining.legalsupporthelp.workers.dev/. Workers Builds deploys every push to `main`.
- **Storage:** the shared `LSH_KV` namespace under the `re:` prefix.
- **Secrets on the Worker:** `MASTER_ADMIN_PASSWORD`, and `PORTAL_SSO_SECRET` (the same value the Training Portal signs its tickets with).
- **The Portal side:** the Training Portal lists `REAL ESTATE LAW` in `functions/api/launch.js`, `functions/_programs.js`, `functions/api/program-progress.js`, `functions/_attendance.js`, `portal-nav.js` and the Program Access names.

## Checks
`.github/workflows/checks.yml` runs the site check, the SSO rules, a Worker dry-run build and the browser smoke, fit and contrast tests. To run them locally:

    MASTER_ADMIN_PASSWORD=ci-admin PORTAL_SSO_SECRET=ci-portal node .github/scripts/server.mjs 8787 &
    node .github/scripts/smoke.cjs http://localhost:8787/
