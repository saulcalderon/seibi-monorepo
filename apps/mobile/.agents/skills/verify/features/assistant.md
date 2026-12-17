# Asistente

The fourth tab is a conversation. It opens with what it knows about the car
and a few questions about it, the most useful first. A question about a price
is answered with the range for the person's city, what it includes, what moves
it and the sources; any other question, with text and its sources. «Lo que ya
preguntaste» keeps earlier ones.

## Sub-features

- `open` `id: assistant-screen`, the car `id: assistant-car`, questions `id: assistant-offer-<id>`.
- `ask` `id: assistant-input`, `id: assistant-send`; `id: assistant-waiting` while it answers; `id: assistant-failed` with `id: assistant-retry`.
- `price` `id: estimate-range`, `estimate-part`, `id: answer-sources`; without a city, `id: estimates-location` asks for it.
- `past` `id: assistant-past`; `id: assistant-new` starts again.
- `limit` `id: assistant-meter` counts the day's questions; `id: assistant-ai-use` says how the AI is used.

## How to get to it (user POV)

- Tap «Asistente»; a Reminder's «¿Cuánto cuesta?».

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).
- The profile has a city (the baseline's does).

- **The journey.** `verify.sh drive ios assistant`. The tab (`asistente-01`), «Cuanto cuesta el cambio de aceite» (`asistente-02-typed`), then the range (`asistente-03-answer`).
- **Saved data.** `select r.created_at, e.task_code, e.city from estimate_requests r join estimates e on e.id = r.estimate_id order by r.created_at desc limit 1`.
- **A question with no price** isn't driven: it spends a call of the day's limit. Ask one by hand when the chat changes.

## Gotchas

- One run spends one of the day's AI calls unless the same Estimate is cached.
- The flow types without accents or «¿»: Maestro drops them on iOS.
