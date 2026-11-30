const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("node:vm");
const D = require("../app/data.js");
const R = require("../app/rules.js");
const { loadCase, root } = require("./helpers.js");

test("CSV parser handles quotes, commas, CRLF, BOM and blank lines", () => {
  const rows = D.parseCSV('﻿name,note\r\n"Acme, Inc.","said ""hi"""\r\n\r\nPlain,\r\n');
  assert.deepEqual(rows, [{ name: "Acme, Inc.", note: 'said "hi"' }, { name: "Plain", note: "" }]);
});

test("import gives clear errors for wrong files", () => {
  const ok = { suppliers: "vendor_id,name,tax_id,critical\nV1,A,X1,1\n", usage: "week,active_users,feed_ok\n1,2,1\n", alerts: "week,vendor_id,acted,days_to_action\n1,V1,1,3\n" };
  assert.doesNotThrow(() => D.buildDataset(ok));
  assert.throws(() => D.buildDataset(Object.assign({}, ok, { usage: "week,users,feed_ok\n1,2,1\n" })), /usage.csv: missing column "active_users"/);
  assert.throws(() => D.buildDataset(Object.assign({}, ok, { usage: "week,active_users,feed_ok\n1,two,1\n" })), /usage.csv row 2: "active_users" must be a whole number/);
  assert.throws(() => D.buildDataset(Object.assign({}, ok, { alerts: "week,vendor_id,acted,days_to_action\n1,V1,maybe,3\n" })), /"acted" must be 1 or 0/);
  assert.throws(() => D.buildDataset(Object.assign({}, ok, { suppliers: "vendor_id,name,tax_id,critical\n" })), /no data rows/);
  const warn = D.buildDataset(Object.assign({}, ok, { alerts: "week,vendor_id,acted,days_to_action\n1,V9,1,3\n" }));
  assert.match(warn.warnings[0], /vendor V9 is not in suppliers.csv/);
});

test("master-data check finds missing tax IDs and duplicates, ignoring case and punctuation", () => {
  const s = [
    { vendor_id: "V1", name: "Alpha Parts GmbH", tax_id: "", critical: 1 },
    { vendor_id: "V2", name: "Beta Cast Co., Ltd.", tax_id: "DE 123-456", critical: 1 },
    { vendor_id: "V3", name: "Gamma", tax_id: "de123456", critical: 0 },
    { vendor_id: "V4", name: "DELTA  tools", tax_id: "DE9", critical: 1 },
    { vendor_id: "V5", name: "Delta Tools.", tax_id: "DE8", critical: 0 },
    { vendor_id: "V6", name: "Clean Ltd", tax_id: "DE7", critical: 1 },
  ];
  const q = D.supplierQuality(s);
  assert.equal(q.criticalTotal, 4);
  assert.equal(q.criticalClean, 1);
  assert.deepEqual(q.failing.map((f) => f.vendor_id), ["V1", "V2", "V4"]);
  assert.match(q.failing[1].reasons[0], /tax ID also used by V3/);
  assert.match(q.failing[2].reasons[0], /same name as V5/);
});

test("measured indicators of case A equal the figures in the use case", () => {
  const { c } = loadCase("case_a_stalled");
  assert.equal(c.measured.T1.toFixed(1), "33.3");      // 8 of 24 weeks
  assert.equal(c.measured.D1.toFixed(1), "70.9");      // 39 of 55 critical suppliers
  assert.equal(c.measured.O2, 20);                     // 1 of 5 users
  assert.equal(c.measured.P1.toFixed(1), "16.7");      // 9 of 54 alerts
  assert.equal(c.measured.P2, 10);
  assert.equal(c.quality.criticalClean, 39);
  assert.equal(c.quality.failing.length, 16);
  assert.equal(c.rule_a.weeks_at_half, 0);
});

test("measured indicators of case B equal the figures in the use case", () => {
  const { c } = loadCase("case_b_healthy");
  assert.equal(c.measured.T1, 100);
  assert.equal(c.measured.D1.toFixed(1), "96.4");      // 53 of 55
  assert.equal(c.measured.O2, 100);
  assert.equal(c.measured.P1.toFixed(1), "86.2");      // 50 of 58
  assert.equal(c.measured.P2, 2);
  assert.equal(c.rule_a.weeks_at_half, 8);
});

test("weekly series add up to the use-case table", () => {
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const A = loadCase("case_a_stalled").c.series, pw = 16;
  assert.equal(A.weeks.length, 40);
  assert.deepEqual([sum(A.alerts.slice(0, pw)), sum(A.alerts.slice(pw))], [42, 54]);
  assert.deepEqual([sum(A.acted.slice(0, pw)), sum(A.acted.slice(pw))], [34, 9]);
  assert.deepEqual([sum(A.feed.slice(0, pw)), sum(A.feed.slice(pw))], [13, 8]);
  const { ds } = loadCase("case_a_stalled");
  const med = (a, b) => R.median(ds.alerts.filter((x) => x.acted && x.week >= a && x.week <= b).map((x) => x.days));
  assert.equal(med(1, 16), 3);
  assert.equal(med(17, 40), 10);
});

test("suppliers match the company profile", () => {
  const { ds } = loadCase("case_a_stalled");
  const crit = ds.suppliers.filter((s) => s.critical);
  assert.equal(ds.suppliers.length, 80);
  assert.equal(crit.length, 55);
  assert.equal(crit.filter((s) => s.country === "CN").length, 18);
  assert.equal(crit.filter((s) => s.sole_source).length, 14);
  assert.equal(crit.filter((s) => s.sole_source && s.country === "CN").length, 4);
});

test("manual indicators and settings flow into the derived case", () => {
  const { c } = loadCase("case_a_stalled");
  assert.equal(c.indicators.O1, "no");
  assert.equal(c.rule_a.owner_named, false);
  assert.equal(c.rule_a.planned_end_passed, true);
});

test("embedded sample data in app/sample-data.js is up to date with data/", () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, "app", "sample-data.js"), "utf8"), ctx);
  [["a", "case_a_stalled"], ["b", "case_b_healthy"]].forEach(([k, f]) => {
    ["suppliers", "usage", "alerts"].forEach((n) => {
      assert.equal(ctx.window.PPSample[k].files[n], fs.readFileSync(path.join(root, "data", f, n + ".csv"), "utf8"), f + "/" + n);
    });
  });
});

