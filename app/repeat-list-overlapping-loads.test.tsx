// Criterion 2 of fix-overlapping-list-loads: the list screen and the edit screen of "Week".
import { Text } from 'react-native';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import ShoppingLists from 'app/shopping-list';
import EditShoppingList from 'app/shopping-list/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { everywhere, list, press, seedAll } from 'testing/edit-screens';
import { holdLoads } from 'testing/list-screens';
import { storedRecords } from 'testing/record-collections';
import { toastTitles } from 'testing/unreadable';
import { getIcon } from 'testing/lookups';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const week = { ...list, itemsIds: ['i1', 'i2'], checkedItemsIds: ['i1', 'i2'] };
const month = { ...week, name: 'Month', marketId: 'm2' };

beforeEach(async () => {
  await seedAll();
  await seed(SHOPPINGLISTS, [week]);
  await renderApp({
    'shopping-list/index': ShoppingLists,
    'shopping-list/[id]/index': EditShoppingList,
    'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
  });
});

afterEach(() => jest.restoreAllMocks());

/** Renames "Week" while the first load of the list screen is held, then ends that load. */
async function renameThenEndFirstLoad() {
  const [first] = await holdLoads(SHOPPINGLISTS, () => visit('/shopping-list'));
  await visit('/shopping-list/l1');
  const name = await screen.findByDisplayValue('Week');
  await act(async () => fireEvent.changeText(name, 'Month'));
  await press('Corner');
  await press('Depot');
  await press('Update List');
  expect(await screen.findByText('Month')).toBeTruthy();

  await first.finish();
}

describe('after the first load of the list screen ends late', () => {
  it('criterion 2: "Repeat List" never saves an old copy', async () => {
    await renameThenEndFirstLoad();
    expect(screen.getByText('Month')).toBeTruthy();
    expect(screen.queryByText('Week', everywhere)).toBeNull();

    await press('Repeat List');

    await waitFor(() => expect(toastTitles()).toContain('List restarted!'));
    expect(await storedRecords(SHOPPINGLISTS)).toEqual([{ ...month, checkedItemsIds: [] }]);
  });

  it('"Duplicate List" copies the list the latest load read', async () => {
    await renameThenEndFirstLoad();

    await act(async () => fireEvent.press(getIcon('more-vertical')));
    await press('Duplicate List');

    await waitFor(() => expect(toastTitles()).toContain('List duplicated!'));
    expect(await stored(SHOPPINGLISTS)).toEqual([
      month,
      expect.objectContaining({ name: 'Month (Copy)', marketId: 'm2' }),
    ]);
  });
});
