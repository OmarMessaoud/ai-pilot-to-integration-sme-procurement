/* Saving in the browser (localStorage) with an in-memory fallback.
 * Keeps: settings, monthly snapshots, action owner/due/status, evaluator ratings.
 * Everything can be exported to and imported from one JSON file.
 */
(function (root) {
  const PREFIX = "pp.v2.";
  const KEYS = ["settings", "snapshots", "actions", "evaluations", "decisions"];
  const mem = {};

  function backend() {
    try {
      const ls = root.localStorage;
      if (!ls) return null;
      ls.setItem(PREFIX + "probe", "1"); ls.removeItem(PREFIX + "probe");
      return ls;
    } catch (e) { return null; }
  }
  const ls = backend();

  function get(key, fallback) {
    try {
      const raw = ls ? ls.getItem(PREFIX + key) : mem[key];
      return raw === null || raw === undefined ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function set(key, value) {
    const raw = JSON.stringify(value);
    if (ls) { try { ls.setItem(PREFIX + key, raw); return; } catch (e) { /* storage full: fall through */ } }
    mem[key] = raw;
  }
  function clearAll() { KEYS.forEach((k) => { if (ls) ls.removeItem(PREFIX + k); delete mem[k]; }); }

  const settings = { get: () => get("settings", null), set: (v) => set("settings", v) };

  const snapshots = {
    list: () => get("snapshots", []),
    add: (snap) => {
      const list = get("snapshots", []);
      const entry = Object.assign({ id: Date.now() + "-" + list.length, savedAt: new Date().toISOString() }, snap);
      list.push(entry); set("snapshots", list); return entry;
    },
    remove: (id) => set("snapshots", get("snapshots", []).filter((s) => s.id !== id)),
    replaceAll: (list) => set("snapshots", list),
  };

  // Owner, due date and status of each action, keyed by the action text.
  const actions = {
    all: () => get("actions", {}),
    update: (text, patch) => { const a = get("actions", {}); a[text] = Object.assign({ owner: "", due: "", status: "open" }, a[text], patch); set("actions", a); return a[text]; },
  };

  // Buyer decisions on alerts, per case: { caseKey: { "week|vendor": { acted, days } } }
  const decisions = {
    all: () => get("decisions", {}),
    forCase: (c) => get("decisions", {})[c] || {},
    set: (c, key, value) => { const d = get("decisions", {}); d[c] = d[c] || {}; d[c][key] = value; set("decisions", d); },
    clear: (c) => { const d = get("decisions", {}); delete d[c]; set("decisions", d); },
  };

  const evaluations = {
    list: () => get("evaluations", []),
    add: (ev) => { const l = get("evaluations", []); l.push(Object.assign({ id: Date.now() + "-" + l.length, savedAt: new Date().toISOString() }, ev)); set("evaluations", l); },
    remove: (id) => set("evaluations", get("evaluations", []).filter((e) => e.id !== id)),
  };

  function exportAll() {
    return JSON.stringify({ app: "pilot-to-practice", version: 2, exportedAt: new Date().toISOString(),
      settings: get("settings", null), snapshots: get("snapshots", []), actions: get("actions", {}), evaluations: get("evaluations", []), decisions: get("decisions", {}) }, null, 2);
  }

  // Returns the number of items imported; throws a clear error for a wrong file.
  function importAll(text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error("This file is not valid JSON"); }
    if (!obj || obj.app !== "pilot-to-practice") throw new Error("This file was not exported by this app");
    if (obj.settings) set("settings", obj.settings);
    if (Array.isArray(obj.snapshots)) set("snapshots", obj.snapshots);
    if (obj.actions && typeof obj.actions === "object") set("actions", obj.actions);
    if (Array.isArray(obj.evaluations)) set("evaluations", obj.evaluations);
    if (obj.decisions && typeof obj.decisions === "object") set("decisions", obj.decisions);
    return (obj.snapshots || []).length + (obj.evaluations || []).length;
  }

  const api = { persistent: !!ls, settings, snapshots, actions, decisions, evaluations, exportAll, importAll, clearAll };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PPStore = api;
})(typeof window !== "undefined" ? window : globalThis);
