import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from integration_tracker.loader import load_case  # noqa: E402
from integration_tracker.report import evaluate, to_html, to_text  # noqa: E402
from integration_tracker.cases import CASE_A, CASE_B  # noqa: E402
from integration_tracker.rules import integration_status  # noqa: E402


def test_case_a_folder_matches_python_case():
    case = load_case(ROOT / "data" / "case_a_stalled")
    assert case["indicators"] == CASE_A["indicators"]
    assert integration_status(case["rule_a"]) == "stalled"


def test_case_b_folder_matches_python_case():
    case = load_case(ROOT / "data" / "case_b_healthy")
    assert case["indicators"] == CASE_B["indicators"]
    assert evaluate(case)["status"] == "integrated"


def test_report_html_contains_status_and_areas():
    html = to_html(evaluate(load_case(ROOT / "data" / "case_a_stalled")))
    assert "Stalled" in html
    assert "Organisational" in html
    assert "Name an owner" in html


def test_text_output_for_healthy_case_has_no_action():
    text = to_text(evaluate(load_case(ROOT / "data" / "case_b_healthy")))
    assert "No action: monitor." in text


def test_template_folder_is_rejected_with_clear_error():
    with pytest.raises(ValueError, match="Invalid value for T1"):
        load_case(ROOT / "data" / "template")


def test_unknown_code_is_rejected(tmp_path):
    (tmp_path / "indicators.csv").write_text("code,value\nXX,yes\n")
    (tmp_path / "usage.csv").write_text("week,active_users\n1,1\n")
    (tmp_path / "settings.json").write_text(
        '{"intended_users": 5, "owner_named": false, "project_team_needed": true,'
        ' "planned_end_passed": false, "decision_recorded": false,'
        ' "roles": {"Technological": 0, "Data": 0, "Organisational": 0,'
        ' "Process": 0, "Governance": 0, "Environmental": 0}}')
    with pytest.raises(ValueError, match="Unknown indicator code"):
        load_case(tmp_path)
