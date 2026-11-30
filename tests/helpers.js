const fs = require("fs");
const path = require("path");
const D = require("../app/data.js");
const R = require("../app/rules.js");

const root = path.join(__dirname, "..");

function loadCase(folder, settings) {
  const dir = path.join(root, "data", folder);
  const rd = (n) => fs.readFileSync(path.join(dir, n + ".csv"), "utf8");
  const ds = D.buildDataset({ suppliers: rd("suppliers"), usage: rd("usage"), alerts: rd("alerts") });
  const attrs = JSON.parse(fs.readFileSync(path.join(dir, "attributes.json"), "utf8"));
  const st = settings || R.mergeSettings();
  return { ds, attrs, st, c: D.deriveCase(ds, attrs, st) };
}

module.exports = { loadCase, root };
