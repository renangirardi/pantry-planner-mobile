import AsyncStorage from '@react-native-async-storage/async-storage';

import * as categories from 'services/category-service';
import * as items from 'services/item-service';
import * as markets from 'services/market-service';
import * as lists from 'services/shopping-list-service';
import { STORAGE_KEYS } from 'services/storage';
import { UNREADABLE, raw, rejectReads, repairReads } from 'testing/unreadable';

type Row = { id: string; name: string };

const rowOf = (id: string): Row => ({ id, name: `Name ${id}` });
const listOf = (id: string) => ({ ...rowOf(id), createdAt: '2026-01-02' });
const itemOf = (id: string) => ({ ...rowOf(id), categoryId: 'c1' });

const COLLECTIONS = [
  {
    kind: 'lists',
    key: STORAGE_KEYS.SHOPPINGLISTS,
    read: lists.getShoppingLists,
    others: [() => lists.getShoppingListById('a'), () => lists.searchShoppingLists('a')],
    create: (id: string) => lists.createShoppingList(listOf(id)),
    update: () => lists.updateShoppingList(listOf('a')),
    remove: () => lists.deleteShoppingList('a'),
  },
  {
    kind: 'markets',
    key: STORAGE_KEYS.MARKETS,
    read: markets.getMarkets,
    others: [() => markets.getMarketById('a'), () => markets.searchMarkets('a')],
    create: (id: string) => markets.createMarket({ ...rowOf(id), aisles: [] }),
    update: () => markets.updateMarket('a', { name: 'Changed' }),
    remove: () => markets.deleteMarket('a'),
  },
  {
    kind: 'items',
    key: STORAGE_KEYS.ITEMS,
    read: items.getItems,
    others: [() => items.getItemById('a'), () => items.searchItems('a')],
    create: (id: string) => items.createItem(itemOf(id)),
    update: () => items.updateItem(itemOf('a')),
    remove: () => items.deleteItem('a'),
  },
  {
    kind: 'categories',
    key: STORAGE_KEYS.CATEGORIES,
    read: categories.getCategories,
    others: [() => categories.getCategoryById('a'), () => categories.searchCategories('a')],
    create: (id: string) => categories.createCategory(rowOf(id)),
    update: () => categories.updateCategory('a', { name: 'Changed' }),
    remove: () => categories.deleteCategory('a'),
  },
];

const two = JSON.stringify([listOf('a'), listOf('b')]);

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(repairReads);

describe.each(COLLECTIONS)('$kind', (collection) => {
  const { key, read, create, update, remove, others } = collection;

  describe.each(UNREADABLE)('after $how', ({ damage }) => {
    it.each([
      ['create', () => create('c')],
      ['update', update],
      ['delete', remove],
    ])('%s rejects and writes nothing', async (_action, write) => {
      await AsyncStorage.setItem(key, two);
      await damage(key);
      const before = await raw(key);
      jest.mocked(AsyncStorage.setItem).mockClear();

      await expect(write()).rejects.toThrow();

      expect(AsyncStorage.setItem).not.toHaveBeenCalled();
      expect(await raw(key)).toBe(before);
    });

    it('every read reports an error, never an empty answer', async () => {
      await AsyncStorage.setItem(key, two);
      await damage(key);

      for (const call of [read, ...others]) await expect(call()).rejects.toThrow();
    });
  });

  it.each(['null', '"text"', '0', ''])('treats the stored text %j as unreadable', async (text) => {
    // Answered by the mock itself: the fake storage reports a stored '' as a missing key.
    const getItem = jest.mocked(AsyncStorage.getItem);
    for (let call = 0; call < 3; call++) getItem.mockResolvedValueOnce(text);
    jest.mocked(AsyncStorage.setItem).mockClear();

    await expect(read()).rejects.toThrow();
    await expect(create('c')).rejects.toThrow();
    await expect(remove()).rejects.toThrow();

    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  it('keeps both records through one rejected read, then stores three', async () => {
    await AsyncStorage.setItem(key, two);
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('once'));
    await expect(create('c')).rejects.toThrow();

    await expect(read()).resolves.toHaveLength(2);
    await create('c');

    await expect(read()).resolves.toHaveLength(3);
  });

  it.each([
    ['a missing key', null],
    ['a stored empty array', '[]'],
  ])('reads %s as empty and accepts a create', async (_case, text) => {
    if (text !== null) await AsyncStorage.setItem(key, text);

    await expect(read()).resolves.toEqual([]);
    await create('c');

    await expect(read()).resolves.toHaveLength(1);
  });

  it('is still saved when another collection cannot be read', async () => {
    const other = COLLECTIONS.find((candidate) => candidate.key !== key)!;
    rejectReads(other.key);

    await create('c');

    await expect(read()).resolves.toHaveLength(1);
  });
});

describe('the log of a failed read', () => {
  it.each([
    'Secret groceries',
    '[{"name":"Secret groceries"',
    '{"name":"Secret groceries"}',
    '"Secret groceries"',
  ])('never contains the stored text %j', async (text) => {
    const logs = (['log', 'warn', 'error', 'info'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => {})
    );
    await AsyncStorage.setItem(STORAGE_KEYS.ITEMS, text);

    const error: Error = await items.createItem(itemOf('c')).then(
      () => new Error('the create was accepted'),
      (reason) => reason
    );

    const logged = logs.flatMap((spy) => spy.mock.calls.flat());
    expect(logged.length).toBeGreaterThan(0);
    for (const entry of [...logged, error]) {
      const written = entry instanceof Error ? `${entry.message} ${entry.stack}` : String(entry);
      expect(written).not.toContain('Secret');
    }
  });
});
