/* Builds Pilot_to_Practice_Demo.html: the whole app (CSS and all scripts) in one file,
 * so it opens with a double-click even when downloaded on its own.
 * Run: node scripts/build_single.js   (tests check that the committed file is up to date)
 */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const app = (f) => fs.readFileSync(path.join(root, "app", f), "utf8");

let html = app("index.html");
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/, (m, f) => "<style>\n" + app(f) + "\n</style>");
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => "<script>\n" + app(f).replace(/<\/script/gi, "<\\/script") + "\n</script>");
fs.writeFileSync(path.join(root, "Pilot_to_Practice_Demo.html"), html);
console.log("Wrote Pilot_to_Practice_Demo.html (" + Math.round(html.length / 1024) + " KB)");
