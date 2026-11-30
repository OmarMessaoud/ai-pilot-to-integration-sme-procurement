# From pilot to practice: integration tracker

A small prototype for the MBA thesis *From Pilot to Practice* (Omar Messaoud).
It checks whether an AI initiative in SME purchasing is integrated, stalled or
still a pilot, colours six areas red, amber or green, and ranks a fix-first list.

**All data is synthetic.** The company (Rheinfeld Components, fictional) and its
figures are illustrative. The tool does not run any AI model. It tracks the
integration of an AI tool, not its prediction quality.

## Rules implemented (framework v0)

- **Rule A, status:** integrated if recurring use, a connected data feed (T1 at
  90% or more), a named owner and independence from the project team all hold;
  stalled if the planned end has passed with no decision; otherwise a pilot.
- **Rule B, area colour:** red if any indicator is red, amber if any is amber.
- **Rule C, fix first:** priority = severity (red 2, amber 1) × area role (0 to 3)
  ÷ effort (1 to 3). Actions are merged by text; the top three are shown.

Thresholds and weights are starting values to be calibrated by the expert evaluation.

## Use it

Each company fills in three plain files (copy `data/template/`):
`indicators.csv` (one value per indicator), `usage.csv` (weekly active users)
and `settings.json` (owner, decision, area roles).

```bash
PYTHONPATH=src python -m integration_tracker check data/case_a_stalled
PYTHONPATH=src python -m integration_tracker report data/case_a_stalled -o report.html
```

`docs/sap_mapping.md` shows where each indicator could come from in an SAP
purchasing landscape. It is a draft to validate with an SAP consultant.

## Run the tests

```bash
pip install pytest
pytest -q
```

## Status

- Done: rules A, B and C, with tests on the two spec cases.
- Open: Rule C does not reproduce the spec's example ranking for Case A. The test
  for it is marked `xfail` and explained in `tests/test_rules.py`.
- Done: synthetic case folders, a template for a company's own data, a command
  line tool, a one-page HTML report, and an SAP source mapping (draft).
- Open: validate the SAP mapping with an SAP consultant; decide the fix-first rule (see above).
