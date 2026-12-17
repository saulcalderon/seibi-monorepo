// How the car's questions hear back from their lists. They push
// `/vehicle/pick?kind=…` and leave a callback here; the list hands the chosen
// value to it and goes back. Routes can't return values, and a context would
// tie them to one layout: the first run asks the same things.

export type PickKind = 'brand' | 'model';

const waiting = new Map<PickKind, (value: string) => void>();

/** Called by the form as it opens a picker. The latest form to ask is the one that hears back. */
export function awaitPick(kind: PickKind, onPick: (value: string) => void) {
  waiting.set(kind, onPick);
}

/** Called by the picker with the person's choice. */
export function deliverPick(kind: PickKind, value: string) {
  waiting.get(kind)?.(value);
  waiting.delete(kind);
}

/** Called by the form when it goes away, so a late choice reaches nobody. */
export function forgetPick(kind: PickKind, onPick: (value: string) => void) {
  if (waiting.get(kind) === onPick) waiting.delete(kind);
}
