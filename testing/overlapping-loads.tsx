/* global jest */
// Two lists in shopping mode, for the tests of fix-overlapping-loads: A is "Week" (l1) and B is
// "Other" (l2). Both have Milk (i1) and Bread (i2), nothing checked.
import { Text } from 'react-native';
import { act } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { holdReads, list, seedAll } from 'testing/edit-screens';
import { storedRecords } from 'testing/record-collections';
import { queryLoadingIndicator } from 'testing/lookups';

export const A = '/shopping-list/shop-now/l1';
export const B = '/shopping-list/shop-now/l2';
export const LISTS = '/shopping-list';
export const FAILED = 'Could not load this shopping list.';

const week = { ...list, itemsIds: ['i1', 'i2'] };
const other = { ...week, id: 'l2', name: 'Other' };

/** Starts on the list screen, before any visit to shopping mode. */
export async function openApp() {
  await seedAll();
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [week, other]);
  const app = await renderApp({
    'shopping-list/index': () => <Text>Every list</Text>,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit(LISTS);
  jest.mocked(Toast.show).mockClear();
  return app;
}

/**
 * Makes each visit in turn with its read of `key` held, and lets later reads run. The result
 * has one held read per path, in the same order.
 */
export async function visitHeld(key: string, ...paths: string[]) {
  const { held, restore } = holdReads(key);
  for (const path of paths) await visit(path);
  restore();
  expect(held).toHaveLength(paths.length);
  return held;
}

/** Lets a load that was just released run to its end. Its reads are all promises. */
export const flush = () =>
  act(async () => {
    for (let turn = 0; turn < 100; turn++) await Promise.resolve();
  });

export const indicator = queryLoadingIndicator;

/** The checked ids of the stored lists, A then B. */
export async function checkedByList() {
  const lists: unknown[] = await storedRecords(STORAGE_KEYS.SHOPPINGLISTS);
  return (lists as (typeof week)[]).map((stored) => stored.checkedItemsIds);
}
