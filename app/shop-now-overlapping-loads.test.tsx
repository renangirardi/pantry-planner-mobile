// The acceptance criteria of fix-overlapping-loads, through the real shopping mode screen.
import { screen } from 'expo-router/testing-library';
import { router } from 'expo-router';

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
import { rejectReads, repairReads, toastTitles } from 'testing/unreadable';

// Lets the spy on `router.back` see the calls of the app.
jest.mock('expo-router', () => jest.requireActual('testing/router-back').expoRouter);

const { SHOPPINGLISTS, ITEMS, MARKETS, CATEGORIES } = STORAGE_KEYS;
const LOAD_FAILED = 'Failed to load shopping list.';

let app: Awaited<ReturnType<typeof openApp>>;

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  app = await openApp();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

function expectOnlyOther() {
  expect(screen.getByText('Other')).toBeTruthy();
  expect(screen.queryByText('Week')).toBeNull();
}

describe('criterion 1: another list never replaces the open one', () => {
  it('keeps B on screen and saves to B when the load of A ends last', async () => {
    const [readA, readB] = await visitHeld(SHOPPINGLISTS, A, B);

    await readB.finish();
    await readA.finish();
    await flush();

    expectOnlyOther();
    await press(/Milk/);
    expect(await checkedByList()).toEqual([[], ['i1']]);
  });
});

describe('criterion 2: old checks never come back', () => {
  it('keeps a stored check when the load of an earlier visit to the same list ends', async () => {
    const [firstRead] = await visitHeld(SHOPPINGLISTS, A);
    await visit(LISTS);
    await visit(A);
    await press(/Milk/);
    expect(await checkedByList()).toEqual([['i1'], []]);

    await firstRead.finish();
    await flush();

    expect(screen.getByText('1 of 2 items')).toBeTruthy();
    await press(/Bread/);
    expect(await checkedByList()).toEqual([['i1', 'i2'], []]);
  });
});

describe('criterion 3: an earlier load that ends first does not end the wait', () => {
  it.each(['finish', 'fail'] as const)(
    'keeps waiting for B after the load of A ends by %s',
    async (end) => {
      const [readA, readB] = await visitHeld(SHOPPINGLISTS, A, B);

      await readA[end]();
      await flush();

      expect(indicator()).toBeTruthy();
      for (const gone of [/Milk/, 'Week', 'Other', FAILED]) {
        expect(screen.queryByText(gone)).toBeNull();
      }
      expect(toastTitles()).toEqual([]);

      await readB.finish();
      await flush();
      expectOnlyOther();
      expect(indicator()).toBeNull();
    }
  );
});

describe('criterion 4: an earlier load that ends last does not change the result', () => {
  it('leaves B open and usable when the load of A then fails', async () => {
    const [readA, readB] = await visitHeld(SHOPPINGLISTS, A, B);
    await readB.finish();

    await readA.fail();
    await flush();

    expectOnlyOther();
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(toastTitles()).toEqual([]);
    await press(/Milk/);
    expect(await checkedByList()).toEqual([[], ['i1']]);
  });

  // Only a guard: the old code passed it too, because the failure text hides any list.
  it('keeps the failure of B when the load of A then succeeds', async () => {
    const [readA, readB] = await visitHeld(SHOPPINGLISTS, A, B);
    await readB.fail();

    await readA.finish();
    await flush();

    expect(screen.getByText(FAILED)).toBeTruthy();
    expect(screen.queryByText('Week')).toBeNull();
    expect(toastTitles()).toEqual([LOAD_FAILED]);
  });

  it('adds no toast to the failure of B when the load of A then ends partial', async () => {
    const [readA, readB] = await visitHeld(SHOPPINGLISTS, A, B);
    await readB.fail();
    rejectReads(MARKETS);

    await readA.finish();
    await flush();

    expect(screen.getByText(FAILED)).toBeTruthy();
    expect(toastTitles()).toEqual([LOAD_FAILED]);
  });
});

describe('criterion 5: nothing follows the user out of shopping mode', () => {
  it.each([
    { outcome: 'the read of the lists fails', key: SHOPPINGLISTS, path: A, end: 'fail' },
    { outcome: 'the read of the items fails', key: ITEMS, path: A, end: 'fail' },
    {
      outcome: 'the list does not exist',
      key: SHOPPINGLISTS,
      path: '/shopping-list/shop-now/nope',
      end: 'finish',
    },
    { outcome: 'the read of the markets fails', key: MARKETS, path: A, end: 'fail' },
    { outcome: 'the read of the categories fails', key: CATEGORIES, path: A, end: 'fail' },
  ] as const)('shows no toast and stays put when $outcome', async ({ key, path, end }) => {
    const back = jest.spyOn(router, 'back');
    const [read] = await visitHeld(key, path);
    await visit(LISTS);

    await read[end]();
    await flush();

    expect(toastTitles()).toEqual([]);
    expect(back).not.toHaveBeenCalled();
    expect(app.getPathname()).toBe(LISTS);
  });
});
