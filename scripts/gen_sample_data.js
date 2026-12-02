#!/usr/bin/env node
/* Generates the synthetic sample data for the two cases (fictional company, invented figures).
 * Output: suppliers.csv, usage.csv, alerts.csv and attributes.json in data/case_a_stalled and
 * data/case_b_healthy, plus app/sample-data.js (so the app also works when opened directly from a file).
 * Deterministic: the same run always gives the same files.
 * Usage: node scripts/gen_sample_data.js
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
let seed = 20260101;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const digits = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 10)).join("");

// ---------- suppliers: 80 vendors, 55 critical (18 in China, 14 single-source)
const CN_CITIES = ["Ningbo", "Suzhou", "Dongguan", "Shenzhen", "Wuxi", "Changzhou"];
const CN_CATS = ["Aluminium Castings", "Connectors and Cables", "Electronic Components"];
const SURNAMES = ["Brandt", "Keller", "Vogel", "Lang", "Wolf", "Becker", "Hoffmann", "Krause", "Schulz", "Meyer",
  "Richter", "Koch", "Bauer", "Fischer", "Weber", "Schmitt", "Winter", "Sommer", "Arnold", "Franke"];
const EU_CATS = ["Metallbau", "Kunststofftechnik", "Elektronik", "Oberflaechentechnik", "Verpackung", "Logistik"];
const EU_COUNTRIES = ["DE", "DE", "PL", "CZ", "AT", "IT", "ES", "NL", "HU"];
const SUFFIX = { DE: "GmbH", AT: "GmbH", PL: "Sp. z o.o.", CZ: "s.r.o.", HU: "Kft.", IT: "S.r.l.", ES: "S.L.", NL: "B.V." };
const SOLE = new Set(["V003", "V007", "V011", "V015", "V020", "V023", "V026", "V029", "V032", "V035", "V038", "V041", "V044", "V047"]);

function baseSuppliers() {
  const list = [];
  for (let i = 1; i <= 80; i++) {
    const id = "V" + String(i).padStart(3, "0");
    const critical = i <= 55 ? 1 : 0;
    let country, name, tax;
    if (i <= 18) {
      country = "CN";
      name = CN_CITIES[(i - 1) % 6] + " " + CN_CATS[Math.floor((i - 1) / 6)] + " Co., Ltd.";
      tax = "91" + digits(16);
    } else {
      const k = i - 19;
      country = EU_COUNTRIES[k % EU_COUNTRIES.length];
      name = SURNAMES[k % 20] + " " + EU_CATS[Math.floor(k / 20) % 6] + " " + SUFFIX[country];
      tax = country + digits(9);
    }
    list.push({ vendor_id: id, name: name, country: country, tax_id: tax, critical: critical, sole_source: SOLE.has(id) ? 1 : 0 });
  }
  return list;
}

function applyQuality(list, caseKey) {
  const byId = Object.fromEntries(list.map((s) => [s.vendor_id, s]));
  const missing = caseKey === "a"
    ? ["V005", "V012", "V021", "V027", "V033", "V039", "V045", "V051"] : ["V010", "V021"];
  missing.forEach((id) => { byId[id].tax_id = ""; });
  if (caseKey === "a") {
    // four critical vendors share a tax ID with a non-critical vendor
    ["V006", "V024", "V036", "V048"].forEach((id, i) => { byId["V0" + (56 + i)].tax_id = byId[id].tax_id; });
    // four critical vendors have a non-critical twin with the same name, written differently
    const variants = [(n) => n.toUpperCase(), (n) => n.replace(" ", "  "), (n) => n + " ", (n) => n.replace(/\./g, "")];
    ["V008", "V030", "V042", "V053"].forEach((id, i) => { byId["V0" + (60 + i)].name = variants[i](byId[id].name); });
  }
  return list;
}

// ---------- weekly series (40 weeks: 16 pilot weeks, then 24 weeks after the pilot)
const minusOneAt = (arr, idx) => arr.map((v, i) => (idx.includes(i) ? v - 1 : v));
const onesExcept = (n, idx) => Array.from({ length: n }, (_, i) => (idx.includes(i) ? 0 : 1));
const onesAt = (n, idx) => Array.from({ length: n }, (_, i) => (idx.includes(i) ? 1 : 0));

const aPilotAlerts = [3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3];
const SERIES = {
  a: {
    alerts: aPilotAlerts.concat([2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2]),
    acted: minusOneAt(aPilotAlerts, [1, 4, 6, 9, 11, 12, 14, 15]).concat([2, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
    wau: Array(16).fill(5).concat([4, 3, 3, 2, 2, 2, 2, 2, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]),
    feed: onesExcept(16, [4, 10, 14]).concat(onesAt(24, [0, 1, 2, 4, 7, 11, 16, 21])),
    days: [{ from: 1, to: 16, median: 3, spread: 2 }, { from: 17, to: 40, median: 10, spread: 4 }],
  },
  b: {
    alerts: [3, 3, 3, 2, 3, 3, 3, 2, 3, 3, 3, 2, 3, 3, 3, 2].concat([3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 2, 2, 2, 2]),
    acted: null,
    wau: Array(40).fill(5),
    feed: Array(40).fill(1),
    days: [{ from: 1, to: 16, median: 3, spread: 2 }, { from: 17, to: 40, median: 2, spread: 1 }],
  },
};
SERIES.b.acted = minusOneAt(SERIES.b.alerts.slice(0, 16), [1, 5, 8, 12, 14])
  .concat(minusOneAt(SERIES.b.alerts.slice(16), [1, 4, 7, 10, 13, 16, 19, 22]));

// days to action: n values whose median is exactly `median`
function daysPool(n, median, spread) {
  const vals = [];
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) / (n / 2);
    vals.push(Math.max(1, Math.round(median + off * spread)));
  }
  for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]]; }
  return vals;
}

function toCSV(headers, rows) {
  const esc = (v) => (/[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
  return [headers.join(",")].concat(rows.map((r) => headers.map((h) => esc(r[h])).join(","))).join("\n") + "\n";
}

function build(caseKey) {
  const sup = applyQuality(baseSuppliers(), caseKey);
  const critical = sup.filter((s) => s.critical).map((s) => s.vendor_id);
  const s = SERIES[caseKey];
  const usage = s.wau.map((n, i) => ({ week: i + 1, active_users: n, feed_ok: s.feed[i] }));
  const pools = s.days.map((d) => {
    let acted = 0;
    for (let w = d.from; w <= d.to; w++) acted += s.acted[w - 1];
    return daysPool(acted, d.median, d.spread);
  });
  const alerts = [];
  for (let w = 1; w <= s.wau.length; w++) {
    const pool = pools[s.days.findIndex((d) => w >= d.from && w <= d.to)];
    for (let k = 0; k < s.alerts[w - 1]; k++) {
      const acted = k < s.acted[w - 1] ? 1 : 0;
      const vendor = critical[Math.floor(rnd() * critical.length)];
      // score and drivers come from a hash, not from rnd, so the other columns stay unchanged
      const h = (w * 7919 + k * 104729 + parseInt(String(vendor).replace(/\D/g, ""), 10) * 1299709) >>> 0;
      const DRV = ["Lead time rising", "Late deliveries", "Negative news", "Financial stress", "Port congestion", "Single source"];
      const drivers = [0, 1, 2].map((j) => DRV[(h >> (j * 3)) % 6]).filter((d, i, a) => a.indexOf(d) === i).join("; ");
      alerts.push({ week: w, vendor_id: vendor, acted: acted, days_to_action: acted ? pool.shift() : "", score: 55 + (h % 41), drivers: drivers });
    }
  }
  return {
    suppliers: toCSV(["vendor_id", "name", "country", "tax_id", "critical", "sole_source"], sup),
    usage: toCSV(["week", "active_users", "feed_ok"], usage),
    alerts: toCSV(["week", "vendor_id", "acted", "days_to_action", "score", "drivers"], alerts),
  };
}

const ATTRS = {
  a: { name: "Case A: stalled pilot", short: "Stalled pilot", pilot_weeks: 16, intended_users: 5,
    project_team_needed: true, planned_end_passed: true, no_planned_end: false, months_running: 10, decision: "none", decision_recorded: false,
    indicators: { T2: "no", D2: "no", O1: "no", O3: "no", O4: "some", O5: "no", P3: "no", G1: "no", G2: "no", G3: "no", G4: "no",
      E1: "enabler", E2: "partly", E3: "medium" } },
  b: { name: "Case B: healthy control", short: "Healthy control", pilot_weeks: 16, intended_users: 5,
    project_team_needed: false, planned_end_passed: false, no_planned_end: false, months_running: 10, decision: "scale", decision_recorded: true,
    indicators: { T2: "yes", D2: "yes", O1: "yes", O3: "yes", O4: "all", O5: "yes", P3: "yes", G1: "yes", G2: "yes", G3: "yes", G4: "yes",
      E1: "enabler", E2: "yes", E3: "low" } },
};

const sample = {};
[["a", "case_a_stalled"], ["b", "case_b_healthy"]].forEach(([key, folder]) => {
  const files = build(key);
  const dir = path.join(root, "data", folder);
  fs.mkdirSync(dir, { recursive: true });
  Object.keys(files).forEach((n) => fs.writeFileSync(path.join(dir, n + ".csv"), files[n]));
  fs.writeFileSync(path.join(dir, "attributes.json"), JSON.stringify(ATTRS[key], null, 2) + "\n");
  sample[key] = { name: ATTRS[key].name, short: ATTRS[key].short, files: files, attrs: ATTRS[key] };
});

fs.writeFileSync(path.join(root, "app", "sample-data.js"),
  "/* Generated by scripts/gen_sample_data.js. Synthetic data for a fictional company. Do not edit by hand. */\n" +
  "window.PPSample = " + JSON.stringify(sample) + ";\n");
console.log("Sample data written for cases a and b.");
