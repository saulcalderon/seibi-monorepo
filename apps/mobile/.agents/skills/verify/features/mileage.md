# Actualizar kilometraje

A sheet with a number pad writes today's odometer. The last reading and its
date stay in view, and a new reading must be above it. Saving shows
«Kilometraje actualizado» and moves everything worked out from the
kilometraje: Inicio's sentence, the Reminders and the car's page.

## Sub-features

- `open` from the [+] (`id: action-update-mileage`) or Inicio (`id: home-update-mileage`): `id: mileage-sheet`.
- `keypad` the app's own pad: `id: keypad-0` … `keypad-9`, `id: keypad-delete`.
- `refuse` a reading not above the last: `id: mileage-error`, nothing saved.
- `save` `id: mileage-save` → the toast, and `id: home-odometer` reads the new number.

## How to get to it (user POV)

- [+] → «Actualizar kilometraje»; or Inicio → «Actualizar».

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios mileage`. It reads the number from `home-odometer`, types the same one → `mileage-error` (`mileage-01-refused`), deletes it, types 100 more (`mileage-02-typed`), saves → «Kilometraje actualizado» and the new number on Inicio (`mileage-03-saved`).
- **Saved data.** `select reading, recorded_on from mileage_readings where vehicle_id = '<id>' order by created_at desc limit 1`.

## Gotchas

- Every run raises the odometer by 100: readings are corrected, never deleted. No flow may assume a number.
