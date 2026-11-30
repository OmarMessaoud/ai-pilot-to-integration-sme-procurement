"""Evaluate a case and render a one-page HTML report."""
import html

from .rules import AREAS, area_colours, classify, fix_first, integration_status

LABEL = {"red": "Red", "amber": "Amber", "green": "Green"}
STATUS_TEXT = {
    "integrated": "Integrated: routine use",
    "stalled": "Stalled: planned end passed, no decision",
    "pilot": "Still a pilot",
}


def evaluate(case):
    colours = {code: classify(code, v) for code, v in case["indicators"].items()}
    return {
        "name": case["name"],
        "status": integration_status(case["rule_a"]),
        "colours": colours,
        "areas": area_colours(colours),
        "fix_first": fix_first(colours, case["roles"]),
    }


def to_text(result):
    lines = [result["name"], f"Status: {result['status']}", ""]
    for area in AREAS:
        lines.append(f"  {area:<15} {LABEL[result['areas'][area]]}")
    lines.append("")
    lines.append("Fix first:")
    if not result["fix_first"]:
        lines.append("  No action: monitor.")
    for i, act in enumerate(result["fix_first"], 1):
        lines.append(f"  {i}. {act['action']} (priority {act['priority']:.1f})")
    return "\n".join(lines)


def to_html(result):
    e = html.escape
    rows = "".join(
        f"<tr><td>{e(a)}</td><td class='{result['areas'][a]}'>{LABEL[result['areas'][a]]}</td></tr>"
        for a in AREAS
    )
    fixes = "".join(
        f"<li>{e(a['action'])} <span class='muted'>(priority {a['priority']:.1f}, "
        f"effort {a['effort']}, {e(a['area'])})</span></li>"
        for a in result["fix_first"]
    ) or "<li>No action: monitor.</li>"
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Integration report: {e(result['name'])}</title>
<style>
body {{ font-family: system-ui, sans-serif; max-width: 720px; margin: 2rem auto; color: #1a1a1a; }}
table {{ border-collapse: collapse; width: 100%; }}
td {{ padding: .4rem .6rem; border-bottom: 1px solid #ddd; }}
.red {{ background: #fbebeb; font-weight: 600; }}
.amber {{ background: #f9eeda; font-weight: 600; }}
.green {{ background: #e5f4e4; font-weight: 600; }}
.muted {{ color: #666; font-size: .9em; }}
</style></head><body>
<h1>{e(result['name'])}</h1>
<p><strong>Status:</strong> {e(STATUS_TEXT[result['status']])}</p>
<h2>Six areas</h2>
<table>{rows}</table>
<h2>Fix first</h2>
<ol>{fixes}</ol>
<p class="muted">Synthetic data for a prototype. Thresholds and weights are framework v0 starting values.</p>
</body></html>
"""
