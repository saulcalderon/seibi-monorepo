# The tabs, the [+] and links

Four tabs float over the content: «Inicio», «Mi flota», «Avisos» and
«Asistente», with the [+] beside them. Each tab keeps its place when the
person leaves it; tapping the open tab goes back to its first screen. The [+]
opens the actions: record a Service, update the kilometraje, plan a visit, a
new Reminder, add a car. The avatar opens Perfil. A link to a car opens it.

## Sub-features

- `tabs` `id: tab-home`, `tab-fleet`, `tab-reminders`, `tab-estimates`.
- `actions` `id: open-actions` → `id: actions-sheet`: `action-record-service`, `action-update-mileage`, `action-schedule-appointment`, `action-new-reminder`, `action-add-vehicle`; `id: actions-close`.
- `profile` `id: open-profile` ([`profile.md`](./profile.md)).
- `link` `seibi-dev://vehicle/<id>` → `id: vehicle-screen`.

## How to get to it (user POV)

- Sign in: the tabs are on every main screen.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios app-shell`. A car opened in Mi flota (`shell-01-car`) is still open after a visit to Avisos, and tapping the tab again returns to the list; the [+] opens and closes (`shell-02-actions`); the link opens the car (`shell-03-link`).

## Gotchas

- Maestro counts what is under the floating bar as visible: centre an element before tapping it.
- A pushed page's back button has no id on iOS: `go-back.yaml` taps where it is drawn, and presses Back on Android.
