/* Synthetic cases from the framework spec (Section 5). All values are illustrative.
 * Indicator values are the same as src/integration_tracker/cases.py and data/*.
 * Weekly series (40 weeks: 16 pilot weeks, then 24 weeks after the pilot) match the
 * totals in the use case: Case A pilot 34 of 42 alerts acted on, after 9 of 54;
 * data feed 13 of 16 and 8 of 24 weeks. tests/app_rules.test.js checks these totals.
 */
(function (root) {
  const ROLES = { Technological: 2, Data: 2, Organisational: 3, Process: 3, Governance: 2, Environmental: 1 };
  const PILOT_WEEKS = 16;

  function minusOneAt(arr, idx) {
    const set = new Set(idx);
    return arr.map((v, i) => (set.has(i) ? v - 1 : v));
  }
  function onesExcept(n, idx) {
    const set = new Set(idx);
    return Array.from({ length: n }, (_, i) => (set.has(i) ? 0 : 1));
  }
  function onesAt(n, idx) {
    const set = new Set(idx);
    return Array.from({ length: n }, (_, i) => (set.has(i) ? 1 : 0));
  }

  // ---- Case A: stalled pilot
  const aPilotAlerts = [3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3];               // 42
  const aPilotActed = minusOneAt(aPilotAlerts, [1, 4, 6, 9, 11, 12, 14, 15]);          // 34
  const aAfterAlerts = [2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2]; // 54
  const aAfterActed = [2, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; // 9
  const aWau = Array(16).fill(5).concat([4, 3, 3, 2, 2, 2, 2, 2, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  const aFeed = onesExcept(16, [4, 10, 14]).concat(onesAt(24, [0, 1, 2, 4, 7, 11, 16, 21])); // 13 + 8

  // ---- Case B: healthy control
  const bPilotAlerts = [3, 3, 3, 2, 3, 3, 3, 2, 3, 3, 3, 2, 3, 3, 3, 2];               // 44
  const bPilotActed = minusOneAt(bPilotAlerts, [1, 5, 8, 12, 14]);                     // 39
  const bAfterAlerts = [3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 2, 2, 2, 2]; // 58
  const bAfterActed = minusOneAt(bAfterAlerts, [1, 4, 7, 10, 13, 16, 19, 22]);         // 50
  const bWau = Array(40).fill(5);
  const bFeed = Array(40).fill(1);

  const CASES = {
    a: {
      name: "Case A: stalled pilot",
      short: "Stalled pilot",
      indicators: {
        T1: 33.0, T2: "no", D1: 70.9, D2: "no", O1: "no", O2: 20.0, O3: "no", O4: "some",
        P1: 16.7, P2: 10, P3: "no", G1: "no", G2: "no", G3: "no", G4: "no",
        E1: "enabler", E2: "partly", E3: "medium",
      },
      roles: ROLES,
      rule_a: {
        weekly_active: aWau.slice(-8), intended_users: 5, alert_acted_share: 16.7,
        t1: 33.0, owner_named: false, project_team_needed: true, planned_end_passed: true, decision_recorded: false,
      },
      series: {
        pilotWeeks: PILOT_WEEKS,
        alerts: aPilotAlerts.concat(aAfterAlerts),
        acted: aPilotActed.concat(aAfterActed),
        wau: aWau,
        feed: aFeed,
      },
    },
    b: {
      name: "Case B: healthy control",
      short: "Healthy control",
      indicators: {
        T1: 100.0, T2: "yes", D1: 96.4, D2: "yes", O1: "yes", O2: 100.0, O3: "yes", O4: "all",
        P1: 86.2, P2: 2, P3: "yes", G1: "yes", G2: "yes", G3: "yes", G4: "yes",
        E1: "enabler", E2: "yes", E3: "low",
      },
      roles: ROLES,
      rule_a: {
        weekly_active: bWau.slice(-8), intended_users: 5, alert_acted_share: 86.2,
        t1: 100.0, owner_named: true, project_team_needed: false, planned_end_passed: false, decision_recorded: true,
      },
      series: {
        pilotWeeks: PILOT_WEEKS,
        alerts: bPilotAlerts.concat(bAfterAlerts),
        acted: bPilotActed.concat(bAfterActed),
        wau: bWau,
        feed: bFeed,
      },
    },
  };

  const api = { CASES, ROLES, PILOT_WEEKS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.IntegrationCases = api;
})(typeof window !== "undefined" ? window : globalThis);
