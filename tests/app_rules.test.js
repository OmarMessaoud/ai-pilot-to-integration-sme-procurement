// Run with: node --test tests/app_rules.test.js
// Checks the JavaScript rules used by the web app against the Python results.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const R = require(path.join(__dirname, "..", "app", "rules.js"));
const { CASES } = require(path.join(__dirname, "..", "app", "cases.js"));

test("case A is stalled with the spec's area colours", () => {
  const res = R.evaluate(CASES.a);
  assert.equal(res.status, "stalled");
  assert.deepEqual(res.areas, {
    Technological: "red", Data: "red", Organisational: "red",
    Process: "red", Governance: "red", Environmental: "amber",
  });
});

test("case B is integrated, all green, no action", () => {
  const res = R.evaluate(CASES.b);
  assert.equal(res.status, "integrated");
  assert.ok(Object.values(res.areas).every((c) => c === "green"));
  assert.deepEqual(res.fixFirst, []);
});

test("case A fix-first matches the Python rules", () => {
  const top = R.evaluate(CASES.a).fixFirst.map((a) => a.action);
  assert.deepEqual(top, [
    "Name an owner with time allocated; decide scale, extend or stop",
    "Short training and a 15-minute weekly alert review",
    "Put alert review into the weekly purchasing meeting",
  ]);
});

test("threshold edges match Python", () => {
  assert.equal(R.classify("T1", 90), "green");
  assert.equal(R.classify("T1", 89.9), "amber");
  assert.equal(R.classify("T1", 59.9), "red");
  assert.equal(R.classify("P2", 3), "green");
  assert.equal(R.classify("P2", 10), "red");
  assert.equal(R.classify("E1", "none"), "red");
});
