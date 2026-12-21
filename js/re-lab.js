/* ============================================================
   🛠 The Practice Lab, off the deck, as the EA / PA and CM courses run theirs:
   the Practice Lab page (one card per day: Open Tool) → the day's tool, a
   simulated desk for the real estate legal assistant at the firm:

     ✉ Mail       the supervising attorney's assignment for the activity, and
                  every email on the file (title officer, escrow, the client …)
     📁 Case File  the documents (preliminary report, purchase agreement,
                  closing statement, recording log …)
     📝 Work Order the tasks, one at a time, submitted once: pick one, select
                  all that apply, or put the steps in order. The attorney's
                  review (the right answer and why) comes back on submit.

   Everything fits one screen: the page never scrolls, and a long document
   or task is set in a smaller size until it fits its window (RELab.after).

   Data: window.RE_LAB[<day>] (js/re-practice.js, GENERATED from
   content/dayN.json by tools/build_platform.py).
   Saved in progress:<id>.lab["d<day>"] = { acts: { <activity id>: { ans: [],
   sc: [0..1 per task], done, score } } }. Once all five activities are done,
   the lab's score (their average) goes to progress.practice["d<day>-sim"]
   ({best, last, runs, at}: the Scorecard reads it) and the module is marked
   done in the trainee's dayProgress, as a step on the deck would be.
   ============================================================ */
(function(){
  const LAB = () => window.RE_LAB || {};
  const ATTY = { name: "Atty. Rebecca Langford", mail: "rlangford@langford-re.example.com" };
  const days = () => Object.keys(LAB()).map(Number).sort((a, b) => a - b);
  const lab = (n) => LAB()[String(n)];
  const ui = { day: 1, act: 0, task: 0, pane: "assign", draft: {} };

  // ---------- the record ----------
  function rec(n){
    if(state.isAdmin) return (ui.adminRec = ui.adminRec || {})[n] = (ui.adminRec || {})[n] || { acts: {} };
    state.progress = state.progress || {};
    const all = (state.progress.lab = state.progress.lab || {});
    return (all["d" + n] = all["d" + n] || { acts: {} });
  }
  const actRec = (n, a) => { const r = rec(n); return (r.acts[a.id] = r.acts[a.id] || { ans: [], sc: [] }); };
  const doneActs = (n) => { const L = lab(n); return L ? L.activities.filter((a) => (rec(n).acts[a.id] || {}).done).length : 0; };
  function labScore(n){
    const L = lab(n); if(!L) return null;
    const s = L.activities.map((a) => (rec(n).acts[a.id] || {})).filter((x) => x.done).map((x) => x.score);
    return s.length === L.activities.length ? Math.round(s.reduce((t, v) => t + v, 0) / s.length) : null;
  }
  function statusOf(n){
    const L = lab(n), k = doneActs(n), px = ((state.progress || {}).practice || {})[L.module];
    if(px && k === L.activities.length) return { cls: "done", text: `✓ Completed · best ${px.best}%` };
    if(k || Object.keys(rec(n).acts).length) return { cls: "open", text: `In progress · ${k} of ${L.activities.length} done` };
    return { cls: "new", text: `Not started · ${L.activities.length} activities` };
  }

  // ---------- grading ----------
  // the order task starts shuffled, the same way each time (never already in order)
  function shuffled(items, seed){
    const h = (s) => { let x = 0; for(const c of s + seed) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
    const base = items.map((_, i) => i).sort((a, b) => h(items[a]) - h(items[b]));
    // of the rotations of that order, the one with the fewest steps already in place
    let best = base, fixed = Infinity;
    for(let k = 0; k < base.length; k++){
      const r = base.slice(k).concat(base.slice(0, k)), f = r.filter((v, i) => v === i).length;
      if(f < fixed){ best = r; fixed = f; }
    }
    return best;
  }
  function grade(t, ans){
    if(t.type === "mc") return ans === t.answer ? 1 : 0;
    if(t.type === "multi"){
      const right = new Set(t.answer), got = new Set(ans || []);
      let hit = 0, miss = 0; got.forEach((i) => right.has(i) ? hit++ : miss++);
      return Math.max(0, (hit - miss) / right.size);
    }
    return (ans || []).filter((v, i) => v === i).length / t.items.length;
  }
  const pct = (x) => Math.round(x * 100);

  // ---------- the Practice Lab page ----------
  // As the CM course's 🧪 Practice page: one header line (the any-day links ride in it), a tab for each day,
  // then the chosen day's activities as tiles, each opening on its own activity. The page opens on the
  // trainee's current lab: the first one not finished.
  function list(){
    const all = days();
    const cur = all.find((n) => statusOf(n).cls !== "done") || all[0];
    const sel = all.includes(ui.listDay) ? ui.listDay : cur;
    const tabs = all.map((n) => { const s = state.isAdmin ? "new" : statusOf(n).cls;
      return `<button type="button" role="tab" aria-selected="${n === sel}" class="px-tab${n === sel ? " on" : ""} px-${s}" id="lab-${n}" onclick="RELab.listDay(${n})"><b>Day ${n}${s === "done" ? " ✓" : ""}</b><small>${esc(lab(n).title.replace(/^Practice Lab:\s*/, ""))}</small></button>`; }).join("");
    const L = lab(sel), st = state.isAdmin ? { cls: "new", text: `${L.activities.length} activities` } : statusOf(sel);
    const tiles = L.activities.map((a, i) => {
      const r = rec(sel).acts[a.id] || {}, k = (r.sc || []).filter((x) => x != null).length;
      const state_ = r.done ? `<span class="ok">✓ ${r.score}%</span>` : k ? `<span class="wip">In progress · ${k} of ${a.tasks.length}</span>` : "";
      return `<div class="px-tile${r.done ? " px-done" : ""}" role="button" tabindex="0" onclick="RELab.open(${sel},${i})" onkeydown="if(event.key==='Enter')RELab.open(${sel},${i})">
        <span class="px-k">Activity ${i + 1} of ${L.activities.length} · ~${a.minutes || 10} min</span>
        <b>${esc(a.title)}</b>
        <span class="px-tag">🧪 Skill activity ${i + 1} of ${L.activities.length}</span>
        <p class="px-brief">${esc(a.brief || "")}</p>
        <span class="px-m"><span>📁 ${(a.exhibits || []).length} in the file</span><span>📝 ${a.tasks.length} tasks</span>${state_}<span class="go">Open →</span></span>
      </div>`;
    }).join("");
    const any = `<button class="btn btn-ghost btn-sm" onclick="REProfile.pick(${sel});goto('profile')">📁 Case Profile</button>`
      + `<button class="btn btn-ghost btn-sm" onclick="goto('tools')">🧰 Know Your Tools</button>`
      + `<button class="btn btn-ghost btn-sm" onclick="goto('day',${sel})">📘 Day ${sel} lessons</button>`;
    return `<div class="rl-page px-page">
      <div class="px-head"><h1>🧪 Practice <span>Five client files at Langford Real Estate Law Group: each activity opens at the attorney's desk.</span></h1><div class="px-any">${any}</div></div>
      <div class="px-tabs" role="tablist">${tabs}</div>
      <section class="px-day rl-${st.cls}"><div class="px-dh"><h2>${L.icon} Day ${sel} · ${esc(L.title.replace(/^Practice Lab:\s*/, ""))}</h2><span class="px-prog">${esc(st.text)}</span></div>
        <p class="px-client"><b>Client</b> ${esc(L.caseFile.client)}</p>
        <div class="px-grid">${tiles}</div>
        <div class="px-foot"><p><b>A note before you begin:</b> you are the legal assistant, not the lawyer. Every legal judgment, and every word of advice to a client, is Atty. Langford's. The clients, properties and companies are fictional.</p>
          <button class="btn btn-navy rl-open" onclick="RELab.open(${sel})">${st.cls === "done" ? "Review the lab" : st.cls === "open" ? "Continue the lab →" : "Start the lab →"}</button></div>
      </section></div>`;
  }
  function listDay(n){ ui.listDay = Number(n); render(); }

  // ---------- the tool ----------
  function open(n, act){
    const L = lab(n); if(!L) return;
    ui.day = Number(n); ui.draft = {};
    const first = L.activities.findIndex((a) => !(rec(n).acts[a.id] || {}).done);
    ui.act = act != null ? act : Math.max(0, first);
    pickTask();
    ui.pane = "assign";
    goto("labtool");
  }
  function pickTask(){
    const L = lab(ui.day), a = L.activities[ui.act], r = actRec(ui.day, a);
    const k = a.tasks.findIndex((_, i) => r.sc[i] == null);
    ui.task = r.done || k < 0 ? a.tasks.length : k;   // tasks.length: the activity's report
  }
  function goAct(i){ ui.act = i; ui.draft = {}; pickTask(); ui.pane = "assign"; goto("labtool"); }
  function pane(p){ ui.pane = p; render(); }

  function mailHead(from, to, date, subj){
    return `<div class="rl-mh"><div class="rl-w"><span>From</span><b>${esc(from)}</b></div><div><span>To</span>${esc(to)}</div><div><span>Date</span>${esc(date)}</div><div class="rl-w"><span>Subject</span><b>${esc(subj)}</b></div></div>`;
  }
  // an email exhibit carries its own From / To / Date / Re lines; they become the header
  function mailOf(e){
    const lines = e.content.split("\n"), head = {}, rest = [];
    let inHead = true;
    lines.forEach((ln) => {
      const m = inHead && ln.match(/^(From|To|Cc|Date|Sent|Re|Subject):\s*(.*)$/i);
      if(m){ head[m[1].toLowerCase()] = m[2]; return; }
      if(inHead && !ln.trim() && Object.keys(head).length){ inHead = false; return; }
      inHead = false; rest.push(ln);
    });
    return { from: head.from || e.label.replace(/^Exhibit\s+\d+\s*[-–:]\s*/i, ""), to: head.to || head.cc || "Legal Assistant", date: head.date || head.sent || "", subj: head.re || head.subject || e.label.replace(/^Exhibit\s+\d+\s*[-–:]\s*/i, ""), body: rest.join("\n").trim() };
  }
  function viewer(L, a){
    if(ui.pane === "assign"){
      const ex = a.exhibits.map((e) => `📎 ${e.label}`).join("<br>");
      return `${mailHead(`${ATTY.name} <${ATTY.mail}>`, "You (Legal Assistant)", "Thursday, December 3, 2026", `${L.caseFile.client.split(/[,(]/)[0].trim()}: ${a.title}`)}
        <div class="rl-doc rl-fit">${esc(a.brief)}\n\nWork through the tasks in your Work Order and submit each one. I'll review as you go.\n\n${esc(ATTY.name)}\nLangford Real Estate Law Group\n<span class="rl-att">${ex}</span></div>`;
    }
    if(ui.pane === "file"){
      const c = L.caseFile;
      return `<div class="rl-dochead"><b>📁 Client file</b><span>Langford Real Estate Law Group · Confidential</span></div>
        <div class="rl-doc rl-fit"><b>Client:</b> ${esc(c.client)}\n<b>Matter:</b> ${esc(c.matter)}\n<b>Your role:</b> ${esc(L.role)}\n\n${esc(c.summary)}</div>`;
    }
    const e = a.exhibits[Number(ui.pane.slice(2))];
    if(!e) return "";
    if(e.kind === "mail"){ const m = mailOf(e); return mailHead(m.from, m.to, m.date, m.subj) + `<div class="rl-doc rl-fit">${esc(m.body)}</div>`; }
    return `<div class="rl-dochead"><b>📄 ${esc(e.label)}</b><span>${esc(L.caseFile.client.split(/[,(]/)[0].trim())} file</span><button type="button" class="rl-full" onclick="RELab.read()" title="Read this document at full size">⤢ Full size</button></div><div class="rl-doc rl-paper rl-fit">${esc(e.content)}</div>`;
  }
  function taskHtml(L, a){
    const r = actRec(ui.day, a), n = a.tasks.length;
    if(ui.task >= n){
      const score = r.score, next = L.activities.findIndex((x, i) => i !== ui.act && !(rec(ui.day).acts[x.id] || {}).done), ls = labScore(ui.day);
      return `<div class="rl-bar rl-wobar"><i></i><i></i><i></i><b>📝 Work Order · submitted</b><span>${esc(a.title)}</span></div>
        <div class="rl-report rl-fit">
          <div class="rl-big ${score >= CSScore.PASS ? "ok" : "low"}">${score}%</div>
          <p><b>${score >= CSScore.PASS ? "Atty. Langford: “Good work. This is what I needed.”" : "Atty. Langford: “Let's go over this one again before it goes in the file.”"}</b></p>
          <ol class="rl-tlist">${a.tasks.map((t, i) => `<li><span>${pct(r.sc[i] || 0)}%</span> ${esc(t.prompt.length > 110 ? t.prompt.slice(0, 107) + "…" : t.prompt)}</li>`).join("")}</ol>
          ${ls != null ? `<p class="rl-labscore">🏅 Lab score: <b>${ls}%</b> (all five activities) · saved to your Scorecard</p>` : `<p class="rl-labscore">${doneActs(ui.day)} of ${L.activities.length} activities done. The lab is scored once all five are in.</p>`}
        </div>
        <div class="rl-actions"><button class="btn btn-ghost" onclick="RELab.redo()">↺ Redo this activity</button>${next >= 0 ? `<button class="btn btn-primary" onclick="RELab.goAct(${next})">Next activity →</button>` : `<button class="btn btn-primary" onclick="goto('lab')">Back to the Practice Lab</button>`}</div>`;
    }
    const t = a.tasks[ui.task], sub = r.sc[ui.task] != null, ans = sub ? r.ans[ui.task] : ui.draft[ui.task];
    let body = "";
    if(t.type === "order"){
      const cur = ans || shuffled(t.items, a.id + ui.task);
      if(!sub) ui.draft[ui.task] = cur;
      body = `<ol class="rl-order">${cur.map((v, i) => `<li class="${sub ? (v === i ? "ok" : "bad") : ""}"><span class="rl-on">${i + 1}</span><span class="rl-ot">${esc(t.items[v])}</span>${sub ? (v === i ? "<em>✓</em>" : `<em>✗ #${v + 1}</em>`) : `<span class="rl-mv"><button type="button" aria-label="Move up" ${i === 0 ? "disabled" : ""} onclick="RELab.move(${i},-1)">▲</button><button type="button" aria-label="Move down" ${i === cur.length - 1 ? "disabled" : ""} onclick="RELab.move(${i},1)">▼</button></span>`}</li>`).join("")}</ol>`;
    } else {
      const multi = t.type === "multi", sel = multi ? new Set(ans || []) : ans;
      body = `<div class="rl-opts" role="${multi ? "group" : "radiogroup"}">${t.options.map((o, i) => {
        const on = multi ? sel.has(i) : sel === i, right = multi ? t.answer.includes(i) : t.answer === i;
        const cls = sub ? (right ? "ok" : on ? "bad" : "") : "";
        return `<label class="rl-opt ${on ? "on" : ""} ${cls}"><input type="${multi ? "checkbox" : "radio"}" name="rl-t" ${on ? "checked" : ""} ${sub ? "disabled" : ""} onchange="RELab.pick(${i})"><span class="rl-l">${"ABCDEFGH"[i]}</span><span>${esc(o)}</span>${sub && right ? "<em>✓</em>" : sub && on ? "<em>✗</em>" : ""}</label>`;
      }).join("")}</div>`;
    }
    const kind = t.type === "order" ? "Put these in order (▲ ▼)" : t.type === "multi" ? "Select all that apply" : "Choose one";
    const ready = t.type === "order" || (t.type === "multi" ? (ans || []).length : ans != null);
    return `<div class="rl-bar rl-wobar"><i></i><i></i><i></i><b>📝 Work Order</b><span class="rl-steps">${a.tasks.map((_, i) => `<i class="${r.sc[i] == null ? "" : r.sc[i] === 1 ? "ok" : "low"} ${i === ui.task ? "cur" : ""}">${i + 1}</i>`).join("")}</span></div>
      <div class="rl-task rl-fit"><p class="rl-move">Your move <span>· ${kind}</span></p><p class="rl-q">${esc(t.prompt)}</p>${body}
        ${sub ? `<div class="rl-fb ${r.sc[ui.task] === 1 ? "ok" : "low"}"><b>${r.sc[ui.task] === 1 ? "✓ Correct" : r.sc[ui.task] > 0 ? `Partly right · ${pct(r.sc[ui.task])}%` : "✗ Not this time"}</b> · Atty. Langford's review: ${esc(t.explanation)}</div>` : ""}</div>
      <div class="rl-actions"><span class="rl-dots-note">Task ${ui.task + 1} of ${n}</span>
        ${sub ? `<button class="btn btn-primary" onclick="RELab.nextTask()">${ui.task === n - 1 ? "Send to Atty. Langford →" : "Next task →"}</button>` : `<button class="btn btn-primary" ${ready ? "" : "disabled"} onclick="RELab.submit()">Submit</button>`}</div>`;
  }
  // 🛠 One activity, laid out as the LSH Academy's Practice Lab (the Settlement & Liens course's): the breadcrumb bar
  // (← Back to the Practice Lab · PRACTICE LAB · DAY X · ACTIVITY n OF 5 · title · Return to Day X), the day's activities
  // down the left with each one's status and 🧪 Every activity, and the stage: the activity's title, its badges
  // (Activity n of 5 ●●○○○ · Task n of m · Score so far · 💡 Tips), then the case file beside the work order.
  function tool(){
    const L = lab(ui.day);
    if(!L) return list();
    const a = L.activities[ui.act], r = rec(ui.day), ar0 = actRec(ui.day, a);
    const status = (x) => { const ar = r.acts[x.id] || {}, got = (ar.sc || []).filter((v) => v != null).length;
      return ar.done ? `✓ Done · ${ar.score}%` : got ? `In progress · ${got} of ${x.tasks.length} tasks` : "Not started"; };
    const side = L.activities.map((x, i) => { const ar = r.acts[x.id] || {}; return `<li><button class="rl-pill ${i === ui.act ? "on" : ""} ${ar.done ? "done" : ""}" onclick="RELab.goAct(${i})" aria-current="${i === ui.act ? "step" : "false"}"><span>${ar.done ? "✓" : i + 1}</span><b>${esc(x.title)}</b><small>${status(x)}</small></button></li>`; }).join("");
    const mails = a.exhibits.map((e, i) => e.kind === "mail" ? i : -1).filter((i) => i >= 0), docs = a.exhibits.map((e, i) => e.kind === "doc" ? i : -1).filter((i) => i >= 0);
    // one row of tabs: a short name on the tab, the full one in its tooltip and over the document itself
    const tab = (id, ic, label, full) => `<button class="rl-tab ${ui.pane === id ? "on" : ""}" title="${esc(full || label)}" onclick="RELab.pane('${id}')">${ic} ${esc(label)}</button>`;
    const short = (e) => { const m = e.label.match(/^Exhibit\s+(\d+)/i); return m ? `Ex. ${m[1]}` : e.label.slice(0, 18); };
    const ls = labScore(ui.day), file = L.title.replace(/^Practice Lab:\s*/, "");
    const dots = L.activities.map((x, i) => `<i class="${(r.acts[x.id] || {}).done ? "ok" : i === ui.act ? "cur" : ""}"></i>`).join("");
    const answered = ar0.sc.filter((v) => v != null).length, sofar = pct(ar0.sc.reduce((t, v) => t + (v || 0), 0) / a.tasks.length);
    return `<div class="rl-tool rl-acad">
      <div class="rl-top rl-crumb">
        <button class="btn btn-ghost btn-sm rl-back" onclick="goto('lab')">← Back to the Practice Lab</button>
        <nav class="rl-trail" aria-label="Breadcrumb"><span>Practice Lab</span><i>·</i><span class="rl-kick">Day ${L.day}</span><i>·</i><span>Activity ${ui.act + 1} of ${L.activities.length}</span><i>·</i><h1>${esc(file)}</h1></nav>
        <button class="btn btn-ghost btn-sm rl-ret" onclick="goto('day',${L.day})">Return to Day ${L.day}</button>
      </div>
      <div class="rl-split">
        <aside class="rl-side" aria-label="Day ${L.day}'s activities"><h3>Day ${L.day}'s Activities</h3><ol class="rl-pills">${side}</ol>
          <button type="button" class="rl-every" onclick="goto('lab')">🧪 Every activity</button>
          <div class="rl-res" aria-label="Resources">
            ${window.REProfile ? `<button type="button" onclick="REProfile.pick(${L.day});goto('profile')">📁 Case Profile</button>` : ""}
            ${window.RETools ? `<button type="button" onclick="RETools.open('recorder')">🏛 Recorder</button><button type="button" onclick="RETools.open('assessor')">🗺 Assessor</button><button type="button" onclick="goto('tools')">🧰 All tools</button>` : ""}
          </div>
          <p class="rl-side-foot">${doneActs(ui.day)} of ${L.activities.length} done${ls != null ? ` · <b>Lab ${ls}%</b>` : ""}</p></aside>
        <section class="rl-stagecard">
          <header class="rl-shead"><h2>${esc(a.title)}</h2>
            <div class="rl-badges"><span class="rl-meta">🎯 Activity ${ui.act + 1} of ${L.activities.length} <span class="rl-adots" aria-hidden="true">${dots}</span> Task ${Math.min(ui.task + 1, a.tasks.length)} of ${a.tasks.length} · ~${a.minutes} min</span>
              <span class="rl-sofar">Score so far: ${answered ? sofar + "%" : "0"}</span>
              <button type="button" class="rl-tipsbtn" onclick="RELab.tips()">💡 Tips</button></div></header>
          <div class="rl-work">
            <section class="rl-win rl-mail" aria-label="Case file">
              <div class="rl-bar"><i></i><i></i><i></i><b>📁 Case file</b><span>${esc(L.caseFile.client.split(/[,(]/)[0].trim())} · Langford Real Estate Law Group</span></div>
              <div class="rl-tabs">${tab("assign", "✉", "Assignment", "Atty. Langford: today's assignment")}${mails.map((i) => tab("ex" + i, "✉", short(a.exhibits[i]), a.exhibits[i].label)).join("")}${docs.map((i) => tab("ex" + i, "📄", short(a.exhibits[i]), a.exhibits[i].label)).join("")}${tab("file", "📁", "Client file")}</div>
              <div class="rl-view">${viewer(L, a)}</div>
            </section>
            <section class="rl-win rl-wo" aria-label="Work order">${taskHtml(L, a)}</section>
          </div>
        </section>
      </div>
    </div>`;
  }
  // ⤢ the open document at reading size: the whole page in columns, no scrolling
  function read(){
    const L = lab(ui.day), a = L.activities[ui.act], e = a.exhibits[Number(String(ui.pane).slice(2))];
    if(!e) return;
    overlay(`<div class="mh-day">📄 ${esc(L.caseFile.client.split(/[,(]/)[0].trim())} file · Day ${L.day}</div><div class="mh-title">${esc(e.label)}</div>`, `<div class="rl-read">${esc(e.content)}</div>`);
    const el = document.querySelector(".rl-read"), box = el && el.closest(".overlay-body");
    if(!el || !box) return;
    for(const n of [1, 2, 3]){ el.style.columnCount = n; if(box.scrollHeight <= box.clientHeight + 1) return; }
    let f = 16; while(box.scrollHeight > box.clientHeight + 1 && f > 12){ f -= 0.5; el.style.fontSize = f + "px"; }
  }
  // 💡 Tips: what the attorney wants from this activity, where the deck covers it, and how it is graded
  function tips(){
    const L = lab(ui.day), a = L.activities[ui.act], sl = a.slides || [];
    overlay(`<div class="mh-day">💡 Tips · Day ${L.day} · Activity ${ui.act + 1}</div><div class="mh-title">${esc(a.title)}</div>`,
      `<ul class="rl-tiplist"><li><b>The assignment:</b> ${esc(a.brief)}</li>
        ${sl.length ? `<li><b>Review first:</b> slides ${sl[0]}–${sl[sl.length - 1]} of the Day ${L.day} deck.</li>` : ""}
        <li><b>Read every exhibit</b> (the tabs over the mail window) before you answer; the answers are in the file.</li>
        <li><b>Grading:</b> each task is scored when you submit it; an order task earns credit for each step in place, a “select all” task loses credit for a wrong pick. ${CSScore.PASS}% passes.</li>
        <li><b>Stay in your lane:</b> you organize and flag; ${esc(ATTY.name)} gives the legal advice.</li></ul>`);
  }

  // ---------- actions ----------
  function cur(){ const L = lab(ui.day), a = L.activities[ui.act]; return { L, a, t: a.tasks[ui.task], r: actRec(ui.day, a) }; }
  function pick(i){
    const { t } = cur();
    if(t.type === "multi"){ const s = new Set(ui.draft[ui.task] || []); s.has(i) ? s.delete(i) : s.add(i); ui.draft[ui.task] = [...s].sort((x, y) => x - y); }
    else ui.draft[ui.task] = i;
    render();
  }
  function move(i, d){
    const arr = (ui.draft[ui.task] || []).slice(), j = i + d;
    if(j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]]; ui.draft[ui.task] = arr; render();
  }
  function submit(){
    const { t, r } = cur(), ans = ui.draft[ui.task];
    if(ans == null) return;
    r.ans[ui.task] = ans; r.sc[ui.task] = grade(t, ans);
    save(); render();
  }
  function nextTask(){
    const { L, a, r } = cur();
    if(ui.task < a.tasks.length - 1){ ui.task++; render(); return; }
    r.done = true; r.score = pct(r.sc.reduce((s, v) => s + (v || 0), 0) / a.tasks.length); r.at = new Date().toISOString();
    ui.task = a.tasks.length;
    const ls = labScore(ui.day);
    if(ls != null) finishLab(L, ls);
    save(); render();
  }
  function redo(){
    const { a } = cur();
    rec(ui.day).acts[a.id] = { ans: [], sc: [] };
    ui.draft = {}; ui.task = 0; ui.pane = "assign"; save(); render();
  }
  // all five in: the lab's score to the Scorecard, and the module done on the day, as a step on the deck would be
  function finishLab(L, score){
    if(state.isAdmin || !state.trainee) return;
    const px = (state.progress.practice = state.progress.practice || {}), old = px[L.module] || {};
    px[L.module] = { best: Math.max(old.best || 0, score), last: score, runs: (old.runs || 0) + 1, at: new Date().toISOString(), lab: true };
    const d = dayByNum(L.day), dp = state.trainee.dayProgress, p = Object.assign({}, dp[L.day] || {});
    p.modules = Object.assign({}, p.modules || {}, { [L.module]: true });
    const lastStep = stepsOf(d).length - 1;
    if(!p.done && (p.step || 0) >= lastStep && d.modules.every((m) => p.modules[m.id])){ p.done = true; p.doneAt = new Date().toISOString(); toast(`Day ${L.day} completed. Nice work!`); }
    else toast(`Practice Lab done: ${score}%. Saved to your Scorecard.`);
    dp[L.day] = p; state.trainee.lastActive = new Date().toISOString();
    saveTrainee();
  }
  function save(){ if(!state.isAdmin) saveProgress(); }

  // one screen: a window's text steps down in size until it fits (never below 11px)
  function after(){
    if(!document.querySelector(".rl-tool,.rl-page")) return;
    document.querySelectorAll(".rl-fit").forEach((el) => {
      el.style.fontSize = "";
      let size = parseFloat(getComputedStyle(el).fontSize);
      while(el.scrollHeight > el.clientHeight + 1 && size > 10){ size -= 0.5; el.style.fontSize = size + "px"; }
      el.style.zoom = ""; let z = 1;   // still too long (a 24-line statement on a small window): scale the window's content
      while(el.scrollHeight > el.clientHeight + 1 && z > 0.52){ z -= 0.04; el.style.zoom = z; }
    });
  }
  let rz = null;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(after, 120); });

  // 🧪 Next activity (the dashboard's pill, as in CM): the first activity, Day 1 first, not finished yet
  function next(){
    for(const n of days()){ const L = lab(n), i = L.activities.findIndex((a) => !(rec(n).acts[a.id] || {}).done);
      if(i >= 0) return { day: n, act: i, title: L.activities[i].title, file: L.title.replace(/^Practice Lab:\s*/, "") }; }
    return null;
  }
  window.RELab = { list, listDay, next, tool, tips, read, open, goAct, pane, pick, move, submit, nextTask, redo, after, has: (n) => !!lab(n), status: statusOf, grade };
})();
