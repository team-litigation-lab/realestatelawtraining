/* ============================================================
   🧰 Know Your Tools: the real estate legal assistant's websites, built in
   as simulators (generalized, not copies of any one county's site), with a
   state picker. Choose a state and every tool shows that state's mandates,
   forms and restrictions (window.RE_STATES, js/re-tools-data.js, GENERATED
   from content/tools/states-*.json by tools/build_platform.py).

     🗂 Client File        the firm's matters (the Practice Lab files)
     🏛 Recorder           official records search and document index
     🗺 Assessor           parcel look-up: owner, values, exemption
     💵 Tax Collector      secured tax bill: installments and status
     📘 State Code         the state's rules by topic, with the official link
     ✍️ E-signature        build and send an envelope; the audit trail
     🧾 FIRPTA             federal withholding check (and the state's)

   The records, parcels and bills are a training sandbox ("Sample County"):
   fictional, and never the Practice Lab's case files.
   ============================================================ */
(function(){
  const STATES = () => window.RE_STATES || [];
  const TOOLS = [
    { id: "file", icon: "🗂", name: "Client File", site: "Case management" },
    { id: "recorder", icon: "🏛", name: "Recorder", site: "County records" },
    { id: "assessor", icon: "🗺", name: "Assessor", site: "Parcel look-up" },
    { id: "tax", icon: "💵", name: "Tax Collector", site: "Property tax bills" },
    { id: "code", icon: "📘", name: "State Code", site: "Statutes" },
    { id: "esign", icon: "✍️", name: "E-signature", site: "Envelopes" },
    { id: "firpta", icon: "🧾", name: "FIRPTA", site: "Withholding" },
  ];
  const ui = { tool: "file", q: "", hit: null, doc: null, topic: "deed", env: null, fp: { price: "", foreign: "no", res: "no" } };
  const KEY = "re.toolState";
  function stateCode(){ try{ return localStorage.getItem(KEY) || "CA"; }catch(e){ return "CA"; } }
  function st(){ const c = stateCode(); return STATES().find((s) => s.code === c) || STATES().find((s) => s.code === "CA") || { code: "CA", name: "California" }; }
  function setState(c){ try{ localStorage.setItem(KEY, c); }catch(e){} ui.hit = null; ui.doc = null; render(); }

  // ---------- the sandbox: Sample County ----------
  const PARCELS = [
    { apn: "4410-022-015", situs: "118 Linden Court", owner: "Marguerite A. Solis", use: "Single-family residence", land: 212000, impr: 341500, year: 1958, sqft: 1480, exempt: true, vest: "Marguerite A. Solis, a widow",
      docs: [["2009-0412277", "2009-04-17", "Deed", "Harlan R. Pike; Joan Pike", "Marguerite A. Solis; Daniel Solis", 2],
             ["2009-0412278", "2009-04-17", "Deed of trust / mortgage", "Marguerite A. Solis; Daniel Solis", "Westfield Savings Bank", 18],
             ["2021-1180034", "2021-06-02", "Affidavit of death", "Daniel Solis (decedent)", "Marguerite A. Solis", 3],
             ["2024-0094551", "2024-02-09", "Release / reconveyance", "Westfield Savings Bank", "Marguerite A. Solis", 1]],
      bill: [2189.42, 2189.42], paid: [true, false] },
    { apn: "4410-031-007", situs: "47 Harbor View Road", owner: "Kestrel Bay Holdings LLC", use: "Duplex (2 units)", land: 388000, impr: 402750, year: 1972, sqft: 2210, exempt: false, vest: "Kestrel Bay Holdings LLC, a limited liability company",
      docs: [["2018-0771902", "2018-09-28", "Deed", "Oren and Lila Vance", "Kestrel Bay Holdings LLC", 3],
             ["2018-0771903", "2018-09-28", "Deed of trust / mortgage", "Kestrel Bay Holdings LLC", "Coastline Commercial Lending", 22],
             ["2025-0533180", "2025-07-15", "Mechanics lien", "Summit Roofing Co.", "Kestrel Bay Holdings LLC", 2]],
      bill: [4877.10, 4877.10], paid: [false, false], late: true },
    { apn: "4415-008-112", situs: "902 Orchard Lane, Unit 4", owner: "Priya and Samuel Okoro", use: "Condominium", land: 145000, impr: 289000, year: 2004, sqft: 1105, exempt: true, vest: "Priya Okoro and Samuel Okoro, as joint tenants",
      docs: [["2004-1100210", "2004-11-30", "Declaration of CC&Rs", "Orchard Lane Partners", "—", 64],
             ["2016-0300718", "2016-03-11", "Deed", "Tamsin Reyes", "Priya Okoro; Samuel Okoro", 2],
             ["2016-0300719", "2016-03-11", "Deed of trust / mortgage", "Priya Okoro; Samuel Okoro", "Harborline Home Loans", 16],
             ["2026-0201145", "2026-03-03", "Notice of delinquent assessment", "Orchard Lane HOA", "Priya Okoro; Samuel Okoro", 2]],
      bill: [1712.88, 1712.88], paid: [true, true] },
    { apn: "4420-117-030", situs: "15 Quarry Hill Drive", owner: "Theodore J. Lark, Trustee", use: "Single-family residence", land: 512000, impr: 618200, year: 1989, sqft: 2960, exempt: false, vest: "Theodore J. Lark, Trustee of the Lark Living Trust dated May 2, 2012",
      docs: [["2012-0533067", "2012-05-09", "Deed (to trust)", "Theodore J. Lark", "Theodore J. Lark, Trustee", 3],
             ["2019-0218843", "2019-02-21", "Easement", "Theodore J. Lark, Trustee", "Sample County Water District", 4],
             ["2023-0855120", "2023-10-04", "Abstract of judgment", "Fairmont Credit Union", "Theodore Lark", 2]],
      bill: [6420.55, 6420.55], paid: [true, false] },
  ];
  const money = (v) => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const find = (q) => { q = String(q || "").trim().toLowerCase(); if(!q) return []; return PARCELS.filter((p) => [p.apn, p.situs, p.owner, p.vest, ...p.docs.map((d) => d.join(" "))].join(" ").toLowerCase().includes(q)); };
  const host = (s, sub) => `${sub}.samplecounty.${s.code.toLowerCase()}.gov.example`;

  // the state's rules, beside every tool
  function rulePanel(rows){
    const s = st();
    return `<aside class="kt-rules"><div class="kt-rh">📌 ${esc(s.name)} · mandates &amp; restrictions</div>
      ${rows.filter((r) => s[r[0]] != null && s[r[0]] !== "").map(([k, label]) => `<div class="kt-rule"><b>${esc(label)}</b><p>${esc(typeof s[k] === "boolean" ? (s[k] ? "Yes: a community property state. Check how the owners hold title and whether both spouses must sign." : "No: not a community property state.") : s[k])}</p></div>`).join("")}
      ${s.verify ? `<p class="kt-verify">Verify before relying on it: ${esc(s.verify)}</p>` : ""}
      <p class="kt-verify">Rules summarized for training as of December 2026. Check the official source; the attorney decides how a rule applies.</p></aside>`;
  }
  function browser(sub, path, body){
    return `<div class="kt-browser"><div class="kt-chrome"><i></i><i></i><i></i><span class="kt-url">🔒 https://${esc(host(st(), sub))}/${esc(path)}</span></div><div class="kt-page">${body}</div></div>`;
  }
  function search(ph, label){
    return `<form class="kt-search" onsubmit="event.preventDefault();RETools.search(this.q.value)"><input name="q" value="${esc(ui.q)}" placeholder="${esc(ph)}" aria-label="${esc(label)}"><button class="btn btn-primary" type="submit">Search</button>
      <span class="kt-try">Try: ${PARCELS.slice(0, 3).map((p) => `<button type="button" onclick="RETools.search('${p.apn}')">${p.apn}</button>`).join("")}<button type="button" onclick="RETools.search('Okoro')">Okoro</button></span></form>`;
  }

  // ---------- each tool ----------
  const tool = {
    file(){
      const labs = window.RE_LAB || {};
      const rows = Object.keys(labs).map((n) => { const L = labs[n]; return `<tr><td class="mono">${esc(((((window.RE_PROFILES || {})[n] || {}).subtitle || "").match(/LREL?-\d{2}-\d+/) || ["—"])[0])}</td><td><b>${esc(L.caseFile.client.split(/[,(]/)[0].trim())}</b><br><small>${esc(L.caseFile.matter.slice(0, 120))}${L.caseFile.matter.length > 120 ? "…" : ""}</small></td><td>Day ${n}</td>
        <td class="kt-acts"><button class="btn btn-sm btn-navy" onclick="goto('profile');RETools.profile(${n})">📁 Case Profile</button><button class="btn btn-sm btn-ghost" onclick="RELab.open(${n})">🛠 Lab</button></td></tr>`; }).join("");
      return browser("matters", "matters?assigned=me", `<div class="kt-h"><b>🗂 Matters assigned to you</b><span>Langford Real Estate Law Group · Atty. Rebecca Langford, supervising</span></div>
        <table class="kt-table"><thead><tr><th>File no.</th><th>Client · matter</th><th>Lab</th><th></th></tr></thead><tbody>${rows}</tbody></table>
        <p class="kt-tip">The client file is the file of record: parties, property, escrow and title numbers, the deadline calendar, documents and the communications log. Log every call and email the day it happens.</p>`)
        + rulePanel([["closing", "Who closes the sale"], ["disclosure", "Seller disclosures"]]);
    },
    recorder(){
      const s = st(), hits = find(ui.q);
      const docs = hits.flatMap((p) => p.docs.map((d) => ({ p, d })));
      const detail = ui.doc ? (() => { const { p, d } = ui.doc; return `<div class="kt-doc"><div class="kt-h"><b>📄 Document ${esc(d[0])}</b><button class="btn btn-sm btn-ghost" onclick="RETools.doc(null)">✕</button></div>
        <dl><dt>Document type</dt><dd>${esc(d[2])}</dd><dt>Recorded</dt><dd>${esc(d[1])}</dd><dt>Grantor / from</dt><dd>${esc(d[3])}</dd><dt>Grantee / to</dt><dd>${esc(d[4])}</dd><dt>APN</dt><dd class="mono">${esc(p.apn)}</dd><dt>Pages</dt><dd>${d[5]}</dd></dl>
        <p class="kt-tip">Order a certified copy for court or the client's permanent file; a conformed copy (the recording stamp on your copy) is not certified.</p></div>`; })() : "";
      return browser("recorder", "official-records/search", `<div class="kt-h"><b>🏛 Official Records · Grantor–Grantee Index</b><span>${esc(s.name)} county recording office (sandbox)</span></div>
        ${search("Name, APN or document number", "Search official records")}
        ${ui.q && !docs.length ? `<p class="kt-empty">No recorded documents match “${esc(ui.q)}”. Check the spelling, try the last name only, or search by APN.</p>` : ""}
        ${docs.length ? `<table class="kt-table"><thead><tr><th>Doc no.</th><th>Recorded</th><th>Type</th><th>Grantor</th><th>Grantee</th></tr></thead><tbody>${docs.map(({ p, d }, i) => `<tr class="kt-click" onclick="RETools.doc('${p.apn}',${p.docs.indexOf(d)})"><td class="mono">${esc(d[0])}</td><td class="mono">${esc(d[1])}</td><td>${esc(d[2])}</td><td>${esc(d[3])}</td><td>${esc(d[4])}</td></tr>`).join("")}</tbody></table>` : ""}
        ${detail}`) + rulePanel([["recording", "Recording"], ["deed", "Deeds"], ["transferTax", "Transfer tax"]]);
    },
    assessor(){
      const s = st(), p = ui.hit || (ui.q ? find(ui.q)[0] : null);
      const body = p ? `<div class="kt-parcel"><div class="kt-h"><b>🗺 Parcel ${esc(p.apn)}</b><span>${esc(p.use)}</span></div>
        <dl><dt>Situs address</dt><dd>${esc(p.situs)}, Sample City</dd><dt>Owner of record</dt><dd>${esc(p.owner)}</dd><dt>Year built · size</dt><dd>${p.year} · ${p.sqft.toLocaleString()} sq ft</dd>
        <dt>Land</dt><dd>${usd(p.land)}</dd><dt>Improvements</dt><dd>${usd(p.impr)}</dd><dt>Total assessed</dt><dd><b>${usd(p.land + p.impr)}</b></dd>
        <dt>Homestead / homeowner exemption</dt><dd>${p.exempt ? "Claimed" : "Not claimed"}</dd></dl>
        <p class="kt-tip">The owner of record here must match the vesting on the title report and the seller on the contract. A mismatch goes to the attorney.</p></div>`
        : `<p class="kt-empty">Search by APN, address or owner to see a parcel.</p>`;
      return browser("assessor", "parcel", `<div class="kt-h"><b>🗺 Assessor · Property Information</b><span>${esc(s.name)} (sandbox)</span></div>${search("APN, address or owner", "Parcel search")}${body}`)
        + rulePanel([["propertyTax", "Assessment, exemptions & bills"], ["community", "Community property"]]);
    },
    tax(){
      const s = st(), p = ui.hit || (ui.q ? find(ui.q)[0] : null);
      const body = p ? `<div class="kt-h"><b>💵 Secured bill · APN ${esc(p.apn)}</b><span>${esc(p.situs)}</span></div>
        <table class="kt-table"><thead><tr><th>Installment</th><th>Amount</th><th>Status</th></tr></thead><tbody>${p.bill.map((a, i) => `<tr><td>${i ? "Second" : "First"}</td><td>${money(a)}</td><td>${p.paid[i] ? '<span class="kt-ok">Paid</span>' : p.late && i === 0 ? '<span class="kt-bad">Delinquent · penalty added</span>' : '<span class="kt-open">Open</span>'}</td></tr>`).join("")}</tbody></table>
        <p class="kt-tip">On a sale, open or delinquent taxes are paid or prorated through escrow / the closing statement: note each installment's status and its delinquency date for the attorney.</p>`
        : `<p class="kt-empty">Search by APN or address to see the bill.</p>`;
      return browser("treasurer", "secured-tax/bill", `<div class="kt-h"><b>💵 Tax Collector · Pay or look up a bill</b><span>${esc(s.name)} (sandbox)</span></div>${search("APN or address", "Tax bill search")}${body}`)
        + rulePanel([["propertyTax", "When taxes are due"], ["transferTax", "Transfer tax at sale"]]);
    },
    code(){
      const s = st();
      const topics = [["deed", "Deeds & conveyancing"], ["recording", "Recording"], ["transferTax", "Transfer tax"], ["disclosure", "Seller disclosures"], ["landlord", "Landlord & tenant"], ["notary", "Notaries & RON"], ["foreclosure", "Foreclosure"], ["closing", "Closings"], ["propertyTax", "Property tax"], ["community", "Marital property"]];
      const t = topics.find((x) => x[0] === ui.topic) || topics[0], v = s[t[0]];
      return browser("law", "code", `<div class="kt-h"><b>📘 ${esc((s.statutes && s.statutes.label) || s.name + " statutes")}</b>${s.statutes && s.statutes.url ? `<a class="btn btn-sm btn-primary" href="${esc(s.statutes.url)}" target="_blank" rel="noopener">Official site ↗</a>` : ""}</div>
        <div class="kt-code"><nav>${topics.map(([k, l]) => `<button class="${k === t[0] ? "on" : ""}" onclick="RETools.topic('${k}')">${esc(l)}</button>`).join("")}</nav>
        <article><h3>${esc(s.name)} · ${esc(t[1])}</h3><p>${esc(typeof v === "boolean" ? (v ? `${s.name} is a community property state: property acquired during marriage is presumed community property, so check how title is held and whether both spouses must sign.` : `${s.name} is not a community property state. Spousal (homestead or marital) rights can still require a spouse's signature: flag it for the attorney.`) : v || "No summary for this topic yet.")}</p>
        <p class="kt-tip">Look the rule up in the official code before you rely on it, cite the section in your note, and leave the legal conclusion to the attorney.</p></article></div>`)
        + rulePanel([["notary", "Notarization"], ["foreclosure", "Foreclosure"]]);
    },
    esign(){
      const s = st(), e = ui.env || (ui.env = { doc: "", signers: [{ name: "", email: "", order: 1 }], sent: false, err: [] });
      const DOCS = ["Purchase agreement addendum v3_FINAL (attorney approved)", "Purchase agreement addendum v2 (draft)", "Grant / warranty deed (needs notary)", "Seller disclosure statement"];
      if(e.sent) return browser("esign", "envelopes/sent", `<div class="kt-h"><b>✍️ Envelope sent</b><button class="btn btn-sm btn-ghost" onclick="RETools.envReset()">New envelope</button></div>
        <ol class="kt-audit"><li><b>${new Date().toLocaleString()}</b> Envelope created: ${esc(e.doc)}</li>${e.signers.map((r) => `<li>Routed to <b>${esc(r.name)}</b> &lt;${esc(r.email)}&gt; · signing order ${r.order}</li>`).join("")}<li>Certificate of completion will be saved to the client file when all have signed.</li></ol>
        <p class="kt-tip">Track it until complete; never sign for anyone, and send only the version the attorney approved.</p>`) + rulePanel([["notary", "Notarization"]]);
      return browser("esign", "envelopes/new", `<div class="kt-h"><b>✍️ New envelope</b><span>${esc(s.name)} matter</span></div>
        <div class="kt-form"><label>1 · Document<select onchange="RETools.env('doc',this.value)"><option value="">Choose a document…</option>${DOCS.map((d) => `<option ${e.doc === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
        <div>2 · Recipients (in signing order)${e.signers.map((r, i) => `<div class="kt-row"><span class="mono">${i + 1}</span><input placeholder="Full name" value="${esc(r.name)}" oninput="RETools.signer(${i},'name',this.value)"><input placeholder="email@example.com" value="${esc(r.email)}" oninput="RETools.signer(${i},'email',this.value)"></div>`).join("")}
          <button class="btn btn-sm btn-ghost" onclick="RETools.addSigner()">＋ Add recipient</button></div>
        ${e.err.length ? `<ul class="kt-errs">${e.err.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <button class="btn btn-primary" onclick="RETools.send()">Send envelope</button></div>`) + rulePanel([["notary", "Notarization"], ["deed", "Deed formalities"]]);
    },
    firpta(){
      const s = st(), f = ui.fp, price = Number(String(f.price).replace(/[^0-9.]/g, "")) || 0;
      let rate = 0, why = "Enter the amount realized (usually the sales price).";
      if(price){
        if(f.foreign === "no"){ rate = 0; why = "A U.S. person seller signs a certification of non-foreign status (under penalty of perjury): no federal FIRPTA withholding. If anything suggests otherwise, flag it before closing."; }
        else if(f.res === "yes" && price <= 300000){ rate = 0; why = "Exception: amount realized $300,000 or less and the buyer will live in it as a residence."; }
        else if(f.res === "yes" && price <= 1000000){ rate = 10; why = "Reduced rate: amount realized over $300,000 up to $1,000,000 and the buyer will live in it as a residence."; }
        else { rate = 15; why = "The general rate: 15% of the amount realized."; }
      }
      const ca = s.code === "CA";
      return browser("withholding", "firpta", `<div class="kt-h"><b>🧾 FIRPTA withholding check</b><a class="btn btn-sm btn-ghost" href="https://www.irs.gov/individuals/international-taxpayers/firpta-withholding" target="_blank" rel="noopener">IRS guidance ↗</a></div>
        <div class="kt-form kt-fp"><label>Amount realized<input inputmode="decimal" placeholder="985000" value="${esc(f.price)}" onchange="RETools.fp('price',this.value)"></label>
        <label>Is the seller a foreign person?<select onchange="RETools.fp('foreign',this.value)"><option value="no" ${f.foreign === "no" ? "selected" : ""}>No (U.S. person)</option><option value="yes" ${f.foreign === "yes" ? "selected" : ""}>Yes or unsure</option></select></label>
        <label>Buyer will use it as a residence?<select onchange="RETools.fp('res',this.value)"><option value="no" ${f.res === "no" ? "selected" : ""}>No</option><option value="yes" ${f.res === "yes" ? "selected" : ""}>Yes</option></select></label></div>
        <div class="kt-result"><b>${price ? `Federal withholding: ${rate}%${rate ? ` · ${money(price * rate / 100)}` : ""}` : "—"}</b><p>${esc(why)}</p>
        ${rate ? "<p>The buyer (through escrow / the closing agent) withholds and remits with Forms 8288 and 8288-A within 20 days of the transfer.</p>" : ""}
        <p><b>${esc(s.name)}:</b> ${ca ? "California also requires withholding of 3 1/3% of the sales price (or an elected alternative) on many sales unless an exemption applies, reported on FTB Form 593: escrow needs both sellers' Form 593 before closing." : `Check whether ${esc(s.name)} requires its own withholding on sales by nonresident sellers.`}</p>
        <p class="kt-tip">You flag and gather; the attorney and the seller's tax adviser decide. Never tell a seller which box to tick.</p></div>`) + rulePanel([["closing", "Who closes the sale"]]);
    },
  };

  // ---------- the page ----------
  function view(){
    const s = st(), t = TOOLS.find((x) => x.id === ui.tool) || TOOLS[0];
    return `<div class="kt-wrap">
      <div class="kt-top"><div><span class="kt-kick">Know Your Tools · Simulators</span><h1>${t.icon} ${esc(t.name)} <small>${esc(t.site)}</small></h1></div>
        <label class="kt-state">📍 State <select onchange="RETools.setState(this.value)">${(STATES().length ? STATES() : [s]).map((x) => `<option value="${x.code}" ${x.code === s.code ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label></div>
      <div class="kt-tabs">${TOOLS.map((x) => `<button class="${x.id === t.id ? "on" : ""}" onclick="RETools.open('${x.id}')">${x.icon} ${esc(x.name)}</button>`).join("")}</div>
      <div class="kt-body">${tool[t.id]()}</div></div>`;
  }
  // the bar above the day cards on the dashboard
  function bar(){
    return `<section class="kt-bar" aria-label="Know Your Tools"><div class="kt-bar-h"><span>🧰</span><div><b>Know Your Tools</b><small>Practice on the sites you'll use every day · state: ${esc(st().name)}</small></div></div>
      <div class="kt-bar-tools">${TOOLS.map((x) => `<button onclick="RETools.open('${x.id}')"><span>${x.icon}</span>${esc(x.name)}</button>`).join("")}</div></section>`;
  }
  function open(id){ ui.tool = id; ui.doc = null; if(state.view !== "tools") goto("tools"); else render(); }
  function doSearch(q){ ui.q = q; ui.doc = null; ui.hit = find(q)[0] || null; render(); }
  function doc(apn, i){ if(apn == null){ ui.doc = null; } else { const p = PARCELS.find((x) => x.apn === apn); ui.doc = { p, d: p.docs[i] }; } render(); }
  function send(){
    const e = ui.env; e.err = [];
    if(!e.doc) e.err.push("Choose the document to send.");
    if(/v2|draft/i.test(e.doc)) e.err.push("That is a draft version. Send only the version the attorney approved.");
    if(/notary/i.test(e.doc)) e.err.push("A deed must be acknowledged before a notary to be recorded: an e-signature alone won't do. Ask the attorney how it will be notarized.");
    e.signers.forEach((r, i) => { if(!r.name.trim()) e.err.push(`Recipient ${i + 1} needs a name.`); if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(r.email.trim())) e.err.push(`Recipient ${i + 1}'s email doesn't look right: check it against the client file.`); });
    if(!e.err.length) e.sent = true;
    render();
  }
  // one screen: a window's text steps down until it fits (never below 11px)
  function after(){
    document.querySelectorAll(".kt-page,.kt-rules").forEach((el) => {
      el.style.fontSize = ""; [...el.querySelectorAll(".kt-rule p,.kt-table,.kt-code article p")].forEach((x) => { x.style.fontSize = ""; });
      let k = 1;
      while(el.scrollHeight > el.clientHeight + 1 && k > 0.7){ k -= 0.05; el.style.fontSize = (k * 100) + "%"; el.querySelectorAll(".kt-rule p,.kt-table,.kt-code article p").forEach((x) => { x.style.fontSize = (k * 100) + "%"; }); }
    });
  }
  window.RETools = { after, view, bar, open, setState, search: doSearch, doc, topic: (k) => { ui.topic = k; render(); },
    env: (k, v) => { ui.env[k] = v; ui.env.err = []; render(); }, signer: (i, k, v) => { ui.env.signers[i][k] = v; },
    addSigner: () => { ui.env.signers.push({ name: "", email: "", order: ui.env.signers.length + 1 }); render(); }, send, envReset: () => { ui.env = null; render(); },
    fp: (k, v) => { ui.fp[k] = v; render(); }, profile: (n) => window.REProfile && REProfile.pick(n), state: st, tools: TOOLS };
})();
