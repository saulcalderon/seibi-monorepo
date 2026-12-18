# The Intro

On a phone's first launch, signed out, three still slides come before Login:
the car's record, knowing what is due, and what it costs. «Siguiente» or a
swipe moves between them; «Saltar» or «Empezar» opens Login, and the Intro
never shows on that phone again.

## Sub-features

- `gate` `id: intro-title` instead of `id: sign-in-title` on a first launch.
- `slides` `id: intro-pages`, the title `id: intro-title`, the dots `id: intro-dots`.
- `next` «Siguiente» / «Empezar» `id: intro-next`; `skip` «Saltar» `id: intro-skip`, gone on the last slide.
- `once` a cold start afterwards opens Login.

## How to get to it (user POV)

- Install the app (or clear its data) and open it. Nothing in the app leads back to it.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`.

- **First launch.** `verify.sh drive ios intro`. It clears the app's data and cold-starts: «Tu carro, …» (`intro-1-record`); «Siguiente» → «Sabes qué …» (`intro-2-due`); a swipe → «Cuánto cuesta …» with «Empezar» and no «Saltar» (`intro-3-price`); a swipe back; «Saltar» → Login (`intro-skipped-login`); a cold start stays on Login (`intro-relaunch-login`).
- **Saved data.** None on seibi-dev: the mark lives on the phone.

## Gotchas

- `clearState` signs out and puts «Tema» back to «Claro».
- Every flow that cold-starts the app runs `skip-intro.yaml` first.
- The pictures are hidden from VoiceOver and TalkBack, so check them on the screenshots.
