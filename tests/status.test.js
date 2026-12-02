const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../app/rules.js");
const D = require("../app/data.js");
const M = require("../app/meta.js");
const S = require("../app/store.js");
const { loadCase } = require("./helpers.js");

const ST = R.mergeSettings();
const ra = (o) => Object.assign({ weeks_at_half: 8, alert_acted_share: 90, t1: 95, owner_named: true, project_team_needed: false, planned_end_passed: false, decision_recorded: false }, o);

test("integrated when all four checks pass", () => {
  assert.equal(R.integrationStatus(ra({}), ST), "integrated");
});

test("partly integrated when exactly one check fails, and the failing check is named", () => {
  const r = ra({ owner_named: false });
  assert.equal(R.integrationStatus(r, ST), "partly");
  assert.deepEqual(R.failingChecks(R.integrationChecks(r, ST)), ["named owner"]);
});

test("discontinued when a decision to stop is recorded, whatever the checks say", () => {
  assert.equal(R.integrationStatus(ra({ decision_stop: true, decision_recorded: true }), ST), "discontinued");
  assert.equal(R.integrationStatus(ra({ decision_stop: true, owner_named: false, t1: 10 }), ST), "discontinued");
});

test("stalled: planned end passed without a decision", () => {
  const r = ra({ owner_named: false, t1: 10, planned_end_passed: true });
  assert.equal(R.integrationStatus(r, ST), "stalled");
  assert.equal(R.integrationStatus(Object.assign({}, r, { decision_recorded: true }), ST), "pilot");
});

test("stalled: no planned end, more than the set number of months without a decision", () => {
  const r = ra({ owner_named: false, t1: 10, no_planned_end: true });
  assert.equal(R.integrationStatus(Object.assign({ months_running: 6 }, r), ST), "pilot");
  assert.equal(R.integrationStatus(Object.assign({ months_running: 7 }, r), ST), "stalled");
  const st = R.mergeSettings({ ruleA: { noPlanMonths: 3 } });
  assert.equal(R.integrationStatus(Object.assign({ months_running: 4 }, r), st), "stalled");
});

test("the two sample cases keep their status", () => {
  assert.equal(R.evaluate(loadCase("case_a_stalled").c, ST).status, "stalled");
  assert.equal(R.evaluate(loadCase("case_b_healthy").c, ST).status, "integrated");
});

test("cost and benefit indicator O5 is part of Organisational and counts in the colours", () => {
  assert.equal(M.ALL.length, 19);
  assert.equal(M.BY_CODE.O5.area, "Organisational");
  assert.equal(R.classify("O5", "no", ST), "red");
  assert.equal(R.classify("O5", "partly", ST), "amber");
  assert.equal(R.evaluate(loadCase("case_a_stalled").c, ST).colours.O5, "red");
  assert.equal(R.evaluate(loadCase("case_b_healthy").c, ST).colours.O5, "green");
  assert.ok(R.evaluate(loadCase("case_a_stalled").c, ST).allActions.some((a) => /cost/i.test(a.action)));
});

test("alert decisions change alerts acted on and days to action", () => {
  const { ds, attrs } = loadCase("case_a_stalled");
  const before = D.deriveCase(ds, attrs, ST).measured;
  const after = ds.alerts.filter((a) => a.week > attrs.pilot_weeks && !a.acted);
  const seen = {}, decisions = {};
  ds.alerts.forEach((a) => {
    const base = a.week + "|" + a.vendor_id; seen[base] = (seen[base] || 0) + 1;
    if (a.week > attrs.pilot_weeks && !a.acted) decisions[base + "|" + seen[base]] = { acted: true, days: 1 };
  });
  assert.ok(after.length > 0);
  const m = D.deriveCase(D.applyDecisions(ds, decisions), attrs, ST).measured;
  assert.equal(m.P1, 100);
  assert.ok(m.P1 > before.P1);
  assert.ok(m.P2 < before.P2);
  assert.equal(D.applyDecisions(ds, {}), ds);
});

test("decisions are saved per case and survive export and import", () => {
  S.clearAll();
  S.decisions.set("a", "30|V001|1", { acted: true, days: 2 });
  assert.deepEqual(S.decisions.forCase("a")["30|V001|1"], { acted: true, days: 2 });
  assert.deepEqual(S.decisions.forCase("b"), {});
  const text = S.exportAll(); S.clearAll(); S.importAll(text);
  assert.equal(Object.keys(S.decisions.forCase("a")).length, 1);
  S.decisions.clear("a");
  assert.deepEqual(S.decisions.forCase("a"), {});
});

test("sample alerts carry a score and reasons", () => {
  const { ds } = loadCase("case_a_stalled");
  assert.ok(ds.alerts.every((a) => a.score >= 55 && a.score <= 95 && a.drivers.length > 0));
});
