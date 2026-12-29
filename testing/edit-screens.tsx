/* global jest */
// The four edit screens, their records, and reads the test can hold back.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';

import EditShoppingList from 'app/shopping-list/[id]';
import EditMarket from 'app/markets/[id]';
import EditItem from 'app/pantry-items/[id]';
import EditCategory from 'app/categories/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { seed } from 'testing/app-router';

const aisle = (id: string, name: string, number: string) => ({ id, name, number });
export const markets = [
  { id: 'm1', name: 'Corner', aisles: [aisle('a1', 'Dairy', '7')] },
  { id: 'm2', name: 'Depot', aisles: [aisle('a2', 'Frozen', '9')] },
];
export const categories = [
  { id: 'c1', name: 'Fridge' },
  { id: 'c2', name: 'Shelf' },
];
export const items = [
  {
    id: 'i1',
    name: 'Milk',
    brand: 'Farm',
    categoryId: 'c1',
    locations: [{ marketId: 'm1', aisleId: 'a1' }],
  },
  { id: 'i2', name: 'Bread', brand: 'Oven', categoryId: 'c2', locations: [] },
];
export const list = {
  id: 'l1',
  name: 'Week',
  marketId: 'm1',
  itemsIds: ['i1'],
  checkedItemsIds: [] as string[],
  itemQuantities: { i1: '2 un' } as Record<string, string>,
  createdAt: '2026-01-02T00:00:00.000Z',
};

export const EDIT_SCREENS = [
  {
    screenName: 'list',
    route: 'shopping-list',
    Screen: EditShoppingList,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    record: list,
    changed: {
      ...list,
      name: 'Stored later',
      marketId: 'm2',
      itemsIds: ['i2'],
      itemQuantities: { i2: '5 kg' },
      checkedItemsIds: ['i2'],
    },
    earlier: { values: ['Week', '2 un'], texts: [/Corner/, /Milk/] },
    later: { values: ['Stored later', '5 kg'], texts: [/Depot/, /Bread/] },
    notFound: 'Shopping list not found.',
    loadError: 'Could not load the shopping list data.',
    update: 'Update List',
    deleteTitle: 'Delete List',
  },
  {
    screenName: 'market',
    route: 'markets',
    Screen: EditMarket,
    key: STORAGE_KEYS.MARKETS,
    record: markets[0],
    changed: { id: 'm1', name: 'Stored later', aisles: [aisle('a3', 'Bakery', '3')] },
    earlier: { values: ['Corner', 'Dairy', '7'], texts: [] },
    later: { values: ['Stored later', 'Bakery', '3'], texts: [] },
    notFound: 'Market not found.',
    loadError: 'Could not load market data.',
    update: 'Update Market',
    deleteTitle: 'Delete Market',
  },
  {
    screenName: 'item',
    route: 'pantry-items',
    Screen: EditItem,
    key: STORAGE_KEYS.ITEMS,
    record: items[0],
    changed: {
      id: 'i1',
      name: 'Stored later',
      brand: 'Valley',
      categoryId: 'c2',
      locations: [{ marketId: 'm2', aisleId: 'a2' }],
    },
    earlier: { values: ['Milk', 'Farm'], texts: [/Fridge/, /Corner/, /Dairy/] },
    later: { values: ['Stored later', 'Valley'], texts: [/Shelf/, /Depot/, /Frozen/] },
    notFound: 'Item not found.',
    loadError: 'Could not load item data.',
    update: 'Update Item',
    deleteTitle: 'Delete Item',
  },
  {
    screenName: 'category',
    route: 'categories',
    Screen: EditCategory,
    key: STORAGE_KEYS.CATEGORIES,
    record: categories[0],
    changed: { id: 'c1', name: 'Stored later' },
    earlier: { values: ['Fridge'], texts: [] },
    later: { values: ['Stored later'], texts: [] },
    notFound: 'Category not found.',
    loadError: 'Could not load category.',
    update: 'Update Category',
    deleteTitle: 'Delete Category',
  },
];

export type EditScreen = (typeof EDIT_SCREENS)[number];

export async function seedAll() {
  await seed(STORAGE_KEYS.MARKETS, markets);
  await seed(STORAGE_KEYS.CATEGORIES, categories);
  await seed(STORAGE_KEYS.ITEMS, items);
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [list]);
}

export const routeOf = ({ route }: EditScreen) => `/${route}/[id]/index`.slice(1);

export const press = async (text: string | RegExp) =>
  act(async () => fireEvent.press(screen.getByText(text)));

/** For a button whose write is held: `press` would wait for the handler, which waits for it. */
export const pressHeld = async (element: Parameters<typeof fireEvent.press>[0]) =>
  act(async () => void fireEvent.press(element));

/** Includes blurred screens, which the drawer keeps mounted and queries skip by default. */
export const everywhere = { includeHiddenElements: true };

/** No update or delete button and no filled field, on any mounted screen. */
export function expectNoForm(spec: EditScreen) {
  expect(screen.queryByText(spec.update, everywhere)).toBeNull();
  expect(screen.queryByText('Delete', everywhere)).toBeNull();
  for (const value of [...spec.earlier.values, ...spec.later.values]) {
    expect(screen.queryByDisplayValue(value, everywhere)).toBeNull();
  }
}

/**
 * Holds every read of `key` until the test ends it. Each held read answers with what was
 * stored when it started. Call `restore` after the test.
 */
export function holdReads(key: string) {
  const getItem = jest.mocked(AsyncStorage.getItem);
  const real = getItem.getMockImplementation()!;
  const held: { finish: () => Promise<void>; fail: () => Promise<void> }[] = [];

  getItem.mockImplementation((readKey, callback) => {
    if (readKey !== key) return real(readKey, callback);
    const snapshot = real(readKey, callback);
    return new Promise((resolve) => {
      held.push({
        finish: async () => act(async () => resolve(await snapshot)),
        // Not an array, so the service throws.
        fail: async () => act(async () => resolve('{}')),
      });
    });
  });

  return { held, restore: () => getItem.mockImplementation(real) };
}
