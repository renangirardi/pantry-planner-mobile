/* global jest */
// "Held" in the brief of fix-overlapping-saves: a storage call the test delays until it ends it.
import AsyncStorage from '@react-native-async-storage/async-storage';

const getItem = jest.mocked(AsyncStorage.getItem);
const setItem = jest.mocked(AsyncStorage.setItem);
const multiSet = jest.mocked(AsyncStorage.multiSet);
const realGet = getItem.getMockImplementation()!;
const realSet = setItem.getMockImplementation()!;
const realMultiSet = multiSet.getMockImplementation()!;

export interface Held {
  /** Resolves when the call has been made, and is waiting. */
  reached: Promise<void>;
  /** Lets the call reach the storage. */
  finish: () => void;
  /** Rejects the call, which then never reaches the storage. */
  fail: () => void;
}

// Ends every hold, so that a test that failed half way does not block the ones after it.
const unfinished: (() => void)[] = [];

function gate() {
  let arrived!: () => void;
  let finish!: () => void;
  let fail!: () => void;
  const reached = new Promise<void>((resolve) => (arrived = resolve));
  const opened = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = () => reject(new Error('held call refused'));
  });
  opened.catch(() => {});
  unfinished.push(finish);
  let taken = false;
  /** `true` for the first call only: later ones are not held. */
  const take = () => (taken ? false : ((taken = true), arrived(), true));
  return { held: { reached, finish, fail }, opened, take };
}

/** Holds the next read of `key`, which answers with what is stored when it ends. */
export function holdRead(key: string): Held {
  const { held, opened, take } = gate();
  const earlier = getItem.getMockImplementation()!;
  getItem.mockImplementation((readKey, callback) =>
    readKey === key && take()
      ? opened.then(() => realGet(readKey, callback))
      : earlier(readKey, callback)
  );
  return held;
}

/** Holds the next `setItem` of `key`: the write of one record service. */
export function holdWrite(key: string): Held {
  const { held, opened, take } = gate();
  const earlier = setItem.getMockImplementation()!;
  setItem.mockImplementation((writtenKey, value, callback) =>
    writtenKey === key && take()
      ? opened.then(() => realSet(writtenKey, value, callback))
      : earlier(writtenKey, value, callback)
  );
  return held;
}

/** Holds the next `multiSet`: the write of an import or of the seed, when called first. */
export function holdMultiSet(): Held {
  const { held, opened, take } = gate();
  multiSet.mockImplementation((pairs, callback) =>
    take() ? opened.then(() => realMultiSet(pairs, callback)) : realMultiSet(pairs, callback)
  );
  return held;
}

/** For `afterEach`: ends what is still held, and holds nothing more. */
export function releaseStorage() {
  unfinished.splice(0).forEach((finish) => finish());
  getItem.mockImplementation(realGet);
  setItem.mockImplementation(realSet);
  multiSet.mockImplementation(realMultiSet);
}

/** How many reads and writes have been asked of the storage. `setItem` writes by `multiSet`. */
export const storageCalls = () => getItem.mock.calls.length + multiSet.mock.calls.length;

/** Lets everything that does not wait for a held call run. */
export async function settle() {
  for (let turn = 0; turn < 5; turn++) await new Promise<void>((resolve) => setImmediate(resolve));
}

/** Tells whether `promise` has ended, without waiting for it. */
export function watch(promise: Promise<unknown>) {
  const state = { done: false };
  promise.then(
    () => (state.done = true),
    () => (state.done = true)
  );
  return state;
}
