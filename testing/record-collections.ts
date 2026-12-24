// The four collections behind one shape, with records `a` and `b` to store.
import AsyncStorage from '@react-native-async-storage/async-storage';

import * as categories from 'services/category-service';
import * as items from 'services/item-service';
import * as markets from 'services/market-service';
import * as lists from 'services/shopping-list-service';
import { STORAGE_KEYS } from 'services/storage';

export const rowOf = (id: string, name = `Name ${id}`) => ({
  id,
  name,
  aisles: [],
  categoryId: 'c1',
  createdAt: '2026-01-02',
});

export const RECORD_COLLECTIONS = [
  {
    kind: 'lists',
    key: STORAGE_KEYS.SHOPPINGLISTS,
    read: lists.getShoppingLists,
    byId: lists.getShoppingListById,
    search: lists.searchShoppingLists,
    create: (id: string) => lists.createShoppingList(rowOf(id)),
    update: (id: string, name: string) => lists.updateShoppingList(rowOf(id, name)),
    remove: lists.deleteShoppingList,
  },
  {
    kind: 'markets',
    key: STORAGE_KEYS.MARKETS,
    read: markets.getMarkets,
    byId: markets.getMarketById,
    search: markets.searchMarkets,
    create: (id: string) => markets.createMarket(rowOf(id)),
    update: (id: string, name: string) => markets.updateMarket(id, { name }),
    remove: markets.deleteMarket,
  },
  {
    kind: 'items',
    key: STORAGE_KEYS.ITEMS,
    read: items.getItems,
    byId: items.getItemById,
    search: items.searchItems,
    create: (id: string) => items.createItem(rowOf(id)),
    update: (id: string, name: string) => items.updateItem(rowOf(id, name)),
    remove: items.deleteItem,
  },
  {
    kind: 'categories',
    key: STORAGE_KEYS.CATEGORIES,
    read: categories.getCategories,
    byId: categories.getCategoryById,
    search: categories.searchCategories,
    create: (id: string) => categories.createCategory(rowOf(id)),
    update: (id: string, name: string) => categories.updateCategory(id, { name }),
    remove: categories.deleteCategory,
  },
];

export const storeRecords = (key: string, ...rows: object[]) =>
  AsyncStorage.setItem(key, JSON.stringify(rows));

/** The stored records by id; `[]` for a key never written. */
export async function storedRecords(key: string) {
  const rows: { id: string; name: string }[] = JSON.parse(
    (await AsyncStorage.getItem(key)) ?? '[]'
  );
  return rows.sort((a, b) => a.id.localeCompare(b.id));
}
