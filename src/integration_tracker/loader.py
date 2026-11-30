"""Load one company's inputs from a folder of plain files.

A case folder holds:
  indicators.csv  columns: code,value   (one row per indicator; see rules.AREA_OF)
  usage.csv       columns: week,active_users   (weekly active users, oldest first)
  settings.json   intended_users, owner_named, project_team_needed,
                  planned_end_passed, decision_recorded, roles (area -> 0..3)
"""
import csv
import json
from pathlib import Path

from .rules import AREA_OF, classify


def _parse_value(raw):
    raw = raw.strip()
    try:
        return float(raw)
    except ValueError:
        return raw.lower()


def load_case(folder):
    folder = Path(folder)
    settings = json.loads((folder / "settings.json").read_text(encoding="utf-8"))

    indicators = {}
    with (folder / "indicators.csv").open(newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            code = row["code"].strip().upper()
            if code not in AREA_OF:
                raise ValueError(f"Unknown indicator code: {code!r}")
            value = _parse_value(row["value"])
            try:
                classify(code, value)  # validates allowed values
            except (KeyError, TypeError) as err:
                raise ValueError(f"Invalid value for {code}: {row['value']!r}") from err
            indicators[code] = value

    with (folder / "usage.csv").open(newline="", encoding="utf-8") as fh:
        rows = sorted(csv.DictReader(fh), key=lambda r: int(r["week"]))
    weekly_active = [int(r["active_users"]) for r in rows]

    for needed in ("T1", "P1"):
        if not isinstance(indicators.get(needed), float):
            raise ValueError(f"{needed} must be a number (a percentage)")

    return {
        "name": settings.get("name", folder.name),
        "indicators": indicators,
        "roles": settings["roles"],
        "rule_a": {
            "weekly_active": weekly_active,
            "intended_users": settings["intended_users"],
            "alert_acted_share": indicators["P1"],
            "t1": indicators["T1"],
            "owner_named": bool(settings["owner_named"]),
            "project_team_needed": bool(settings["project_team_needed"]),
            "planned_end_passed": bool(settings["planned_end_passed"]),
            "decision_recorded": bool(settings["decision_recorded"]),
        },
    }
