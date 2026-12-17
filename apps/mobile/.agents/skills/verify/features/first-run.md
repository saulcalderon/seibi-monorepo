# La primera vez

A person who hasn't finished the first run gets eleven short steps instead of
Inicio: the name, what brings them, the car, its paint, its odometer, how much
it is driven, what was done lately, how much they know about cars, their city,
what is due first, and the notices. The car takes shape as they answer. «Lo
agrego después» skips the car's steps. Each step is saved at the end, and a
step back keeps the answers.

## Sub-features

- `steps` titles `id: first-run-<step>-title`, buttons `id: first-run-<step>-continue`, with the steps `name`, `goals`, `car`, `paint`, `mileage`, `weekly`, `recent`, `level`, `city`, `ready` and `notifications`.
- `skip-car` `id: first-run-car-later` goes on to the level.
- `unknown` `id: first-run-mileage-later`, `first-run-weekly-unknown`.
- `due` the last step but one names what is due first: `id: first-run-first-due`.
- `notices` `id: first-run-notifications-on` asks the phone; `first-run-notifications-later` doesn't.

## How to get to it (user POV)

- Sign in with an account that hasn't done it. It can't be opened again later.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios first-run`. It signs in off camera, runs `scripts/reset-first-run.js` with `WITHDRAW=yes` (the account's cars withdrawn, its first run cleared) and cold-starts. Then each step, with a white Toyota Yaris, 48,000 km and «Cambio de aceite», one screenshot per step (`primera-01-name` … `primera-12-home`).
- **Back to the baseline.** `verify.sh reset ios` afterwards.
- **Saved data.** `select onboarded_at, goals, knowledge_level, city from profiles` and the new row in `vehicles`.

## Gotchas

- `sign-in.yaml` runs `first-run-finish.yaml` when an account's first run isn't done, so a flow never stops here. With a car in the garage the steps start from it.
