// What one load of shopping mode does, as it was before fix-overlapping-loads.
import { Text } from 'react-native';
import { screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { list, seedAll } from 'testing/edit-screens';
import { holdRead, releaseStorage } from 'testing/held-storage';
import { rejectReads, repairReads, toastTitles } from 'testing/unreadable';
import { queryLoadingIndicator as indicator } from 'testing/lookups';

// Lets the spy on `router.back` see the calls of the app.
jest.mock('expo-router', () => jest.requireActual('testing/router-back').expoRouter);

const { SHOPPINGLISTS, CATEGORIES } = STORAGE_KEYS;
const PATH = '/shopping-list/shop-now/l1';
const FAILED = 'Could not load this shopping list.';

let app: Awaited<ReturnType<typeof renderApp>>;

beforeEach(async () => {
  await seedAll();
  await seed(SHOPPINGLISTS, [{ ...list, itemsIds: ['i1', 'i2'] }]);
  app = await renderApp({
    'shopping-list/index': () => <Text>Every list</Text>,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit('/shopping-list');
});

afterEach(() => {
  releaseStorage();
  repairReads();
  jest.restoreAllMocks();
});

async function loadedThenLeft() {
  await visit(PATH);
  await screen.findByText(/Milk/);
  await visit('/shopping-list');
}

async function failedThenLeft() {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  rejectReads(SHOPPINGLISTS);
  await visit(PATH);
  await screen.findByText(FAILED);
  await visit('/shopping-list');
  repairReads();
}

describe('shopping mode while its load is held', () => {
  it.each([
    { visitKind: 'the first visit', before: async () => {} },
    { visitKind: 'a return to a loaded list', before: loadedThenLeft },
    { visitKind: 'a return after a failed load', before: failedThenLeft },
  ])('shows only the loading indicator until the load ends, on $visitKind', async ({ before }) => {
    await before();
    // The last read of a load, so everything before it has already ended.
    const read = holdRead(CATEGORIES);

    await visit(PATH);
    await read.reached;

    expect(indicator()).toBeTruthy();
    expect(screen.queryByText(/Milk/)).toBeNull();
    expect(screen.queryByText(FAILED)).toBeNull();

    read.finish();

    expect(await screen.findByText(/Milk/)).toBeTruthy();
    expect(indicator()).toBeNull();
  });
});

describe('shopping mode for a list that does not exist', () => {
  it('says so once and goes back once', async () => {
    const back = jest.spyOn(router, 'back');
    jest.mocked(Toast.show).mockClear();

    await visit('/shopping-list/shop-now/nope');
    await waitFor(() => expect(toastTitles()).toEqual(['List not found.']));

    expect(back).toHaveBeenCalledTimes(1);
    expect(app.getPathname()).not.toBe('/shopping-list/shop-now/nope');
  });
});
