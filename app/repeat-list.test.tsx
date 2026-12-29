// "Repeat List" when it works, as it was before fix-overlapping-list-loads.
import { Text } from 'react-native';
import { screen, waitFor } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, list, press } from 'testing/edit-screens';
import { storedRecords } from 'testing/record-collections';
import { toastTitles } from 'testing/unreadable';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const finished = {
  ...list,
  itemsIds: ['i1', 'i2'],
  checkedItemsIds: ['i1', 'i2'],
  itemQuantities: { i1: '2 un', i2: '1 kg' },
};
// Partly checked, so it has no "Repeat List" button of its own.
const other = {
  ...list,
  id: 'l2',
  name: 'Party',
  itemsIds: ['i1', 'i2'],
  checkedItemsIds: ['i2'],
};

let app: Awaited<ReturnType<typeof renderApp>>;

beforeEach(async () => {
  await seed(STORAGE_KEYS.ITEMS, items);
  await seed(SHOPPINGLISTS, [finished, other]);
  app = await renderApp({
    'shopping-list/index': ShoppingLists,
    'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
  });
  await visit('/shopping-list');
  await screen.findByText(finished.name);
  jest.mocked(Toast.show).mockClear();

  await press('Repeat List');
});

afterEach(() => jest.restoreAllMocks());

describe('"Repeat List" on a finished list', () => {
  it('stores the list with no checks and leaves everything else unchanged', async () => {
    await waitFor(async () =>
      expect(await storedRecords(SHOPPINGLISTS)).toEqual([
        { ...finished, checkedItemsIds: [] },
        other,
      ])
    );
  });

  it('shows "List restarted!" and no other toast', async () => {
    await waitFor(() => expect(toastTitles()).toEqual(['List restarted!']));
  });

  it('opens shopping mode for that list', async () => {
    await waitFor(() => expect(app.getPathname()).toBe('/shopping-list/shop-now/l1'));
    expect(screen.getByText('Shopping mode')).toBeTruthy();
  });
});
