/* Rules A, B and C of the integration framework (v0), driven by editable settings.
 * Pure functions with no browser dependency, so they run in the app and in Node tests.
 */
(function (root) {
  const M = typeof module !== "undefined" && module.exports ? require("./meta.js") : root.PPMeta;
  const { AREAS, BY_CODE, CORE, ALL, FIX } = M;

  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Deep-merge saved settings onto the defaults, so new settings always have a value.
  function mergeSettings(partial) {
    const base = clone(M.DEFAULT_SETTINGS);
    const src = partial || {};
    Object.keys(base).forEach((k) => {
      if (src[k] === undefined) return;
      if (base[k] && typeof base[k] === "object") {
        Object.keys(base[k]).forEach((kk) => {
          if (src[k][kk] === undefined) return;
          base[k][kk] = (base[k][kk] && typeof base[k][kk] === "object") ? Object.assign({}, base[k][kk], src[k][kk]) : src[k][kk];
        });
      } else base[k] = src[k];
    });
    return base;
  }

  const activeCodes = (st) => (st.mode === "core" ? CORE : ALL);

  // Returns an error message, or null when the value is acceptable.
  function validate(code, value) {
    const m = BY_CODE[code];
    if (!m) return "Unknown indicator";
    if (value === null || value === undefined || value === "") return "Missing value";
    if (m.type === "pct") {
      if (typeof value !== "number" || !isFinite(value)) return "Enter a number";
      if (value < 0 || value > 100) return "Must be between 0 and 100";
    } else if (m.type === "num") {
      if (typeof value !== "number" || !isFinite(value)) return "Enter a number";
      if (value < 0 || value > 365) return "Must be between 0 and 365";
    } else if (!m.opts.includes(value)) {
      return "Choose one of: " + m.opts.join(", ");
    }
    return null;
  }

  function classify(code, value, st) {
    const s = st || M.DEFAULT_SETTINGS;
    if (validate(code, value)) return "red";
    const t = s.thresholds[code];
    if (code === "P2") return value <= t.green ? "green" : value <= t.amber ? "amber" : "red";
    if (t) return value >= t.green ? "green" : value >= t.amber ? "amber" : "red";
    switch (code) {
      case "O4": return { all: "green", some: "amber", none: "red" }[value];
      case "E1": return value === "enabler" ? "green" : "red";
      case "E3": return { low: "green", medium: "amber", high: "red" }[value];
      default: return { yes: "green", partly: "amber", no: "red" }[value];
    }
  }

  // The four integration checks behind Rule A.
  function integrationChecks(ra, st) {
    const a = (st || M.DEFAULT_SETTINGS).ruleA;
    return {
      recurringUse: ra.weeks_at_half >= a.minWeeksAtHalf && ra.alert_acted_share >= a.minActedShare,
      connected: ra.t1 >= a.minConnected,
      namedOwner: !!ra.owner_named,
      independent: !ra.project_team_needed,
    };
  }

  // Rule A: integrated, partly integrated, discontinued, stalled or pilot.
  //  - discontinued: an explicit decision to stop was recorded
  //  - integrated: all four checks pass
  //  - partly integrated: three of four pass (the failing check is reported)
  //  - stalled: no decision, and the planned end has passed, or there is no planned end
  //    and the initiative has run longer than ruleA.noPlanMonths
  //  - pilot: everything else
  function integrationStatus(ra, st) {
    const c = integrationChecks(ra, st);
    const a = (st || M.DEFAULT_SETTINGS).ruleA;
    const passed = Object.values(c).filter(Boolean).length;
    if (ra.decision_stop) return "discontinued";
    if (passed === 4) return "integrated";
    if (passed === 3) return "partly";
    const overdue = ra.no_planned_end ? (ra.months_running || 0) > a.noPlanMonths : !!ra.planned_end_passed;
    if (overdue && !ra.decision_recorded) return "stalled";
    return "pilot";
  }

  const CHECK_NAMES = { recurringUse: "recurring use", connected: "connected to the data", namedOwner: "named owner", independent: "independent of the project team" };
  const failingChecks = (checks) => Object.keys(checks).filter((k) => !checks[k]).map((k) => CHECK_NAMES[k]);

  // Rule B: red if any indicator is red, amber if any is amber, else green.
  function areaColours(colours) {
    const result = {};
    AREAS.forEach((area) => {
      const cols = Object.keys(colours).filter((c) => BY_CODE[c].area === area).map((c) => colours[c]);
      result[area] = !cols.length ? "n/a" : cols.includes("red") ? "red" : cols.includes("amber") ? "amber" : "green";
    });
    return result;
  }

  // Rule C: priority = severity x role / effort, merged by action text.
  function fixFirst(colours, st, topN) {
    const n = topN === undefined ? 3 : topN;
    const sev = { red: 2, amber: 1, green: 0 };
    const byText = {};
    Object.keys(colours).forEach((code) => {
      const s = sev[colours[code]];
      if (!s || !FIX[code]) return;
      const area = BY_CODE[code].area;
      const effort = st.effort[code];
      const prio = (s * st.roles[area]) / effort;
      const text = FIX[code];
      if (!byText[text] || prio > byText[text].priority) {
        byText[text] = { action: text, priority: prio, effort: effort, area: area, severity: s, indicators: [] };
      }
      byText[text].indicators.push(code);
    });
    const all = Object.values(byText).sort((a, b) =>
      b.priority - a.priority || a.effort - b.effort || AREAS.indexOf(a.area) - AREAS.indexOf(b.area));
    let top = all;
    if (st.rankMode === "perArea") {
      const seen = new Set();
      top = all.filter((a) => (seen.has(a.area) ? false : (seen.add(a.area), true)));
    }
    return { all: all, top: top.slice(0, n) };
  }

  // Evaluate a case: { indicators, rule_a }. Settings decide which indicators count.
  function evaluate(c, settings) {
    const st = settings || M.DEFAULT_SETTINGS;
    const codes = activeCodes(st);
    const indicators = {};
    const colours = {};
    const issues = [];
    codes.forEach((code) => {
      indicators[code] = c.indicators[code];
      const err = validate(code, c.indicators[code]);
      if (err) issues.push({ code: code, message: err });
      colours[code] = classify(code, c.indicators[code], st);
    });
    const ra = Object.assign({}, c.rule_a);
    if (indicators.T1 !== undefined) ra.t1 = indicators.T1;
    if (indicators.P1 !== undefined) ra.alert_acted_share = indicators.P1;
    if (indicators.O1 !== undefined) ra.owner_named = indicators.O1 === "yes";
    const ff = fixFirst(colours, st);
    return {
      status: integrationStatus(ra, st),
      checks: integrationChecks(ra, st),
      failing: failingChecks(integrationChecks(ra, st)),
      indicators: indicators,
      colours: colours,
      areas: areaColours(colours),
      fixFirst: ff.top,
      allActions: ff.all,
      issues: issues,
      ruleA: ra,
    };
  }

  const median = (arr) => {
    if (!arr.length) return null;
    const s = arr.slice().sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  // Module 1: where to start. E = (D + K + (6 - C)) / 3, F = V x E.
  function activityFit(rows, d1Colour) {
    return rows.map((r) => {
      const E = (r.D + r.K + (6 - r.C)) / 3;
      const role = r.consequence >= 3 ? "Assist"
        : r.consequence === 2 ? "Augment"
        : d1Colour === "green" ? "Automate" : "Augment (data not ready)";
      return Object.assign({}, r, { E: E, F: r.V * E, role: role });
    }).sort((a, b) => b.F - a.F);
  }

  // Summary of evaluator ratings: median and mean per criterion.
  function ratingSummary(evals, criteria) {
    return criteria.map((c) => {
      const v = evals.map((e) => e.ratings[c.id]).filter((x) => typeof x === "number");
      const mean = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
      return { id: c.id, label: c.label, n: v.length, median: median(v), mean: mean };
    });
  }

  const api = { failingChecks, mergeSettings, activeCodes, validate, classify, integrationChecks, integrationStatus,
    areaColours, fixFirst, evaluate, median, activityFit, ratingSummary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PPRules = api;
})(typeof window !== "undefined" ? window : globalThis);
