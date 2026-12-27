// The edge cases of fix-overlapping-loads, through the real shopping mode screen.
import { screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from 'services/storage';
import { visit } from 'testing/app-router';
import { press } from 'testing/edit-screens';
import {
  A,
  B,
  FAILED,
  LISTS,
  checkedByList,
  flush,
  indicator,
  openApp,
  visitHeld,
} from 'testing/overlapping-loads';
import { NOTICE } from 'testing/shop-mode';
import { repairReads, toastTitles } from 'testing/unreadable';

// Lets the spy on `router.back` see the calls of the app.
jest.mock('expo-router', () => jest.requireActual('testing/router-back').expoRouter);

const { SHOPPINGLISTS, ITEMS, MARKETS, CATEGORIES } = STORAGE_KEYS;
const MISSING = '/shopping-list/shop-now/nope';

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await openApp();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

describe('a refused save, then an earlier load ends', () => {
  it('keeps the unsaved check and the notice, and the next check stores both', async () => {
    const [firstRead] = await visitHeld(SHOPPINGLISTS, A);
    await visit(LISTS);
    await visit(A);
    jest
      .mocked(AsyncStorage.setItem)
      .mockImplementationOnce(() => Promise.reject(new Error('disk full')));
    await press(/Milk/);
    expect(screen.getByText(NOTICE)).toBeTruthy();

    await firstRead.finish();
    await flush();

    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByText('1 of 2 items')).toBeTruthy();
    await press(/Bread/);
    expect(await checkedByList()).toEqual([['i1', 'i2'], []]);
  });
});

describe('several quick visits', () => {
  it.each([
    { order: 'in the order of the visits', ends: [0, 1, 2, 3] },
    { order: 'in reverse order', ends: [3, 2, 1, 0] },
    { order: 'with the last visit in the middle', ends: [1, 3, 0, 2] },
  ])('shows only the last one when the loads end $order', async ({ ends }) => {
    const reads = await visitHeld(SHOPPINGLISTS, A, B, A, B);
    let isLastEnded = false;

    for (const visitNumber of ends) {
      await reads[visitNumber].finish();
      await flush();
      isLastEnded ||= visitNumber === 3;

      expect(screen.queryByText('Week')).toBeNull();
      expect(Boolean(indicator())).toBe(!isLastEnded);
      expect(Boolean(screen.queryByText('Other'))).toBe(isLastEnded);
    }
  });
});

describe('an earlier load stopped half way', () => {
  it.each([
    { nextRead: 'items', key: ITEMS },
    { nextRead: 'markets', key: MARKETS },
    { nextRead: 'categories', key: CATEGORIES },
  ])('is ignored when the user left before the $nextRead arrived', async ({ key }) => {
    const [read] = await visitHeld(key, A);
    await visit(LISTS);
    await visit(B);

    await read.finish();
    await flush();

    expect(screen.getByText('Other')).toBeTruthy();
    expect(screen.queryByText('Week')).toBeNull();
    expect(toastTitles()).toEqual([]);
  });
});

describe('the current list does not exist while an earlier load is running', () => {
  it.each([
    { earlier: 'a list that exists', path: A },
    { earlier: 'another missing list', path: '/shopping-list/shop-now/gone' },
  ])('says so once and goes back once, with $earlier before it', async ({ path }) => {
    const back = jest.spyOn(router, 'back');
    const [earlierRead] = await visitHeld(SHOPPINGLISTS, path);
    await visit(MISSING);
    await flush();

    await earlierRead.finish();
    await flush();

    expect(toastTitles()).toEqual(['List not found.']);
    expect(back).toHaveBeenCalledTimes(1);
  });
});

describe('an earlier load that never ends', () => {
  it('has no effect on the current one', async () => {
    await visitHeld(SHOPPINGLISTS, A);

    await visit(B);
    await press(/Milk/);

    expect(indicator()).toBeNull();
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.getByText('1 of 2 items')).toBeTruthy();
    expect(await checkedByList()).toEqual([[], ['i1']]);
  });
});

describe('a failure of an earlier load', () => {
  it('is still logged, though the user sees nothing', async () => {
    const [read] = await visitHeld(SHOPPINGLISTS, A);
    await visit(LISTS);
    jest.mocked(console.error).mockClear();

    await read.fail();
    await flush();

    // The log of the load itself, beside the one of services/storage.ts.
    expect(console.error).toHaveBeenCalledWith(expect.any(Error));
    expect(toastTitles()).toEqual([]);
  });
});
