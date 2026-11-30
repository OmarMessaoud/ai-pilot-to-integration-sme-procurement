/* Rules A, B and C of the integration framework (v0), in JavaScript.
 * Same logic as src/integration_tracker/rules.py; tests/app_rules.test.js checks both match.
 * Thresholds and weights are framework v0 starting values, to be calibrated by experts.
 */
(function (root) {
  const AREAS = ["Technological", "Data", "Organisational", "Process", "Governance", "Environmental"];

  const AREA_OF = {
    T1: "Technological", T2: "Technological",
    D1: "Data", D2: "Data",
    O1: "Organisational", O2: "Organisational", O3: "Organisational", O4: "Organisational",
    P1: "Process", P2: "Process", P3: "Process",
    G1: "Governance", G2: "Governance", G3: "Governance", G4: "Governance",
    E1: "Environmental", E2: "Environmental", E3: "Environmental",
  };

  // Fix catalogue: action text and effort (1 easiest, 3 hardest). Shared actions have one text.
  const FIX = {
    T1: ["Schedule the ERP export automatically", 2],
    T2: ["Push alerts into the buyers' task list or chat", 2],
    D1: ["Clean the master data of the critical suppliers", 2],
    D2: ["Name a data owner", 1],
    O1: ["Name an owner with time allocated; decide scale, extend or stop", 1],
    O3: ["Name an owner with time allocated; decide scale, extend or stop", 1],
    O2: ["Short training and a 15-minute weekly alert review", 1],
    O4: ["Short training and a 15-minute weekly alert review", 1],
    P1: ["Put alert review into the weekly purchasing meeting", 1],
    P2: ["Define a response time for alerts", 1],
    P3: ["Write the alert step into the procedure", 1],
    G1: ["Write the decision rule and keep a decision log", 2],
    G2: ["Write the decision rule and keep a decision log", 2],
    G3: ["Show the top three drivers behind each score", 2],
    G4: ["Complete the data-protection check", 2],
    E2: ["Ask suppliers for the key data in the contract", 2],
    E3: ["Agree an exit plan with the vendor", 2],
  };

  const SEVERITY = { red: 2, amber: 1, green: 0 };

  function pct(value, greenMin, amberMin) {
    if (value >= greenMin) return "green";
    if (value >= amberMin) return "amber";
    return "red";
  }

  function classify(code, value) {
    switch (code) {
      case "T1": return pct(value, 90, 60);
      case "D1": return pct(value, 95, 80);
      case "O2": return pct(value, 75, 50);
      case "P1": return pct(value, 80, 50);
      case "P2": return value <= 3 ? "green" : value <= 7 ? "amber" : "red";
      case "O4": return { all: "green", some: "amber", none: "red" }[value] || "red";
      case "E1": return value === "enabler" ? "green" : "red";
      case "E3": return { low: "green", medium: "amber", high: "red" }[value] || "red";
      default: return { yes: "green", partly: "amber", no: "red" }[value] || "red";
    }
  }

  // The four integration checks behind Rule A.
  function integrationChecks(inp) {
    const last8 = inp.weekly_active.slice(-8);
    const enoughWeeks = last8.filter((w) => w >= inp.intended_users / 2).length >= 6;
    return {
      recurringUse: enoughWeeks && inp.alert_acted_share >= 50,
      connected: inp.t1 >= 90,
      namedOwner: !!inp.owner_named,
      independent: !inp.project_team_needed,
    };
  }

  // Rule A: integrated, stalled or pilot.
  function integrationStatus(inp) {
    const c = integrationChecks(inp);
    if (c.recurringUse && c.connected && c.namedOwner && c.independent) return "integrated";
    if (inp.planned_end_passed && !inp.decision_recorded) return "stalled";
    return "pilot";
  }

  // Rule B: red if any indicator is red, amber if any is amber, else green.
  function areaColours(colours) {
    const result = {};
    AREAS.forEach((area) => {
      const cols = Object.keys(colours)
        .filter((code) => AREA_OF[code] === area)
        .map((code) => colours[code]);
      result[area] = cols.includes("red") ? "red" : cols.includes("amber") ? "amber" : "green";
    });
    return result;
  }

  // Rule C: priority = severity x role / effort, merged by action text, top three.
  function fixFirst(colours, roles, topN) {
    const n = topN === undefined ? 3 : topN;
    const actions = {};
    Object.keys(colours).forEach((code) => {
      const sev = SEVERITY[colours[code]];
      if (!sev || !FIX[code]) return;
      const text = FIX[code][0];
      const effort = FIX[code][1];
      const area = AREA_OF[code];
      const prio = (sev * roles[area]) / effort;
      if (!actions[text] || prio > actions[text].priority) {
        actions[text] = { action: text, priority: prio, effort: effort, area: area, indicators: [] };
      }
      actions[text].indicators.push(code);
    });
    return Object.values(actions)
      .sort((a, b) => b.priority - a.priority || a.effort - b.effort || AREAS.indexOf(a.area) - AREAS.indexOf(b.area))
      .slice(0, n);
  }

  function evaluate(caseData) {
    const colours = {};
    Object.keys(caseData.indicators).forEach((code) => {
      colours[code] = classify(code, caseData.indicators[code]);
    });
    return {
      status: integrationStatus(caseData.rule_a),
      colours: colours,
      areas: areaColours(colours),
      fixFirst: fixFirst(colours, caseData.roles),
    };
  }

  const api = { AREAS, AREA_OF, FIX, classify, integrationChecks, integrationStatus, areaColours, fixFirst, evaluate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.IntegrationRules = api;
})(typeof window !== "undefined" ? window : globalThis);
