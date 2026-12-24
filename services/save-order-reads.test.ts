// Criterion 3 of fix-overlapping-saves: reads wait for earlier saves, and only for them.
import {
  holdRead,
  holdWrite,
  releaseStorage,
  settle,
  storageCalls,
  watch,
} from 'testing/held-storage';
import { RECORD_COLLECTIONS, rowOf, storeRecords, storedRecords } from 'testing/record-collections';

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

describe.each(RECORD_COLLECTIONS)('criterion 3: $kind', (collection) => {
  const { key, read, byId, search, create, update } = collection;
  const other = RECORD_COLLECTIONS.find((candidate) => candidate.key !== key)!;
  const before = [rowOf('a'), rowOf('b')];

  beforeEach(() => storeRecords(key, ...before));

  const READS = [
    {
      name: 'the whole collection',
      call: () => read(),
      updated: [rowOf('b'), rowOf('a', 'Updated')],
    },
    { name: 'one record by id', call: () => byId('a'), updated: rowOf('a', 'Updated') },
    { name: 'a search', call: () => search('Updated'), updated: [rowOf('a', 'Updated')] },
  ];

  it.each(READS)(
    'a read of $name waits for a held update, then includes it',
    async ({ call, updated }) => {
      const held = holdWrite(key);
      const saved = update('a', 'Updated');
      await held.reached;
      const reading = call();
      const state = watch(reading);
      await settle();
      expect(state.done).toBe(false);

      held.finish();

      await saved;
      await expect(reading).resolves.toEqual(updated);
    }
  );

  it('a read waiting for a refused update returns the record as it was', async () => {
    const held = holdWrite(key);
    const refused = expect(update('a', 'Refused')).rejects.toThrow();
    await held.reached;
    const reading = byId('a');

    held.fail();

    await refused;
    await expect(reading).resolves.toEqual(rowOf('a'));
  });

  it('a read of another collection waits for the held update', async () => {
    const held = holdWrite(key);
    const saved = update('a', 'Updated');
    await held.reached;
    const calls = storageCalls();
    const reading = other.read();
    await settle();

    expect(storageCalls()).toBe(calls);
    held.finish();
    await saved;
    await expect(reading).resolves.toEqual([]);
  });

  it('a read does not wait for a save called after it', async () => {
    const first = holdWrite(key);
    const updated = update('a', 'Updated');
    await first.reached;
    const reading = read();
    const second = holdWrite(key);
    const created = create('c');

    first.finish();
    await second.reached;

    await expect(reading).resolves.toHaveLength(2);
    second.finish();
    await Promise.all([updated, created]);
    expect(await storedRecords(key)).toHaveLength(3);
  });

  it.each([
    { order: 'the older first', ends: [0, 1] },
    { order: 'the newer first', ends: [1, 0] },
  ])('a save does not wait for two held reads, which end $order', async ({ ends }) => {
    const reads = [];
    for (let nth = 0; nth < 2; nth++) {
      // Each is reached before the next is set, so that each hold belongs to its own read.
      const held = holdRead(key);
      reads.push({ held, result: read() });
      await held.reached;
    }

    await create('c');

    expect(await storedRecords(key)).toHaveLength(3);
    for (const index of ends) {
      reads[index].held.finish();
      await expect(reads[index].result).resolves.toHaveLength(3);
    }
  });
});
