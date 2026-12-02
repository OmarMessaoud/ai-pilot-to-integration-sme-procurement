// Opens every screen for both cases in a real browser and fails on a script error or an empty screen.
// Needs Playwright; the test is skipped when it is not installed.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
let chromium = null;
try { chromium = require("playwright").chromium; } catch (e) { /* not installed */ }

test("every screen opens for both cases without errors", { skip: chromium ? false : "Playwright is not installed" }, async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const base = "file://" + path.join(__dirname, "..", "app", "index.html");
  const screens = ["about", "home", "dashboard", "start", "usecase", "inbox", "framework", "data", "assessment", "actions", "summary", "evaluation", "settings"];
  for (const s of screens) for (const c of ["a", "b"]) {
    await page.goto(base + "#" + s + (c === "a" ? "" : "?case=" + c));
    const text = await page.innerText("#view");
    if (text.includes("could not be drawn") || text.length < 50) errors.push(s + " " + c + ": " + text.slice(0, 80));
  }
  await browser.close();
  assert.deepEqual(errors, []);
});
