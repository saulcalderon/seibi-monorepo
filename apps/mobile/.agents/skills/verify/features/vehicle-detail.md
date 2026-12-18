# La página del carro

A car opens on its own page, inside the tab it came from: its image, name and
year, and three parts. «Historial» is what was done and what it cost. «Plan»
is every task with when it is due and where the interval comes from. «Ficha»
is the car's data, how much it is driven and its readings, which can be
corrected.

## Sub-features

- `header` `id: vehicle-screen`, `vehicle-name`, `vehicle-subtitle`, `vehicle-stage`; `id: vehicle-edit` opens the form ([`fleet.md`](./fleet.md)).
- `tabs` `id: detail-tabs-historial`, `detail-tabs-plan`, `detail-tabs-ficha`.
- `history` Services `id: service-<n>`, the year `id: history-year`, `id: history-empty`.
- `plan` `id: plan-<task>`, the search `id: plan-search`, the sources `id: plan-source-<n>`; `id: plan-pending` while it is being prepared.
- `usage` `id: ficha-usage` → `id: usage-sheet`: km a week on the pad, `usage-save`, or `usage-auto` to go back to Seibi's estimate.
- `readings` `id: reading-<n>` → `id: correct-sheet`; `id: readings-all`.
- `missing` a car that isn't there: `id: vehicle-missing`.

## How to get to it (user POV)

- Tap a car in «Mi flota», or open `seibi-dev://vehicle/<id>`.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios vehicle-detail`. Historial (`carro-01-historial`), Plan to the oil (`carro-02-plan`), Ficha (`carro-03-ficha`), 300 km a week (`carro-04-usage`), a reading's sheet (`carro-05-correct`), and a link to a car that isn't there (`carro-06-missing`).
- **Saved data.** `select weekly_distance, weekly_distance_fixed from vehicles where id = '<id>'`.

## Gotchas

- The floating tab bar covers the bottom of the page, and Maestro counts what is under it as visible: scroll with `centerElement: true` before a tap.
