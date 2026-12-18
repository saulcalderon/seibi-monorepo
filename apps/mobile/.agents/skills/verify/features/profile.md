# Perfil

The avatar at the top right of a tab opens Perfil: who is signed in; the
name, the Knowledge level and the city; how early notices come and what they
are about; Seibi One, which is «muy pronto»; «Tema»; the legal pages; and the
account.

## Sub-features

- `who` `id: profile-screen`, the email `id: signed-in-as`.
- `rows` `id: profile-name-row`, `profile-level-row`, `profile-location-row`, each with its sheet and `…-save`. A level saves with its tap.
- `notices` `id: profile-notifications`, `profile-appointments`, and how early: `id: profile-notice-row` → `id: profile-notice-<distance>`. Notices off in the phone's settings: `id: profile-notifications-blocked`.
- `one` `id: profile-one-row` → `id: one-screen`. Nothing can be bought.
- `theme` `id: theme` ([`theme.md`](./theme.md)).
- `legal` `id: profile-terms`, `profile-privacy`, `profile-contact`.
- `account` `id: sign-out`, `id: delete-account` ([`auth.md`](./auth.md)).

## How to get to it (user POV)

- Tap the avatar at the top right of any tab.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **The journey.** `verify.sh drive ios profile`. Perfil (`perfil-01`), the name saved again as «E2E», the level (`perfil-02-level`), Seibi One (`perfil-03-one`), «Tema» (`perfil-04-theme`) and the account (`perfil-05-account`).
- **Saved data.** `select display_name, knowledge_level from profiles`.

## Gotchas

- The notices switch asks iOS for permission once per install. The push itself needs a phone.
