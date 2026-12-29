// Brief fix-deleted-item-refs, characterization: what lists and the screens that show them do
// today around deleted, missing and unreadable items. Written before the fix.
import { screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import EditShoppingList from 'app/shopping-list/[id]';
import ShopNow from 'app/shopping-list/shop-now/[id]';
import PantryItems from 'app/pantry-items';
import EditItem from 'app/pantry-items/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { items, list, press, pressHeld, seedAll } from 'testing/edit-screens';
import { getAllIcons } from 'testing/lookups';
import { UNREADABLE, raw, repairReads, toastTitles } from 'testing/unreadable';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'copied' }));

const { SHOPPINGLISTS, ITEMS } = STORAGE_KEYS;
const both = {
  ...list,
  itemsIds: ['i1', 'i2'],
  checkedItemsIds: ['i1'],
  itemQuantities: { i1: '2 un', i2: '1 kg' },
};

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

async function openListScreen() {
  await renderApp({ 'shopping-list/index': ShoppingLists });
  jest.mocked(Toast.show).mockClear();
  await visit('/shopping-list');
  await screen.findByText(list.name);
}

async function openEditForm(itemsIds: string[]) {
  await seedAll();
  await seed(SHOPPINGLISTS, [{ ...list, itemsIds }]);
  await renderApp({ 'shopping-list/[id]/index': EditShoppingList });
  await visit('/shopping-list/l1');
  await screen.findByDisplayValue(list.name);
}

describe('deleting an item of a list', () => {
  type Routes = Parameters<typeof renderApp>[0];
  const WAYS: { from: string; routes: Routes; path: string }[] = [
    {
      from: 'the pantry list',
      routes: { 'pantry-items/index': PantryItems },
      path: '/pantry-items',
    },
    {
      from: 'its edit screen',
      routes: { 'pantry-items/[id]/index': EditItem },
      path: '/pantry-items/i2',
    },
  ];

  it.each(WAYS)('from $from leaves the stored text of the lists unchanged', async (way) => {
    await seedAll();
    await seed(SHOPPINGLISTS, [both]);
    await renderApp(way.routes);
    await visit(way.path);
    await screen.findAllByText('Delete');
    const before = await raw(SHOPPINGLISTS);

    // Bread sorts before Milk, so on either screen the first "Delete" is Bread's.
    await pressHeld(screen.getAllByText('Delete')[0]);
    // The last "Delete" is the confirmation button of the window.
    await pressHeld(screen.getAllByText('Delete').at(-1)!);

    expect(await stored(ITEMS)).toEqual([items[0]]);
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });
});

describe.each(UNREADABLE)('the list screen when the items cannot be read: $how', ({ damage }) => {
  it('opens with the counts of the list, no toast, and nothing stored changes', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await seedAll();
    await seed(SHOPPINGLISTS, [both]);
    await damage(ITEMS);
    const before = [await raw(SHOPPINGLISTS), await raw(ITEMS)];

    await openListScreen();

    // The line under the name ends with the date, which depends on the time zone.
    expect(screen.getByText(/^2 items \(1 done\) • /)).toBeTruthy();
    expect(screen.getByText('Continue Shopping')).toBeTruthy();
    expect(toastTitles()).toEqual([]);
    expect([await raw(SHOPPINGLISTS), await raw(ITEMS)]).toEqual(before);
  });
});

describe('shopping mode of a list with no items', () => {
  it('says "This list is empty."', async () => {
    await seedAll();
    await seed(SHOPPINGLISTS, [{ ...list, itemsIds: [] }]);
    await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });

    await visit('/shopping-list/shop-now/l1');

    expect(await screen.findByText(/This list is empty\./)).toBeTruthy();
    expect(screen.getByText('0 of 0 items')).toBeTruthy();
  });
});

describe('the edit form of a list, under "Items to Buy"', () => {
  it('says "No items selected yet." for a list with no items', async () => {
    await openEditForm([]);

    expect(screen.getByText('No items selected yet.')).toBeTruthy();
  });

  it('shows Milk, and not that text, for a list with Milk', async () => {
    await openEditForm(['i1']);

    expect(await screen.findByText(/Milk/)).toBeTruthy();
    expect(screen.queryByText('No items selected yet.')).toBeNull();
  });
});

describe('"Duplicate List"', () => {
  it('copies `itemsIds` as stored: order, repeated ids and ids of missing items', async () => {
    const itemsIds = ['i2', 'i1', 'i9', 'i1'];
    await seedAll();
    await seed(SHOPPINGLISTS, [{ ...list, itemsIds }]);
    await openListScreen();

    await pressHeld(getAllIcons('more-vertical')[0]);
    await press('Duplicate List');

    expect(await screen.findByText(`${list.name} (Copy)`)).toBeTruthy();
    expect(await stored(SHOPPINGLISTS)).toEqual([
      expect.objectContaining({ id: 'l1', itemsIds }),
      expect.objectContaining({ id: 'copied', itemsIds }),
    ]);
  });
});
