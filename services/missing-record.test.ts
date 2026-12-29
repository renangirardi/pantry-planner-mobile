// Criterion 1 of fix-false-save-success and the edge cases of its Brief, in the record services.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { MissingRecordError } from 'services/storage';
import { RECORD_COLLECTIONS, rowOf, storeRecords, storedRecords } from 'testing/record-collections';
import { UNREADABLE, raw, repairReads } from 'testing/unreadable';

const setItem = jest.mocked(AsyncStorage.setItem);

/** What `promise` was rejected with. */
const refusalOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('The update was not refused');
    },
    (error: unknown) => error
  );

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

describe.each(RECORD_COLLECTIONS)('$kind', ({ key, create, update }) => {
  it('criterion 1: refuses an unknown id, writes nothing and runs the next save', async () => {
    await storeRecords(key, rowOf('a'), rowOf('b'));
    const before = await raw(key);
    setItem.mockClear();

    const refusal = refusalOf(update('gone', 'Updated'));

    expect(await refusal).toBeInstanceOf(MissingRecordError);
    expect(setItem).not.toHaveBeenCalled();
    expect(await raw(key)).toBe(before);
    await create('c');
    expect(await storedRecords(key)).toEqual([rowOf('a'), rowOf('b'), rowOf('c')]);
  });

  it.each([
    { stored: 'an empty collection', text: '[]' },
    { stored: 'a key never written', text: null },
  ])('criterion 1: refuses an update in $stored and leaves it so', async ({ text }) => {
    if (text !== null) await AsyncStorage.setItem(key, text);
    setItem.mockClear();

    const refusal = await refusalOf(update('gone', 'Updated'));

    expect(refusal).toBeInstanceOf(MissingRecordError);
    expect(setItem).not.toHaveBeenCalled();
    expect(await raw(key)).toBe(text);
  });

  it('criterion 1: a failed write is not reported as a missing record', async () => {
    await storeRecords(key, rowOf('a'));
    setItem.mockRejectedValueOnce(new Error('disk full'));

    const refusal = await refusalOf(update('a', 'Updated'));

    expect(refusal).toBeInstanceOf(Error);
    expect(refusal).not.toBeInstanceOf(MissingRecordError);
    expect(await storedRecords(key)).toEqual([rowOf('a')]);
  });

  it.each(UNREADABLE)(
    'does not report a record as missing when the collection has $how',
    async ({ damage }) => {
      await storeRecords(key, rowOf('a'));
      await damage(key);

      const refusal = await refusalOf(update('a', 'Updated'));

      expect(refusal).toBeInstanceOf(Error);
      expect(refusal).not.toBeInstanceOf(MissingRecordError);
    }
  );

  it('accepts an update that changes nothing', async () => {
    await storeRecords(key, rowOf('a'));

    await expect(update('a', 'Name a')).resolves.toBeUndefined();

    expect(await storedRecords(key)).toEqual([rowOf('a')]);
  });

  it('keeps the name out of the error, which is logged', async () => {
    const refusal = (await refusalOf(update('gone', 'Secret name'))) as Error;

    expect(`${refusal.message} ${refusal.stack} ${JSON.stringify(refusal)}`).not.toContain(
      'Secret name'
    );
  });
});
