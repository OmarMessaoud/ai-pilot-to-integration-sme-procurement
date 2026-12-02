# Pilot to Practice: AI integration tracker for SME purchasing

Demo app for the MBA thesis "From Pilot to Practice". It turns the thesis framework (four steps: Choose, Check, Fix, Confirm; six areas: Technological, Data, Organisational, Process, Governance, Environmental) into a working tool, applied to a fictional use case: an AI supplier-risk early-warning tool at Rheinfeld Components GmbH.

All data is synthetic. Thresholds, area weights and effort values are framework **v0** starting values, to be calibrated with the expert evaluation. Where each indicator comes from is in `docs/data_sources.md`.

## Open the app

Double-click `app/index.html`. No installation, no server, no internet. Use the Case switch (A stalled, B healthy).

Screens: Start here, Home, Dashboard, Where to start, Use case, Alert inbox, Framework, Data import, Assessment, Action plan, Management summary, Expert evaluation, Settings.

## How it works

1. Export three CSV files each month (`suppliers.csv`, `usage.csv`, `alerts.csv`, see `data/` for examples).
2. The app calculates five indicators (T1, D1, O2, P1, P2) from them and checks supplier master data.
3. The team answers the other fourteen indicators.
4. Rule A gives the status (integrated, stalled, pilot), Rule B colours the six areas, Rule C ranks the fixes.
5. Save a monthly snapshot to see the trend; give each action an owner, due date and status.

Settings, snapshots, action owners and expert ratings are saved in the browser and can be exported as JSON.

## Code

- `app/meta.js` indicator definitions, defaults, fix catalogue
- `app/rules.js` Rules A, B, C and Module 1 (pure functions)
- `app/data.js` CSV import, master-data checks, derived indicators
- `app/store.js` browser saving, export and import
- `app/app.js`, `app/app.css`, `app/index.html` the interface
- `scripts/gen_sample_data.js` regenerates `data/` and `app/sample-data.js`

## Tests

    node --test

Needs Node 18 or newer. 34 tests cover the rules, the five statuses, the CSV import, alert decisions, saving, and (if Playwright is installed) opening every screen.

## Statuses

Pilot, Stalled, Discontinued (explicit decision to stop), Partly integrated (three of four checks pass) and Integrated (all four). A pilot with no planned end counts as stalled after a set number of months without a decision (default 6, editable in Settings).

This demo is an illustration for the thesis: synthetic data, fictional company, vendor-neutral (plain web page, no platform, no vendor data).
