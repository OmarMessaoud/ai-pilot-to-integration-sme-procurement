/* Import and calculation of the measured indicators from three CSV files.
 *
 *   suppliers.csv  vendor_id,name,country,tax_id,critical,sole_source
 *   usage.csv      week,active_users,feed_ok
 *   alerts.csv     week,vendor_id,acted,days_to_action
 *
 * The files come from a monthly export of the ERP (vendor master, purchase-order history)
 * and from the alert tool's log. Pure functions, no browser needed.
 */
(function (root) {
  const R = typeof module !== "undefined" && module.exports ? require("./rules.js") : root.PPRules;

  // Small CSV parser: quotes, escaped quotes, CRLF, BOM. Returns an array of row objects.
  function parseCSV(text) {
    const src = String(text || "").replace(/^﻿/, "");
    const rows = [];
    let row = [], field = "", inQ = false;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQ) {
        if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && src[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.some((c) => c.trim() !== "")) rows.push(row);
        row = [];
      } else field += ch;
    }
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    if (!rows.length) return [];
    const header = rows[0].map((h) => h.trim().toLowerCase());
    return rows.slice(1).map((r) => {
      const o = {};
      header.forEach((h, i) => { o[h] = (r[i] === undefined ? "" : r[i]).trim(); });
      return o;
    });
  }

  function need(rows, cols, file) {
    if (!rows.length) throw new Error(file + ": the file has no data rows");
    cols.forEach((c) => { if (!(c in rows[0])) throw new Error(file + ': missing column "' + c + '"'); });
  }
  function int(v, file, col, n, allowBlank) {
    if (allowBlank && v === "") return null;
    const x = Number(v);
    if (v === "" || !isFinite(x) || Math.floor(x) !== x || x < 0) throw new Error(file + " row " + n + ': "' + col + '" must be a whole number of 0 or more (got "' + v + '")');
    return x;
  }
  function flag(v, file, col, n) {
    const s = String(v).toLowerCase();
    if (["1", "yes", "true", "y"].includes(s)) return 1;
    if (["0", "no", "false", "n"].includes(s)) return 0;
    throw new Error(file + " row " + n + ': "' + col + '" must be 1 or 0 (got "' + v + '")');
  }

  // Turn the three CSV texts into checked data. Unknown vendors become warnings.
  function buildDataset(files) {
    const sup = parseCSV(files.suppliers), use = parseCSV(files.usage), alr = parseCSV(files.alerts);
    need(sup, ["vendor_id", "name", "tax_id", "critical"], "suppliers.csv");
    need(use, ["week", "active_users", "feed_ok"], "usage.csv");
    need(alr, ["week", "vendor_id", "acted", "days_to_action"], "alerts.csv");
    const warnings = [];
    const suppliers = sup.map((r, i) => ({
      vendor_id: r.vendor_id, name: r.name, country: r.country || "", tax_id: r.tax_id,
      critical: flag(r.critical, "suppliers.csv", "critical", i + 2),
      sole_source: r.sole_source === undefined || r.sole_source === "" ? 0 : flag(r.sole_source, "suppliers.csv", "sole_source", i + 2),
    }));
    const ids = new Set(suppliers.map((s) => s.vendor_id));
    const usage = use.map((r, i) => ({
      week: int(r.week, "usage.csv", "week", i + 2),
      active_users: int(r.active_users, "usage.csv", "active_users", i + 2),
      feed_ok: flag(r.feed_ok, "usage.csv", "feed_ok", i + 2),
    })).sort((a, b) => a.week - b.week);
    const alerts = alr.map((r, i) => {
      if (!ids.has(r.vendor_id)) warnings.push("alerts.csv row " + (i + 2) + ": vendor " + r.vendor_id + " is not in suppliers.csv");
      const acted = flag(r.acted, "alerts.csv", "acted", i + 2);
      return {
        week: int(r.week, "alerts.csv", "week", i + 2), vendor_id: r.vendor_id, acted: acted,
        score: r.score === undefined || r.score === "" ? null : Number(r.score), drivers: r.drivers || "",
        days: acted ? int(r.days_to_action, "alerts.csv", "days_to_action", i + 2, true) : null,
      };
    });
    return { suppliers: suppliers, usage: usage, alerts: alerts, warnings: warnings };
  }

  // Master-data check for critical suppliers: tax ID present, no duplicate tax ID, no duplicate name.
  function supplierQuality(suppliers) {
    const normTax = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const byTax = {}, byName = {};
    suppliers.forEach((s) => {
      const t = normTax(s.tax_id), n = normName(s.name);
      if (t) (byTax[t] = byTax[t] || []).push(s);
      if (n) (byName[n] = byName[n] || []).push(s);
    });
    const failing = [];
    let total = 0;
    suppliers.filter((s) => s.critical).forEach((s) => {
      total++;
      const reasons = [], t = normTax(s.tax_id), n = normName(s.name);
      if (!t) reasons.push("tax ID missing");
      else if (byTax[t].length > 1) reasons.push("tax ID also used by " + byTax[t].filter((x) => x !== s).map((x) => x.vendor_id).join(", "));
      if (n && byName[n].length > 1) reasons.push("same name as " + byName[n].filter((x) => x !== s).map((x) => x.vendor_id).join(", "));
      if (reasons.length) failing.push({ vendor_id: s.vendor_id, name: s.name, country: s.country, reasons: reasons });
    });
    return { criticalTotal: total, criticalClean: total - failing.length, failing: failing };
  }

  // Build a case from imported data plus the team's own answers.
  //   attrs: { pilot_weeks, intended_users, project_team_needed, planned_end_passed,
  //            decision_recorded, indicators: { T2, D2, O1, ... } }
  function deriveCase(ds, attrs, settings) {
    const st = settings || R.mergeSettings();
    const win = st.ruleA.windowWeeks;
    const weeks = ds.usage.map((u) => u.week);
    const pw = attrs.pilot_weeks || 0;
    const after = ds.usage.filter((u) => u.week > pw);
    const usageWin = after.length ? after : ds.usage;
    const alertWin = ds.alerts.filter((a) => (after.length ? a.week > pw : true));
    const last = ds.usage.slice(-win);
    const intended = attrs.intended_users;

    const quality = supplierQuality(ds.suppliers);
    const acted = alertWin.filter((a) => a.acted);
    const measured = {
      T1: usageWin.length ? 100 * usageWin.reduce((s, u) => s + u.feed_ok, 0) / usageWin.length : null,
      D1: quality.criticalTotal ? 100 * quality.criticalClean / quality.criticalTotal : null,
      O2: last.length && intended ? Math.min(100, 100 * (last.reduce((s, u) => s + u.active_users, 0) / last.length) / intended) : null,
      P1: alertWin.length ? 100 * acted.length / alertWin.length : null,
      P2: R.median(acted.filter((a) => a.days !== null).map((a) => a.days)),
    };
    const series = { pilotWeeks: weeks.filter((w) => w <= pw).length, weeks: weeks,
      alerts: weeks.map((w) => ds.alerts.filter((a) => a.week === w).length),
      acted: weeks.map((w) => ds.alerts.filter((a) => a.week === w && a.acted).length),
      wau: ds.usage.map((u) => u.active_users), feed: ds.usage.map((u) => u.feed_ok) };

    const indicators = Object.assign({}, measured, attrs.indicators);
    return {
      indicators: indicators,
      measured: measured,
      rule_a: {
        weeks_at_half: last.filter((u) => u.active_users >= intended * 0.5).length,
        alert_acted_share: measured.P1, t1: measured.T1,
        owner_named: (attrs.indicators || {}).O1 === "yes",
        project_team_needed: !!attrs.project_team_needed,
        planned_end_passed: !!attrs.planned_end_passed,
        no_planned_end: !!attrs.no_planned_end,
        months_running: attrs.months_running || 0,
        decision_stop: attrs.decision === "stop",
        decision_recorded: !!attrs.decision_recorded || (!!attrs.decision && attrs.decision !== "none"),
      },
      series: series, quality: quality, warnings: ds.warnings, intended_users: intended,
      pilot_weeks: pw, counts: { alertsWindow: alertWin.length, actedWindow: acted.length, weeksWindow: usageWin.length },
    };
  }

  // Apply the buyer's decisions from the alert inbox on top of the imported alerts.
  // decisions: { "week|vendor_id|n": { acted: true|false, days: n } }, n = nth alert of that vendor in that week
  function applyDecisions(ds, decisions) {
    if (!decisions || !Object.keys(decisions).length) return ds;
    const seen = {};
    const alerts = ds.alerts.map((a) => {
      const base = a.week + "|" + a.vendor_id; seen[base] = (seen[base] || 0) + 1;
      const d = decisions[base + "|" + seen[base]];
      return d ? Object.assign({}, a, { acted: d.acted ? 1 : 0, days: d.acted ? d.days : null, decided: true }) : a;
    });
    return Object.assign({}, ds, { alerts: alerts });
  }

  const api = { applyDecisions, parseCSV, buildDataset, supplierQuality, deriveCase };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PPData = api;
})(typeof window !== "undefined" ? window : globalThis);
