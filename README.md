# LSH Family Law Track

Family Law Training (5 days), built on the standard LSH course engine (the Closing Specialist / Health Subro build, in the CM and EA / PA format). Trainees sign in once on the LSH Training Portal and open the course from there. The flow is Day cards → the day's **Before you start** objectives page → the day's steps, one at a time. Each slide of the deck is a step, followed by the Practice Lab, the Knowledge Check and the Handouts. The course also has Presenter view with speaker's notes, the 🏅 Scorecard, and the Admin batch scorecard.

| Day | Title | Slides | Practice Lab |
|---|---|---|---|
| 1 | Introduction to Family Law | 92 | The Castellanos File |
| 2 | Sources of Family Law and Handling Family Law Cases | 98 | The Delgado File |
| 3 | Divorce, Support and Other Family Court Proceedings | 112 | The Harmon File |
| 4 | Specialized Areas of Family Law | 101 | The Navarro File |
| 5 | Ethics, Changing Family Law, Roles and Common Documents | 95 | The Pham File |

- **Practice Lab:** each day has 5 activities on one client file at the fictional Whitmore Family Law Group (Los Angeles), supervised by Atty. Elena Whitmore. Each activity takes about 10 minutes and mixes single-choice, select-all and ordering tasks. It is scored out of 100.
- **Knowledge Check:** each day has 20 questions, with feedback on every answer, scored out of 100. The pass mark is 80, on every graded piece.
- **Legal review (as of December 3, 2026, California):** slides that were outdated or wrong are corrected **in the original deck design**; only the wording changed. A corrected slide carries an **✎ Updated** badge in the deck. The badge opens what changed and why, with its sources. The presenter also sees the change in the speaker's notes. Re-check the sources before each new cohort.

## Edit content
Each day lives in `content/dayN.json`, which holds:
- the slide text and sections;
- the objectives (`learningOutcomes`);
- the legal `updates`;
- `practiceLab` and `knowledgeCheck`.

After any edit, rebuild:

    python3 scripts/build_course.py        # validates every day (counts, answer indexes, slide references, archived originals)
    python3 tools/build_platform.py        # writes decks/fl-dayN, handouts, js/cs-course.js, js/fl-practice.js, js/cs-decks.js

Use `--no-images` to skip re-encoding the slide images and the PDF handouts when only text changed.

## Slide corrections
- **Originals:** `assets/slides/original/dayN/K.webp` (never edited).
- **Corrections:** `content/slide_revisions/dayN.json`. Each entry is a set of text patches drawn over the original slide.
- **Re-render:** `python3 tools/revise_slides.py [N:K ...]`. This needs Node with Playwright, plus Pillow. Then run `tools/build_platform.py`.

## Hosting
- **Worker:** the Cloudflare Worker is `familylawtraining` (`wrangler.json`). Workers Builds deploys every push to `main`.
- **Storage:** the shared `LSH_KV` namespace under the `fl:` prefix.
- **Secrets on the Worker:** `MASTER_ADMIN_PASSWORD`, and `PORTAL_SSO_SECRET` (the same value the Training Portal signs its tickets with).
- **The Portal side:** the Training Portal needs this course in its LSH Academy Index, pointing at the Worker's address.

## Checks
`.github/workflows/checks.yml` runs the site check, the SSO rules, a Worker dry-run build and the browser smoke, fit and contrast tests. To run them locally:

    MASTER_ADMIN_PASSWORD=ci-admin PORTAL_SSO_SECRET=ci-portal node .github/scripts/server.mjs 8787 &
    node .github/scripts/smoke.cjs http://localhost:8787/
