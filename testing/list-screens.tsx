/* global jest */
// The four list screens, two records that each of them can show, and loads the test can hold.
import { act, fireEvent, screen } from 'expo-router/testing-library';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import Categories from 'app/categories';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed } from 'testing/app-router';
import { holdReads } from 'testing/edit-screens';

const shared = { aisles: [], categoryId: '', createdAt: '2026-01-02T00:00:00.000Z' };
export const records = [
  { ...shared, id: 'r1', name: 'Alpha' },
  { ...shared, id: 'r2', name: 'Bravo' },
];

export const SCREENS = [
  {
    route: 'shopping-list',
    Screen: ShoppingLists,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    loading: 'Loading your lists...',
    failed: 'Could not load your shopping lists.',
    empty: 'No shopping lists found.',
    search: 'Search lists by name...',
  },
  {
    route: 'markets',
    Screen: Markets,
    key: STORAGE_KEYS.MARKETS,
    loading: 'Loading markets...',
    failed: 'Could not load your markets.',
    empty: 'No markets found.',
    search: 'Search by market name...',
  },
  {
    route: 'pantry-items',
    Screen: PantryItems,
    key: STORAGE_KEYS.ITEMS,
    loading: 'Loading items...',
    failed: 'Could not load your items.',
    empty: 'No items found.',
    search: 'Search by item name or brand...',
  },
  {
    route: 'categories',
    Screen: Categories,
    key: STORAGE_KEYS.CATEGORIES,
    loading: 'Loading categories...',
    failed: 'Could not load your categories.',
    empty: 'No categories found.',
    search: 'Search categories...',
  },
];

export type Spec = (typeof SCREENS)[number];

/** Stores "Alpha" and "Bravo" and renders the list screen, without visiting it. */
export async function openApp({ key, route, Screen }: Spec) {
  await seed(key, records);
  return renderApp({ [`${route}/index`]: Screen });
}

/** Types in the search box and lets its wait pass. */
export async function typeSearch({ search }: Spec, term: string) {
  await fireEvent.changeText(screen.getByPlaceholderText(search), term);
  await act(async () => jest.advanceTimersByTime(300));
}

/**
 * Makes each start in turn with its read of `key` held, and lets later reads run. The result
 * has one held read per start, in the same order.
 */
export async function holdLoads(key: string, ...starts: (() => Promise<unknown>)[]) {
  const { held, restore } = holdReads(key);
  for (const start of starts) await start();
  restore();
  expect(held).toHaveLength(starts.length);
  return held;
}
