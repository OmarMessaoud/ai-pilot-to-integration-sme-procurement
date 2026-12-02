/* Framework v0 definitions: indicators, default settings, fix catalogue, activity scores.
 * Thresholds, roles and effort values are the researcher's own v0 starting values,
 * to be calibrated with the expert evaluation. Literature columns follow the framework
 * specification; check them against the thesis reference list before citing.
 */
(function (root) {
  const AREAS = ["Technological", "Data", "Organisational", "Process", "Governance", "Environmental"];

  const AREA_DESC = {
    Technological: "Connection to existing systems and the buyer's daily tools",
    Data: "Supplier master data quality and data ownership",
    Organisational: "Owner, users, budget and skills",
    Process: "The alert built into the weekly purchasing routine",
    Governance: "Human review, explainability, logging, data protection",
    Environmental: "Customers, suppliers, regulation and the tool vendor",
  };

  const YN = ["yes", "no"];
  const YNP = ["yes", "partly", "no"];

  // type: pct (0..100), num (days), sel (choice). measured: can be computed from imported data.
  const INDICATORS = [
    { code: "T1", area: "Technological", type: "pct", unit: "%", measured: true, core: true,
      label: "Weeks the data feed ran without manual work",
      help: "Weeks in which the ERP export ran on its own, divided by the weeks measured (weeks after the pilot).",
      lit: "Oldemeyer et al. (2025); Weber et al. (2023)", source: "Scheduled-job log of the data export" },
    { code: "T2", area: "Technological", type: "sel", opts: YNP,
      label: "Alert appears in the buyer's daily tool",
      help: "Does the alert show up where buyers already work every day (worklist, task list, chat)?",
      lit: "Ordibazar et al. (2025)", source: "Buyer's task list, workflow inbox or chat (checked by looking)" },
    { code: "D1", area: "Data", type: "pct", unit: "%", measured: true, core: true,
      label: "Critical suppliers with clean master data",
      help: "Critical suppliers with a tax ID and no duplicate vendor (same tax ID or same name), divided by critical suppliers.",
      lit: "Spreitzenbarth et al. (2024); Romeo & Lacko (2025)", source: "Vendor master data of the ERP (tax number, name, duplicates)" },
    { code: "D2", area: "Data", type: "sel", opts: YN,
      label: "Named data owner",
      help: "A named person is responsible for supplier master data.",
      lit: "Weber et al. (2023)", source: "Governance role list (not in the ERP)" },
    { code: "O1", area: "Organisational", type: "sel", opts: YN, core: true,
      label: "Named owner of the initiative",
      help: "A named business owner (not only IT or the vendor) is accountable for the tool.",
      lit: "Romeo & Lacko (2025); thesis definition of integration (Section 1.7)", source: "Project or governance record (not in the ERP)" },
    { code: "O2", area: "Organisational", type: "pct", unit: "%", measured: true, core: true,
      label: "Weekly active users, share of intended users",
      help: "Average weekly active users over the last 8 weeks, divided by the intended users.",
      lit: "Romeo & Lacko (2025); Mohd Rasdi & Umar Baki (2025)", source: "Usage analytics or the tool's login log" },
    { code: "O3", area: "Organisational", type: "sel", opts: YN,
      label: "Budget decision recorded (scale, extend, stop)",
      help: "A decision and budget for the next phase is recorded.",
      lit: "Oldemeyer et al. (2025); Jöhnk et al. (2021)", source: "Finance approval record (not in the ERP)" },
    { code: "O4", area: "Organisational", type: "sel", opts: ["all", "some", "none"],
      label: "Users trained",
      help: "Intended users have completed training on the tool.",
      lit: "Oldemeyer et al. (2025); Jöhnk et al. (2021)", source: "Training records (HR system)" },
    { code: "O5", area: "Organisational", type: "sel", opts: YNP,
      label: "Monthly benefit recorded and above cost",
      help: "Monthly cost of the tool and a measurable benefit (for example expedite freight avoided) are recorded. Yes: benefit above cost. Partly: recorded but below cost or incomplete. No: not recorded.",
      lit: "Oldemeyer et al. (2025)", source: "Finance or controlling report (not in the ERP)" },
    { code: "P1", area: "Process", type: "pct", unit: "%", measured: true, core: true,
      label: "Alerts acted on",
      help: "Alerts that led to a recorded action, divided by alerts sent (weeks after the pilot).",
      lit: "Weber et al. (2023); thesis definition (Section 1.7)", source: "Alert log linked to a change of a purchase order" },
    { code: "P2", area: "Process", type: "num", unit: "days", measured: true, core: true,
      label: "Median days from alert to action",
      help: "Median number of days between an alert and the first recorded action.",
      lit: "Weber et al. (2023); thesis definition (Section 1.7)", source: "Same alert log, timestamps" },
    { code: "P3", area: "Process", type: "sel", opts: YN, core: true,
      label: "Alert step written into the weekly routine",
      help: "Alert review is a written step in the weekly purchasing meeting or procedure.",
      lit: "Weber et al. (2023); thesis definition (Section 1.7)", source: "Meeting minutes or procedure document" },
    { code: "G1", area: "Governance", type: "sel", opts: YN, core: true,
      label: "Human-review rule (who decides on a score)",
      help: "A written rule says who decides on a score and who may re-source or change stock.",
      lit: "Spreitzenbarth et al. (2024)", source: "Approval workflow or procedure" },
    { code: "G2", area: "Governance", type: "sel", opts: YN,
      label: "Decision log and model monitoring",
      help: "Alerts and decisions are logged and the model is monitored.",
      lit: "Weber et al. (2023)", source: "Change log of the tool" },
    { code: "G3", area: "Governance", type: "sel", opts: YN,
      label: "Score explanation shown (top drivers)",
      help: "Buyers see the top reasons behind each score.",
      lit: "Ordibazar et al. (2025)", source: "Tool setting, checked on a sample of alerts" },
    { code: "G4", area: "Governance", type: "sel", opts: YN,
      label: "Data-protection check done",
      help: "The data-protection check is completed for all data the tool uses.",
      lit: "Romeo & Lacko (2025)", source: "Record from the data-protection officer" },
    { code: "E1", area: "Environmental", type: "sel", opts: ["enabler", "none"],
      label: "Customer or regulator requirement",
      help: "A customer or regulator asks for supply-risk evidence (an enabler).",
      lit: "Mohd Rasdi & Umar Baki (2025); Romeo & Lacko (2025)", source: "Customer audit requests" },
    { code: "E2", area: "Environmental", type: "sel", opts: YNP, core: true,
      label: "Suppliers share the data needed",
      help: "Suppliers provide the data the tool needs (lead times, sub-suppliers).",
      lit: "van Hoek (2024)", source: "Supplier contracts; supplier portal if used" },
    { code: "E3", area: "Environmental", type: "sel", opts: ["low", "medium", "high"],
      label: "Vendor continuity risk",
      help: "Risk that the tool vendor stops or changes terms.",
      lit: "Own adaptation (thesis Table 1.1)", source: "Vendor record; own assessment" },
  ];

  const BY_CODE = {};
  INDICATORS.forEach((i) => { BY_CODE[i.code] = i; });
  const CORE = INDICATORS.filter((i) => i.core).map((i) => i.code);
  const ALL = INDICATORS.map((i) => i.code);

  // Fix catalogue: standard action per indicator and default effort (1 easiest, 3 hardest).
  // Indicators that share an action use identical text and are merged in the fix-first list.
  const FIX = {
    T1: "Schedule the ERP export automatically",
    T2: "Push alerts into the buyers' task list or chat",
    D1: "Clean the master data of the critical suppliers",
    D2: "Name a data owner",
    O1: "Name an owner with time allocated; decide scale, extend or stop",
    O3: "Name an owner with time allocated; decide scale, extend or stop",
    O2: "Short training and a 15-minute weekly alert review",
    O4: "Short training and a 15-minute weekly alert review",
    O5: "Record monthly cost and a measurable benefit of the tool",
    P1: "Put alert review into the weekly purchasing meeting",
    P2: "Define a response time for alerts",
    P3: "Write the alert step into the procedure",
    G1: "Write the decision rule and keep a decision log",
    G2: "Write the decision rule and keep a decision log",
    G3: "Show the top three drivers behind each score",
    G4: "Complete the data-protection check",
    E2: "Ask suppliers for the key data in the contract",
    E3: "Agree an exit plan with the vendor",
  };

  const DEFAULT_SETTINGS = {
    mode: "all",           // "all" (19 indicators) or "core" (9 indicators)
    rankMode: "merged",    // "merged" (v0 spec) or "perArea" (best action per area)
    thresholds: {          // green = at or beyond; amber = at or beyond. P2: lower is better.
      T1: { green: 90, amber: 60 },
      D1: { green: 95, amber: 80 },
      O2: { green: 75, amber: 50 },
      P1: { green: 80, amber: 50 },
      P2: { green: 3, amber: 7 },
    },
    ruleA: { windowWeeks: 8, minWeeksAtHalf: 6, minActedShare: 50, minConnected: 90, noPlanMonths: 6 },
    roles: { Technological: 2, Data: 2, Organisational: 3, Process: 3, Governance: 2, Environmental: 1 },
    effort: { T1: 2, T2: 2, D1: 2, D2: 1, O1: 1, O2: 1, O3: 1, O4: 1, O5: 2, P1: 1, P2: 1, P3: 1,
              G1: 2, G2: 2, G3: 2, G4: 2, E2: 2, E3: 2 },
  };

  // Module 1: where to start. Scores are illustrative; the team scores its own activities.
  const ACTIVITIES = [
    { id: "risk", name: "Supplier-risk monitoring (Chinese critical suppliers)", V: 5, D: 3, K: 2, C: 2, consequence: 2 },
    { id: "lead", name: "Lead-time and delay prediction from ERP history", V: 4, D: 4, K: 3, C: 2, consequence: 2 },
    { id: "prequal", name: "Pre-qualification checks for new Chinese suppliers", V: 4, D: 3, K: 2, C: 3, consequence: 2 },
    { id: "spend", name: "Spend classification", V: 3, D: 4, K: 3, C: 4, consequence: 1 },
    { id: "contract", name: "Review of contract clauses on tariffs and export control", V: 3, D: 3, K: 2, C: 3, consequence: 3 },
    { id: "invoice", name: "Order and invoice matching", V: 2, D: 5, K: 4, C: 4, consequence: 1 },
  ];

  const EVAL_CRITERIA = [
    { id: "practical", label: "Practical", hint: "A purchasing team in an SME could use it without outside help" },
    { id: "complete", label: "Complete", hint: "Nothing important is missing" },
    { id: "clear", label: "Clear", hint: "Wording and steps are easy to understand" },
    { id: "useful", label: "Useful", hint: "It showed where the case is stuck and what to fix first" },
    { id: "feasible", label: "Feasible", hint: "The effort is realistic for an SME" },
  ];

  const api = { AREAS, AREA_DESC, INDICATORS, BY_CODE, CORE, ALL, FIX, DEFAULT_SETTINGS, ACTIVITIES, EVAL_CRITERIA };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PPMeta = api;
})(typeof window !== "undefined" ? window : globalThis);
