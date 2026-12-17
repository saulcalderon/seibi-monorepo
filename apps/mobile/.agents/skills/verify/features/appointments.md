# Agendar una cita

A sheet plans a visit to the shop: the car, what will be done, the day and,
if it is known, the shop. The visit shows in Avisos. On its day, or after it,
Avisos asks whether the person went: «Sí, registrarlo» opens the Service form
filled in, and «No fui» offers another day.

## Sub-features

- `form` `id: appointment-sheet`; `appointment-task-<code>`, `appointment-day-<n>`, `appointment-day-other`, `appointment-shop`, `appointment-save`.
- `listed` `id: avisos-visits` with `id: avisos-visit-<id>`, which opens it to change it; `id: appointment-cancel`.
- `went` `id: avisos-went`, with `avisos-went-yes` and `avisos-went-no`.

## How to get to it (user POV)

- [+] → «Agendar una cita»; a Reminder's «Agendar»; `seibi-dev://schedule-appointment?vehicleId=<id>&tasks=<codes>`.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios appointments`. It opens the sheet for the front brake pads, picks `appointment-day-1` (`citas-01-form`), saves, and finds it in Avisos (`citas-02-avisos`).
- **Saved data.** `select scheduled_on, shop, task_codes, canceled_at from appointments where vehicle_id = '<id>' order by created_at desc limit 1`.

## Gotchas

- The run leaves its visit open: `reset` cancels it.
- «¿Fuiste?» needs a visit on or before today, so no flow reaches it: the unit tests cover its rule.
