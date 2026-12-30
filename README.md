# LSH Real Estate Law Track

Real Estate Law Training (5 days), on the standard LSH course engine: the Family Law / Closing Specialist build, in the CM and EA / PA format. Trainees sign in once on the LSH Training Portal (program `REAL ESTATE LAW`) and open the course from there.

The flow is Day cards → the day's **Before you start** objectives page → the day's steps, one at a time. Each slide of the deck is a step, followed by the Knowledge Check and the Written Scenarios. The closing "Thank You" slide is left out of each deck (tools/build_platform.py `drop_thanks`), and the Handouts step is gone. The Practice Lab is not on the deck: it has its own 🛠 Practice Lab page, as in the EA / PA and CM courses. The course also has 🧰 Know Your Tools, Presenter view with speaker's notes, the 🏅 Scorecard (the standard EA / PA `js/lsh-scorecard.js`) and Admin in the EA / PA sections.

| Day | Title | Slides | Practice Lab | Legal updates |
|---|---|---|---|---|
| 1 | Introduction to Real Estate Law & Client Intake | 127 | The Delgado File | 9 |
| 2 | Title Search, Due Diligence, and Property Research | 101 | The Okonkwo File | 9 |
| 3 | Drafting & Managing Real Estate Contracts | 131 | The Okafor File | 9 |
| 4 | Closing Preparation & Filing | 146 | The Whitcombe File | 10 |
| 5 | Post-Closing Tasks & Real Estate Disputes | 102 | The Herrera File | 9 |

- **Practice Lab:** each day has 5 activities on one client file at the fictional Langford Real Estate Law Group (Los Angeles), supervised by Atty. Rebecca Langford. Each activity takes about 10 minutes and mixes single-choice, select-all and ordering tasks. It is scored out of 100.
- **🏅 Automated graders** (every graded piece feeds the Scorecard, pass mark 80):
  - Practice Lab: each task is graded on submit (single choice right/wrong; select-all: right picks minus wrong picks; ordering: share of steps in place). Activity = average of its tasks; lab = average of its five activities.
  - Knowledge Check: 20 questions, scored out of 100 (`js/cs-practice.js`).
  - Written Scenarios (`dN-written`, from `takeaways` in `content/dayN.json`): the key-concept grader in `index.html` (`gradeAnswer`). Each rubric line has key concepts, each a group of words or phrases (any one counts), set in the takeaway's `keys` (one entry per rubric line). If a takeaway has no `keys`, `tools/build_platform.py` derives them from the rubric and the model answer automatically. An answer under 25 words earns at most half. After checking, the trainee can open the model answer and rubric.
- **🧰 Know Your Tools** (`js/re-tools.js`, `css/re-tools.css`): a bar above the day cards, not a deck step. Seven simulators (Client File, Recorder, Assessor, Tax Collector, State Code, E-signature, FIRPTA), generalized rather than copies of any one site, on a fictional "Sample County" sandbox. A state picker (all 50 states + DC) shows that state's mandates beside every tool: closings, deeds, recording, transfer tax, property tax, disclosures, landlord-tenant, notarization/RON, foreclosure, community property and the official code link. Data: `content/tools/states-*.json` (each entry has a `verify` note on what to re-check).
- **📁 Case Profile** (`js/re-profile.js`): each day's client file as an LSH Nexus dossier (hero, 12 tabs, dossier card), from `content/profiles/dayN.json`, consistent with the Practice Lab exhibits.
- **LSH Nexus design layer** (`css/lsh-nexus.css`): navy #1A2238, gold gradient, Plus Jakarta Sans and Merriweather, a 14% flag watermark. Presentation only.
- **LSH Academy layout** (`css/lsh-academy.css`, loaded last, with the markup in `index.html` and `js/re-lab.js`): the locked Academy views on one screen at 1366×768 and 1440×900.
  - Nav (Variant B, as the Case Management course's): the logo, then separate pills with icons: 📚 Dashboard · 📇 Case Profile · 🧪 Practice · 🧰 Tools ▾ · 📚 Guides ▾ · 📘 Open Lessons · 🖥 Switch View · 🏅 Scorecard · 🛡 Admin · 🎓 LSH Academy Index.
  - Dashboard, as the Case Management course's: the hero; Know Your Tools beside five metric tiles (Setting of Training Expectations lives in the Foundational course only); one row of the five day cards (each with its first topics) and the LSH Atlas; then 🧪 Next activity, which opens the trainee's first unfinished Practice Lab activity.
  - Module overview: a 35/65 split under a navy module banner.
  - Slides: the slide's headline, the slide, and a gold key-takeaway callout: the first sentence of the slide's speaker notes, built into `js/cs-decks.js` as its `key` by `decks/build_decks.py` (a picture or section-divider slide names its section instead). The rest of the notes are the trainer's (below).
  - Footer bar: Previous · Map · Objectives · progress dots | NEXT UP · Next.
  - 🧪 Practice page, as the Case Management course's: one header line with the any-day links, a tab for each day, and the day's five activities as tiles, each opening its own activity.
  - Practice Lab: a breadcrumb bar, the day's activities (25%) and the stage (75%) with Skill Activity, 💡 Tips, 📁 Your Case, What to do, the resource buttons and a ⤢ Full size document reader.
  - Routes, scoring and saved progress are unchanged.
- **🛠 Practice Lab page** (`js/re-lab.js`, `css/re-lab.css`): one card per day (Open Tool). The tool is a simulated desk: ✉ Mail & Case File (Atty. Langford's assignment, the file's emails and documents, the client file) beside the 📝 Work Order (one task at a time, submitted once, with the attorney's review). It fits one screen with no scrolling; long documents are set smaller until they fit. All five activities done: the lab score goes to the Scorecard (`progress.practice[dN-sim]`) and the day's module is marked done. A day is complete once its steps and its Practice Lab are done.
- **Knowledge Check:** each day has 20 questions, with feedback on every answer, scored out of 100. The pass mark is 80 on every graded piece.
- **Legal review (as of December 3, 2026, California and federal law):** slides that were outdated or wrong are corrected **in the original deck design**; only the wording changed. A corrected slide carries an **✎ Updated** badge in the deck that opens what changed and why, with its sources; the presenter sees it in the speaker's notes. Re-check the sources before each new cohort.
- **Look:** EA / PA dashboard (`css/lsh-eapa.css`), CM gold brand, and `css/re-bold.css`, the big-and-bold type standard on the dashboard, Objectives, Practice Lab, Knowledge Check and Scorecard.

## Edit content
Each day lives in `content/dayN.json`: the slide text and sections, the objectives (`learningOutcomes`), the legal `updates`, `practiceLab`, `knowledgeCheck` and `takeaways`. After any edit, rebuild:

    python3 scripts/build_course.py        # validates every day (counts, answer indexes, slide references, archived originals)
    python3 tools/build_platform.py        # writes decks/re-dayN, handouts, js/cs-course.js, js/re-practice.js, js/cs-decks.js

Use `--no-images` to skip re-encoding the slide images and the PDF handouts when only text changed.

The PDF handouts (`handouts/re-dayN.pdf`, the full decks) are served only to a signed-in session: `wrangler.json`'s `run_worker_first` sends `/handouts/*` to `worker.js`, which wants the session's token (401 without it, 403 for a trainee whose access the Portal closed or an administrator removed). No page links them today; a 📄 Handouts step (`js/ln-viewer.js`) fetches one with the token and shows it from a `blob:` URL with the PDF toolbar hidden and no link to the file for a trainee (a trainer gets ⬇). `.github/scripts/handouts-lock.cjs` holds it.

The speaker's notes (`decks/re-dayN/notes.json`) are not in `js/cs-decks.js`, which every trainee downloads: `decks/build_decks.py` writes them to `decks/deck-notes.mjs`, which only `worker.js` reads (`.assetsignore` keeps it and every `notes.json` off the site), and `/api/deck-notes?deck=<deck>` serves a deck's notes to an admin's token only (401 signed out, 403 for a trainee; open mode, before an admin password is set, serves them). 🖥 Presenter view fetches them with the trainer's token; a trainee who opens it sees the slides and "The speaker's notes are shown to the trainer only." `.github/scripts/notes-lock.cjs` holds it.

## Slide corrections
- **Originals:** `assets/slides/original/dayN/K.webp` (never edited).
- **Corrections:** `content/slide_revisions/dayN.json`, text patches drawn over the original slide. `python3 tools/patch_bg.py N K X Y W H` gives a patch the slide's own background.
- **Re-render:** `python3 tools/revise_slides.py [N:K ...]` (Node with Playwright, plus Pillow), then `tools/build_platform.py`.
- **Day 3 banner:** `tools/fix_day3_header.py` removes the stray I from "IUnderstanding Real Estate Contracts" on 51 slides; `revise_slides.py` runs it after every re-render.

## Hosting
- **Worker:** `realestatelawtraining` (`wrangler.json`), at https://realestatelawtraining.legalsupporthelp.workers.dev/. Workers Builds deploys every push to `main`.
- **Storage:** the shared `LSH_KV` namespace under the `re:` prefix.
- **Secrets on the Worker:** `MASTER_ADMIN_PASSWORD`, and `PORTAL_SSO_SECRET` (the same value the Training Portal signs its tickets with).
- **🕷 Crawlers** (`.github/workflows/crawlers.yml`): three run side by side on every pull request, every push to `main`, every Monday, and from Actions → Crawlers → Run workflow.
  - Trainee crawler (`.github/scripts/crawl.cjs trainee`): signs in through a Portal ticket and clicks every distinct button and link on every page: the dashboard, Scorecard, 🧪 Practice and each day's tab, Know Your Tools and its seven tools, and for each day its overview, every lesson step, its Case Profile tabs and its five Practice Lab activities. It fails on a page error, a console error, a missing file, a button that lands on the wrong page, or a link to a file that isn't there.
  - Trainer crawler (`crawl.cjs admin`): the same, signed in to 🛡 Admin, with Admin and the Scorecards added.
  - Link crawler (`.github/scripts/links.mjs`, weekly and by hand only): opens every outside address and fails on one that is gone (404, 410, no such site). Sites that turn automated visitors away (California's leginfo) are listed to check by hand.
- **🤖 Claude grading** (`worker-ai.js`, as the Case Management course's): with the secret `ANTHROPIC_API_KEY` on the Worker, 🏅 Check my answers on the written process questions goes to Claude, which scores each answer against its rubric and model answer and writes a short note. `ANTHROPIC_MODEL` (optional) picks the model; the default is `claude-opus-5-6`, which needs the API organization's 30-day data retention (`claude-opus-5-5` otherwise). Without the key, or when Claude doesn't answer, the key-concept grader scores the answers as before. Admin → 🛡 Admin Master Control → ⚙ Course Links → 🤖 Run the AI check confirms the key works; `/version` says whether Claude grading is on. The Worker's dependency is the Anthropic SDK (`package.json`; Cloudflare's build installs it, and locally `npm ci`).
- **The Portal side:** the Training Portal lists `REAL ESTATE LAW` in `functions/api/launch.js`, `functions/_programs.js`, `functions/api/program-progress.js`, `functions/_attendance.js`, `portal-nav.js` and the Program Access names.

## Checks
`.github/workflows/checks.yml` runs the site check, the SSO rules, Claude grading against a stand-in for Anthropic's API (`ai.mjs`), a Worker dry-run build and the browser tests: smoke, fit, a failed read never saving over a record (`load-fail.cjs`) and contrast. To run them locally:

    MASTER_ADMIN_PASSWORD=ci-admin PORTAL_SSO_SECRET=ci-portal node .github/scripts/server.mjs 8787 &
    node .github/scripts/smoke.cjs http://localhost:8787/

## 🧑‍💼 Staff edition (self-paced)

LSH staff take this same course from its Staff card on the LSH Training Portal: same site, nothing a trainer runs. The Portal's ticket names the topic `STAFF REAL ESTATE LAW`; `worker.js` (`editionEnv`) then keeps their records under `restaff:`, apart from the trainees', and `js/lsh-staff.js` opens every video, hides rankings, Batch Sheet, Presenter view and trainer feedback, and says staff / admin instead of trainee / trainer. Nothing changes for trainees and trainers. Checked by `.github/scripts/staff-records.mjs` and `staff-walk.cjs`.
