"""Rules A, B and C of the integration framework (v0).

Thresholds, weights and effort values are the v0 starting values from the
framework specification. They are to be calibrated with the expert evaluation.
"""

AREAS = ["Technological", "Data", "Organisational", "Process", "Governance", "Environmental"]
AREA_ORDER = {area: i for i, area in enumerate(AREAS)}

# Which area each indicator belongs to (thesis six dimensions).
AREA_OF = {
    "T1": "Technological", "T2": "Technological",
    "D1": "Data", "D2": "Data",
    "O1": "Organisational", "O2": "Organisational", "O3": "Organisational", "O4": "Organisational",
    "P1": "Process", "P2": "Process", "P3": "Process",
    "G1": "Governance", "G2": "Governance", "G3": "Governance", "G4": "Governance",
    "E1": "Environmental", "E2": "Environmental", "E3": "Environmental",
}

# Fix catalogue: standard action and effort (1 = easiest, 3 = hardest).
# Indicators that share an action use the same text, so they are merged.
FIX = {
    "T1": ("Schedule the ERP export automatically", 2),
    "T2": ("Push alerts into the buyers' task list or chat", 2),
    "D1": ("Clean the master data of the critical suppliers", 2),
    "D2": ("Name a data owner", 1),
    "O1": ("Name an owner with time allocated; decide scale, extend or stop", 1),
    "O3": ("Name an owner with time allocated; decide scale, extend or stop", 1),
    "O2": ("Short training and a 15-minute weekly alert review", 1),
    "O4": ("Short training and a 15-minute weekly alert review", 1),
    "P1": ("Put alert review into the weekly purchasing meeting", 1),
    "P2": ("Define a response time for alerts", 1),
    "P3": ("Write the alert step into the procedure", 1),
    "G1": ("Write the decision rule and keep a decision log", 2),
    "G2": ("Write the decision rule and keep a decision log", 2),
    "G3": ("Show the top three drivers behind each score", 2),
    "G4": ("Complete the data-protection check", 2),
    "E2": ("Ask suppliers for the key data in the contract", 2),
    "E3": ("Agree an exit plan with the vendor", 2),
}

SEVERITY = {"red": 2, "amber": 1, "green": 0}


def _pct(value, green_min, amber_min):
    if value >= green_min:
        return "green"
    if value >= amber_min:
        return "amber"
    return "red"


def classify(code, value):
    """Traffic light for one indicator value (thresholds from the v0 spec)."""
    if code == "T1":
        return _pct(value, 90, 60)
    if code == "D1":
        return _pct(value, 95, 80)
    if code == "O2":
        return _pct(value, 75, 50)
    if code == "P1":
        return _pct(value, 80, 50)
    if code == "P2":  # median days from alert to action
        return "green" if value <= 3 else "amber" if value <= 7 else "red"
    if code == "O4":
        return {"all": "green", "some": "amber", "none": "red"}[value]
    if code == "E1":  # an enabler counts as green
        return "green" if value == "enabler" else "red"
    if code == "E3":
        return {"low": "green", "medium": "amber", "high": "red"}[value]
    return {"yes": "green", "partly": "amber", "no": "red"}[value]


def integration_status(inp):
    """Rule A: integrated, stalled or pilot.

    inp keys: weekly_active (list of counts, last 8 weeks), intended_users,
    alert_acted_share (percent), t1 (percent), owner_named (bool),
    project_team_needed (bool), planned_end_passed (bool), decision_recorded (bool).
    """
    last8 = inp["weekly_active"][-8:]
    r1 = (sum(1 for w in last8 if w >= inp["intended_users"] / 2) >= 6
          and inp["alert_acted_share"] >= 50)
    r2 = inp["t1"] >= 90
    r3 = inp["owner_named"]
    r4 = not inp["project_team_needed"]
    if r1 and r2 and r3 and r4:
        return "integrated"
    if inp["planned_end_passed"] and not inp["decision_recorded"]:
        return "stalled"
    return "pilot"


def area_colours(indicator_colours):
    """Rule B: an area is red if any indicator is red, amber if any is amber, else green.

    indicator_colours: dict of indicator code -> 'red' | 'amber' | 'green'.
    """
    result = {}
    for area in AREAS:
        cols = [c for code, c in indicator_colours.items() if AREA_OF[code] == area]
        if "red" in cols:
            result[area] = "red"
        elif "amber" in cols:
            result[area] = "amber"
        else:
            result[area] = "green"
    return result


def fix_first(indicator_colours, roles, top_n=3):
    """Rule C: priority = severity x role / effort, merged by action text.

    indicator_colours: dict code -> colour. roles: dict area -> 0..3.
    Ties: lower effort first, then the order of AREAS.
    """
    actions = {}
    for code, colour in indicator_colours.items():
        sev = SEVERITY[colour]
        if sev == 0 or code not in FIX:
            continue
        text, effort = FIX[code]
        area = AREA_OF[code]
        prio = sev * roles[area] / effort
        if text not in actions or prio > actions[text]["priority"]:
            actions[text] = {"action": text, "priority": prio, "effort": effort,
                             "area": area, "indicators": []}
        actions[text]["indicators"].append(code)
    ranked = sorted(actions.values(),
                    key=lambda a: (-a["priority"], a["effort"], AREA_ORDER[a["area"]]))
    return ranked[:top_n]
