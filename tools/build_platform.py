#!/usr/bin/env python3
"""Build the course for the LSH platform engine from content/dayN.json.

content/dayN.json is the one place each day is written (slides, sections, objectives, legal updates,
Practice Lab, Knowledge Check). This script writes what the site loads:

  decks/re-dayN/NN.webp, text.json, notes.json, deck.json   the lesson deck (1280x720, from assets/slides/dayN,
                                                            which already carry the legal-review corrections)
  handouts/re-dayN.pdf                                      the full deck as a PDF handout
  js/cs-course.js                                           days, objectives, topics and modules (LN_COURSE)
  js/re-practice.js                                         each day's Practice Lab and Knowledge Check (CS_PRACTICE)

then runs decks/build_decks.py (js/cs-decks.js).

Usage: python3 tools/build_platform.py [--no-images]
"""
import json, pathlib, re, subprocess, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
NO_IMAGES = "--no-images" in sys.argv

COURSE = {
    "title": "Real Estate Law Training",
    "track": "Real Estate Law Track",
    "headline": "Real Estate Law Professional Training Workshop",
    "role": "Real Estate Legal Assistant",
    "strapline": "Five days for real estate legal assistants: the lesson deck, a Practice Lab on a live client file, and a Knowledge Check that opens the next day.",
}
# The Day card's short theme and icon, per day.
THEME = {
    1: ("Foundations, Ownership, Deeds & Client Intake", "🏠"),
    2: ("Title Search, Due Diligence & Property Research", "🔎"),
    3: ("Drafting & Managing Real Estate Contracts", "✍️"),
    4: ("Closing Preparation, Execution & Recording", "🔑"),
    5: ("Post-Closing Tasks & Real Estate Disputes", "⚖️"),
}
FIRM = "Langford Real Estate Law Group"
ATTY = "Atty. Rebecca Langford"


def deck_title(n):
    return f"Real Estate Law Training · Day {n}"


def load_days():
    days = []
    for f in sorted((ROOT / "content").glob("day*.json"), key=lambda p: int(p.stem[3:])):
        days.append(drop_thanks(json.loads(f.read_text(encoding="utf-8"))))
    return days


def drop_thanks(d):
    """The deck's closing "Thank You" slide is left out: the day goes on to its Knowledge Check, Written Scenarios
    and Practice Lab, so the lesson doesn't sign off before the modules are finished."""
    while d["slides"] and re.match(r"(?i)\s*thank\s*you", d["slides"][-1]["title"]):
        last = d["slides"].pop()["n"]
        d["sections"] = [dict(x, end=min(x["end"], last - 1)) for x in d["sections"] if x["start"] < last]
    return d


def notes_for(d, s, sec):
    """The presenter's speaker note for a slide: what to say, from the slide's own text."""
    text = s["text"].strip()
    if s["n"] == 1:
        return f"Welcome to Day {d['day']} of the Real Estate Law training: {d['title']}. {d['subtitle']}"
    lead = f"{sec}: " if sec and sec.lower() not in s["title"].lower() else ""
    return f"{lead}{text}"


def write_deck(d):
    n = d["day"]
    deck = f"re-day{n}"
    out = ROOT / "decks" / deck
    out.mkdir(parents=True, exist_ok=True)
    slides = d["slides"]
    keep = {f"{s['n']:02d}.webp" for s in slides}
    for old in out.glob("*.webp"):   # a slide left out (the closing Thank You) leaves no image behind
        if old.name not in keep:
            old.unlink()
    if not NO_IMAGES:
        for old in out.glob("*.webp"):
            old.unlink()
        for s in slides:
            im = Image.open(ROOT / f"assets/slides/day{n}/{s['n']}.webp").convert("RGB").resize((1280, 720), Image.LANCZOS)
            im.save(out / f"{s['n']:02d}.webp", "WEBP", quality=86, method=6)
    sec_of = lambda k: next((x["title"] for x in d["sections"] if x["start"] <= k <= x["end"]), "")
    texts = [f"{s['title']}\n{s['text']}" for s in slides]
    notes = [notes_for(d, s, sec_of(s["n"])) for s in slides]
    spec = {
        "title": deck_title(n),
        "sections": [[x["start"], x["end"], x["title"]] for x in d["sections"]],
        "sources": [{"src": deck, "n": s["n"]} for s in slides],
        "titles": [s["title"] for s in slides],
        "handouts": {deck: f"/handouts/{deck}.pdf"},
        "updates": slide_updates(d),
    }
    for k, u in spec["updates"].items():   # the presenter sees the change in the speaker's notes too
        notes[int(k) - 1] += f" [Updated {REVIEWED}: {u['title']}. {u['text']}]"
    (out / "text.json").write_text(json.dumps(texts, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "notes.json").write_text(json.dumps(notes, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "deck.json").write_text(json.dumps(spec, ensure_ascii=False, indent=1), encoding="utf-8")
    if not NO_IMAGES:
        pages = [Image.open(ROOT / f"assets/slides/day{n}/{s['n']}.webp").convert("RGB").resize((1280, 720), Image.LANCZOS) for s in slides]
        (ROOT / "handouts").mkdir(exist_ok=True)
        pages[0].save(ROOT / f"handouts/{deck}.pdf", "PDF", save_all=True, append_images=pages[1:], resolution=96, quality=72)
    return deck


# ---------- practice: the Practice Lab and the Knowledge Check, as CS_PRACTICE sims ----------
LETTERS = "ABCDEFGH"


def choice_step(q, options, answer, explanation, who=None, line=None):
    step = {"t": "choice", "q": q, "options": []}
    for i, o in enumerate(options):
        if i == answer:
            step["options"].append({"a": o, "ok": True, "fb": "Right. " + explanation})
        else:
            step["options"].append({"a": o, "fb": "Not quite. " + explanation})
    return step


def multi_step(t):
    """A select-all task, as one choice between sets of the options: the right set and three near misses."""
    opts, right = t["options"], sorted(t["answer"])
    allidx = list(range(len(opts)))
    wrong_out = [i for i in allidx if i not in right]
    cands = []
    for drop in right:                      # the right set missing one
        s = [i for i in right if i != drop]
        if s: cands.append(s)
    for add in wrong_out:                   # the right set plus a wrong one
        cands.append(sorted(right + [add]))
    if wrong_out and len(right) > 1:        # swap one
        cands.append(sorted([i for i in right if i != right[0]] + [wrong_out[0]]))
    if len(allidx) != len(right):
        cands.append(allidx)
    seen, picks = set(), []
    for c in cands:
        k = tuple(c)
        if k != tuple(right) and k not in seen:
            seen.add(k); picks.append(c)
    picks = picks[:3]
    sets = picks + [right]
    # a fixed, varied position for the right set
    pos = (sum(right) + len(opts)) % len(sets)
    sets.remove(right); sets.insert(pos, right)
    label = lambda s: " + ".join(opts[i] for i in s)
    return choice_step(t["prompt"] + " (Choose the option that lists all of them.)", [label(s) for s in sets], pos, t["explanation"])


def task_step(t):
    if t["type"] == "order":
        return {"t": "order", "q": t["prompt"], "items": t["items"]}
    if t["type"] == "multi":
        return multi_step(t)
    return choice_step(t["prompt"], t["options"], t["answer"], t["explanation"])


def exhibit_lines(ex):
    out = []
    for e in ex:
        out.append(f"📎 {e['label']}")
        out += [ln for ln in e["content"].splitlines() if ln.strip()]
    return out


STOP = set("""about above after again against also among another answer anything attorney because before being below between both cannot could does doing during each either every first from further general have having into itself just langford least make makes many more most must need needs only other over same should since some such than that their them then there these they this those through under until using very what when where which while will with within without would your training relevant correct correctly states explains includes mentions identifies notes lists flags""".split())


def auto_keys(rubric, model):
    """The automated grader's key concepts for a written scenario with no hand-set keys: for each rubric line, up to
    three of its distinctive words that the model answer also uses, each a group (the word's stem) the answer must cover."""
    m = model.lower()
    out = []
    for r in rubric:
        words = [w for w in re.findall(r"[a-z][a-z'.-]{4,}", r.lower()) if w not in STOP]
        groups = []
        for w in sorted(set(words), key=lambda w: (-len(w), w)):
            stem = w[:max(5, len(w) - 3)]
            if stem in m and all(stem not in g[0] and g[0] not in stem for g in groups):
                groups.append([stem])
            if len(groups) == 3:
                break
        out.append(groups or [["langford"]])
    return out


def written_for(d):
    """The day's written scenarios (content takeaways), graded by the automated grader (index.html gradeAnswer): each
    rubric line is one or more key concepts (groups of words or phrases, any one of which counts)."""
    qs = []
    for t in d.get("takeaways", []):
        keys = t.get("keys") or auto_keys(t["rubric"], t["modelAnswer"])
        if len(keys) != len(t["rubric"]):
            sys.exit(f"day {d['day']}: a written scenario's keys must have one entry per rubric line")
        qs.append({"q": t["prompt"], "core": True, "keys": [g for item in keys for g in item],
                   "rubric": t["rubric"], "model": t["modelAnswer"]})
    return qs


def lab_for(d):
    """The day's Practice Lab, played off the deck in its own workspace (js/re-lab.js): the assignment email from the
    supervising attorney, the file's emails and documents, and the work order's tasks."""
    n, lab = d["day"], d["practiceLab"]
    theme, icon = THEME.get(n, (d["title"], "📘"))
    acts = []
    for a in lab["activities"]:
        ex = []
        for e in a.get("exhibits", []):
            body = e["content"].strip("\n")
            is_mail = bool(re.match(r"(?i)\s*from:", body)) or "email" in e["label"].lower()
            ex.append({"label": e["label"], "kind": "mail" if is_mail else "doc", "content": body})
        tasks = []
        for t in a["tasks"]:
            x = {"type": t["type"], "prompt": t["prompt"], "explanation": t["explanation"]}
            if t["type"] == "order":
                x["items"] = t["items"]
            else:
                x["options"], x["answer"] = t["options"], t["answer"]
            tasks.append(x)
        acts.append({"id": a["id"], "title": a["title"], "minutes": a.get("minutes", 10), "brief": a["brief"],
                     "slides": a.get("slideRefs", []), "exhibits": ex, "tasks": tasks})
    return {"day": n, "dayTitle": d["title"], "icon": icon, "module": f"d{n}-sim", "title": lab["title"],
            "role": lab["role"], "caseFile": lab["caseFile"], "activities": acts}


def practice_for(d):
    n = d["day"]
    check = {
        "title": f"Day {n} Knowledge Check",
        "intro": f"Twenty questions on Day {n}: {d['title']}. Each answer gets feedback before the next question. Pass mark: 80.",
        "scenarios": [{
            "title": f"Day {n} · {d['title']}",
            "brief": [f"Answer each question as you would on a live real estate file at {FIRM}."],
            "steps": [choice_step(q["q"], q["options"], q["answer"], q["explanation"]) for q in d["knowledgeCheck"]],
        }],
    }
    return {f"re{n}-check": check}


PROFILE_TABS = ["first", "snapshot", "deadlines", "complex", "parties", "instructions", "facts", "timeline", "escrow", "liens", "documents", "dos"]
REVIEWED = "December 3, 2026"
KIND = {"Outdated": "Rule updated", "Slide error": "Error corrected", "Clarification": "Context added"}


def slide_updates(d):
    """Each revised slide's legal update, shown on the slide itself in the deck (Updated badge)."""
    out = {}
    for u in d.get("updates", []):
        for n in u["slides"]:
            out.setdefault(str(n), {"kind": KIND.get(u["kind"], u["kind"]), "title": u["title"], "text": u["text"], "reviewed": REVIEWED,
                                    "sources": [{"t": x["label"], "u": x["url"]} for x in u.get("sources", []) if str(x.get("url", "")).startswith("https://")]})
    return out


def updates_guide(d):
    secs = [{"h": "Reviewed against current law",
             "p": "These slides were checked against the law as of December 2026 and corrected in the original deck design (only the wording changed). The deck you study already shows the corrected slides. Re-check the sources before each new cohort."}]
    kind = {"Outdated": "Rule updated", "Slide error": "Error corrected", "Clarification": "Context added"}
    for u in d.get("updates", []):
        sl = ", ".join(str(x) for x in u["slides"])
        g = {"h": f"{kind.get(u['kind'], u['kind'])} · {u['title']}", "p": f"Slide{'s' if len(u['slides']) > 1 else ''} {sl}. {u['text']}"}
        links = [{"t": x["label"], "u": x["url"]} for x in u.get("sources", []) if str(x.get("url", "")).startswith("https://")]
        if links: g["links"] = links
        secs.append(g)
    return secs


def objective(o):
    """ "You will be able to explain X." -> "Explain X" (the page already says "you'll be able to")."""
    o = re.sub(r"^(you will be able to|be able to)\s+", "", o.strip(), flags=re.I).rstrip(".")
    return o[:1].upper() + o[1:]


# 🧰 Know Your Tools: the dashboard bar (as in CM) opens this module, the first step of Day 1.
TOOLS = [
    {"icon": "🗂", "name": "The Client File (case management)",
     "what": "The firm's file of record for each matter: the parties, the property, the escrow and title numbers, the deadline calendar, documents, notes and the communications log.",
     "how": "Every day. Each Practice Lab hands you a Langford Real Estate Law Group client file to work from."},
    {"icon": "🏛", "name": "LA County Registrar-Recorder/County Clerk",
     "what": "Where deeds, deeds of trust, reconveyances and liens are recorded, with the recording fees, cover-sheet rules and the grantor-grantee index.",
     "how": "Days 1, 2, 4 and 5. Check the current fees and requirements before you send anything for recording.",
     "link": "https://www.lavote.gov/home/records/real-estate-records"},
    {"icon": "🗺", "name": "LA County Assessor Portal",
     "what": "Parcel (APN) look-up: the owner of record, the assessed value, the parcel map and the property's characteristics.",
     "how": "Days 1 and 2. Confirm the APN and the owner of record on every new file.",
     "link": "https://portal.assessor.lacounty.gov/"},
    {"icon": "💵", "name": "LA County Treasurer and Tax Collector",
     "what": "Secured property tax bills, installments and delinquencies for each parcel.",
     "how": "Days 2 and 4. Pull the current tax status for due diligence and the closing statement.",
     "link": "https://ttc.lacounty.gov/"},
    {"icon": "📘", "name": "California Civil Code",
     "what": "The statutes behind property, deeds, recording, seller disclosures, leases and escrow.",
     "how": "Days 1 to 5. Look up the section a slide cites; Atty. Langford applies it to the client.",
     "link": "https://leginfo.legislature.ca.gov/faces/codesTOCSelected.xhtml?tocCode=CIV"},
    {"icon": "✍", "name": "E-signature platform (DocuSign)",
     "what": "Sends contracts, addenda and disclosures for electronic signature, with an audit trail of who signed and when.",
     "how": "Days 3 and 4. Prepare envelopes for attorney review; never sign or send without approval."},
    {"icon": "🧾", "name": "IRS FIRPTA guidance",
     "what": "The federal withholding rules when a seller is a foreign person, and the forms the closing needs.",
     "how": "Day 4. Flag any seller who may be a foreign person to Atty. Langford before closing.",
     "link": "https://www.irs.gov/individuals/international-taxpayers/firpta-withholding"},
]


def course_day(d, deck):
    n = d["day"]
    theme, icon = THEME.get(n, (d["title"], "📘"))
    mods = []
    mods += [
        {"id": f"d{n}-deck", "kind": "slides", "deck": deck, "title": deck_title(n), "slides": len(d["slides"])},
    ]
    mods += [
        {"id": f"d{n}-sim", "kind": "practice", "offdeck": "lab", "title": d["practiceLab"]["title"], "label": "Practice Lab",
         "note": f"Five activities on one client file at {FIRM}, about 10 minutes each, scored out of 100. Played in the 🛠 Practice Lab, not on the deck."},
        {"id": f"d{n}-check", "kind": "practice", "sim": f"re{n}-check", "title": "Knowledge Check", "label": "Knowledge Check",
         "note": "Twenty questions on today's lesson, scored out of 100, with feedback on every answer."},
    ]
    if d.get("takeaways"):
        mods.append({"id": f"d{n}-written", "kind": "questions", "title": "Written Scenarios", "label": "Written Scenarios",
                     "naming": f"RE_Day{n}_WrittenScenarios_LastName",
                     "note": "Answer each scenario as you would on the file. The automated grader checks the key concepts.",
                     "questions": written_for(d)})
    return {
        "day": n, "title": d["title"], "theme": theme, "icon": icon,
        "objectives": [objective(o) for o in d["learningOutcomes"]],
        "topics": [{"h": x["title"]} for x in d["sections"] if x["title"].strip().lower() not in ("overview", "wrap-up", "wrap up")],
        "modules": mods,
    }


HEAD = """/* ============================================================
   \U0001f4da The Real Estate Law course, in the CM course's format:
   the dashboard's Day cards → a day's Objectives page (what the trainee
   will be able to do, and the day's outline) → the day's steps, one at a
   time: the Training Agenda, then each module, then Day complete.

   GENERATED by tools/build_platform.py from content/dayN.json. Edit the
   content there and rebuild; don't edit this file by hand.

   day        — the day's number. Progress is saved against it (the trainee
                record's dayProgress[<day>], which the Portal reads), so never
                renumber a day.
   modules    — kind "slides" (the lesson deck, js/cs-decks.js), "guide"
                (the day's Legal Updates), "practice" (the Practice Lab and the
                Knowledge Check, js/re-practice.js) and "files" (handouts).
   ============================================================ */
"""


def main():
    days = load_days()
    if not days:
        sys.exit("no content/day*.json")
    course = dict(COURSE, days=[])
    practice, labs = {}, {}
    for d in days:
        deck = write_deck(d)
        course["days"].append(course_day(d, deck))
        practice.update(practice_for(d))
        labs[str(d["day"])] = lab_for(d)
        print(f"day {d['day']}: {len(d['slides'])} slides, {len(d['practiceLab']['activities'])} activities, {len(d['knowledgeCheck'])} questions, {len(d.get('updates', []))} updates")
    tail = (ROOT / "tools/cs-course-tail.js").read_text(encoding="utf-8")
    (ROOT / "js/cs-course.js").write_text(HEAD + "window.LN_COURSE = " + json.dumps(course, ensure_ascii=False, indent=1) + ";\n\n" + tail, encoding="utf-8")
    (ROOT / "js/re-practice.js").write_text(
        "/* GENERATED by tools/build_platform.py from content/dayN.json (practiceLab, knowledgeCheck). Do not edit by hand.\n"
        "   RE_LAB[N]: Day N Practice Lab (five activities on one client file); re<N>-check: Day N Knowledge Check (20 questions).\n"
        "   All clients, firms and cases are fictional. */\n"
        "Object.assign(window.CS_PRACTICE, " + json.dumps(practice, ensure_ascii=False, indent=1) + ");\n"
        "/* RE_LAB[<day>]: the day's Practice Lab (js/re-lab.js), off the deck: the case file, and five activities, each an\n"
        "   assignment email, the file's emails and documents, and the tasks. */\n"
        "window.RE_LAB = " + json.dumps(labs, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    # 🧰 the tools' state rules and 📁 the case profiles (js/re-tools.js, js/re-profile.js)
    states = []
    for f in sorted((ROOT / "content/tools").glob("states-*.json")):
        states += json.loads(f.read_text(encoding="utf-8"))
    states.sort(key=lambda x: x["name"])
    profiles = {}
    for f in sorted((ROOT / "content/profiles").glob("day*.json"), key=lambda p: int(p.stem[3:])):
        pr = json.loads(f.read_text(encoding="utf-8"))
        if [t["id"] for t in pr["tabs"]] != PROFILE_TABS:
            sys.exit(f"{f.name}: a case profile needs the twelve standard tabs, in order")
        profiles[str(pr["day"])] = pr
    (ROOT / "js/re-tools-data.js").write_text(
        "/* GENERATED by tools/build_platform.py from content/tools/states-*.json and content/profiles/dayN.json. Do not edit by hand.\n"
        "   RE_STATES: each state's real estate mandates for the Know Your Tools simulators (js/re-tools.js).\n"
        "   RE_PROFILES[<day>]: the day's Case Profile dossier (js/re-profile.js). */\n"
        "window.RE_STATES = " + json.dumps(states, ensure_ascii=False, indent=1) + ";\n"
        "window.RE_PROFILES = " + json.dumps(profiles, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"tools: {len(states)} states; case profiles: days {', '.join(profiles)}")
    subprocess.run([sys.executable, str(ROOT / "decks/build_decks.py")], check=True)


if __name__ == "__main__":
    main()
