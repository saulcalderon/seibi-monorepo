# Registrar un servicio

A sheet records what was done to the car: the tasks as chips (or a repair in
the person's words), the day, the odometer, the total or a cost per line, the
shop, the invoice and notes. Saving writes the Mileage reading and then the
Service, refills the Reminders of those tasks and shows «Servicio registrado».
A Service opens on its own sheet, from Inicio or the car's history, where it
can be edited or removed. Removing one keeps its Mileage reading.

## Sub-features

- `form` `id: service-form`; chips `id: service-task-<code>`, all of them in `id: service-all-tasks`; a repair `id: service-repair`; more lines `id: service-add-item`.
- `fields` `id: service-date`, `service-mileage`, `service-total-cost`, `service-per-item-cost`, `service-shop`, `service-notes`, `service-invoice` ([`invoice.md`](./invoice.md)).
- `mileage-hint` for an earlier day, `id: service-mileage-hint` proposes the odometer of that day.
- `guard` nothing done: `id: service-items-error`. Closing with typed data asks before discarding.
- `detail` `id: service-detail` with `service-detail-total`, `service-detail-edit`, `service-detail-withdraw`, `service-detail-invoice`.

## How to get to it (user POV)

- [+] → «Registrar un servicio»; a Reminder's «Ya lo hice»; the car's page.
- Inicio's last Service, or a Service in the car's «Historial», opens its sheet.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios service`. [+] (`service-01-actions`) → the form; saving with nothing chosen shows `service-items-error`; «Cambio de aceite», 42 and «Taller Verify» (`service-02-form`, `service-02b-filled`); saved, Inicio shows it as the last Service (`service-03-last`) and opens it (`service-04-detail`); Mi flota → the car lists it (`service-05-history`); «Quitar» removes it (`service-06-removed`).
- **Saved data.** `select id, performed_on, total_cost, shop, deleted_at from services where vehicle_id = '<id>' order by created_at desc limit 1`: the run's row, with `deleted_at` set at the end.

## Gotchas

- The flow expects an empty history at its end (`id: history-empty`): run `reset` first when a Service is left over.
- The number pad covers the lower half of the form. Put it away with a drag high on the form (30 % → 15 %): a drag over the pad types digits.
