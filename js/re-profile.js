/* ============================================================
   📁 Case Profile: each day's client file as a dossier, in the LSH Nexus
   Client / Case Profile standard: the hero (emblem, case caption, practice
   area · venue · file no., the posture tagline), twelve tabs in two rows,
   and the dossier card. One screen, no scrolling.
   Data: window.RE_PROFILES[<day>] (js/re-tools-data.js, GENERATED from
   content/profiles/dayN.json by tools/build_platform.py). It agrees with the
   day's Practice Lab exhibits: the same file, the same facts.
   ============================================================ */
(function(){
  const P = () => window.RE_PROFILES || {};
  const ui = { day: null, tab: "first" };
  const days = () => Object.keys(P()).map(Number).sort((a, b) => a - b);
  // **bold** marks a standing rule, a name or a non-negotiable fact (amber)
  const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b class="cp-hl">$1</b>');
  function block(b){
    if(b.p) return `<p>${rich(b.p)}</p>`;
    if(b.list) return `<ul class="cp-list">${b.list.map((x) => `<li>${rich(x)}</li>`).join("")}</ul>`;
    if(b.kv) return `<dl class="cp-kv">${b.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${rich(v)}</dd>`).join("")}</dl>`;
    if(b.table) return `<table class="cp-table"><thead><tr>${b.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    return "";
  }
  function view(){
    const ds = days();
    if(!ds.length) return `<div class="empty">The case profiles aren't built yet.</div>`;
    if(!ds.includes(ui.day)) ui.day = ds[0];
    const c = P()[ui.day], t = c.tabs.find((x) => x.id === ui.tab) || c.tabs[0];
    return `<div class="cp-wrap">
      <div class="cp-files">${ds.map((n) => `<button class="${n === ui.day ? "on" : ""}" onclick="REProfile.pick(${n})">Day ${n} · ${esc(P()[n].caseTitle.split(/\s[—–-]\s/)[0])}</button>`).join("")}</div>
      <section class="cp-hero"><div class="cp-emblem" aria-hidden="true">${c.emblem || "📁"}</div>
        <div><h1>${esc(c.caseTitle)}</h1><p class="cp-sub">${esc(c.subtitle)}</p><p class="cp-posture">“${esc(c.posture)}”</p></div>
        <button class="btn cp-lab" onclick="RELab.open(${ui.day})">🛠 Open the Practice Lab</button></section>
      <nav class="cp-tabs">${c.tabs.map((x) => `<button class="${x.id === t.id ? "on" : ""}" onclick="REProfile.tab('${x.id}')">${x.id === t.id ? "📌 " : ""}${esc(x.label)}</button>`).join("")}</nav>
      <article class="cp-card"><div class="cp-eyebrow">📌 ${esc(t.label)}</div><h2>${esc(t.heading)}</h2><div class="cp-body cp-fit">${t.blocks.map(block).join("")}</div></article>
    </div>`;
  }
  function after(){
    const el = document.querySelector(".cp-fit"); if(!el) return;
    el.style.fontSize = ""; el.style.zoom = ""; let size = parseFloat(getComputedStyle(el).fontSize);
    while(el.scrollHeight > el.clientHeight + 1 && size > 11){ size -= 0.5; el.style.fontSize = size + "px"; }
    // still over at the smallest type (a wider system font): scale the card's body, as the Practice Lab does
    let z = 1; while(el.scrollHeight > el.clientHeight + 1 && z > 0.7){ z -= 0.03; el.style.zoom = z; }
  }
  window.REProfile = { view, after, pick: (n) => { ui.day = n; ui.tab = "first"; if(state.view === "profile") render(); }, tab: (id) => { ui.tab = id; render(); } };
})();
