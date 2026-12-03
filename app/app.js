/* Pilot to Practice: single-page app. Plain JavaScript, no libraries, works from file://.
 * The rules live in rules.js, the indicator definitions in meta.js, the CSV import in data.js
 * and browser saving in store.js. This file only draws screens and wires inputs.
 * Route: #page or #page?case=b
 */
(function () {
  const M = window.PPMeta, R = window.PPRules, D = window.PPData, S = window.PPStore, SAMPLE = window.PPSample;
  const view = document.getElementById("view");
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const esc = (s) => String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LABEL = { red: "Red", amber: "Amber", green: "Green" };
  const GLYPH = { red: "\u2715", amber: "\u25B2", green: "\u2713" };
  const dot = (c) => '<span class="dot ' + c + '" title="' + LABEL[c] + '">' + GLYPH[c] + "</span>";
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  const state = {
    page: "about", caseKey: "a",
    files: { a: SAMPLE.a, b: SAMPLE.b, custom: null },
    attrs: { a: clone(SAMPLE.a.attrs), b: clone(SAMPLE.b.attrs), custom: null },
    ds: {}, importError: null, importMsg: null,
    settings: R.mergeSettings(S.settings.get()),
    useManual: false, manual: null,
    activities: clone(M.ACTIVITIES),
    note: null,
  };

  // ---------- computing the current case
  function dataset(key) {
    if (!state.ds[key]) state.ds[key] = D.buildDataset(state.files[key].files);
    return state.ds[key];
  }
  function current() {
    const key = state.caseKey, ds = D.applyDecisions(dataset(key), S.decisions.forCase(key));
    const c = D.deriveCase(ds, state.attrs[key], state.settings);
    if (state.useManual && state.manual) {
      Object.keys(state.manual).forEach((k) => { if (k !== "weeks_at_half") c.indicators[k] = state.manual[k]; });
      c.rule_a.weeks_at_half = state.manual.weeks_at_half;
    }
    const res = R.evaluate(c, state.settings);
    return { key: key, ds: ds, c: c, res: res };
  }
  const active = () => R.activeCodes(state.settings);
  const codesOf = (area) => M.INDICATORS.filter((i) => i.area === area && active().includes(i.code)).map((i) => i.code);
  const fmt = (code, v) => {
    if (v === null || v === undefined || v === "") return "n/a";
    const m = M.BY_CODE[code];
    if (m.type === "pct") return (Math.round(v * 10) / 10) + "%";
    if (m.type === "num") return (Math.round(v * 10) / 10) + " days";
    return v;
  };
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type || "application/json" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function thresholdText(code) {
    const t = state.settings.thresholds[code], m = M.BY_CODE[code];
    if (t && code === "P2") return t.green + " days or fewer green, up to " + t.amber + " amber, more is red";
    if (t) return t.green + "%+ green, " + t.amber + "% to " + (t.green - 1) + "% amber, below " + t.amber + "% red";
    if (code === "O4") return "all green, some amber, none red";
    if (code === "E1") return "an enabler counts green";
    if (code === "E3") return "low green, medium amber, high red";
    return m.opts.includes("partly") ? "yes green, partly amber, no red" : "yes green, no red";
  }

  // ---------- small UI pieces
  function areaTiles(res, withCodes) {
    return '<div class="areas">' + M.AREAS.map((a) => {
      const c = res.areas[a];
      const inds = withCodes ? '<div class="inds">' + codesOf(a).map((k) => k + " " + GLYPH[res.colours[k]]).join(" &middot; ") + "</div>" : "";
      return '<div class="area ' + c + '"><div class="name">' + a + '</div><div class="state">' + GLYPH[c] + " " + LABEL[c] + "</div>" + inds + "</div>";
    }).join("") + "</div>";
  }
  function fixList(actions, max) {
    if (!actions.length) return '<p class="muted">No action needed. Keep monitoring each month.</p>';
    return '<ol class="fix">' + actions.slice(0, max).map((a, i) =>
      '<li><div class="n">' + (i + 1) + "</div><div><div><strong>" + esc(a.action) + '</strong></div><div class="meta">' +
      esc(a.area) + " &middot; triggered by " + a.indicators.join(", ") + " &middot; priority " + a.priority.toFixed(1) + " &middot; effort " + a.effort +
      "</div></div></li>").join("") + "</ol>";
  }
  const STATUS = {
    integrated: { icon: "&#10003;", big: "Integrated: in routine use" },
    partly: { icon: "~", big: "Partly integrated: one check still fails" },
    discontinued: { icon: "&#9632;", big: "Discontinued: stopped by decision" },
    stalled: { icon: "!", big: "Stalled: the pilot has not become routine" },
    pilot: { icon: "&#8230;", big: "Still a pilot" },
  };
  const STATUS_INK = { integrated: "#1f6b1a", partly: "#0a4f9c", discontinued: "#5d6673", stalled: "#9b1c1c", pilot: "#8a5300" };
  function statusWhy(res) {
    const passed = Object.values(res.checks).filter(Boolean).length, ra = res.ruleA;
    if (res.status === "integrated") return "All four integration checks pass. Review the indicators once a month.";
    if (res.status === "partly") return "Three of four checks pass. Still failing: " + res.failing.join(", ") + ".";
    if (res.status === "discontinued") return "An explicit decision to stop was recorded. Write down the lessons; failing checks were: " + (res.failing.join(", ") || "none") + ".";
    if (res.status === "stalled") return (ra.no_planned_end ? "No end was planned and the initiative has run more than " + state.settings.ruleA.noPlanMonths + " months" : "The planned end has passed") + " with no decision to scale or stop, and " + (4 - passed) + " of 4 integration checks fail.";
    return passed + " of 4 integration checks pass. Work through the fix-first list before the decision.";
  }
  function banner(res) {
    return '<div class="banner ' + res.status + '"><div class="icon">' + STATUS[res.status].icon + '</div><div><div class="big">' +
      STATUS[res.status].big + '</div><div class="why">' + statusWhy(res) + "</div></div></div>";
  }
  function kpi(label, colour, value, foot) {
    return '<div class="panel kpi"><div class="label">' + dot(colour) + label + '</div><div class="value">' + value + '</div><div class="foot">' + foot + "</div></div>";
  }
  function sourceNote(c) {
    return state.useManual ? '<span class="tag manual">typed by hand</span>' : '<span class="tag measured">from imported data</span>';
  }

  // ---------- charts (inline SVG, drawn from the weekly series)
  function actedChart(s) {
    const W = 660, H = 230, L = 40, Rm = 14, T = 16, B = 30;
    const n = s.alerts.length, x = (w) => L + (w - 0.5) * (W - L - Rm) / n, y = (v) => T + (100 - v) * (H - T - B) / 100;
    const share = s.alerts.map((a, i) => (a ? 100 * s.acted[i] / a : null));
    const pts = share.map((v, i) => (v === null ? null : [x(i + 1), y(v)])).filter(Boolean);
    // rolling 4-week share: acted over alerts across the window, so weeks with few alerts do not jump
    const roll = [];
    for (let i = 0; i < n; i++) {
      const a = sum(s.alerts.slice(Math.max(0, i - 3), i + 1)), b = sum(s.acted.slice(Math.max(0, i - 3), i + 1));
      if (a) roll.push([x(i + 1), y(100 * b / a)]);
    }
    let g = '<rect x="' + L + '" y="' + T + '" width="' + (x(s.pilotWeeks + 0.5) - L) + '" height="' + (H - T - B) + '" fill="#e8f0fb"/>';
    g += '<text x="' + (L + 6) + '" y="' + (H - B - 6) + '" font-size="11" fill="#1f5fae">Pilot (' + s.pilotWeeks + ' weeks)</text>';
    [0, 25, 50, 75, 100].forEach((v) => {
      g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e1e4e8"/>';
      g += '<text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" font-size="10" text-anchor="end" fill="#5d6673">' + v + "%</text>";
    });
    const tg = state.settings.thresholds.P1.green;
    g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(tg) + '" y2="' + y(tg) + '" stroke="#3c9a34" stroke-dasharray="5 4"/>';
    g += '<text x="' + (W - Rm - 4) + '" y="' + (y(tg) - 5) + '" font-size="10" text-anchor="end" fill="#1f6b1a">Green from ' + tg + "%</text>";
    for (let w = 1; w <= n; w += 4) g += '<text x="' + x(w) + '" y="' + (H - 10) + '" font-size="10" text-anchor="middle" fill="#5d6673">W' + w + "</text>";
    g += '<polyline fill="none" stroke="#9db8dc" stroke-width="1.2" points="' + pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ") + '"/>';
    pts.forEach((p) => { g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.2" fill="#9db8dc"/>'; });
    g += '<polyline fill="none" stroke="#1f5fae" stroke-width="2.4" points="' + roll.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ") + '"/>';
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Share of alerts acted on per week and rolling four-week share">' + g + "</svg>";
  }
  function wauChart(s, intended) {
    const W = 660, H = 190, L = 40, Rm = 14, T = 12, B = 30;
    const n = s.wau.length, bw = (W - L - Rm) / n, y = (v) => T + (intended - v) * (H - T - B) / intended;
    let g = '<rect x="' + L + '" y="' + T + '" width="' + (bw * s.pilotWeeks) + '" height="' + (H - T - B) + '" fill="#e8f0fb"/>';
    for (let v = 0; v <= intended; v++) {
      g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e1e4e8"/>';
      g += '<text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" font-size="10" text-anchor="end" fill="#5d6673">' + v + "</text>";
    }
    s.wau.forEach((v, i) => {
      const half = v >= intended / 2, h = Math.max(0, Math.min(intended, v));
      g += '<rect x="' + (L + i * bw + 2).toFixed(1) + '" y="' + y(h).toFixed(1) + '" width="' + (bw - 4).toFixed(1) + '" height="' + (y(0) - y(h)).toFixed(1) + '" rx="2" fill="' + (half ? "#1f5fae" : "#d64545") + '"/>';
    });
    g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(intended / 2) + '" y2="' + y(intended / 2) + '" stroke="#17202a" stroke-dasharray="5 4"/>';
    g += '<text x="' + (W - Rm - 4) + '" y="' + (y(intended / 2) - 5) + '" font-size="10" text-anchor="end" fill="#17202a">Half of intended users</text>';
    for (let w = 1; w <= n; w += 4) g += '<text x="' + (L + (w - 0.5) * bw) + '" y="' + (H - 10) + '" font-size="10" text-anchor="middle" fill="#5d6673">W' + w + "</text>";
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Weekly active users">' + g + "</svg>";
  }
  function feedStrip(s) {
    const n = s.feed.length, cw = 15, W = n * cw + 10;
    let g = "";
    s.feed.forEach((f, i) => { g += '<rect x="' + (i * cw) + '" y="4" width="' + (cw - 3) + '" height="22" rx="3" fill="' + (f ? "#3c9a34" : "#d64545") + '"/>'; });
    g += '<line x1="' + (s.pilotWeeks * cw - 1.5) + '" x2="' + (s.pilotWeeks * cw - 1.5) + '" y1="0" y2="34" stroke="#17202a" stroke-dasharray="3 3"/>';
    g += '<text x="' + (s.pilotWeeks * cw + 3) + '" y="42" font-size="10" fill="#17202a">Pilot ends</text>';
    return '<svg viewBox="0 0 ' + W + ' 46" width="100%" role="img" aria-label="Data feed by week">' + g + "</svg>";
  }
  function trendChart(snaps, total) {
    const W = 660, H = 190, L = 40, Rm = 40, T = 16, B = 40;
    const n = snaps.length, x = (i) => L + (n === 1 ? (W - L - Rm) / 2 : i * (W - L - Rm) / (n - 1)), y = (v) => T + (total - v) * (H - T - B) / total;
    let g = "";
    [0, Math.round(total / 2), total].forEach((v) => {
      g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e1e4e8"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" font-size="10" text-anchor="end" fill="#5d6673">' + v + "</text>";
    });
    g += '<polyline fill="none" stroke="#3c9a34" stroke-width="2.4" points="' + snaps.map((s, i) => x(i).toFixed(1) + "," + y(s.counts.green).toFixed(1)).join(" ") + '"/>';
    g += '<polyline fill="none" stroke="#d64545" stroke-width="2" stroke-dasharray="5 3" points="' + snaps.map((s, i) => x(i).toFixed(1) + "," + y(s.counts.red).toFixed(1)).join(" ") + '"/>';
    snaps.forEach((s, i) => {
      g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(s.counts.green).toFixed(1) + '" r="3.4" fill="#3c9a34"/><circle cx="' + x(i).toFixed(1) + '" cy="' + y(s.counts.red).toFixed(1) + '" r="3" fill="#d64545"/>';
      g += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 22) + '" font-size="10" text-anchor="middle" fill="#5d6673">' + esc(s.label) + '</text>';
      g += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 9) + '" font-size="10" text-anchor="middle" font-weight="700" fill="' + (STATUS_INK[s.status] || "#8a5300") + '">' + s.status + "</text>";
    });
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Green and red indicators by month">' + g + "</svg>";
  }

  // ---------- snapshots and demo history
  function makeSnapshot(label, cur, extra) {
    const res = cur.res, codes = active();
    const counts = { green: 0, amber: 0, red: 0 };
    codes.forEach((k) => counts[res.colours[k]]++);
    return Object.assign({ label: label, caseKey: cur.key, status: res.status, counts: counts, areas: res.areas, total: codes.length,
      values: Object.fromEntries(codes.map((k) => [k, res.indicators[k]])) }, extra || {});
  }
  function demoHistory() {
    const A = D.deriveCase(dataset("a"), state.attrs.a, state.settings), B = D.deriveCase(dataset("b"), state.attrs.b, state.settings);
    const out = [];
    for (let m = 0; m < 6; m++) {
      const t = m / 5, ind = {};
      M.ALL.forEach((k, idx) => {
        const a = A.indicators[k], b = B.indicators[k];
        if (typeof a === "number" && typeof b === "number") ind[k] = a + (b - a) * t;
        else ind[k] = t >= (((idx * 3) % 5) + 1) / 5 ? b : a;
      });
      const ra = Object.assign({}, A.rule_a, {
        weeks_at_half: Math.round(A.rule_a.weeks_at_half + (B.rule_a.weeks_at_half - A.rule_a.weeks_at_half) * t),
        project_team_needed: t < 0.6, decision_recorded: t >= 0.8,
      });
      const cur = { key: "a", c: { indicators: ind, rule_a: ra } };
      cur.res = R.evaluate(cur.c, state.settings);
      out.push(makeSnapshot("M" + (m + 1), cur, { demo: true }));
    }
    return out;
  }

  // ---------- pages
  const PAGES = [
    { id: "about", n: "i", title: "Start here", sub: "What the problem is, what the framework does, and how this demo shows it" },
    { id: "home", n: "\u2302", title: "Home", sub: "One tile per task, with live values calculated from the imported data" },
    { id: "dashboard", n: 1, title: "Dashboard", sub: "Is the AI supplier-risk tool in routine use, and what should be fixed first?" },
    { id: "start", n: 2, title: "Where to start", sub: "Step 1 Choose: rank purchasing activities and decide how much the AI decides alone" },
    { id: "usecase", n: 3, title: "Use case", sub: "Rheinfeld Components GmbH (fictional): AI supplier-risk early warning in purchasing" },
    { id: "inbox", n: 0, title: "Alert inbox", sub: "What the AI tool shows a buyer: risk score, reasons, and the buyer's decision" },
    { id: "framework", n: 4, title: "Framework", sub: "Four steps and six areas to move AI from pilot to routine use" },
    { id: "data", n: 5, title: "Data import", sub: "Monthly ERP export and the vendor master-data check" },
    { id: "assessment", n: 6, title: "Assessment", sub: "Step 2 Check: 19 indicators, measured from data or answered by the team" },
    { id: "actions", n: 7, title: "Action plan", sub: "Step 3 Fix: every red or amber indicator turned into a ranked, owned action" },
    { id: "summary", n: 0, title: "Management summary", sub: "One page for the head of purchasing: status, fix-first list, trend and recommended decision" },
    { id: "evaluation", n: 8, title: "Expert evaluation", sub: "Record how an expert rates the framework (practical, complete, clear, useful, feasible)" },
    { id: "settings", n: 9, title: "Settings", sub: "Thresholds, weights and effort: the framework v0 starting values, editable" },
  ];

  PAGES.forEach((p, i) => { if (i > 1) p.n = i - 1; });

  function renderAbout() {
    const card = (cls, h, a, b) => '<div class="defcard ' + cls + '"><h3>' + h + "</h3><p>" + a + '</p><p class="small muted">' + b + "</p></div>";
    view.innerHTML =
      '<div class="panel"><h2>The problem</h2><p class="lead">Many companies start an AI pilot, and the pilot works. Then the project team moves on, nobody owns the tool, the data feed is done by hand, and the buyers slowly stop using it. The tool is still paid for, but it no longer changes any decision. This is the gap between <strong>pilot</strong> and <strong>practice</strong>.</p></div>' +
      '<div class="callout info" style="margin-bottom:16px"><strong>Illustration only.</strong> This demo shows how the thesis framework could work in practice, using synthetic data and a fictional company. It is not a product and not a research result. It is vendor-neutral: a plain web page with no platform, no vendor data and no vendor link.</div>' +
      '<h2 class="section-title">What the five statuses mean</h2><div class="def">' +
        card("pilot", "Pilot", "The AI tool is still being tried out, or a decision about it is still open. Some checks fail, but the time is not up.", "Action: finish the open checks before the decision.") +
        card("stalled", "Stalled", "No decision to scale or stop was taken, and the tool is not in routine use. This counts once the planned end has passed, or, if no end was planned, after more than " + state.settings.ruleA.noPlanMonths + " months. It is half alive: it costs money and no longer helps.", "Action: fix the causes in the ranked list, then decide to scale or stop.") +
        card("discontinued", "Discontinued", "An explicit decision to stop was taken. These cases are not failures to hide: they show why integration fails.", "Action: record the lessons learned.") +
        card("partly", "Partly integrated", "Three of the four checks pass. The tool is used, but one condition is missing, for example nobody owns it.", "Action: close the one failing check, then confirm.") +
        card("integrated", "Integrated", "All four checks pass. The tool is used every week, it is connected to the data without manual work, a named person owns it, and it runs without the project team.", "Action: keep monitoring once a month.") +
      "</div>" +
      '<h2 class="section-title">What the framework does</h2><div class="steps">' +
        [["Step 1", "Choose", "Pick the purchasing task where AI helps most and decide how much the AI decides alone."],
         ["Step 2", "Check", "Answer 19 short indicators across six areas, including cost and benefit. Each turns red, amber or green. Five are calculated from data."],
         ["Step 3", "Fix", "Every red or amber indicator becomes a standard action, ranked by impact and effort, with an owner and a date."],
         ["Step 4", "Confirm", "Each month the four-part test says whether the tool is now in routine use."]]
          .map((x) => '<div class="step"><div class="k">' + x[0] + '</div><div class="h">' + x[1] + "</div><div>" + x[2] + "</div></div>").join("") + "</div>" +
      '<p class="small muted" style="margin-top:6px">The six areas: Technological, Data, Organisational, Process, Governance, Environmental. They come from the technology-organisation-environment literature, extended with process and governance.</p>' +
      '<h2 class="section-title">How it helps a company</h2><div class="ba">' +
        '<div class="panel before"><h3>Without the framework</h3><p>"The pilot worked, why does nobody use it?" The reasons are guessed, the discussion is about opinions, and money is spent on the wrong fix, for example a better model when the real problem is that nobody owns the tool.</p></div>' +
        '<div class="panel after"><h3>With the framework</h3><p>In about 15 minutes a month the head of purchasing sees the status, the area that is red, the three things to fix first, and whether the numbers improve. The decision to scale or stop rests on evidence.</p></div></div>' +
      '<div class="grid g3" style="margin-top:14px">' +
        '<div class="panel"><h3>Who uses it</h3><p>The head of purchasing or the owner of the AI tool, with one buyer. No data-science skills needed.</p></div>' +
        '<div class="panel"><h3>What it needs</h3><p>Data from the ERP once a month, plus a few yes/no answers from the team. In a real set-up the tracker is connected to the ERP and the data arrives automatically. This demo uses three CSV files as a stand-in.</p></div>' +
        '<div class="panel"><h3>What it gives</h3><p>A status, a ranked fix list with owners, and a monthly trend that shows whether the fixes worked.</p></div></div>' +
      '<h2 class="section-title">How to read this demo</h2><div class="panel"><p>The demo applies the framework to one fictional company (Rheinfeld Components, an automotive supplier with 180 employees) that ran a 16-week AI supplier-risk pilot. Two cases use the same company:</p>' +
        '<table class="t"><tr><th style="width:190px">Case A: stalled pilot</th><td>After the pilot the use fell: 17% of alerts acted on, one user of five, the data feed done by hand, nobody owns the tool. The framework should find why.</td></tr>' +
        '<tr><th>Case B: healthy control</th><td>Same tool with a healthy rollout. The framework should report Integrated. This shows it tells good from bad.</td></tr></table>' +
        '<p style="margin-top:10px"><strong>Suggested route:</strong> <a href="#usecase">Use case</a> (the company and the problem), <a href="#framework">Framework</a> (the method), <a href="#dashboard">Dashboard</a> (the result for Case A), <a href="#actions">Action plan</a> (what to do), then switch to Case B. All numbers are synthetic; thresholds and weights are v0 starting values to be calibrated with expert feedback.</p></div>';
  }

  function renderHome() {
    const cur = current(), res = cur.res, col = res.colours, I = res.indicators, d = cur.c;
    const passed = Object.values(res.checks).filter(Boolean).length;
    const top = R.activityFit(state.activities, col.D1)[0];
    const tile = (page, head, sub, num, unit, colour) =>
      '<a class="tile ' + (colour || "") + '" href="#' + page + (state.caseKey === "a" ? "" : "?case=" + state.caseKey) + '"><div class="th">' + head + '</div><div class="ts">' + sub + '</div><div class="tn">' + num + '</div><div class="tu">' + unit + "</div></a>";
    view.innerHTML =
      '<div class="callout info">Pick a tile. Each tile shows a live value from the imported data and opens the screen for that task. Start with the Dashboard.</div>' +
      '<div class="lp-group">Monitor</div><div class="tiles">' +
        tile("dashboard", "Integration status", "Rule A, four checks", res.status.charAt(0).toUpperCase() + res.status.slice(1), passed + " of 4 checks pass", res.status === "integrated" ? "green" : res.status === "stalled" ? "red" : "amber") +
        tile("dashboard", "Alerts acted on", "P1, after the pilot", fmt("P1", I.P1), "Green from " + state.settings.thresholds.P1.green + "%", col.P1) +
        tile("dashboard", "Weekly active users", "O2, last 8 weeks", fmt("O2", I.O2), "of " + d.intended_users + " intended users", col.O2) +
        tile("inbox", "Alert inbox", "What the buyer sees", openAlerts(cur), "alerts in the latest week still open", openAlerts(cur) ? "amber" : "green") +
        tile("data", "Vendor master quality", "D1, critical vendors", fmt("D1", I.D1), d.quality.failing.length + " of " + d.quality.criticalTotal + " need cleaning", col.D1) +
        tile("data", "Extract feed", "T1, weeks without manual work", fmt("T1", I.T1), "Green from " + state.settings.thresholds.T1.green + "%", col.T1) +
      '</div><div class="lp-group">Plan and fix</div><div class="tiles">' +
        tile("start", "Where to start", "Step 1 Choose", top.F.toFixed(1), esc(top.name.split("(")[0].trim())) +
        tile("assessment", "Assessment", "Step 2 Check", active().length, "indicators, " + M.AREAS.filter((a) => res.areas[a] !== "green").length + " areas need attention") +
        tile("summary", "Management summary", "One page to print", "1", "page for the head of purchasing") +
        tile("actions", "Action plan", "Step 3 Fix", res.allActions.length, "actions, " + res.fixFirst.length + " marked fix first") +
      '</div><div class="lp-group">Set-up and evaluation</div><div class="tiles">' +
        tile("data", "Data import", "Monthly export", d.counts.weeksWindow, "weeks and " + d.counts.alertsWindow + " alerts read") +
        tile("framework", "Framework", "Evidence and data sources", M.ALL.length, "indicators with literature and data source") +
        tile("evaluation", "Expert evaluation", "Thesis evaluation", S.evaluations.list().length, "ratings saved") +
        tile("settings", "Settings", "Framework v0 values", state.settings.mode === "core" ? 9 : M.ALL.length, "indicators in use") +
      "</div>";
  }

  function renderDashboard() {
    const cur = current(), d = cur.c, s = d.series, res = cur.res, I = res.indicators, col = res.colours;
    const pw = s.pilotWeeks;
    const pilotActed = sum(s.acted.slice(0, pw)), pilotAlerts = sum(s.alerts.slice(0, pw));
    const afterActed = sum(s.acted.slice(pw)), afterAlerts = sum(s.alerts.slice(pw));
    const lastWau = s.wau[s.wau.length - 1], ra = res.ruleA, st = state.settings;
    const checkRow = (ok, title, detail) => '<li><span class="mark ' + (ok ? "pass" : "fail") + '">' + (ok ? "&#10003;" : "&#10007;") + "</span><div><strong>" + title + '</strong><div class="small muted">' + detail + "</div></div></li>";
    const snaps = S.snapshots.list().filter((x) => x.caseKey === cur.key);
    const critTotal = d.quality.criticalTotal;
    const sh = (code) => (col[code] ? col[code] : "amber");

    view.innerHTML =
      banner(res) +
      staleWarning(cur) +
      (res.issues.length ? '<div class="callout bad" style="margin-bottom:16px"><strong>' + res.issues.length + " value(s) are missing or invalid and count as red.</strong> " + res.issues.map((i) => i.code + ": " + esc(i.message)).join("; ") + ' <a href="#assessment">Fix them in the assessment</a>.</div>' : "") +
      '<div class="grid g5">' +
        kpi("Alerts acted on", sh("P1"), fmt("P1", I.P1), "After the pilot: " + afterActed + " of " + afterAlerts + " (pilot: " + pilotActed + " of " + pilotAlerts + ")") +
        kpi("Days from alert to action", sh("P2"), fmt("P2", I.P2).replace(" days", ""), "Median days, after the pilot. Green: " + st.thresholds.P2.green + " or fewer") +
        kpi("Weekly active users", sh("O2"), lastWau + " of " + d.intended_users, "Last 8 weeks average: " + fmt("O2", I.O2) + " of intended") +
        kpi("Data feed without manual work", sh("T1"), fmt("T1", I.T1), "Weeks the ERP export ran on its own") +
        kpi("Clean supplier master data", sh("D1"), fmt("D1", I.D1), "Of the " + critTotal + " critical suppliers (" + d.quality.failing.length + " need cleaning)") +
      "</div>" +
      '<div class="grid g-7-5" style="margin-top:16px">' +
        '<div class="grid">' +
          '<div class="panel"><h2>Alerts acted on per week</h2>' + actedChart(s) +
            '<div class="chart-legend"><span><i style="background:#e8f0fb"></i>Pilot period</span><span><i style="background:#9db8dc"></i>Weekly share</span><span><i style="background:#1f5fae"></i>Rolling 4-week share</span><span><i style="background:#3c9a34"></i>Green threshold</span></div></div>' +
          '<div class="panel"><h2>Weekly active users (of ' + d.intended_users + ' intended)</h2>' + wauChart(s, d.intended_users) +
            '<div class="chart-legend"><span><i style="background:#1f5fae"></i>At or above half</span><span><i style="background:#d64545"></i>Below half</span></div></div>' +
        "</div>" +
        '<div class="grid" style="align-content:start">' +
          '<div class="panel"><h2>Integration test</h2><ul class="checks">' +
            checkRow(res.checks.recurringUse, "Recurring use", ra.weeks_at_half + " of the last " + st.ruleA.windowWeeks + " weeks at or above half the users (needs " + st.ruleA.minWeeksAtHalf + "); " + fmt("P1", ra.alert_acted_share) + " of alerts acted on (needs " + st.ruleA.minActedShare + "%)") +
            checkRow(res.checks.connected, "Connected to the data", "Data feed without manual work: " + fmt("T1", ra.t1) + " (needs " + st.ruleA.minConnected + "%)") +
            checkRow(res.checks.namedOwner, "Named business owner", res.checks.namedOwner ? "An owner is named" : "Nobody owns the tool since the pilot") +
            checkRow(res.checks.independent, "Runs without the project team", res.checks.independent ? "No key task depends on the pilot team" : "Key tasks still depend on the pilot team") +
          "</ul></div>" +
          '<div class="panel"><h2>Six areas</h2>' + areaTiles(res, false) + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="grid g-7-5" style="margin-top:16px">' +
        '<div class="panel"><h2>Fix first</h2>' + fixList(res.fixFirst, 3) + '<p class="small" style="margin-top:8px"><a href="#actions">See the full action plan with owners and due dates</a></p></div>' +
        '<div class="panel"><h2>Data feed by week</h2><p class="small muted">Green: the ERP export ran. Red: it was skipped.</p>' + feedStrip(s) +
          '<table class="t" style="margin-top:12px"><tr><th>Period</th><th>Weeks the feed ran</th></tr><tr><td>Pilot (' + pw + ' weeks)</td><td>' + sum(s.feed.slice(0, pw)) + " of " + pw + "</td></tr><tr><td>After the pilot (" + (s.feed.length - pw) + ' weeks)</td><td>' + sum(s.feed.slice(pw)) + " of " + (s.feed.length - pw) + "</td></tr></table></div>" +
      "</div>" +
      '<div class="panel" style="margin-top:16px"><h2>Monthly trend</h2>' +
        (snaps.length
          ? trendChart(snaps, snaps[0].total) + '<div class="chart-legend"><span><i style="background:#3c9a34"></i>Green indicators</span><span><i style="background:#d64545"></i>Red indicators</span></div>' +
            (snaps.some((x) => x.demo) ? '<p class="small muted">Months marked as demo history are generated for illustration, moving from Case A towards Case B. They are not real measurements.</p>' : "")
          : '<p class="muted">No monthly snapshots saved yet. Save one each month to see the trend, or load an illustrative six-month history.</p>') +
        '<div class="toolbar" style="margin:10px 0 0"><button class="btn primary" id="saveSnap">Save this month\'s snapshot</button>' +
        (cur.key === "a" ? '<button class="btn" id="demoHist">Load demo history (6 months)</button>' : "") +
        (snaps.length ? '<button class="btn" id="clearHist">Clear history</button>' : "") +
        '<span class="small muted">Saved in this browser. Export and import it under Settings.</span></div></div>';

    document.getElementById("saveSnap").onclick = () => {
      const label = "M" + (S.snapshots.list().filter((x) => x.caseKey === cur.key).length + 1);
      S.snapshots.add(makeSnapshot(label, cur)); render();
    };
    const dh = document.getElementById("demoHist");
    if (dh) dh.onclick = () => { S.snapshots.replaceAll(S.snapshots.list().filter((x) => x.caseKey !== "a").concat(demoHistory().map((x, i) => Object.assign({ id: "demo-" + i, savedAt: "" }, x)))); render(); };
    const ch = document.getElementById("clearHist");
    if (ch) ch.onclick = () => { S.snapshots.replaceAll(S.snapshots.list().filter((x) => x.caseKey !== cur.key)); render(); };
  }

  function renderStart() {
    const cur = current(), rows = R.activityFit(state.activities, cur.res.colours.D1);
    const sel = (id, f, v) => '<select class="small" data-act="' + id + '" data-f="' + f + '">' + [1, 2, 3, 4, 5].map((n) => "<option" + (n === v ? " selected" : "") + ">" + n + "</option>").join("") + "</select>";
    const byId = Object.fromEntries(state.activities.map((a) => [a.id, a]));
    view.innerHTML =
      '<div class="callout info" style="margin-bottom:16px">Step 1 of the framework. Score each purchasing activity from 1 to 5 on <strong>value (V)</strong>, <strong>data readiness (D)</strong>, <strong>skills (K)</strong> and <strong>complexity (C)</strong>. Ease E = (D + K + (6 &minus; C)) / 3 and fit F = V &times; E. The scores below are illustrative; the purchasing team scores its own activities.</div>' +
      '<div class="panel"><table class="t"><tr><th>Rank</th><th>Activity</th><th>V</th><th>D</th><th>K</th><th>C</th><th>Ease E</th><th>Fit F</th><th>Suggested AI role</th></tr>' +
      rows.map((r, i) => "<tr><td>" + (i + 1) + "</td><td>" + (i === 0 ? "<strong>" + esc(r.name) + '</strong> <span class="pill top">start here</span>' : esc(r.name)) + "</td><td>" + sel(r.id, "V", byId[r.id].V) + "</td><td>" + sel(r.id, "D", byId[r.id].D) + "</td><td>" + sel(r.id, "K", byId[r.id].K) + "</td><td>" + sel(r.id, "C", byId[r.id].C) + "</td><td>" + r.E.toFixed(1) + "</td><td><strong>" + r.F.toFixed(1) + "</strong></td><td>" + esc(r.role) + "</td></tr>").join("") +
      '</table></div>' +
      '<div class="grid g2" style="margin-top:16px"><div class="panel"><h2>How the AI role is chosen</h2><p><strong>Assist</strong> when a wrong answer has serious consequences (for example contract clauses on tariffs): the AI only gives information and a person decides.</p><p><strong>Augment</strong> when the AI proposes and a buyer decides (most activities).</p><p><strong>Automate</strong> only for low-consequence work and only when the data check (D1) is green. Today D1 is <span class="pill ' + cur.res.colours.D1 + '">' + LABEL[cur.res.colours.D1] + "</span>.</p></div>" +
      '<div class="panel"><h2>Why supplier-risk monitoring</h2><p>It scores highest because the value is high (late warning on delays from China) while the data and skills are partly ready. The use case in this app follows this activity.</p><p class="small muted">The scoring scale and the formula are the researcher\'s own v0 design, to be reviewed by the experts.</p></div></div>';
    view.querySelectorAll("[data-act]").forEach((el) => el.addEventListener("change", () => {
      byId[el.dataset.act][el.dataset.f] = parseInt(el.value, 10); render();
    }));
  }

  function renderUseCase() {
    const cur = current(), ds = cur.ds, pw = cur.c.pilot_weeks;
    const med = (rows) => R.median(rows.filter((a) => a.acted && a.days !== null).map((a) => a.days));
    const stat = (rows) => { const a = rows.length, b = rows.filter((x) => x.acted).length; return b + " of " + a + " (" + (a ? Math.round(100 * b / a) : 0) + "%)"; };
    const pilotA = ds.alerts.filter((a) => a.week <= pw), afterA = ds.alerts.filter((a) => a.week > pw);
    const pu = ds.usage.filter((u) => u.week <= pw), au = ds.usage.filter((u) => u.week > pw);
    const avg = (arr) => (arr.length ? (sum(arr.map((u) => u.active_users)) / arr.length).toFixed(1) : "n/a");
    const feed = (arr) => sum(arr.map((u) => u.feed_ok)) + " of " + arr.length + " weeks";
    const cm = (v) => (v === null ? "n/a" : v);
    view.innerHTML =
      '<div class="panel" style="margin-bottom:16px"><h2>The use case in one minute</h2><p class="lead"><strong>Who:</strong> Rheinfeld Components, a fictional German automotive supplier (180 employees) whose five-person purchasing team depends on 55 critical suppliers, 18 of them in China.<br><strong>The AI:</strong> a supplier-risk early-warning tool that scores each critical supplier every week and alerts buyers, who decide what to do.<br><strong>What happened:</strong> a 16-week pilot worked, then use faded and nobody decided to scale or stop it.<br><strong>The question the framework answers:</strong> why did it stall, and what should be fixed first?</p></div>' +
      '<div class="grid g2">' +
        '<div class="panel"><h2>Company profile</h2><table class="t">' +
          "<tr><th>Company</th><td>Rheinfeld Components GmbH (fictional), family-owned tier-2 automotive supplier, Baden-W&uuml;rttemberg</td></tr>" +
          "<tr><th>Size</th><td>180 employees, EUR 38 million turnover (an SME)</td></tr>" +
          "<tr><th>Products</th><td>Machined aluminium housings and electronic sub-assemblies for electric-drive modules</td></tr>" +
          "<tr><th>Customers</th><td>German tier-1 suppliers and one car-maker plant (about 85% of sales)</td></tr>" +
          "<tr><th>Suppliers</th><td>About 400 active; " + cur.c.quality.criticalTotal + " critical, of which " + ds.suppliers.filter((s) => s.critical && s.country === "CN").length + " in China; " + ds.suppliers.filter((s) => s.critical && s.sole_source).length + " single-source</td></tr>" +
          "<tr><th>Department</th><td>Purchasing: 5 people, EUR 24 million annual spend</td></tr>" +
          "<tr><th>Systems</th><td>Mid-size ERP for orders and deliveries; spreadsheets for supplier evaluation</td></tr>" +
        "</table></div>" +
        '<div class="panel"><h2>The AI solution</h2><p>A supplier-risk early-warning tool gives each critical supplier a weekly risk score from 0 to 100 and alerts buyers when risk rises, with the top reasons behind the score.</p>' +
          '<p><span class="tag">Machine learning on delivery data</span><span class="tag">Language AI on news</span><span class="tag">Subscription (SaaS)</span></p>' +
          '<p><strong>The AI proposes; a buyer always decides.</strong> The tool never changes orders or suppliers on its own.</p>' +
          '<h3 style="margin-top:12px">Process in focus</h3><p class="muted">Critical-supplier risk monitoring. Today it is manual: delays are seen only when a delivery is late, news arrives informally, and risk is reviewed once a year in a spreadsheet.</p></div>' +
      "</div>" +
      '<h2 class="section-title">Pain points</h2><div class="grid g3">' +
        [["Late warning on delays", "Parts from China take 6 to 10 weeks; delays are seen only when the shipment is already late.", "Express freight, rescheduled production, risk of line stoppage"],
         ["No view of dependencies", "The team cannot quickly see which parts depend on which supplier or region.", "Slow answers to customers in a supply crisis"],
         ["Risk judged by experience", "No structured early-warning signals; news about suppliers reaches purchasing late.", "Important risks are missed or noticed late"],
         ["Customer pressure", "Customers ask for proof that supply risk is monitored.", "Time-consuming manual reports; risk of losing business"],
         ["Stock as a safety net", "Extra inventory is held because risk is not visible.", "Cash tied up in stock"]]
          .map((p) => '<div class="panel"><h3>' + p[0] + "</h3><p>" + p[1] + '</p><p class="small muted">Impact: ' + p[2] + "</p></div>").join("") +
      "</div>" +
      '<h2 class="section-title">How the AI fits into the process</h2><div class="panel">' + flowSvg() + "</div>" +
      '<h2 class="section-title">Users and beneficiaries</h2><div class="grid g4">' +
        [["A", "Anna", "Strategic buyer (2 people)", "Daily", "Reads alerts, checks reasons, contacts suppliers, starts second-source searches.", "An unexplained score second-guesses her experience."],
         ["J", "Jonas", "Operational buyer (1)", "Weekly", "Checks open orders flagged at risk and chases confirmations.", "Needs alerts inside the tools he already uses."],
         ["M", "Mehmet", "Supply-chain planner (1)", "Weekly", "Raises or lowers safety stock for flagged parts.", "Needs reliable data feeds."],
         ["P", "Petra", "Head of purchasing (1)", "Weekly", "Reviews the risk overview, decides escalations, reports to customers.", "Needs one clear view of risk and proof of value."]]
          .map((u) => '<div class="panel"><div class="persona"><div class="avatar">' + u[0] + "</div><div><h3>" + u[1] + '</h3><div class="small muted">' + u[2] + '</div><span class="tag" style="margin-top:6px">' + u[3] + "</span></div></div>" +
            '<p style="margin-top:10px">' + u[4] + '</p><p class="small muted"><strong>Concern:</strong> ' + u[5] + "</p></div>").join("") +
      "</div>" +
      '<p class="small muted" style="margin-top:8px">Beneficiaries who do not use the tool: production planning (fewer line stoppages), finance (less cash in stock), management (fewer surprises), customers (evidence of risk monitoring). Persona names are illustrative.</p>' +
      '<h2 class="section-title">What happened in the pilot (' + esc(state.files[cur.key].name) + ")</h2>" +
      '<div class="panel"><table class="t"><tr><th>Measure</th><th>Pilot (' + pw + ' weeks)</th><th>After the pilot (' + au.length + ' weeks)</th><th>Target for routine use</th></tr>' +
        "<tr><td>Alerts acted on</td><td>" + stat(pilotA) + "</td><td>" + stat(afterA) + "</td><td>" + state.settings.thresholds.P1.green + "% or more</td></tr>" +
        "<tr><td>Median days from alert to action</td><td>" + cm(med(pilotA)) + "</td><td>" + cm(med(afterA)) + "</td><td>" + state.settings.thresholds.P2.green + " or fewer</td></tr>" +
        "<tr><td>Average weekly active users (of " + cur.c.intended_users + "; after the pilot: last " + state.settings.ruleA.windowWeeks + " weeks)</td><td>" + avg(pu) + "</td><td>" + avg(ds.usage.slice(-state.settings.ruleA.windowWeeks)) + "</td><td>" + Math.ceil(cur.c.intended_users * state.settings.thresholds.O2.green / 100) + " or more</td></tr>" +
        "<tr><td>Weekly ERP data feed completed</td><td>" + feed(pu) + "</td><td>" + feed(au) + "</td><td>Every week</td></tr>" +
      "</table>" +
      '<p class="small muted" style="margin-top:10px">These figures are computed from the imported CSV files. The pilot flagged rising lead times at a Chinese casting supplier five weeks before a late shipment. Its value was not measured in money.</p></div>' +
      '<h2 class="section-title">For evaluators: why the pilot stalled</h2>' +
      '<div class="panel"><p class="muted">Hidden on purpose. Evaluators first try to find the causes with the framework (Case A).</p>' +
        '<button class="btn" id="causesBtn">Show the hidden causes</button><div id="causes" hidden style="margin-top:12px"><table class="t">' +
        [["Technological", "No live ERP link; someone exports a file each week. Alerts arrive by email, outside the buyers' daily screen."],
         ["Data", "16 of 55 critical suppliers have duplicate or incomplete master data. No data owner; no record of sub-suppliers for Chinese parts."],
         ["Organisational", "No owner after the planner moved. Two buyers never trained. Budget renewed yearly; benefit not measured."],
         ["Process", "Alerts are not part of the weekly purchasing meeting or stock planning. No response time."],
         ["Governance", "Score not explained; no rule on who may re-source; data protection not cleared; no decision log."],
         ["Environmental", "Customers want transparency (enabler). Chinese suppliers reluctant to share data. Small tool vendor."]]
          .map((r) => "<tr><th>" + r[0] + "</th><td>" + esc(r[1]) + "</td></tr>").join("") +
        '</table><p class="small muted" style="margin-top:8px">Expected diagnosis: no owner, the alert not in the weekly routine, poor master data.</p></div></div>';
    document.getElementById("causesBtn").addEventListener("click", (e) => {
      const box = document.getElementById("causes");
      box.hidden = !box.hidden;
      e.target.textContent = box.hidden ? "Show the hidden causes" : "Hide the hidden causes";
    });
  }

  function flowSvg() {
    const box = (x, y, w, h, t1, t2, main) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="' + (main ? "#e8f0fb" : "#fff") + '" stroke="' + (main ? "#1f5fae" : "#b8bec7") + '" stroke-width="' + (main ? 2 : 1.2) + '"/>' +
      '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 - 3) + '" text-anchor="middle" font-size="14" font-weight="600" fill="#17202a">' + t1 + "</text>" +
      '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 15) + '" text-anchor="middle" font-size="12" fill="#5d6673">' + t2 + "</text>";
    const arrow = (d) => '<path d="' + d + '" fill="none" stroke="#7a828e" stroke-width="1.5" marker-end="url(#fa)"/>';
    return '<svg viewBox="0 0 1000 220" width="100%" role="img" aria-label="Data in, AI risk engine, score and alert, buyer decides, action">' +
      '<defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#7a828e"/></marker></defs>' +
      box(10, 20, 170, 66, "ERP data", "orders, lead times") + box(10, 130, 170, 66, "External news", "trade, ports, supplier finance") +
      box(235, 40, 190, 140, "AI risk engine", "machine learning + language AI", true) +
      box(480, 20, 170, 66, "Weekly risk score", "0 to 100 per supplier") + box(480, 130, 170, 66, "Alert to buyers", "with the top reasons") +
      box(705, 130, 130, 66, "Buyer decides", "act or dismiss") + box(860, 130, 130, 66, "Action", "e.g. call supplier") +
      arrow("M180 53 H233") + arrow("M180 163 H233") + arrow("M425 65 H478") + arrow("M425 150 H478") + arrow("M565 86 V128") + arrow("M650 163 H703") + arrow("M835 163 H858") +
      "</svg>";
  }

  function renderFramework() {
    const cur = current(), res = cur.res, st = state.settings;
    const attention = M.AREAS.filter((a) => res.areas[a] !== "green");
    view.innerHTML =
      '<div class="steps">' +
        [["Step 1", "Choose", "Pick the purchasing activity to start with and how much the AI decides alone: automate, augment or assist."],
         ["Step 2", "Check", "Rate the six areas with " + active().length + " indicators. Each turns red, amber or green."],
         ["Step 3", "Fix", "Turn every red or amber indicator into a standard action and do the highest priority first."],
         ["Step 4", "Confirm", "Run the four-part integration test each month until the tool is in routine use."]]
          .map((s) => '<div class="step"><div class="k">' + s[0] + '</div><div class="h">' + s[1] + "</div><div>" + s[2] + "</div></div>").join("") +
      "</div>" +
      '<h2 class="section-title">Step 2: six areas, their indicators, evidence and how to measure</h2>' +
      M.AREAS.map((a) =>
        '<div class="panel" style="margin-bottom:12px"><h3>' + a + ' <span class="small muted">&middot; ' + esc(M.AREA_DESC[a]) + '</span></h3><table class="t"><tr><th style="width:40px">Code</th><th>Indicator and thresholds</th><th style="width:27%">Literature basis</th><th style="width:27%">Where to find it</th></tr>' +
        M.INDICATORS.filter((i) => i.area === a).map((i) => {
          const on = active().includes(i.code);
          return '<tr style="' + (on ? "" : "opacity:.45") + '"><td><strong>' + i.code + "</strong></td><td>" + esc(i.label) + (i.measured ? ' <span class="tag measured">measured</span>' : "") + (i.core ? ' <span class="tag">core</span>' : "") +
            '<div class="small muted">' + esc(i.help) + '</div><div class="small muted">' + esc(thresholdText(i.code)) + "</div></td><td class=\"small\">" + esc(i.lit) + '</td><td class="small">' + esc(i.source) + "</td></tr>";
        }).join("") + "</table></div>").join("") +
      '<p class="small muted">Literature references follow the framework specification and must be checked against the thesis reference list. Dimmed rows are outside the current core set (see Settings).</p>' +
      '<h2 class="section-title">The three rules</h2><div class="grid g3">' +
        '<div class="panel"><h3>Rule A: status</h3><p><strong>Integrated</strong> if all four checks pass: recurring use (half the users in ' + st.ruleA.minWeeksAtHalf + " of the last " + st.ruleA.windowWeeks + " weeks, and " + st.ruleA.minActedShare + "%+ of alerts acted on), a connected data feed (" + st.ruleA.minConnected + '%+), a named owner, and no dependence on the project team.</p><p><strong>Partly integrated</strong> if three pass. <strong>Discontinued</strong> if a decision to stop is recorded. <strong>Stalled</strong> if there is no decision and the planned end has passed (or, with no planned end, more than ' + st.ruleA.noPlanMonths + ' months have passed). Otherwise still a <strong>pilot</strong>.</p></div>' +
        '<div class="panel"><h3>Rule B: area colour</h3><p>An area is red if any of its indicators is red, amber if any is amber, and green otherwise. Yes counts green, no counts red.</p></div>' +
        '<div class="panel"><h3>Rule C: fix first</h3><p>Priority = severity (red 2, amber 1) &times; area role (0 to 3) &divide; effort (1 to 3). Shared actions are merged. The top three form the fix-first list.</p><p class="small muted">Open point for the supervisor: as written, owner, training and weekly-meeting actions outrank clean master data in Case A. Settings offers an alternative (best action per area).</p></div>' +
      "</div>" +
      '<h2 class="section-title">The framework applied to ' + esc(state.files[cur.key].name) + "</h2>" +
      '<div class="panel"><table class="t"><tr><th style="width:130px">Step</th><th>Result for this case</th></tr>' +
        "<tr><td>Choose</td><td>Critical-supplier risk monitoring. Augment: the AI proposes and a buyer decides.</td></tr>" +
        "<tr><td>Check</td><td>" + (attention.length ? attention.map((a) => '<span class="pill ' + res.areas[a] + '">' + a + "</span>").join(" ") + " need attention" : "All six areas are green") + "</td></tr>" +
        "<tr><td>Fix</td><td>" + (res.fixFirst.length ? res.fixFirst.map((a) => esc(a.action)).join("; ") : "No action: monitor") + "</td></tr>" +
        "<tr><td>Confirm</td><td>" + STATUS[res.status].big + "</td></tr></table></div>";
  }

  // ---------- data import
  function renderData() {
    const cur = current(), q = cur.c.quality, ds = cur.ds;
    const label = (k, t) => '<button data-case="' + k + '"' + (state.caseKey === k ? ' class="btn primary"' : ' class="btn"') + ">" + t + "</button>";
    view.innerHTML =
      '<div class="callout" style="margin-bottom:12px"><strong>Demo only: the CSV files stand in for the ERP connection.</strong> In a real set-up the tracker is <strong>connected to the ERP</strong> (a scheduled export or an interface) and receives the data automatically every month, so nobody uploads anything. This demo has no live ERP, so you load the same data from three CSV files instead. The files show exactly which data the connection has to deliver.</div>' +
      '<div class="callout info" style="margin-bottom:16px">With the data in place, five of the nineteen indicators (T1, D1, O2, P1, P2) are <strong>calculated</strong>, not typed. The other fourteen are short answers by the team.</div>' +
      '<div class="grid g2">' +
        '<div class="panel"><h2>Data source (demo)</h2><div class="toolbar">' + label("a", "Sample: Case A (stalled)") + label("b", "Sample: Case B (healthy)") + (state.files.custom ? label("custom", state.files.custom.short) : "") + "</div>" +
          '<h3 style="margin-top:8px">Load your own CSV files (demo stand-in for the ERP)</h3>' +
          '<div class="form-grid" style="grid-template-columns:1fr"><div class="field"><label>suppliers.csv</label><input type="file" accept=".csv" id="f_suppliers"></div><div class="field"><label>usage.csv</label><input type="file" accept=".csv" id="f_usage"></div><div class="field"><label>alerts.csv</label><input type="file" accept=".csv" id="f_alerts"></div></div>' +
          '<div class="toolbar" style="margin-top:10px"><button class="btn primary" id="useUpload">Use these files</button><span class="small muted">Files are read in your browser only. Nothing is uploaded anywhere.</span></div>' +
          (state.importError ? '<div class="callout bad" style="margin-top:10px">' + esc(state.importError) + "</div>" : "") +
          (state.importMsg ? '<div class="ok-note" style="margin-top:8px">' + esc(state.importMsg) + "</div>" : "") +
        "</div>" +
        '<div class="panel"><h2>Expected file layout</h2><table class="t"><tr><th>File</th><th>Columns</th><th>Typical ERP source</th></tr>' +
          "<tr><td>suppliers.csv</td><td>vendor_id, name, country, tax_id, critical (0/1), sole_source (0/1)</td><td>Vendor master data</td></tr>" +
          "<tr><td>usage.csv</td><td>week, active_users, feed_ok (0/1)</td><td>Usage analytics; export job log</td></tr>" +
          "<tr><td>alerts.csv</td><td>week, vendor_id, acted (0/1), days_to_action</td><td>Tool alert log joined to purchase-order changes</td></tr></table>" +
          '<p class="small muted" style="margin-top:8px">Critical suppliers are marked by purchasing (for example by spend or sole-source status). See docs/data_sources.md in the repository.</p></div>' +
      "</div>" +
      erpPanel() +
      (ds.warnings.length ? '<div class="callout" style="margin-top:16px"><strong>' + ds.warnings.length + " warning(s):</strong> " + ds.warnings.slice(0, 5).map(esc).join("; ") + "</div>" : "") +
      '<div class="grid g-8-4" style="margin-top:16px"><div class="panel"><h2>Supplier master-data check (critical suppliers)</h2>' +
        '<p>' + q.criticalClean + " of " + q.criticalTotal + " critical suppliers are clean (<strong>D1 = " + fmt("D1", cur.c.measured.D1) + "</strong>). A supplier fails if the tax ID is missing, shared with another vendor, or the name duplicates another vendor.</p>" +
        (q.failing.length ? '<div class="scroll"><table class="t"><tr><th>Vendor</th><th>Name</th><th>Country</th><th>Problem</th></tr>' + q.failing.map((f) => "<tr><td>" + esc(f.vendor_id) + "</td><td>" + esc(f.name) + "</td><td>" + esc(f.country) + "</td><td>" + esc(f.reasons.join("; ")) + "</td></tr>").join("") + "</table></div>" : '<p class="ok-note">No problems found.</p>') +
      '</div><div class="panel"><h2>What was read</h2><table class="t"><tr><th>Suppliers</th><td>' + ds.suppliers.length + (state.caseKey !== "custom" ? " (sample of about 400 active suppliers, with all 55 critical ones)" : "") + "</td></tr><tr><th>Weeks of usage</th><td>" + ds.usage.length + "</td></tr><tr><th>Alerts</th><td>" + ds.alerts.length + "</td></tr><tr><th>Pilot weeks</th><td>" + cur.c.pilot_weeks + '</td></tr></table><p class="small muted" style="margin-top:8px">Indicators use the weeks after the pilot, because routine use is what the framework tests.</p></div></div>';

    view.querySelectorAll("[data-case]").forEach((b) => (b.onclick = () => setCase(b.dataset.case)));
    document.getElementById("useUpload").onclick = async () => {
      const read = (id) => { const f = document.getElementById(id).files[0]; return f ? f.text() : Promise.resolve(null); };
      const [sup, use, alr] = await Promise.all([read("f_suppliers"), read("f_usage"), read("f_alerts")]);
      if (!sup || !use || !alr) { state.importError = "Choose all three files first."; state.importMsg = null; render(); return; }
      try {
        const files = { suppliers: sup, usage: use, alerts: alr };
        state.ds.custom = D.buildDataset(files);
        state.files.custom = { name: "My uploaded data", short: "My data", files: files };
        state.attrs.custom = state.attrs.custom || defaultAttrs(state.ds.custom);
        state.importError = null; state.importMsg = "Loaded " + state.ds.custom.suppliers.length + " suppliers, " + state.ds.custom.usage.length + " weeks, " + state.ds.custom.alerts.length + " alerts. Answer the yes/no questions in the assessment.";
        state.caseKey = "custom"; state.useManual = false; state.manual = null;
      } catch (e) { state.importError = e.message; state.importMsg = null; }
      render();
    };
  }
  function erpPanel() {
    const map = [["Vendor master", "vendor_id, name, country, tax_id", "Who the supplier is; tax number and name drive the D1 check"],
      ["Marked by purchasing", "critical", "Critical suppliers, for example by spend or risk (1 or 0)"],
      ["Source list", "sole_source", "Parts with only one approved source (1 or 0)"],
      ["Usage log of the AI tool", "week, active_users", "Users who opened the tool each week"],
      ["Scheduled export job", "feed_ok", "Whether the weekly data export ran without manual work"],
      ["Alert log + purchase-order changes", "acted, days_to_action", "Whether an alert led to an action, and how fast"]];
    return '<h2 class="section-title">From the ERP to this app</h2><div class="grid g-7-5">' +
      '<div class="panel"><h2>How the data reaches the tracker</h2>' + flowErpSvg() +
        '<p class="small muted" style="margin-top:6px">Any ERP that can deliver vendor master data, purchase orders and a usage log can feed the tracker. In production a scheduled job or interface delivers this data each month. In this demo the three CSV files play that role.</p></div>' +
      '<div class="panel"><h2>What each file contains</h2><table class="t"><tr><th>Source in the ERP</th><th>App field</th><th>Meaning</th></tr>' + map.map((m) => "<tr><td>" + esc(m[0]) + "</td><td><code class=\"field\">" + esc(m[1]) + "</code></td><td class=\"small\">" + esc(m[2]) + "</td></tr>").join("") + "</table></div></div>";
  }
  function flowErpSvg() {
    const box = (x, y, w, h, a, b, main) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8" fill="' + (main ? "#e5f0fa" : "#fff") + '" stroke="' + (main ? "#0a6ed1" : "#b0b8c0") + '" stroke-width="' + (main ? 2 : 1.2) + '"/><text x="' + (x + w / 2) + '" y="' + (y + h / 2 - 2) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#32363a">' + a + '</text><text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 14) + '" text-anchor="middle" font-size="10.5" fill="#6a6d70">' + b + "</text>";
    const ar = (d) => '<path d="' + d + '" fill="none" stroke="#6a6d70" stroke-width="1.4" marker-end="url(#sa)"/>';
    return '<svg viewBox="0 0 760 230" width="100%" role="img" aria-label="ERP data to monthly export to tracker to tiles, action plan and trend">' +
      '<defs><marker id="sa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#6a6d70"/></marker></defs>' +
      box(8, 14, 150, 54, "Vendor master", "suppliers") + box(8, 80, 150, 54, "Purchase orders", "alerts acted on") + box(8, 146, 150, 54, "Tool usage log", "active users") +
      box(215, 60, 140, 100, "ERP connector", "scheduled export or API") + '<text x="285" y="182" text-anchor="middle" font-size="10.5" fill="#6a6d70">Demo: 3 CSV files stand in</text>' +
      box(410, 60, 140, 100, "This tracker", "5 indicators calculated", true) +
      box(605, 14, 146, 54, "Home tiles", "status and KPIs") + box(605, 80, 146, 54, "Action plan", "owner, due, status") + box(605, 146, 146, 54, "Monthly trend", "snapshots") +
      ar("M158 41 H190 V100 H213") + ar("M158 107 H213") + ar("M158 173 H190 V120 H213") + ar("M355 110 H408") + ar("M550 100 H580 V41 H603") + ar("M550 110 H603") + ar("M550 120 H580 V173 H603") +
      "</svg>";
  }
  function defaultAttrs(ds) {
    const ind = {};
    M.INDICATORS.filter((i) => i.type === "sel").forEach((i) => { ind[i.code] = i.opts.includes("no") ? "no" : i.opts.includes("none") ? "none" : "medium"; });
    return { name: "My uploaded data", pilot_weeks: Math.min(16, Math.floor(ds.usage.length / 2)), intended_users: 5, project_team_needed: true, planned_end_passed: true, no_planned_end: false, months_running: 10, decision: "none", decision_recorded: false, indicators: ind };
  }

  // ---------- assessment
  function renderAssessment() {
    const cur = current(), res = cur.res, a = state.attrs[cur.key], c = cur.c, st = state.settings;
    const passed = Object.values(res.checks).filter(Boolean).length;
    const field = (k) => {
      const m = M.BY_CODE[k], v = res.indicators[k], err = M.BY_CODE[k] && R.validate(k, v);
      let input;
      if (m.measured) {
        if (state.useManual) input = '<input type="number" step="0.1" data-man="' + k + '" value="' + esc(state.manual[k]) + '">';
        else input = '<div class="small"><strong>' + esc(fmt(k, v)) + "</strong> " + sourceNote(c) + "</div>";
      } else {
        input = '<select data-attr="' + k + '">' + m.opts.map((o) => "<option" + (o === v ? " selected" : "") + ">" + o + "</option>").join("") + "</select>";
      }
      return '<div class="field"><label>' + k + " &middot; " + esc(m.label) + '</label><div class="row">' + input + dot(res.colours[k]) + '</div>' +
        (err ? '<div class="err">' + esc(err) + " (counts as red)</div>" : '<div class="small muted">' + esc(thresholdText(k)) + "</div>") + "</div>";
    };
    const yn = (attr, val, label) => '<div class="field"><label>' + label + '</label><select data-flag="' + attr + '"><option value="true"' + (val ? " selected" : "") + '>yes</option><option value="false"' + (!val ? " selected" : "") + ">no</option></select></div>";
    view.innerHTML =
      '<div class="sumbar"><span class="chip ' + res.status + '">' + res.status.toUpperCase() + "</span><span>" + passed + " of 4 integration checks pass</span>" +
        M.AREAS.map((x) => '<span class="pill ' + res.areas[x] + '">' + x + "</span>").join("") +
        '<span style="flex:1"></span><label class="small"><input type="checkbox" id="manualToggle"' + (state.useManual ? " checked" : "") + '> Type the five measured values by hand (no CSV)</label></div>' +
      (state.useManual ? '<div class="callout info" style="margin-bottom:16px">Manual mode: type T1, D1, O2, P1 and P2 and the number of weeks (of the last ' + st.ruleA.windowWeeks + ') with at least half the intended users. Use this when the monthly export is not available yet.</div>' : "") +
      '<div class="grid g3">' + M.AREAS.map((area) =>
        '<div class="panel"><h2>' + area + '</h2><div class="grid" style="gap:12px">' + codesOf(area).map(field).join("") + "</div></div>").join("") + "</div>" +
      '<div class="grid g2" style="margin-top:16px"><div class="panel"><h2>Initiative settings</h2><div class="form-grid">' +
        '<div class="field"><label>Intended users</label><input type="number" min="1" data-intended value="' + a.intended_users + '"></div>' +
        '<div class="field"><label>Pilot length (weeks)</label><input type="number" min="0" data-pilotweeks value="' + a.pilot_weeks + '"></div>' +
        yn("project_team_needed", a.project_team_needed, "Project team still needed") +
        '<div class="field"><label>Planned end of the pilot</label><select data-plan><option value="set"' + (!a.no_planned_end ? " selected" : "") + '>A planned end exists</option><option value="none"' + (a.no_planned_end ? " selected" : "") + ">No planned end</option></select></div>" +
        (a.no_planned_end ? '<div class="field"><label>Months running without a decision</label><input type="number" min="0" data-months value="' + (a.months_running || 0) + '"></div>' : yn("planned_end_passed", a.planned_end_passed, "Planned end has passed")) +
        '<div class="field"><label>Decision recorded</label><select data-decision>' + [["none", "None yet"], ["scale", "Scale"], ["extend", "Extend"], ["stop", "Stop (discontinued)"]].map((o) => '<option value="' + o[0] + '"' + ((a.decision || (a.decision_recorded ? "scale" : "none")) === o[0] ? " selected" : "") + ">" + o[1] + "</option>").join("") + "</select></div>" +
        (state.useManual ? '<div class="field"><label>Weeks at half the users (last ' + st.ruleA.windowWeeks + ")</label><input type=\"number\" min=\"0\" max=\"" + st.ruleA.windowWeeks + '" data-man="weeks_at_half" value="' + state.manual.weeks_at_half + '"></div>' : "") +
        '</div><p class="small muted" style="margin-top:8px">The owner check uses O1. The feed and alert checks use T1 and P1.</p></div>' +
        '<div class="panel"><h2>Data-quality and input checks</h2>' +
          (res.issues.length ? '<ul>' + res.issues.map((i) => '<li class="err">' + i.code + ": " + esc(i.message) + "</li>").join("") + "</ul>" : '<p class="ok-note">All values are present and in range.</p>') +
          '<p class="small muted">Percentages must be 0 to 100, days 0 to 365. A missing or invalid value counts as red so a gap never hides a problem.</p>' +
          (c.warnings.length ? '<p class="small">' + c.warnings.length + " import warning(s) on the Data import page.</p>" : "") + "</div></div>";

    document.getElementById("manualToggle").onchange = (e) => {
      state.useManual = e.target.checked;
      if (state.useManual) {
        const base = D.deriveCase(dataset(cur.key), a, st);
        state.manual = { T1: round1(base.measured.T1), D1: round1(base.measured.D1), O2: round1(base.measured.O2), P1: round1(base.measured.P1), P2: base.measured.P2, weeks_at_half: base.rule_a.weeks_at_half };
      }
      render();
    };
    view.querySelectorAll("[data-attr]").forEach((el) => el.addEventListener("change", () => { a.indicators[el.dataset.attr] = el.value; render(); }));
    view.querySelectorAll("[data-flag]").forEach((el) => el.addEventListener("change", () => { a[el.dataset.flag] = el.value === "true"; render(); }));
    view.querySelector("[data-plan]").addEventListener("change", (e) => { a.no_planned_end = e.target.value === "none"; render(); });
    view.querySelector("[data-decision]").addEventListener("change", (e) => { a.decision = e.target.value; a.decision_recorded = a.decision !== "none"; render(); });
    const mo = view.querySelector("[data-months]"); if (mo) mo.addEventListener("change", (e) => { a.months_running = Math.max(0, parseInt(e.target.value, 10) || 0); render(); });
    view.querySelector("[data-intended]").addEventListener("change", (e) => { a.intended_users = Math.max(1, parseInt(e.target.value, 10) || 1); render(); });
    view.querySelector("[data-pilotweeks]").addEventListener("change", (e) => { a.pilot_weeks = Math.max(0, parseInt(e.target.value, 10) || 0); render(); });
    view.querySelectorAll("[data-man]").forEach((el) => el.addEventListener("change", () => {
      const v = el.value === "" ? null : parseFloat(el.value);
      state.manual[el.dataset.man] = v === null || isNaN(v) ? null : v; render();
    }));
  }
  const round1 = (v) => (v === null || v === undefined ? null : Math.round(v * 10) / 10);

  // ---------- action plan
  function renderActions() {
    const cur = current(), res = cur.res, saved = S.actions.all();
    const topSet = new Set(res.fixFirst.map((x) => x.action));
    const done = res.allActions.filter((x) => (saved[x.action] || {}).status === "done").length;
    view.innerHTML =
      '<div class="callout" style="margin-bottom:16px"><strong>How the order is decided.</strong> Rule ' + (state.settings.rankMode === "merged" ? "C as specified: severity &times; area role &divide; effort, with shared actions merged. Quick organisational fixes rank first because their effort is low." : "C, per-area version: the best action of each area, then ranked. This keeps clean master data in the top three for Case A.") + ' You can switch the rule under Settings; the supervisor should choose one.</div>' +
      '<div class="panel"><h2>Action plan (' + res.allActions.length + " actions, " + done + " done)</h2>" +
      (res.allActions.length
        ? '<table class="t"><tr><th>#</th><th>Action</th><th>Area</th><th>Because of</th><th>Priority</th><th>Effort</th><th>Owner</th><th>Due</th><th>Status</th></tr>' +
          res.allActions.map((x, i) => { const s = saved[x.action] || { owner: "", due: "", status: "open" };
            return "<tr><td>" + (i + 1) + "</td><td><strong>" + esc(x.action) + "</strong>" + (topSet.has(x.action) ? ' <span class="pill top">fix first</span>' : "") + "</td><td>" + x.area + "</td><td>" + x.indicators.join(", ") + "</td><td>" + x.priority.toFixed(1) + "</td><td>" + x.effort +
              '</td><td><input class="small" style="width:110px" data-owner="' + esc(x.action) + '" value="' + esc(s.owner) + '" placeholder="Name"></td><td><input class="small" type="date" data-due="' + esc(x.action) + '" value="' + esc(s.due) + '"></td><td><select class="small" data-status="' + esc(x.action) + '">' + ["open", "doing", "done"].map((o) => "<option" + (o === s.status ? " selected" : "") + ">" + o + "</option>").join("") + "</select></td></tr>"; }).join("") + "</table>"
        : '<p class="muted">Nothing to fix. Keep monitoring each month.</p>') +
      '<div class="toolbar" style="margin-top:12px"><button class="btn" id="csvActions">Download as CSV</button><span class="small muted">Owner, due date and status are saved in this browser. Re-open the plan next month and tick off what is done.</span></div></div>';
    view.querySelectorAll("[data-owner]").forEach((el) => el.addEventListener("change", () => { S.actions.update(el.dataset.owner, { owner: el.value }); }));
    view.querySelectorAll("[data-due]").forEach((el) => el.addEventListener("change", () => { S.actions.update(el.dataset.due, { due: el.value }); }));
    view.querySelectorAll("[data-status]").forEach((el) => el.addEventListener("change", () => { S.actions.update(el.dataset.status, { status: el.value }); render(); }));
    const b = document.getElementById("csvActions");
    if (b) b.onclick = () => {
      const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
      download("action_plan.csv", ["rank,action,area,indicators,priority,effort,owner,due,status"].concat(res.allActions.map((x, i) => { const s = saved[x.action] || {};
        return [i + 1, q(x.action), x.area, q(x.indicators.join(" ")), x.priority.toFixed(1), x.effort, q(s.owner || ""), s.due || "", s.status || "open"].join(","); })).join("\n"), "text/csv");
    };
  }

  // ---------- evaluation
  function renderEvaluation() {
    const list = S.evaluations.list(), sumr = R.ratingSummary(list, M.EVAL_CRITERIA);
    view.innerHTML =
      '<div class="grid g-8-4"><div class="panel"><h2>New expert rating</h2>' +
        '<p class="small muted">Use this while an expert looks at the demo. Ratings are 1 (strongly disagree) to 5 (strongly agree). The same five criteria are in the expert form.</p>' +
        '<div class="form-grid"><div class="field"><label>Expert (role or code, no real name needed)</label><input id="ev_who" placeholder="e.g. E1, ERP consultant"></div><div class="field"><label>Minutes needed to apply the framework</label><input id="ev_min" type="number" min="0"></div></div>' +
        '<table class="t" style="margin-top:10px">' + M.EVAL_CRITERIA.map((c) => "<tr><td><strong>" + c.label + '</strong><div class="small muted">' + esc(c.hint) + '</div></td><td style="width:90px"><select class="small" data-crit="' + c.id + '"><option value="">-</option>' + [1, 2, 3, 4, 5].map((n) => "<option>" + n + "</option>").join("") + "</select></td></tr>").join("") + "</table>" +
        '<div class="field" style="margin-top:10px"><label>Comments and suggested changes</label><textarea id="ev_note"></textarea></div>' +
        '<div class="toolbar" style="margin-top:10px"><button class="btn primary" id="ev_save">Save rating</button><span class="err" id="ev_err"></span></div></div>' +
        '<div class="panel"><h2>Summary (' + list.length + " rating" + (list.length === 1 ? "" : "s") + ")</h2>" +
          '<table class="t"><tr><th>Criterion</th><th>n</th><th>Median</th><th>Mean</th></tr>' + sumr.map((r) => "<tr><td>" + r.label + "</td><td>" + r.n + "</td><td>" + (r.median === null ? "-" : r.median) + "</td><td>" + (r.mean === null ? "-" : r.mean.toFixed(1)) + "</td></tr>").join("") + "</table>" +
          '<p class="small muted" style="margin-top:8px">With 2 to 3 evaluators these are descriptive only. The thesis target is 6 to 10 expert forms.</p></div></div>' +
      '<div class="panel" style="margin-top:16px"><h2>Saved ratings</h2>' +
        (list.length ? '<table class="t"><tr><th>Expert</th><th>Minutes</th>' + M.EVAL_CRITERIA.map((c) => "<th>" + c.label + "</th>").join("") + "<th>Comments</th><th></th></tr>" +
          list.map((e) => "<tr><td>" + esc(e.who) + "</td><td>" + esc(e.minutes === null ? "" : e.minutes) + "</td>" + M.EVAL_CRITERIA.map((c) => "<td>" + (e.ratings[c.id] || "-") + "</td>").join("") + "<td>" + esc(e.note) + '</td><td><button class="btn" data-del="' + e.id + '">Delete</button></td></tr>').join("") + "</table>"
          : '<p class="muted">No ratings saved yet.</p>') + "</div>";
    document.getElementById("ev_save").onclick = () => {
      const ratings = {};
      view.querySelectorAll("[data-crit]").forEach((s) => { if (s.value) ratings[s.dataset.crit] = parseInt(s.value, 10); });
      if (Object.keys(ratings).length < M.EVAL_CRITERIA.length) { document.getElementById("ev_err").textContent = "Rate all five criteria."; return; }
      const m = document.getElementById("ev_min").value;
      S.evaluations.add({ who: document.getElementById("ev_who").value || "Expert", minutes: m === "" ? null : parseInt(m, 10), ratings: ratings, note: document.getElementById("ev_note").value, caseKey: state.caseKey });
      render();
    };
    view.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { S.evaluations.remove(b.dataset.del); render(); }));
  }

  // ---------- settings
  function renderSettings() {
    const st = state.settings;
    const num = (path, v, extra) => '<input class="small n" type="number" data-set="' + path + '" value="' + v + '"' + (extra || "") + ">";
    view.innerHTML =
      '<div class="callout" style="margin-bottom:16px"><strong>Framework v0.</strong> Thresholds, area weights and effort scores are the researcher\'s own starting values, not validated numbers. The expert evaluation is meant to calibrate them. Changes are saved in this browser and apply immediately.</div>' +
      '<div class="grid g2"><div class="panel"><h2>Indicator set and ranking</h2><div class="form-grid">' +
        '<div class="field"><label>Indicator set</label><select data-set="mode"><option value="all"' + (st.mode === "all" ? " selected" : "") + '>All 19 indicators</option><option value="core"' + (st.mode === "core" ? " selected" : "") + '>Core 9 (quick check for an SME)</option></select></div>' +
        '<div class="field"><label>Fix-first ranking</label><select data-set="rankMode"><option value="merged"' + (st.rankMode === "merged" ? " selected" : "") + '>Rule C as specified (merged)</option><option value="perArea"' + (st.rankMode === "perArea" ? " selected" : "") + ">Best action per area</option></select></div></div>" +
        '<p class="small muted" style="margin-top:8px">The core set keeps T1, D1, O1, O2, P1, P2, P3, G1 and E2: enough to run Rule A and to point at the main causes, in about 15 minutes.</p>' +
        '<h3 style="margin-top:14px">Integration test (Rule A)</h3><div class="form-grid">' +
        '<div class="field"><label>Weeks looked at</label>' + num("ruleA.windowWeeks", st.ruleA.windowWeeks) + "</div>" +
        '<div class="field"><label>Weeks needed at half the users</label>' + num("ruleA.minWeeksAtHalf", st.ruleA.minWeeksAtHalf) + "</div>" +
        '<div class="field"><label>Alerts acted on, minimum %</label>' + num("ruleA.minActedShare", st.ruleA.minActedShare) + "</div>" +
        '<div class="field"><label>Data feed connected, minimum %</label>' + num("ruleA.minConnected", st.ruleA.minConnected) + "</div>" +
        '<div class="field"><label>No planned end: months without a decision before "stalled"</label>' + num("ruleA.noPlanMonths", st.ruleA.noPlanMonths) + "</div></div></div>" +
      '<div class="panel"><h2>Colour thresholds</h2><table class="t"><tr><th>Indicator</th><th>Green</th><th>Amber</th><th></th></tr>' +
        Object.keys(st.thresholds).map((k) => "<tr><td><strong>" + k + "</strong> " + esc(M.BY_CODE[k].label) + "</td><td>" + num("thresholds." + k + ".green", st.thresholds[k].green) + "</td><td>" + num("thresholds." + k + ".amber", st.thresholds[k].amber) + '</td><td class="small muted">' + (k === "P2" ? "days, lower is better" : "% or more") + "</td></tr>").join("") + "</table></div></div>" +
      '<div class="grid g2" style="margin-top:16px"><div class="panel"><h2>Area role (0 to 3)</h2><p class="small muted">How much each area usually contributes to a stalled pilot. Used to rank the fix-first list.</p><div class="form-grid">' +
        M.AREAS.map((a) => '<div class="field"><label>' + a + "</label>" + num("roles." + a, st.roles[a], ' min="0" max="3"') + "</div>").join("") + "</div></div>" +
      '<div class="panel"><h2>Effort per fix (1 easy to 3 hard)</h2><div class="form-grid" style="grid-template-columns:repeat(3,1fr)">' +
        M.ALL.map((k) => '<div class="field"><label>' + k + "</label>" + num("effort." + k, st.effort[k], ' min="1" max="3"') + "</div>").join("") + "</div></div></div>" +
      '<div class="panel" style="margin-top:16px"><h2>Your data</h2><div class="toolbar"><button class="btn" id="resetSet">Reset to v0 values</button><button class="btn" id="expAll">Export everything (JSON)</button><label class="btn" style="cursor:pointer">Import JSON<input type="file" id="impAll" accept=".json" hidden></label><button class="btn" id="clearAll">Delete all saved data</button></div>' +
        '<p class="small muted">Saved in this browser: settings, monthly snapshots, action owners and expert ratings. Storage: ' + (S.persistent ? "browser storage" : "memory only (this browser blocks storage, so use Export before closing)") + ".</p>" +
        (state.note ? '<p class="' + (state.note.ok ? "ok-note" : "err") + '">' + esc(state.note.text) + "</p>" : "") + "</div>";

    view.querySelectorAll("[data-set]").forEach((el) => el.addEventListener("change", () => {
      const path = el.dataset.set.split("."), next = clone(st);
      let o = next; for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
      const last = path[path.length - 1];
      o[last] = el.tagName === "SELECT" ? el.value : (isNaN(parseFloat(el.value)) ? o[last] : parseFloat(el.value));
      state.settings = R.mergeSettings(next); S.settings.set(state.settings); render();
    }));
    document.getElementById("resetSet").onclick = () => { state.settings = R.mergeSettings(); S.settings.set(state.settings); render(); };
    document.getElementById("expAll").onclick = () => download("pilot_to_practice_data.json", S.exportAll());
    document.getElementById("impAll").onchange = async (e) => {
      try { const n = S.importAll(await e.target.files[0].text()); state.settings = R.mergeSettings(S.settings.get()); state.note = { ok: true, text: "Imported (" + n + " snapshots and ratings)." }; }
      catch (err) { state.note = { ok: false, text: err.message }; }
      render();
    };
    document.getElementById("clearAll").onclick = () => { S.clearAll(); state.settings = R.mergeSettings(); state.note = { ok: true, text: "All saved data deleted." }; render(); };
  }

  // ---------- navigation
  const RENDER = { inbox: renderInbox, summary: renderSummary, about: renderAbout, home: renderHome, dashboard: renderDashboard, start: renderStart, usecase: renderUseCase, framework: renderFramework, data: renderData, assessment: renderAssessment, actions: renderActions, evaluation: renderEvaluation, settings: renderSettings };

  // ---------- helpers for the new screens
  function occKey(a, seen) {
    const base = a.week + "|" + a.vendor_id; seen[base] = (seen[base] || 0) + 1;
    return base + "|" + seen[base];
  }
  function latestWeek(ds) { return ds.alerts.length ? Math.max.apply(null, ds.alerts.map((a) => a.week)) : null; }
  function openAlerts(cur) {
    const w = latestWeek(cur.ds);
    return cur.ds.alerts.filter((a) => a.week === w && !a.acted && !a.decided).length;
  }
  function staleWarning(cur) {
    const real = S.snapshots.list().filter((x) => x.caseKey === cur.key && !x.demo && x.savedAt);
    if (!real.length) return "";
    const last = real.map((x) => Date.parse(x.savedAt)).sort((a, b) => b - a)[0];
    const days = Math.floor((Date.now() - last) / 86400000);
    return days > 35 ? '<div class="callout" style="margin-bottom:16px"><strong>The last snapshot is ' + days + ' days old.</strong> Load this month\'s export and save a new snapshot so the status is not out of date.</div>' : "";
  }

  // ---------- alert inbox: what the AI tool shows a buyer
  function renderInbox() {
    const cur = current(), ds = cur.ds, key = cur.key, res = cur.res;
    const weeks = Array.from(new Set(ds.alerts.map((a) => a.week))).sort((x, y) => y - x);
    if (!weeks.length) { view.innerHTML = '<div class="callout">No alerts in the imported data.</div>'; return; }
    const wk = weeks.includes(state.inboxWeek) ? state.inboxWeek : weeks[0];
    const sup = Object.fromEntries(ds.suppliers.map((x) => [x.vendor_id, x]));
    const seen = {};
    const rows = [];
    ds.alerts.forEach((a) => { const k = occKey(a, seen); if (a.week === wk) rows.push({ a: a, k: k }); });
    const scoreBar = (v) => v === null || isNaN(v) ? "-" : '<div class="bar"><i style="width:' + v + "%;background:" + (v >= 85 ? "#d64545" : v >= 70 ? "#e0a020" : "#3c9a34") + '"></i></div><span class="small"> ' + v + "</span>";
    const inPilot = wk <= cur.c.pilot_weeks;
    view.innerHTML =
      '<div class="callout info" style="margin-bottom:16px">This screen imitates what the <strong>AI supplier-risk tool</strong> shows a buyer. The AI proposes: a risk score and the top reasons. The <strong>buyer decides</strong>: act or dismiss. Each decision is logged, and the tracker reads that log to calculate <em>alerts acted on</em> and <em>days to action</em>. Try it: act on open alerts in a week after the pilot and watch the numbers move.</div>' +
      '<div class="sumbar"><span class="chip ' + res.status + '">' + res.status.toUpperCase() + "</span><span>Alerts acted on <strong>" + fmt("P1", res.indicators.P1) + '</strong></span><span>Median days to action <strong>' + fmt("P2", res.indicators.P2) + '</strong></span><span style="flex:1"></span><label class="small">Week <select class="small" id="inboxWeek">' + weeks.map((w) => "<option" + (w === wk ? " selected" : "") + ">" + w + "</option>").join("") + '</select></label><button class="btn" id="resetDec">Reset my decisions</button></div>' +
      (inPilot ? '<div class="callout" style="margin-bottom:12px">Week ' + wk + ' is inside the pilot, so it does not change the indicators, which use the weeks after the pilot.</div>' : "") +
      '<div class="panel"><h2>Week ' + wk + ": " + rows.length + " alert" + (rows.length === 1 ? "" : "s") + "</h2>" +
      '<table class="t"><tr><th>Supplier</th><th>Risk score</th><th>Top reasons</th><th>Status</th><th>Buyer decision</th></tr>' +
      rows.map((r) => {
        const a = r.a, sp = sup[a.vendor_id] || { name: a.vendor_id, country: "" };
        const st = a.acted ? '<span class="pill green">Acted' + (a.days !== null ? " in " + a.days + " d" : "") + "</span>" : a.decided ? '<span class="pill amber">Dismissed</span>' : '<span class="pill red">Open</span>';
        return "<tr><td><strong>" + esc(sp.name) + '</strong><div class="small muted">' + esc(a.vendor_id) + " &middot; " + esc(sp.country) + (sp.sole_source ? ' &middot; <span class="tag">sole source</span>' : "") + "</div></td><td>" + scoreBar(a.score) + "</td><td>" +
          (a.drivers ? a.drivers.split(";").map((d) => '<span class="tag">' + esc(d.trim()) + "</span>").join(" ") : '<span class="muted">not in the data</span>') + "</td><td>" + st + "</td><td>" +
          '<select class="small" data-days="' + r.k + '"><option value="1">in 1 day</option><option value="2" selected>in 2 days</option><option value="5">in 5 days</option><option value="10">in 10 days</option></select> <button class="btn" data-act="' + r.k + '">Act</button> <button class="btn" data-dismiss="' + r.k + '">Dismiss</button></td></tr>';
      }).join("") + "</table></div>" +
      '<p class="small muted" style="margin-top:8px">Scores and reasons are synthetic. In a real set-up they come from the AI tool; the tracker only reads the decision log. Decisions are saved in this browser.</p>';
    document.getElementById("inboxWeek").onchange = (e) => { state.inboxWeek = parseInt(e.target.value, 10); render(); };
    document.getElementById("resetDec").onclick = () => { S.decisions.clear(key); render(); };
    view.querySelectorAll("[data-act]").forEach((b) => (b.onclick = () => {
      const days = parseInt(view.querySelector('[data-days="' + b.dataset.act + '"]').value, 10);
      S.decisions.set(key, b.dataset.act, { acted: true, days: days }); render();
    }));
    view.querySelectorAll("[data-dismiss]").forEach((b) => (b.onclick = () => { S.decisions.set(key, b.dataset.dismiss, { acted: false, days: null }); render(); }));
  }

  // ---------- management summary: one printable page
  function renderSummary() {
    const cur = current(), res = cur.res, c = cur.c, I = res.indicators, col = res.colours, saved = S.actions.all();
    const snaps = S.snapshots.list().filter((x) => x.caseKey === cur.key);
    const decision = {
      integrated: "Scale. Keep the monthly check and review the indicators each month.",
      partly: "Close the failing check (" + res.failing.join(", ") + "), then confirm at the next monthly check.",
      stalled: "Fix the top three actions within 30 days, then decide: scale or stop. Do not extend the pilot without a named owner.",
      discontinued: "Record the lessons learned and which checks failed, so the next initiative starts better.",
      pilot: "Finish the open checks and the fix-first list before the decision to scale or stop.",
    }[res.status];
    const kp = (code, label) => '<div class="sk"><div class="small muted">' + dot(col[code]) + " " + label + '</div><div class="sv">' + esc(fmt(code, I[code])) + "</div></div>";
    view.innerHTML =
      '<div class="toolbar noprint"><button class="btn primary" id="printBtn">Print or save as PDF</button><span class="small muted">Use the browser print dialog and choose "Save as PDF".</span></div>' +
      '<div class="sheet"><div class="sheet-h"><div><div class="small muted">AI integration status &middot; ' + new Date().toLocaleDateString("en-GB") + '</div><h2 style="margin:2px 0 0;font-size:20px">' + esc(state.files[cur.key].name) + '</h2></div><div class="small muted" style="text-align:right">For: head of purchasing<br>Framework v0, illustration</div></div>' +
        banner(res) +
        '<div class="skrow">' + kp("P1", "Alerts acted on") + kp("P2", "Days to action") + kp("O2", "Weekly active users") + kp("T1", "Data feed without manual work") + kp("D1", "Clean master data") + "</div>" +
        '<div class="grid g2" style="margin-top:12px"><div><h3>Six areas</h3>' + areaTiles(res, false) + '</div><div><h3>Fix first</h3>' +
          (res.fixFirst.length ? '<ol class="fix">' + res.fixFirst.map((x, i) => { const sv = saved[x.action] || {}; return '<li><div class="n">' + (i + 1) + "</div><div><strong>" + esc(x.action) + '</strong><div class="meta">' + esc(x.area) + " &middot; owner: " + esc(sv.owner || "not assigned") + " &middot; due: " + esc(sv.due || "not set") + "</div></div></li>"; }).join("") + "</ol>" : '<p class="muted">Nothing to fix.</p>') + "</div></div>" +
        '<h3 style="margin-top:12px">Trend</h3>' + (snaps.length ? trendChart(snaps, snaps[0].total) : '<p class="small muted">No monthly snapshots saved yet.</p>') +
        '<div class="callout" style="margin-top:12px"><strong>Recommended decision.</strong> ' + esc(decision) + "</div>" +
        '<p class="small muted" style="margin-top:10px">Basis: ' + cur.ds.suppliers.length + " suppliers, " + c.counts.weeksWindow + " weeks of usage and " + c.counts.alertsWindow + " alerts after the pilot. " + active().length + " indicators in use. Thresholds and weights are v0 starting values, to be calibrated with expert feedback. Synthetic data.</p></div>";
    document.getElementById("printBtn").onclick = () => window.print();
  }

  function setCase(key) {
    if (key === "custom" && !state.files.custom) return;
    state.caseKey = key; state.useManual = false; state.manual = null; state.importError = null;
    const hash = "#" + state.page + (key === "a" ? "" : "?case=" + key);
    if (location.hash !== hash) location.hash = hash; else render();
  }
  function render() {
    const p = PAGES.find((x) => x.id === state.page) || PAGES[0];
    document.getElementById("pageTitle").textContent = p.title;
    document.getElementById("pageSub").textContent = p.sub;
    document.getElementById("nav").innerHTML = PAGES.map((x, i) =>
      (x.id === 'about' ? '<div class="sep">Overview</div>' : x.id === 'data' ? '<div class="sep">Assess</div>' : x.id === 'evaluation' ? '<div class="sep">Evaluate</div>' : "") +
      '<a href="#' + x.id + (state.caseKey === "a" ? "" : "?case=" + state.caseKey) + '" class="' + (x.id === p.id ? "active" : "") + '"><span class="num">' + x.n + "</span>" + x.title + "</a>").join("");
    const keys = [["a", "A: Stalled pilot"], ["b", "B: Healthy control"]].concat(state.files.custom ? [["custom", state.files.custom.short]] : []);
    document.getElementById("caseSeg").innerHTML = keys.map((k) => '<button data-case="' + k[0] + '" class="' + (state.caseKey === k[0] ? "on" : "") + '">' + k[1] + "</button>").join("");
    document.querySelectorAll("#caseSeg button").forEach((b) => (b.onclick = () => setCase(b.dataset.case)));
    document.getElementById("sourceBadge").textContent = state.caseKey === "custom" ? "Loaded data" : "Synthetic data";
    try { RENDER[p.id](); }
    catch (e) { view.innerHTML = '<div class="callout bad"><strong>This screen could not be drawn.</strong> ' + esc(e.message) + ' <a href="#data">Check the data import</a>.</div>'; }
  }
  function route() {
    const h = location.hash.replace(/^#/, ""), parts = h.split("?");
    state.page = RENDER[parts[0]] ? parts[0] : "about";
    const m = /case=(\w+)/.exec(parts[1] || "");
    const want = m ? m[1] : "a";
    if (want !== state.caseKey && (want !== "custom" || state.files.custom) && state.files[want]) { state.caseKey = want; state.useManual = false; state.manual = null; }
    render();
  }
  window.addEventListener("hashchange", route);
  route();
})();
