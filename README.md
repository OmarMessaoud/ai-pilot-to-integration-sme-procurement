# Pilot to Practice: AI integration tracker for SME purchasing

A demo app for the MBA thesis "From Pilot to Practice". It shows how a purchasing team can check, in about 15 minutes a month, whether an AI tool has moved from a pilot into routine daily use, and what to fix first if it has not.

The demo applies the thesis framework to one **fictional company** (Rheinfeld Components, a German automotive supplier) that ran an AI supplier-risk early-warning tool as a pilot. All data is synthetic. Thresholds, weights and effort values are framework **v0** starting values, to be calibrated with expert feedback. The demo is an illustration only: vendor-neutral, a plain web page with no platform and no vendor data.

## How to open it (about 1 minute, no installation, no internet needed)

1. On this GitHub page, click the green **Code** button, then **Download ZIP**, and unzip it (on Windows: right-click, "Extract all").
2. In the unzipped folder, double-click **Pilot_to_Practice_Demo.html**. It opens in your browser (Chrome, Edge, Firefox or Safari).

That one file is the whole app and works on its own. Do not open the files inside the `app` folder one by one, and do not open the file inside the ZIP without unzipping it first: that shows a blank page.

**About the data:** in a real set-up the tracker is connected to the ERP and receives the data automatically each month. This demo has no live ERP, so it loads the same data from three CSV files (a stand-in for that connection). The sample files are already loaded; you can also load your own on the Data import screen.

## A 5-minute tour

1. **Start here** (opens first): the problem, what the five statuses mean (Pilot, Stalled, Discontinued, Partly integrated, Integrated), the four framework steps and how it helps a company.
2. **Use case**: the company, the AI tool, pain points, process diagram, users and what happened in the pilot.
3. **Dashboard**: the result for the stalled pilot (Case A): status, key numbers, charts, the four-part integration test, six areas and the fix-first list.
4. **Alert inbox**: what the AI tool shows a buyer (risk score and reasons). Click **Act** on an open alert and watch "alerts acted on" change on the dashboard.
5. **Action plan** and **Management summary**: the ranked fixes with owner and date, and a one-page printable summary.
6. Use the **Case switch** at the top right to compare with Case B (a healthy rollout), which the framework reports as Integrated.

The other screens: Where to start (choose the activity), Framework (indicators, thresholds, literature basis, data sources), Data import (load your own CSV files), Assessment (the 19 indicators), Expert evaluation, Settings.

## What the framework does

Four steps: **Choose** the purchasing activity, **Check** six areas (Technological, Data, Organisational, Process, Governance, Environmental) with 19 indicators, **Fix** every red or amber indicator with a ranked action, **Confirm** each month with a four-part integration test. Five indicators are calculated from three monthly CSV files exported from the ERP; the other fourteen are short answers from the team. Where each indicator comes from is in `docs/data_sources.md`.

Statuses: Pilot, Stalled (no decision to scale or stop, and the planned end has passed, or no end was planned and more than 6 months have passed), Discontinued (an explicit decision to stop), Partly integrated (three of four checks pass) and Integrated (all four).

## Saving

Settings, monthly snapshots, action owners, alert decisions and expert ratings are saved in your browser only. They can be exported and imported as a JSON file under Settings. Nothing is sent anywhere.

## For developers

- `app/meta.js` indicator definitions, defaults, fix catalogue
- `app/rules.js` the rules (pure functions)
- `app/data.js` CSV import, master-data check, derived indicators
- `app/store.js` browser saving, export and import
- `app/app.js`, `app/app.css`, `app/index.html` the interface
- `scripts/gen_sample_data.js` regenerates `data/` and `app/sample-data.js`
- `scripts/build_single.js` rebuilds `Pilot_to_Practice_Demo.html` (run it after changing anything in `app/`)
- `tests/` automated tests

Run the tests with `node --test` (Node 18 or newer). The tests cover the rules, the five statuses, the CSV import, alert decisions and saving, and, if Playwright is installed, opening every screen.
