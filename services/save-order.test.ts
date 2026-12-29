// Criteria 1 and 4 of fix-overlapping-saves, and the edge cases of a save that ends its turn.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { MissingRecordError } from 'services/storage';
import {
  holdRead,
  holdWrite,
  releaseStorage,
  settle,
  storageCalls,
  watch,
} from 'testing/held-storage';
import { RECORD_COLLECTIONS, rowOf, storeRecords, storedRecords } from 'testing/record-collections';

const SAVE_ERROR = 'Error saving data to device storage.';
/** An update reads, then writes: a turn covers both. */
const STEPS = [
  { step: 'read', hold: holdRead },
  { step: 'write', hold: holdWrite },
];

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

describe.each(RECORD_COLLECTIONS)('$kind', (collection) => {
  const { key, create, update, remove } = collection;
  const other = RECORD_COLLECTIONS.find((candidate) => candidate.key !== key)!;

  beforeEach(() => storeRecords(key, rowOf('a'), rowOf('b')));

  it.each(STEPS)(
    'criterion 1: a create and a delete wait for an update held at its $step',
    async ({ hold }) => {
      const held = hold(key);
      const updated = update('a', 'Updated');
      await held.reached;
      const before = storageCalls();

      const later = [create('c'), remove('b')];
      await settle();

      expect(storageCalls()).toBe(before);
      held.finish();
      await Promise.all([updated, ...later]);
      expect(await storedRecords(key)).toEqual([rowOf('a', 'Updated'), rowOf('c')]);
    }
  );

  it('criterion 1: two updates of one record leave the values of the one called last', async () => {
    const held = holdWrite(key);
    const first = update('a', 'First');
    await held.reached;
    const second = update('a', 'Second');
    await settle();

    held.finish();
    await Promise.all([first, second]);

    expect(await storedRecords(key)).toEqual([rowOf('a', 'Second'), rowOf('b')]);
  });

  it('criterion 1: a save of another collection waits too, and is then stored', async () => {
    const held = holdWrite(key);
    const updated = update('a', 'Updated');
    await held.reached;
    const before = storageCalls();
    const elsewhere = other.create('z');
    const state = watch(elsewhere);
    await settle();

    expect(storageCalls()).toBe(before);
    expect(state.done).toBe(false);
    held.finish();
    await Promise.all([updated, elsewhere]);
    expect(await storedRecords(other.key)).toEqual([rowOf('z')]);
    expect(await storedRecords(key)).toEqual([rowOf('a', 'Updated'), rowOf('b')]);
  });

  it.each([
    { how: 'a failed write', hold: holdWrite, error: SAVE_ERROR },
    { how: 'an unreadable read', hold: holdRead, error: 'held call refused' },
  ])(
    'criterion 4: an update refused by $how does not stop the next one',
    async ({ hold, error }) => {
      const held = hold(key);
      const refused = expect(update('a', 'Refused')).rejects.toThrow(error);
      await held.reached;
      const next = update('b', 'Kept');

      held.fail();

      await refused;
      await expect(next).resolves.toBeUndefined();
      expect(await storedRecords(key)).toEqual([rowOf('a'), rowOf('b', 'Kept')]);
    }
  );

  it.each([
    ['create', () => create('c')],
    ['update', () => update('a', 'Updated')],
    ['delete', () => remove('a')],
  ])('%s: a save that throws before writing ends its turn', async (_action, save) => {
    await AsyncStorage.setItem(key, 'not a list');
    const refused = expect(save()).rejects.toThrow('Stored data is not a JSON array');
    const next = other.create('z');

    await refused;
    await next;

    expect(await storedRecords(other.key)).toEqual([rowOf('z')]);
    expect(await AsyncStorage.getItem(key)).toBe('not a list');
  });

  it('an update that finds no record writes nothing and ends its turn', async () => {
    jest.mocked(AsyncStorage.setItem).mockClear();

    const missing = expect(update('gone', 'Updated')).rejects.toThrow(MissingRecordError);
    const next = create('c');
    await Promise.all([missing, next]);

    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(await storedRecords(key)).toEqual([rowOf('a'), rowOf('b'), rowOf('c')]);
  });
});

const lists = RECORD_COLLECTIONS[0];

describe('a list deleted while its check-off waits', () => {
  beforeEach(() => storeRecords(lists.key, rowOf('a'), rowOf('b')));

  it.each([
    { order: 'check-off then delete', saves: ['check', 'delete'], refused: false },
    { order: 'delete then check-off', saves: ['delete', 'check'], refused: true },
  ])('does not come back: $order, behind a held save', async ({ saves, refused }) => {
    const held = holdWrite(lists.key);
    const earlier = lists.update('b', 'Earlier');
    await held.reached;
    const waiting = saves.map((save) => {
      if (save === 'delete') return lists.remove('a');
      const checkOff = lists.update('a', 'Checked');
      return refused ? expect(checkOff).rejects.toThrow(MissingRecordError) : checkOff;
    });

    held.finish();
    await Promise.all([earlier, ...waiting]);

    expect(await storedRecords(lists.key)).toEqual([rowOf('b', 'Earlier')]);
  });
});
