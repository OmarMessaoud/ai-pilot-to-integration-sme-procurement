# Where each indicator comes from

In a real set-up the tracker is connected to the ERP (a scheduled export or an interface) and receives this data automatically each month. The demo has no live ERP, so it loads the same data from three CSV files as a stand-in.

Five indicators are calculated from three monthly CSV files. The other thirteen are short answers from the purchasing team. The "Where to find it" column in the app's Framework screen lists the source of every indicator.

| File | Columns | Typical source in an ERP |
| --- | --- | --- |
| suppliers.csv | vendor_id, name, country, tax_id, critical (1/0), sole_source (1/0) | Vendor master data; a critical flag set by purchasing; the source list for sole-source parts |
| usage.csv | week, active_users, feed_ok (1/0) | Usage log of the AI tool; log of the scheduled export job |
| alerts.csv | week, vendor_id, acted (1/0), days_to_action | Alert log of the tool, joined to purchase-order changes |

The master-data check (D1) counts a critical supplier as clean when it has a tax ID that no other vendor uses and a name that no other vendor uses.

Which ERP tables or fields feed these files depends on the company's system. A project would agree them with the ERP owner. The names in the sample files are plain on purpose.
