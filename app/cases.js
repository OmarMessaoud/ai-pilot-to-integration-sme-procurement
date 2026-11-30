/* Synthetic cases from the framework spec (Section 5). All values are illustrative.
 * Same values as src/integration_tracker/cases.py and data/*.
 */
(function (root) {
  const ROLES = { Technological: 2, Data: 2, Organisational: 3, Process: 3, Governance: 2, Environmental: 1 };

  const CASES = {
    a: {
      name: "Case A: stalled pilot",
      indicators: {
        T1: 33.0, T2: "no", D1: 70.9, D2: "no", O1: "no", O2: 20.0, O3: "no", O4: "some",
        P1: 16.7, P2: 10, P3: "no", G1: "no", G2: "no", G3: "no", G4: "no",
        E1: "enabler", E2: "partly", E3: "medium",
      },
      roles: ROLES,
      rule_a: {
        weekly_active: [1, 1, 1, 1, 1, 1, 1, 1], intended_users: 5, alert_acted_share: 16.7,
        t1: 33.0, owner_named: false, project_team_needed: true, planned_end_passed: true, decision_recorded: false,
      },
    },
    b: {
      name: "Case B: healthy control",
      indicators: {
        T1: 100.0, T2: "yes", D1: 96.4, D2: "yes", O1: "yes", O2: 100.0, O3: "yes", O4: "all",
        P1: 86.2, P2: 2, P3: "yes", G1: "yes", G2: "yes", G3: "yes", G4: "yes",
        E1: "enabler", E2: "yes", E3: "low",
      },
      roles: ROLES,
      rule_a: {
        weekly_active: [5, 5, 5, 5, 5, 5, 5, 5], intended_users: 5, alert_acted_share: 86.2,
        t1: 100.0, owner_named: true, project_team_needed: false, planned_end_passed: false, decision_recorded: true,
      },
    },
  };

  const api = { CASES, ROLES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.IntegrationCases = api;
})(typeof window !== "undefined" ? window : globalThis);
