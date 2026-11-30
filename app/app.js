/* Pilot to Practice: single-page app. Plain JavaScript, no libraries.
 * Pages: dashboard, usecase, framework, assessment, actions. Route: #page or #page?case=b
 */
(function () {
  const R = window.IntegrationRules;
  const C = window.IntegrationCases;
  const view = document.getElementById("view");

  const state = { caseKey: "a", data: null };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const LABEL = { red: "Red", amber: "Amber", green: "Green" };

  const IND = {
    T1: { label: "Weeks the data feed ran without manual work", unit: "%", type: "num" },
    T2: { label: "Alert appears in the buyer's daily tool", type: "sel", opts: ["yes", "partly", "no"] },
    D1: { label: "Critical suppliers with clean master data", unit: "%", type: "num" },
    D2: { label: "Named data owner", type: "sel", opts: ["yes", "no"] },
    O1: { label: "Named owner of the initiative", type: "sel", opts: ["yes", "no"] },
    O2: { label: "Weekly active users, share of intended", unit: "%", type: "num" },
    O3: { label: "Budget decision recorded", type: "sel", opts: ["yes", "no"] },
    O4: { label: "Users trained", type: "sel", opts: ["all", "some", "none"] },
    P1: { label: "Alerts acted on", unit: "%", type: "num" },
    P2: { label: "Median days from alert to action", unit: "days", type: "num" },
    P3: { label: "Alert step written into the weekly routine", type: "sel", opts: ["yes", "no"] },
    G1: { label: "Human-review rule (who decides on a score)", type: "sel", opts: ["yes", "no"] },
    G2: { label: "Decision log and model monitoring", type: "sel", opts: ["yes", "no"] },
    G3: { label: "Score explanation shown (top drivers)", type: "sel", opts: ["yes", "no"] },
    G4: { label: "Data-protection check done", type: "sel", opts: ["yes", "no"] },
    E1: { label: "Customer or regulator requirement", type: "sel", opts: ["enabler", "none"] },
    E2: { label: "Suppliers share the data needed", type: "sel", opts: ["yes", "partly", "no"] },
    E3: { label: "Vendor continuity risk", type: "sel", opts: ["low", "medium", "high"] },
  };
  const THRESH = {
    T1: "90%+ green, 60 to 89% amber, below 60% red", D1: "95%+ green, 80 to 94% amber, below 80% red",
    O2: "75%+ green, 50 to 74% amber, below 50% red", P1: "80%+ green, 50 to 79% amber, below 50% red",
    P2: "3 days or fewer green, 4 to 7 amber, more than 7 red", O4: "all green, some amber, none red",
    E1: "an enabler counts green", E3: "low green, medium amber, high red",
  };
  const AREA_DESC = {
    Technological: "Connection to existing systems and the buyer's daily tools",
    Data: "Supplier master data quality and data ownership",
    Organisational: "Owner, users, budget and skills",
    Process: "The alert built into the weekly purchasing routine",
    Governance: "Human review, explainability, logging, data protection",
    Environmental: "Customers, suppliers, regulation and the tool vendor",
  };
  const codesOf = (area) => Object.keys(R.AREA_OF).filter((c) => R.AREA_OF[c] === area);

  function results() {
    const d = state.data;
    const res = R.evaluate(d);
    res.checks = R.integrationChecks(d.rule_a);
    res.allActions = R.fixFirst(res.colours, d.roles, 99);
    return res;
  }

  // ---------- small UI pieces
  function areaTiles(res, withCodes) {
    return '<div class="areas">' + R.AREAS.map((a) => {
      const c = res.areas[a];
      const inds = withCodes ? '<div class="inds">' + codesOf(a).map((k) => k + " " + LABEL[res.colours[k]].charAt(0)).join(" &middot; ") + "</div>" : "";
      return '<div class="area ' + c + '"><div class="name">' + a + '</div><div class="state">' + LABEL[c] + "</div>" + inds + "</div>";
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
    stalled: { icon: "!", big: "Stalled: the pilot has not become routine" },
    pilot: { icon: "&#8230;", big: "Still a pilot" },
  };

  function banner(res) {
    const passed = Object.values(res.checks).filter(Boolean).length;
    const why = res.status === "integrated" ? "All four integration checks pass. Review the indicators once a month."
      : res.status === "stalled" ? "The planned end has passed with no decision to scale or stop, and " + (4 - passed) + " of 4 integration checks fail."
      : passed + " of 4 integration checks pass. Work through the fix-first list before the decision.";
    return '<div class="banner ' + res.status + '"><div class="icon">' + STATUS[res.status].icon + '</div><div><div class="big">' +
      STATUS[res.status].big + '</div><div class="why">' + why + "</div></div></div>";
  }

  // ---------- charts (inline SVG, drawn from the weekly series)
  function actedChart(s) {
    const W = 660, H = 230, L = 40, Rm = 14, T = 16, B = 30;
    const n = s.alerts.length, x = (w) => L + (w - 0.5) * (W - L - Rm) / n, y = (v) => T + (100 - v) * (H - T - B) / 100;
    const pts = s.alerts.map((a, i) => (a ? [x(i + 1), y(100 * s.acted[i] / a)] : null)).filter(Boolean);
    let g = "";
    g += '<rect x="' + L + '" y="' + T + '" width="' + (x(s.pilotWeeks + 0.5) - L) + '" height="' + (H - T - B) + '" fill="#e8f0fb"/>';
    g += '<text x="' + (L + 6) + '" y="' + (H - B - 6) + '" font-size="11" fill="#1f5fae">Pilot (16 weeks)</text>';
    [0, 25, 50, 75, 100].forEach((v) => {
      g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e1e4e8"/>';
      g += '<text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" font-size="10" text-anchor="end" fill="#5d6673">' + v + "%</text>";
    });
    g += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(80) + '" y2="' + y(80) + '" stroke="#3c9a34" stroke-dasharray="5 4"/>';
    g += '<text x="' + (W - Rm - 4) + '" y="' + (y(80) - 5) + '" font-size="10" text-anchor="end" fill="#1f6b1a">Target 80%</text>';
    for (let w = 1; w <= n; w += 4) g += '<text x="' + x(w) + '" y="' + (H - 10) + '" font-size="10" text-anchor="middle" fill="#5d6673">W' + w + "</text>";
    g += '<polyline fill="none" stroke="#1f5fae" stroke-width="2" points="' + pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ") + '"/>';
    pts.forEach((p) => { g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="#1f5fae"/>'; });
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Share of alerts acted on per week">' + g + "</svg>";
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
      const half = v >= intended / 2;
      g += '<rect x="' + (L + i * bw + 2).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + (bw - 4).toFixed(1) + '" height="' + (y(0) - y(v)).toFixed(1) + '" rx="2" fill="' + (half ? "#1f5fae" : "#d64545") + '"/>';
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

  // ---------- pages
  const PAGES = {
    dashboard: { title: "Dashboard", sub: "Is the AI supplier-risk tool in routine use, and what should be fixed first?" },
    usecase: { title: "Use case", sub: "Rheinfeld Components GmbH (fictional): AI supplier-risk early warning in purchasing" },
    framework: { title: "Framework", sub: "Four steps and six areas to move AI from pilot to routine use" },
    assessment: { title: "Assessment", sub: "Enter or change the indicator values. Results update as you type." },
    actions: { title: "Action plan", sub: "Every red or amber indicator turned into a ranked action" },
  };

  function kpi(label, colour, value, foot) {
    return '<div class="panel kpi"><div class="label"><span class="dot ' + colour + '"></span>' + label + '</div><div class="value">' + value + '</div><div class="foot">' + foot + "</div></div>";
  }

  function renderDashboard() {
    const d = state.data, s = d.series, res = results(), I = d.indicators, col = res.colours;
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const pw = s.pilotWeeks;
    const pilotActed = sum(s.acted.slice(0, pw)), pilotAlerts = sum(s.alerts.slice(0, pw));
    const afterActed = sum(s.acted.slice(pw)), afterAlerts = sum(s.alerts.slice(pw));
    const lastWau = s.wau[s.wau.length - 1];
    const ch = res.checks, last8 = d.rule_a.weekly_active.slice(-8);
    const weeksOk = last8.filter((w) => w >= d.rule_a.intended_users / 2).length;
    const checkRow = (ok, title, detail) => '<li><span class="mark ' + (ok ? "pass" : "fail") + '">' + (ok ? "&#10003;" : "&#10007;") + "</span><div><strong>" + title + '</strong><div class="small muted">' + detail + "</div></div></li>";

    view.innerHTML =
      banner(res) +
      '<div class="grid g5">' +
        kpi("Alerts acted on", col.P1, I.P1 + "%", "After the pilot: " + afterActed + " of " + afterAlerts + " (pilot: " + pilotActed + " of " + pilotAlerts + ")") +
        kpi("Days from alert to action", col.P2, I.P2, "Median, after the pilot. Target: 3 or fewer") +
        kpi("Weekly active users", col.O2, lastWau + " of " + d.rule_a.intended_users, "Share of intended users: " + I.O2 + "%") +
        kpi("Data feed without manual work", col.T1, I.T1 + "%", "Weeks the ERP feed ran on its own") +
        kpi("Clean supplier master data", col.D1, I.D1 + "%", "Share of the 55 critical suppliers") +
      "</div>" +
      '<div class="grid g-7-5" style="margin-top:16px">' +
        '<div class="grid">' +
          '<div class="panel"><h2>Alerts acted on per week</h2>' + actedChart(s) +
            '<div class="chart-legend"><span><i style="background:#e8f0fb"></i>Pilot period</span><span><i style="background:#1f5fae"></i>Share acted on</span><span><i style="background:#3c9a34"></i>Target</span></div></div>' +
          '<div class="panel"><h2>Weekly active users (of ' + d.rule_a.intended_users + ' intended)</h2>' + wauChart(s, d.rule_a.intended_users) +
            '<div class="chart-legend"><span><i style="background:#1f5fae"></i>At or above half</span><span><i style="background:#d64545"></i>Below half</span></div></div>' +
        "</div>" +
        '<div class="grid" style="align-content:start">' +
          '<div class="panel"><h2>Integration test</h2><ul class="checks">' +
            checkRow(ch.recurringUse, "Recurring use", weeksOk + " of the last 8 weeks at or above half the users; " + d.rule_a.alert_acted_share + "% of alerts acted on") +
            checkRow(ch.connected, "Connected to the data", "Data feed without manual work: " + d.rule_a.t1 + "% of weeks (needs 90%)") +
            checkRow(ch.namedOwner, "Named business owner", ch.namedOwner ? "An owner is named" : "Nobody owns the tool since the pilot") +
            checkRow(ch.independent, "Runs without the project team", ch.independent ? "No key task depends on the pilot team" : "Key tasks still depend on the pilot team") +
          "</ul></div>" +
          '<div class="panel"><h2>Six areas</h2>' + areaTiles(res, false) + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="grid g-7-5" style="margin-top:16px">' +
        '<div class="panel"><h2>Fix first</h2>' + fixList(res.fixFirst, 3) + '<p class="small" style="margin-top:8px"><a href="#actions">See the full action plan</a></p></div>' +
        '<div class="panel"><h2>Data feed by week</h2><p class="small muted">Green: the ERP export ran. Red: it was skipped.</p>' + feedStrip(s) +
          '<table class="t" style="margin-top:12px"><tr><th>Period</th><th>Weeks the feed ran</th></tr><tr><td>Pilot (16 weeks)</td><td>' + sum(s.feed.slice(0, pw)) + ' of 16</td></tr><tr><td>After the pilot (24 weeks)</td><td>' + sum(s.feed.slice(pw)) + ' of 24</td></tr></table></div>' +
      "</div>";
  }

  function renderUseCase() {
    const s = state.data.series;
    view.innerHTML =
      '<div class="grid g2">' +
        '<div class="panel"><h2>Company profile</h2><table class="t">' +
          "<tr><th>Company</th><td>Rheinfeld Components GmbH (fictional), family-owned tier-2 automotive supplier, Baden-W&uuml;rttemberg</td></tr>" +
          "<tr><th>Size</th><td>180 employees, EUR 38 million turnover (an SME)</td></tr>" +
          "<tr><th>Products</th><td>Machined aluminium housings and electronic sub-assemblies for electric-drive modules</td></tr>" +
          "<tr><th>Customers</th><td>German tier-1 suppliers and one car-maker plant (about 85% of sales)</td></tr>" +
          "<tr><th>Suppliers</th><td>About 400 active; 55 critical, of which 18 in China; 14 single-source</td></tr>" +
          "<tr><th>Department</th><td>Purchasing: 5 people, EUR 24 million annual spend</td></tr>" +
          "<tr><th>Systems</th><td>Mid-size ERP for orders and deliveries; spreadsheets for supplier evaluation</td></tr>" +
        "</table></div>" +
        '<div class="panel"><h2>The AI solution</h2><p>A supplier-risk early-warning tool gives each of the 55 critical suppliers a weekly risk score from 0 to 100 and alerts buyers when risk rises, with the top reasons behind the score.</p>' +
          '<p><span class="tag">Machine learning on delivery data</span><span class="tag">Language AI on news</span><span class="tag">Subscription (SaaS)</span></p>' +
          '<p><strong>The AI proposes; a buyer always decides.</strong> The tool never changes orders or suppliers on its own.</p>' +
          '<h3 style="margin-top:12px">Process in focus</h3><p class="muted">Critical-supplier risk monitoring. Today it is manual: delays are seen only when a delivery is late, news arrives informally, and risk is reviewed once a year in a spreadsheet.</p></div>' +
      "</div>" +
      '<h2 class="section-title">Pain points</h2>' +
      '<div class="grid g3">' +
        [["Late warning on delays", "Parts from China take 6 to 10 weeks; delays are seen only when the shipment is already late.", "Express freight, rescheduled production, risk of line stoppage"],
         ["No view of dependencies", "The team cannot quickly see which parts depend on which supplier or region.", "Slow answers to customers in a supply crisis"],
         ["Risk judged by experience", "No structured early-warning signals; news about suppliers reaches purchasing late.", "Important risks are missed or noticed late"],
         ["Customer pressure", "Customers ask for proof that supply risk is monitored.", "Time-consuming manual reports; risk of losing business"],
         ["Stock as a safety net", "Extra inventory is held because risk is not visible.", "Cash tied up in stock"]]
          .map((p) => '<div class="panel"><h3>' + p[0] + "</h3><p>" + p[1] + '</p><p class="small muted">Impact: ' + p[2] + "</p></div>").join("") +
      "</div>" +
      '<h2 class="section-title">How the AI fits into the process</h2>' +
      '<div class="panel">' + flowSvg() + "</div>" +
      '<h2 class="section-title">Users and beneficiaries</h2>' +
      '<div class="grid g4">' +
        [["A", "Anna", "Strategic buyer (2 people)", "Daily", "Reads alerts, checks reasons, contacts suppliers, starts second-source searches.", "An unexplained score second-guesses her experience."],
         ["J", "Jonas", "Operational buyer (1)", "Weekly", "Checks open orders flagged at risk and chases confirmations.", "Needs alerts inside the tools he already uses."],
         ["M", "Mehmet", "Supply-chain planner (1)", "Weekly", "Raises or lowers safety stock for flagged parts.", "Needs reliable data feeds."],
         ["P", "Petra", "Head of purchasing (1)", "Weekly", "Reviews the risk overview, decides escalations, reports to customers.", "Needs one clear view of risk and proof of value."]]
          .map((u) => '<div class="panel"><div class="persona"><div class="avatar">' + u[0] + "</div><div><h3>" + u[1] + '</h3><div class="small muted">' + u[2] + '</div><span class="tag" style="margin-top:6px">' + u[3] + "</span></div></div>" +
            '<p style="margin-top:10px">' + u[4] + '</p><p class="small muted"><strong>Concern:</strong> ' + u[5] + "</p></div>").join("") +
      "</div>" +
      '<p class="small muted" style="margin-top:8px">Beneficiaries who do not use the tool: production planning (fewer line stoppages), finance (less cash in stock), management (fewer surprises), customers (evidence of risk monitoring). Persona names are illustrative.</p>' +
      '<h2 class="section-title">What happened in the pilot</h2>' +
      '<div class="panel"><table class="t"><tr><th>Measure</th><th>Pilot (16 weeks)</th><th>After the pilot (24 weeks)</th><th>Target for routine use</th></tr>' +
        "<tr><td>Alerts acted on</td><td>34 of 42 (81%)</td><td>9 of 54 (17%)</td><td>80% or more</td></tr>" +
        "<tr><td>Median days from alert to action</td><td>3</td><td>10</td><td>3 or fewer</td></tr>" +
        "<tr><td>Weekly active users (of 5)</td><td>5</td><td>1</td><td>4 or more</td></tr>" +
        "<tr><td>Weekly ERP data feed completed</td><td>13 of 16 weeks</td><td>8 of 24 weeks</td><td>Every week</td></tr>" +
        "<tr><td>Named business owner</td><td>Planner (part-time)</td><td>None</td><td>Named owner</td></tr>" +
        "<tr><td>Decision after the pilot</td><td>n/a</td><td>None taken</td><td>Scale, extend or stop</td></tr></table>" +
        '<p class="small muted" style="margin-top:10px">The pilot flagged rising lead times at a Chinese casting supplier five weeks before a late shipment. Its value was not measured in money. Figures describe the stalled case (Case A). Case B uses the same company with a healthy rollout.</p></div>' +
      '<h2 class="section-title">For evaluators: why the pilot stalled</h2>' +
      '<div class="panel"><p class="muted">Hidden on purpose. Evaluators first try to find the causes with the framework.</p>' +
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
    void s;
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
    const res = results();
    const red = R.AREAS.filter((a) => res.areas[a] !== "green");
    view.innerHTML =
      '<div class="steps">' +
        [["Step 1", "Choose", "Pick the purchasing activity to start with and how much the AI decides alone: automate, augment or assist."],
         ["Step 2", "Check", "Rate the six areas with 18 indicators. Each turns red, amber or green."],
         ["Step 3", "Fix", "Turn every red or amber indicator into a standard action and do the highest priority first."],
         ["Step 4", "Confirm", "Run the four-part integration test each month until the tool is in routine use."]]
          .map((s) => '<div class="step"><div class="k">' + s[0] + '</div><div class="h">' + s[1] + "</div><div>" + s[2] + "</div></div>").join("") +
      "</div>" +
      '<h2 class="section-title">Step 2: six areas and their indicators</h2>' +
      '<div class="grid g3">' + R.AREAS.map((a) =>
        '<div class="panel"><h3>' + a + '</h3><p class="small muted">' + AREA_DESC[a] + '</p><table class="t">' +
        codesOf(a).map((k) => "<tr><td style=\"width:38px\"><strong>" + k + "</strong></td><td>" + esc(IND[k].label) + (THRESH[k] ? '<div class="small muted">' + THRESH[k] + "</div>" : '<div class="small muted">' + IND[k].opts.join(" / ") + "</div>") + "</td></tr>").join("") +
        "</table></div>").join("") + "</div>" +
      '<h2 class="section-title">The three rules</h2>' +
      '<div class="grid g3">' +
        '<div class="panel"><h3>Rule A: status</h3><p><strong>Integrated</strong> if all four checks pass: recurring use (half the users in 6 of the last 8 weeks, and 50%+ of alerts acted on), a connected data feed (90%+), a named owner, and no dependence on the project team.</p><p><strong>Stalled</strong> if the planned end has passed with no decision. Otherwise still a <strong>pilot</strong>.</p></div>' +
        '<div class="panel"><h3>Rule B: area colour</h3><p>An area is red if any of its indicators is red, amber if any is amber, and green otherwise. Yes counts green, no counts red.</p></div>' +
        '<div class="panel"><h3>Rule C: fix first</h3><p>Priority = severity (red 2, amber 1) &times; area role (0 to 3) &divide; effort (1 to 3). Shared actions are merged. The top three form the fix-first list.</p><p class="small muted">Open point: under these rules owner, training and weekly-meeting actions outrank clean master data in Case A.</p></div>' +
      "</div>" +
      '<h2 class="section-title">The framework applied to ' + esc(state.data.name) + "</h2>" +
      '<div class="panel"><table class="t"><tr><th style="width:130px">Step</th><th>Result for this case</th></tr>' +
        "<tr><td>Choose</td><td>Critical-supplier risk monitoring. Augment: the AI proposes and a buyer decides.</td></tr>" +
        "<tr><td>Check</td><td>" + (red.length ? red.map((a) => '<span class="pill ' + res.areas[a] + '">' + a + "</span>").join(" ") + " need attention" : "All six areas are green") + "</td></tr>" +
        "<tr><td>Fix</td><td>" + (res.fixFirst.length ? res.fixFirst.map((a) => esc(a.action)).join("; ") : "No action: monitor") + "</td></tr>" +
        "<tr><td>Confirm</td><td>" + STATUS[res.status].big + "</td></tr></table></div>";
  }

  function renderAssessment() {
    const d = state.data;
    const field = (k) => {
      const m = IND[k], v = d.indicators[k];
      const input = m.type === "num"
        ? '<input type="number" step="0.1" min="0" data-ind="' + k + '" value="' + esc(v) + '">'
        : '<select data-ind="' + k + '">' + m.opts.map((o) => "<option" + (o === v ? " selected" : "") + ">" + o + "</option>").join("") + "</select>";
      return '<div class="field"><label>' + k + " &middot; " + esc(m.label) + (m.unit ? " (" + m.unit + ")" : "") + '</label><div class="row">' + input + '<span class="dot" data-dot="' + k + '"></span></div></div>';
    };
    const yn = (attr, val, label) => '<div class="field"><label>' + label + '</label><select data-set="' + attr + '"><option value="true"' + (val ? " selected" : "") + '>yes</option><option value="false"' + (!val ? " selected" : "") + ">no</option></select></div>";
    view.innerHTML =
      '<div class="sumbar" id="sumbar"></div>' +
      '<div class="grid g3">' + R.AREAS.map((a) =>
        '<div class="panel"><h2>' + a + '</h2><div class="grid" style="gap:10px">' + codesOf(a).map(field).join("") + "</div></div>").join("") + "</div>" +
      '<div class="grid g2" style="margin-top:16px">' +
        '<div class="panel"><h2>Initiative settings</h2><div class="form-grid">' +
          '<div class="field"><label>Intended users</label><input type="number" min="1" data-set="intended_users" value="' + d.rule_a.intended_users + '"></div>' +
          yn("project_team_needed", d.rule_a.project_team_needed, "Project team still needed") +
          yn("planned_end_passed", d.rule_a.planned_end_passed, "Planned pilot end has passed") +
          yn("decision_recorded", d.rule_a.decision_recorded, "Decision recorded (scale, extend, stop)") +
        '</div><h3 style="margin-top:14px">Weekly active users, last 8 weeks</h3><div class="form-grid" style="grid-template-columns:repeat(4,1fr)">' +
          d.rule_a.weekly_active.map((w, i) => '<div class="field"><label>Week ' + (i + 1) + '</label><input type="number" min="0" data-week="' + i + '" value="' + w + '"></div>').join("") +
        '</div><p class="small muted" style="margin-top:8px">The owner check uses O1. The feed and alert checks use T1 and P1.</p></div>' +
        '<div class="panel"><h2>Area roles (0 to 3)</h2><p class="small muted">How much each area contributed to the problem. Used to rank the fix-first list.</p><div class="form-grid">' +
          R.AREAS.map((a) => '<div class="field"><label>' + a + '</label><select data-role="' + a + '">' + [0, 1, 2, 3].map((v) => "<option" + (v === d.roles[a] ? " selected" : "") + ">" + v + "</option>").join("") + "</select></div>").join("") +
        "</div></div>" +
      "</div>";

    view.querySelectorAll("[data-ind]").forEach((el) => el.addEventListener("input", () => {
      const k = el.dataset.ind;
      d.indicators[k] = IND[k].type === "num" ? (parseFloat(el.value) || 0) : el.value;
      syncRuleA(); updateSumbar();
    }));
    view.querySelectorAll("[data-set]").forEach((el) => el.addEventListener("input", () => {
      const k = el.dataset.set;
      d.rule_a[k] = k === "intended_users" ? (parseInt(el.value, 10) || 1) : el.value === "true";
      updateSumbar();
    }));
    view.querySelectorAll("[data-week]").forEach((el) => el.addEventListener("input", () => {
      d.rule_a.weekly_active[+el.dataset.week] = parseInt(el.value, 10) || 0;
      updateSumbar();
    }));
    view.querySelectorAll("[data-role]").forEach((el) => el.addEventListener("input", () => {
      d.roles = Object.assign({}, d.roles, { [el.dataset.role]: parseInt(el.value, 10) });
      updateSumbar();
    }));
    updateSumbar();
  }

  function syncRuleA() {
    const d = state.data;
    d.rule_a.t1 = d.indicators.T1;
    d.rule_a.alert_acted_share = d.indicators.P1;
    d.rule_a.owner_named = d.indicators.O1 === "yes";
  }

  function updateSumbar() {
    const res = results();
    const bar = document.getElementById("sumbar");
    if (!bar) return;
    const pillCls = res.status === "integrated" ? "green" : res.status === "stalled" ? "red" : "amber";
    bar.innerHTML = "<strong>Result:</strong>" + '<span class="pill ' + pillCls + '">' + STATUS[res.status].big + "</span>" +
      R.AREAS.map((a) => '<span class="pill ' + res.areas[a] + '">' + a + "</span>").join("") +
      '<span class="small muted" style="margin-left:auto">Top action: ' + (res.fixFirst[0] ? esc(res.fixFirst[0].action) : "none") + "</span>";
    view.querySelectorAll("[data-dot]").forEach((el) => { el.className = "dot " + res.colours[el.dataset.dot]; });
  }

  function renderActions() {
    const res = results();
    view.innerHTML =
      '<div class="grid g-8-4"><div class="panel"><h2>Ranked actions for ' + esc(state.data.name) + "</h2>" +
      (res.allActions.length
        ? '<table class="t"><tr><th>#</th><th style="min-width:280px">Action</th><th>Area</th><th>From</th><th>Priority</th><th>Effort</th><th>Owner</th><th>Due</th></tr>' +
          res.allActions.map((a, i) => "<tr><td>" + (i + 1) + "</td><td><strong>" + esc(a.action) + "</strong>" + (i < 3 ? ' <span class="pill top">Fix first</span>' : "") +
            '</td><td><span class="pill ' + res.areas[a.area] + '">' + a.area + "</span></td><td>" + a.indicators.join(", ") + "</td><td>" + a.priority.toFixed(1) + "</td><td>" + a.effort +
            '</td><td class="muted">to assign</td><td class="muted">to assign</td></tr>').join("") + "</table>"
        : '<p class="muted">No red or amber indicators. No action needed.</p>') +
      "</div>" +
      '<div class="grid" style="align-content:start">' +
        '<div class="panel"><h2>How the ranking works</h2><p>Priority = severity (red 2, amber 1) &times; area role (0 to 3) &divide; effort (1 to 3). Ties go to the lower effort, then to the area order: technological, data, organisational, process, governance, environmental.</p></div>' +
        '<div class="callout"><strong>Open point for the supervisor.</strong> In Case A the framework spec expected "clean master data" in the top three. Under the rules as written it ranks lower, because organisational and process actions score 6.0 with effort 1. Options: one action per area, change the example, or drop the role factor.</div>' +
        '<div class="panel"><h2>How to use the plan</h2><p>Take the fix-first actions to the weekly purchasing meeting, name an owner and a due date for each, and repeat the assessment monthly until the dashboard shows the tool as integrated.</p></div>' +
      "</div></div>";
  }

  // ---------- routing
  function setCase(key) {
    state.caseKey = key;
    state.data = clone(C.CASES[key]);
    document.querySelectorAll("#caseSeg button").forEach((b) => b.classList.toggle("on", b.dataset.case === key));
  }

  function route() {
    const raw = location.hash.replace(/^#/, "");
    const parts = raw.split("?");
    const page = PAGES[parts[0]] ? parts[0] : "dashboard";
    const q = new URLSearchParams(parts[1] || "");
    const wanted = q.get("case");
    if (wanted && C.CASES[wanted] && wanted !== state.caseKey) setCase(wanted);
    document.getElementById("pageTitle").textContent = PAGES[page].title;
    document.getElementById("pageSub").textContent = PAGES[page].sub;
    document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.page === page));
    ({ dashboard: renderDashboard, usecase: renderUseCase, framework: renderFramework, assessment: renderAssessment, actions: renderActions })[page]();
    window.scrollTo(0, 0);
  }

  document.querySelectorAll("#caseSeg button").forEach((b) => b.addEventListener("click", () => { setCase(b.dataset.case); route(); }));
  window.addEventListener("hashchange", route);
  setCase("a");
  route();
})();
