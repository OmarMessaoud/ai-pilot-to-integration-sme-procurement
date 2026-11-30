const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../app/rules.js");
const M = require("../app/meta.js");
const { loadCase } = require("./helpers.js");

const ST = R.mergeSettings();

test("default thresholds at the edges", () => {
  assert.equal(R.classify("T1", 90, ST), "green");
  assert.equal(R.classify("T1", 89.9, ST), "amber");
  assert.equal(R.classify("T1", 59.9, ST), "red");
  assert.equal(R.classify("P2", 3, ST), "green");
  assert.equal(R.classify("P2", 7, ST), "amber");
  assert.equal(R.classify("P2", 8, ST), "red");
  assert.equal(R.classify("E1", "none", ST), "red");
  assert.equal(R.classify("O4", "some", ST), "amber");
  assert.equal(R.classify("E3", "medium", ST), "amber");
});

test("validation rejects impossible values and they count as red", () => {
  assert.match(R.validate("P1", 250), /between 0 and 100/);
  assert.match(R.validate("T1", -5), /between 0 and 100/);
  assert.match(R.validate("D1", NaN), /number/);
  assert.match(R.validate("P2", 400), /365/);
  assert.match(R.validate("O1", "maybe"), /Choose one of/);
  assert.match(R.validate("O1", null), /Missing/);
  assert.equal(R.validate("P1", 50), null);
  assert.equal(R.classify("P1", 250, ST), "red");
});

test("thresholds are settings, not code", () => {
  const st = R.mergeSettings({ thresholds: { T1: { green: 80 } } });
  assert.equal(R.classify("T1", 85, st), "green");
  assert.equal(R.classify("T1", 85, ST), "amber");
  assert.equal(st.thresholds.T1.amber, 60);      // untouched value kept
  assert.equal(st.thresholds.D1.green, 95);      // other indicators kept
});

test("integration checks follow the Rule A settings", () => {
  const ra = { weeks_at_half: 5, alert_acted_share: 60, t1: 95, owner_named: true, project_team_needed: false };
  assert.equal(R.integrationChecks(ra, ST).recurringUse, false);
  const st = R.mergeSettings({ ruleA: { minWeeksAtHalf: 5 } });
  assert.equal(R.integrationChecks(ra, st).recurringUse, true);
  assert.equal(R.integrationStatus(Object.assign({}, ra, { weeks_at_half: 6 }), ST), "integrated");
});

test("sample case A is stalled, sample case B is integrated", () => {
  const a = R.evaluate(loadCase("case_a_stalled").c, ST);
  assert.equal(a.status, "stalled");
  assert.deepEqual(a.areas, { Technological: "red", Data: "red", Organisational: "red", Process: "red", Governance: "red", Environmental: "amber" });
  assert.deepEqual(a.checks, { recurringUse: false, connected: false, namedOwner: false, independent: false });
  const b = R.evaluate(loadCase("case_b_healthy").c, ST);
  assert.equal(b.status, "integrated");
  assert.ok(Object.values(b.areas).every((x) => x === "green"));
  assert.deepEqual(b.allActions, []);
});

test("core mode counts only the core indicators and still covers every area", () => {
  const st = R.mergeSettings({ mode: "core" });
  const res = R.evaluate(loadCase("case_a_stalled", st).c, st);
  assert.deepEqual(Object.keys(res.colours).sort(), M.CORE.slice().sort());
  M.AREAS.forEach((a) => assert.notEqual(res.areas[a], "n/a"));
  assert.equal(res.status, "stalled");
});

test("fix-first, merged mode (v0 spec rules as written)", () => {
  const res = R.evaluate(loadCase("case_a_stalled").c, ST);
  assert.deepEqual(res.fixFirst.map((a) => a.action), [
    "Name an owner with time allocated; decide scale, extend or stop",
    "Short training and a 15-minute weekly alert review",
    "Put alert review into the weekly purchasing meeting",
  ]);
  assert.ok(res.fixFirst.every((a) => a.priority === 6));
});

test("fix-first, best action per area spreads the list over areas", () => {
  const st = R.mergeSettings({ rankMode: "perArea" });
  const res = R.evaluate(loadCase("case_a_stalled", st).c, st);
  const areas = res.fixFirst.map((a) => a.area);
  assert.equal(new Set(areas).size, 3);
  assert.deepEqual(areas, ["Organisational", "Process", "Data"]);
  assert.equal(res.fixFirst[2].action, "Name a data owner");
});

test("fix-first changes when the area roles change", () => {
  const st = R.mergeSettings({ roles: { Data: 3, Organisational: 2, Process: 2 } });
  const res = R.evaluate(loadCase("case_a_stalled", st).c, st);
  assert.equal(res.fixFirst[0].action, "Name a data owner");
});

test("an invalid value is reported as an issue, not hidden", () => {
  const c = loadCase("case_b_healthy").c;
  c.indicators.P1 = 250;
  const res = R.evaluate(c, ST);
  assert.deepEqual(res.issues, [{ code: "P1", message: "Must be between 0 and 100" }]);
  assert.equal(res.colours.P1, "red");
});

test("where to start: ranking, scores and autonomy rule", () => {
  const rows = R.activityFit(M.ACTIVITIES, "red");
  assert.equal(rows[0].id, "risk");
  assert.equal(rows[0].F.toFixed(1), "15.0");
  assert.equal(rows[1].id, "lead");
  assert.equal(rows[1].F.toFixed(1), "14.7");
  assert.equal(rows.find((r) => r.id === "contract").role, "Assist");
  assert.equal(rows.find((r) => r.id === "spend").role, "Augment (data not ready)");
  assert.equal(R.activityFit(M.ACTIVITIES, "green").find((r) => r.id === "spend").role, "Automate");
});

test("rating summary gives median and mean per criterion", () => {
  const ev = [{ ratings: { practical: 4, complete: 3 } }, { ratings: { practical: 5, complete: 2 } }, { ratings: { practical: 3 } }];
  const s = R.ratingSummary(ev, M.EVAL_CRITERIA.slice(0, 2));
  assert.equal(s[0].median, 4);
  assert.equal(s[0].n, 3);
  assert.equal(s[1].median, 2.5);
});
