// One order for every save of the user's records: each one reads a whole collection and writes it
// back, so two that overlap would erase each other. The order exists only while the app runs.

// Settles when every save called so far has ended. Never rejects.
let earlierSaves: Promise<unknown> = Promise.resolve();

/**
 * Runs `save` when the saves called before it have ended, refused or not. `save` must not call
 * `saveInTurn` or `readAfterSaves`: it would wait for itself, and so would everything after it.
 */
export function saveInTurn<T>(save: () => Promise<T>): Promise<T> {
  const turn = earlierSaves.then(save);
  earlierSaves = turn.catch(() => {});
  return turn;
}

/** Runs `read` when the saves called before it have ended. No save waits for it. */
export function readAfterSaves<T>(read: () => Promise<T>): Promise<T> {
  return earlierSaves.then(read);
}
