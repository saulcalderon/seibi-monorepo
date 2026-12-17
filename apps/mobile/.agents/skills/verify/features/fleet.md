# Mi flota y el formulario del carro

Every car with its image, its odometer and how it is. The one in use comes
first. Adding one asks for make, model, year and paint, and shows it taking
shape; the rest (trim, engine, plate) is optional. A withdrawn car keeps its
history and can be restored for 30 days.

## Sub-features

- `list` `id: fleet-screen`, cards `id: fleet-vehicle-<n>`; `id: fleet-search` with many cars; `id: fleet-empty` without any.
- `add` `id: fleet-add` (or [+] → `id: action-add-vehicle`) → `id: vehicle-form`.
- `form` `vehicle-form-brand` → `pick-brand`, `vehicle-form-model` → `pick-model`, options `id: pick-option-<name>`; `vehicle-form-year`, `vehicle-form-paint-<paint>`, `vehicle-form-odometer`, `vehicle-form-details`, `vehicle-form-save`.
- `withdraw` in the form while editing: `id: vehicle-form-withdraw`, which asks. The car's page leaves by itself.
- `restore` `id: fleet-withdrawn-toggle` → `id: fleet-restore-<n>`.

## How to get to it (user POV)

- Tap «Mi flota»; [+] → «Agregar un carro»; a car's page → «Editar».

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios fleet`. One car (`flota-01-one`); a blue Kia Rio (`flota-02-form`); two cars (`flota-03-two`); it is the one in use on Inicio (`flota-04-home`), switched back (`flota-05-switched`); withdrawn from its form, it waits under «retirados» (`flota-06-withdrawn`).
- **Saved data.** `select brand, model, year, color, deleted_at from vehicles order by created_at desc limit 1`.

## Gotchas

- Each run adds a withdrawn Kia Rio: Vehicles are never deleted. They leave «retirados» after 30 days.
- A new car asks OpenAI for its image on seibi-dev, once per make, model, year and paint; later runs reuse it.
