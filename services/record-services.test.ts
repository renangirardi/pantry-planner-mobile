import AsyncStorage from '@react-native-async-storage/async-storage';

import * as categories from 'services/category-service';
import * as items from 'services/item-service';
import * as markets from 'services/market-service';
import * as lists from 'services/shopping-list-service';
import { STORAGE_KEYS } from 'services/storage';

type Row = { id: string; name: string };
type Service = {
  kind: string;
  key: string;
  all: () => Promise<Row[]>;
  byId: (id: string) => Promise<Row | undefined>;
  create: (row: Row) => Promise<void>;
  update: (row: Row) => Promise<void>;
  remove: (id: string) => Promise<void>;
  search: (query: string) => Promise<Row[]>;
};

const SERVICES: Service[] = [
  {
    kind: 'category',
    key: STORAGE_KEYS.CATEGORIES,
    all: categories.getCategories,
    byId: categories.getCategoryById,
    create: categories.createCategory,
    update: (row) => categories.updateCategory(row.id, row),
    remove: categories.deleteCategory,
    search: categories.searchCategories,
  },
  {
    kind: 'item',
    key: STORAGE_KEYS.ITEMS,
    all: items.getItems,
    byId: items.getItemById,
    create: (row) => items.createItem({ ...row, categoryId: 'c1' }),
    update: (row) => items.updateItem({ ...row, categoryId: 'c1' }),
    remove: items.deleteItem,
    search: items.searchItems,
  },
  {
    kind: 'market',
    key: STORAGE_KEYS.MARKETS,
    all: markets.getMarkets,
    byId: markets.getMarketById,
    create: markets.createMarket,
    update: (row) => markets.updateMarket(row.id, row),
    remove: markets.deleteMarket,
    search: markets.searchMarkets,
  },
  {
    kind: 'shopping list',
    key: STORAGE_KEYS.SHOPPINGLISTS,
    all: lists.getShoppingLists,
    byId: lists.getShoppingListById,
    create: (row) => lists.createShoppingList({ ...row, createdAt: '2026-01-01' }),
    update: (row) => lists.updateShoppingList({ ...row, createdAt: '2026-01-01' }),
    remove: lists.deleteShoppingList,
    search: lists.searchShoppingLists,
  },
];

const banana = { id: 'r2', name: 'banana' };
const apple = { id: 'r1', name: 'Apple' };
const cherry = { id: 'r3', name: 'Cherry' };

/** The stored records ordered by id, since the order on disk is not part of the behavior. */
async function storedById(key: string): Promise<Row[]> {
  const rows: Row[] = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
  return rows.sort((a, b) => a.id.localeCompare(b.id));
}

describe.each(SERVICES)('$kind service', (service) => {
  const seedRows = () => AsyncStorage.setItem(service.key, JSON.stringify([cherry, banana, apple]));
  const names = (rows: Row[]) => rows.map((row) => row.name);

  it('reads a missing key as an empty list', async () => {
    await expect(service.all()).resolves.toEqual([]);
  });

  it('returns the records sorted by name', async () => {
    await seedRows();

    expect(names(await service.all())).toEqual(['Apple', 'banana', 'Cherry']);
  });

  it('searches by name ignoring case', async () => {
    await seedRows();

    expect(names(await service.search('AN'))).toEqual(['banana']);
    expect(await service.search('zzz')).toEqual([]);
  });

  it('gets a record by id and nothing for an unknown id', async () => {
    await seedRows();

    await expect(service.byId('r2')).resolves.toMatchObject(banana);
    await expect(service.byId('nope')).resolves.toBeUndefined();
  });

  it('creates a record beside the stored ones', async () => {
    await service.create(apple);
    await service.create(banana);

    expect(await storedById(service.key)).toMatchObject([apple, banana]);
    expect(await storedById(service.key)).toHaveLength(2);
  });

  it('updates only the record with that id', async () => {
    await seedRows();

    await service.update({ id: 'r2', name: 'Plantain' });

    expect(await storedById(service.key)).toMatchObject([
      apple,
      { id: 'r2', name: 'Plantain' },
      cherry,
    ]);
  });

  it('deletes only the record with that id', async () => {
    await seedRows();

    await service.remove('r2');

    expect(await storedById(service.key)).toEqual([apple, cherry]);
  });
});

describe('market aisles', () => {
  it('are returned sorted by number, not as text', async () => {
    const aisles = ['10', '2', '1'].map((number) => ({ id: number, name: 'A', number }));
    await markets.createMarket({ id: 'm1', name: 'Corner', aisles });

    const [market] = await markets.getMarkets();

    expect(market.aisles.map((aisle) => aisle.number)).toEqual(['1', '2', '10']);
  });
});

describe('stored fields that an update does not mention', () => {
  const only = async (key: string) => JSON.parse((await AsyncStorage.getItem(key))!);
  const seedOne = (key: string, row: object) => AsyncStorage.setItem(key, JSON.stringify([row]));

  it('are kept in a category', async () => {
    await seedOne(STORAGE_KEYS.CATEGORIES, { id: 'c1', name: 'Fridge', note: 'cold' });

    await categories.updateCategory('c1', { name: 'Freezer' });

    expect(await only(STORAGE_KEYS.CATEGORIES)).toEqual([
      { id: 'c1', name: 'Freezer', note: 'cold' },
    ]);
  });

  it('are kept in an item', async () => {
    const item = { id: 'i1', name: 'Milk', brand: 'Farm', categoryId: 'c1', locations: [] };
    await seedOne(STORAGE_KEYS.ITEMS, item);

    await items.updateItem({ id: 'i1', name: 'Oat milk', categoryId: 'c1' });

    expect(await only(STORAGE_KEYS.ITEMS)).toEqual([{ ...item, name: 'Oat milk' }]);
  });

  it('are kept in a market', async () => {
    const market = { id: 'm1', name: 'Corner', aisles: [{ id: 'a1', name: 'Dairy', number: '7' }] };
    await seedOne(STORAGE_KEYS.MARKETS, market);

    await markets.updateMarket('m1', { name: 'Depot' });

    expect(await only(STORAGE_KEYS.MARKETS)).toEqual([{ ...market, name: 'Depot' }]);
  });

  it('are dropped from a shopping list, whose record is replaced whole', async () => {
    const list = {
      id: 'l1',
      name: 'Week',
      marketId: 'm1',
      itemsIds: ['i1'],
      createdAt: '2026-01-01',
    };
    await seedOne(STORAGE_KEYS.SHOPPINGLISTS, list);
    const replacement = { id: 'l1', name: 'Month', itemsIds: [], createdAt: '2026-01-01' };

    await lists.updateShoppingList(replacement);

    expect(await only(STORAGE_KEYS.SHOPPINGLISTS)).toEqual([replacement]);
  });
});
