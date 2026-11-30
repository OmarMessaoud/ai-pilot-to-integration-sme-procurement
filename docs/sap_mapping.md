# Where each indicator comes from in an SAP purchasing landscape

Purpose: show an SAP practitioner how the framework's indicators could be filled
from a real S/4HANA or SAP Ariba set-up, so the tool fits an industry landscape.

**Status:** this mapping is drafted from general knowledge of SAP purchasing
data. The table and field names have **not** been checked against a system.
Validate them with an SAP consultant before the thesis cites them.

| Code | Indicator | Likely SAP source (to validate) | How to get the value |
| --- | --- | --- | --- |
| T1 | Share of weeks the data feed ran without manual work | Scheduled background job or extractor that feeds the tool | Job log: weeks run automatically / weeks due |
| T2 | Alert appears in the buyer's daily tool | SAP Fiori launchpad tile or SAP Ariba notification; or a workflow item | Yes / partly / no, from the buyer's worklist |
| D1 | Critical suppliers with clean master data | Vendor master: LFA1 (general data), LFB1 (company code data); Business Partner (BP) duplicate check | Critical vendors passing a duplicate and tax-number check / critical vendors |
| D2 | Named data owner | Not an SAP table; a role in the governance list | Yes / no |
| O1 | Named owner of the initiative | Not in SAP; the project register | Yes / no |
| O2 | Weekly active users as share of intended users | Fiori launchpad or analytics usage data; user list (USR02 last logon) | Active users per week / intended users |
| O3 | Budget decision recorded | Not in SAP; the finance approval record | Yes / no |
| O4 | Users trained | Training records (SAP SuccessFactors or the HR system) | All / some / none of the intended users |
| P1 | Alerts acted on | Alert log with a purchasing document reference (for example a purchase order change, EKKO/EKPO) | Alerts with an action / alerts sent |
| P2 | Median days from alert to action | Same alert log, timestamps | Median days |
| P3 | Alert step in the weekly routine | Meeting minutes or a procedure document | Yes / no |
| G1 | Human-review rule | Approval workflow or procedure | Yes / no |
| G2 | Decision log and model monitoring | Change log of the tool | Yes / no |
| G3 | Score explanation shown | Tool setting, checked by a sample of alerts | Yes / no |
| G4 | Data-protection check done | Record from the data-protection officer | Yes / no |
| E1 | Customer or regulator requirement | Customer audit requests | Enabler / none |
| E2 | Suppliers share the data needed | Supplier contracts; lead-time and delivery data | Yes / partly / no |
| E3 | Vendor continuity risk | Vendor record; the company's own assessment | Low / medium / high |

## Data the tool would read in a typical set-up

- **Lead time and delivery:** planned delivery time (material master MARC or
  info record EINE) against goods receipts (EKBE / MSEG). Used for on-time delivery
  and lead-time drift, which the Rheinfeld case relies on.
- **Sole-source flag:** source list (EORD) per material, to find single-source parts.
- **Supplier country and spend:** vendor master (LFA1 country) and purchasing spend
  from purchasing documents (EKKO / EKPO).

## Points for an SAP expert to check

1. Whether a standard extract or a background job can run weekly without a custom developer.
2. Whether alerts can be written back into the purchasing worklist, so buyers act inside their own tools.
3. Whether SAP Ariba supplier data (if used) gives the sub-supplier information that the
   case says is missing.
4. Whether the data protection check (G4) changes if the external news feed is added.
