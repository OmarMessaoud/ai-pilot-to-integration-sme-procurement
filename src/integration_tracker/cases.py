"""Synthetic cases from the framework spec (Section 5). All values are illustrative.

Case A: the stalled pilot at Rheinfeld. Case B: the healthy control.
Where the spec gives no value for an indicator, the value is an assumption
consistent with the spec's area colours, and it is marked in the comment.
"""

CASE_A = {
    "name": "Case A: stalled pilot",
    "indicators": {
        "T1": 33.0,          # 8 of 24 weeks after the pilot (spec)
        "T2": "no",          # alerts arrive by email (answer key)
        "D1": 70.9,          # 39 of 55 critical suppliers (spec)
        "D2": "no",          # no data owner (answer key)
        "O1": "no",          # owner left after the planner moved (answer key)
        "O2": 20.0,          # 1 of 5 weekly active users (spec)
        "O3": "no",          # budget decision not recorded (assumption)
        "O4": "some",        # two of five buyers never trained (answer key)
        "P1": 16.7,          # alerts acted on after the pilot (spec)
        "P2": 10,            # median days after the pilot (spec)
        "P3": "no",          # not in the weekly routine (answer key)
        "G1": "no", "G2": "no", "G3": "no", "G4": "no",  # answer key: governance gaps
        "E1": "enabler",     # customers ask for transparency (answer key)
        "E2": "partly",      # suppliers share some data (assumption)
        "E3": "medium",      # small vendor (answer key)
    },
    "roles": {"Technological": 2, "Data": 2, "Organisational": 3,
              "Process": 3, "Governance": 2, "Environmental": 1},
    "rule_a": {
        "weekly_active": [1, 1, 1, 1, 1, 1, 1, 1],   # 1 of 5 in the last 8 weeks
        "intended_users": 5,
        "alert_acted_share": 16.7,
        "t1": 33.0,
        "owner_named": False,
        "project_team_needed": True,
        "planned_end_passed": True,
        "decision_recorded": False,
    },
}

CASE_B = {
    "name": "Case B: healthy control",
    "indicators": {
        "T1": 100.0, "T2": "yes",
        "D1": 96.4, "D2": "yes",
        "O1": "yes", "O2": 100.0, "O3": "yes", "O4": "all",
        "P1": 86.2, "P2": 2, "P3": "yes",
        "G1": "yes", "G2": "yes", "G3": "yes", "G4": "yes",
        "E1": "enabler", "E2": "yes", "E3": "low",
    },
    "roles": {"Technological": 2, "Data": 2, "Organisational": 3,
              "Process": 3, "Governance": 2, "Environmental": 1},
    "rule_a": {
        "weekly_active": [5, 5, 5, 5, 5, 5, 5, 5],
        "intended_users": 5,
        "alert_acted_share": 86.2,
        "t1": 100.0,
        "owner_named": True,
        "project_team_needed": False,
        "planned_end_passed": False,
        "decision_recorded": True,
    },
}
