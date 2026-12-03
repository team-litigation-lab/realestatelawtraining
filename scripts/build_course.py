"""Merge content/dayN.json into data/course.js (window.COURSE) and validate it."""
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
days, errors = [], []
for f in sorted((root / "content").glob("day*.json"), key=lambda p: int(p.stem[3:])):
    d = json.loads(f.read_text(encoding="utf-8"))
    n = d["day"]
    count = len(list((root / f"assets/slides/day{n}").glob("*.webp")))
    if len(d["slides"]) != count:
        errors.append(f"day{n}: {len(d['slides'])} slide entries vs {count} images")
    lab, kc, tk = d.get("practiceLab"), d.get("knowledgeCheck", []), d.get("takeaways", [])
    if len(kc) != 20: errors.append(f"day{n}: knowledgeCheck has {len(kc)} questions, expected 20")
    if len(tk) != 2: errors.append(f"day{n}: takeaways has {len(tk)} prompts, expected 2")
    if not lab or len(lab.get("activities", [])) != 5: errors.append(f"day{n}: practiceLab needs 5 activities")
    items = kc + [t for a in (lab or {}).get("activities", []) for t in a["tasks"]]
    for q in items:
        refs = [q.get("slideRef")] if q.get("slideRef") else []
        if any(not 1 <= r <= len(d["slides"]) for r in refs): errors.append(f"day{n}: slideRef out of range in {q.get('q') or q.get('prompt')}")
        if q.get("type") == "order":
            if len(q["items"]) < 3: errors.append(f"day{n}: order task too short: {q['prompt']}")
            continue
        ans = q["answer"] if isinstance(q["answer"], list) else [q["answer"]]
        if any(a >= len(q["options"]) for a in ans):
            errors.append(f"day{n}: answer out of range in {q.get('q') or q.get('prompt')}")
    d.pop("quiz", None); d.pop("lab", None)
    for u in d.get("updates", []):
        if any(not 1 <= s <= len(d["slides"]) for s in u["slides"]):
            errors.append(f"day{n}: update '{u['title']}' points at a missing slide")
        for s in u["slides"]:
            if not (root / f"assets/slides/original/day{n}/{s}.webp").exists():
                errors.append(f"day{n}: update '{u['title']}' slide {s} has no archived original (add a patch in content/slide_revisions/day{n}.json and run tools/revise_slides.py)")
    days.append(d)
if errors:
    sys.exit("\n".join(errors))
out = "window.COURSE = " + json.dumps({"reviewedOn": "December 3, 2026", "days": days}, ensure_ascii=False, separators=(",", ":")) + ";\n"
(root / "data").mkdir(exist_ok=True)
(root / "data/course.js").write_text(out, encoding="utf-8")
print(f"wrote data/course.js: {len(days)} days, {sum(len(d['slides']) for d in days)} slides")
