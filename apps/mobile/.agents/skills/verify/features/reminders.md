# Avisos

The second tab that matters: what needs the person, in order of urgency. What
is due now or overdue comes first, each with its one action; then the visits
planned; then what is coming, in kilometres or dates. What Seibi can't date
yet is asked for («Completa su ficha»), and one tap answers it («Este mes»,
«Hace un año», «No sé»). A Reminder opens on its own page: the dial with how
much is left, why it is due, its sources, «Ya lo hice», «Agendar» and
«Posponer». The person's own Reminders (insurance, taxes) live here too, once
or every year.

## Sub-features

- `list` `id: avisos-screen`; urgent `id: avisos-urgent-<task>`, coming `id: avisos-coming`, later `id: avisos-later`; with more than one car, `id: avisos-filter-all` and `avisos-filter-<id>`.
- `clear` nothing due: `id: avisos-clear`.
- `record` «Completa su ficha» `id: avisos-record` → `id: record-sheet`; `id: last-done-<task>-<answer>`; `id: record-done`.
- `detail` `id: reminder-detail` with `reminder-gauge-value`, `reminder-why`, `reminder-done`, `reminder-schedule`, `reminder-estimate`.
- `snooze` `id: reminder-snooze` → `id: snooze-sheet` → `id: snooze-week`; the page then offers `id: reminder-wake`.
- `own` [+] → `id: action-new-reminder` → `id: new-reminder-sheet`; ideas `id: new-reminder-idea-<idea>`, `new-reminder-yearly`, `new-reminder-save`; on its page `reminder-complete`, `reminder-edit`, `reminder-delete`.
- `push` while notices are off, `id: avisos-push` offers them.

## How to get to it (user POV)

- Tap «Avisos». Inicio's tag and «Próximos», and the car's «Plan», open a Reminder's page.
- [+] → «Nuevo aviso».
- `seibi-dev://reminder?vehicleId=<id>&task=<code>`, `seibi-dev://complete-record`.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios reminders`. The list (`avisos-01`); the record sheet (`avisos-02-record`), «Filtro de aire» answered «Hace un año» (`avisos-03-answered`); its page (`avisos-04-reminder`), put off a week (`avisos-05-snooze`, `avisos-06-snoozed`) and brought back; «Nuevo aviso» for the insurance (`avisos-07-new`), listed in Avisos (`avisos-08-listed`).
- **Saved data.** `select task_code, remembered_on, snoozed_until, snooze_count from reminder_states where vehicle_id = '<id>'` and `select title, due_on, repeats_yearly from reminders where vehicle_id = '<id>' and deleted_at is null`.

## Gotchas

- The run leaves an answer and a «Seguro» Reminder behind: `reset` removes both.
- A toast covers the back button for about 3 s: wait for it to go before going back.
