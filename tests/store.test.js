const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../app/store.js");

test("snapshots, actions and evaluations are saved and removed", () => {
  S.clearAll();
  const a = S.snapshots.add({ label: "M1", status: "stalled" });
  S.snapshots.add({ label: "M2", status: "pilot" });
  assert.equal(S.snapshots.list().length, 2);
  S.snapshots.remove(a.id);
  assert.deepEqual(S.snapshots.list().map((s) => s.label), ["M2"]);
  S.actions.update("Name a data owner", { owner: "Petra" });
  S.actions.update("Name a data owner", { status: "done" });
  assert.deepEqual(S.actions.all()["Name a data owner"], { owner: "Petra", due: "", status: "done" });
  S.evaluations.add({ evaluator: "E1", ratings: { practical: 4 } });
  assert.equal(S.evaluations.list().length, 1);
});

test("export and import round-trip, wrong files are rejected", () => {
  S.clearAll();
  S.settings.set({ mode: "core" });
  S.snapshots.add({ label: "M1" });
  const text = S.exportAll();
  S.clearAll();
  assert.equal(S.snapshots.list().length, 0);
  S.importAll(text);
  assert.equal(S.snapshots.list().length, 1);
  assert.deepEqual(S.settings.get(), { mode: "core" });
  assert.throws(() => S.importAll("not json"), /not valid JSON/);
  assert.throws(() => S.importAll('{"app":"other"}'), /not exported by this app/);
});
