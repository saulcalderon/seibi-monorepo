# Inicio

Signed in, Inicio is the first tab. One sentence says how the active car is
and what to do first («Al Yaris le toca el cambio de aceite.»), with a line
under it for the rest. Below, the car's image on its platform: a drag turns
the platform through what is due next, and the tag under the car names the
Reminder in front and opens it. Then the odometer with «Actualizar»,
«Próximos» (what is due next, by date), the last Service and the year's
spending. With two or more cars, the car's name in the header opens the sheet
that switches between them. With no car it offers «Agregar mi carro».

## Sub-features

- `sentence` the sentence `id: home-sentence-title` and its line `id: home-sentence`.
- `stage` the car on its platform `id: home-stage`; a swipe turns it, `id: home-front` opens the Reminder in front.
- `switch` with two or more cars, `id: home-switch` opens `id: switch-sheet` with `id: switch-vehicle-<n>`; the choice survives a cold start.
- `odometer` `id: home-odometer`, spoken with the number and its unit; `id: home-update-mileage` opens the Mileage sheet ([`mileage.md`](./mileage.md)); `id: home-mileage-hint` when a reading is due; `id: home-add-mileage` when there is none.
- `next` «Próximos» `id: home-next`; a row opens its Reminder.
- `last` the last Service `id: home-last-service` opens that Service ([`service.md`](./service.md)); `id: home-history-empty` without one; the year's spending `id: home-year`.
- `empty` no cars: `id: home-empty` and `id: home-add-vehicle`.

## How to get to it (user POV)

- Open the app signed in, or tap the tab «Inicio».

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `.agents/skills/verify/scripts/verify.sh drive ios home`. It signs in off camera, waits for `home-sentence-title` (`home-01`), swipes `home-stage` to the left (`home-02-turned`), taps `home-front` → `reminder-detail` (`home-03-reminder`), goes back, scrolls to `home-next` (`home-04-next`), then `home-update-mileage` → `mileage-sheet` and `mileage-close`.
- **The last Service** is driven by the `service` flow and **the switch** by the `fleet` flow, which have the data for it.
- **Proof.** The run folder holds `startRecording/home.mp4` and the screenshots. Nothing is saved, so there is no `SELECT`.

## Gotchas

- `home-odometer`'s label also holds other numbers: read the one before «km» or «mi» (`mileage.yaml`).
- A car whose image isn't ready shows a stand-in of its body type; the image replaces it when the render ends.
