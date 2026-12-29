// Brief fix-removed-item-checks, characterization: what each list on the list screen says
// about its check-offs. The criteria of the brief: checks of items out of the list do not count.
import { screen } from 'expo-router/testing-library';

import ShoppingLists from 'app/shopping-list';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, list } from 'testing/edit-screens';
import { raw } from 'testing/unreadable';

const eggs = { id: 'i3', name: 'Eggs', categoryId: 'c1', locations: [] };

async function open(itemsIds?: string[] | null, checkedItemsIds?: string[] | null) {
  await seed(STORAGE_KEYS.ITEMS, [...items, eggs]);
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [{ ...list, itemsIds, checkedItemsIds }]);
  await renderApp({ 'shopping-list/index': ShoppingLists });
  await visit('/shopping-list');
  await screen.findByText(list.name);
}

// The line under the name ends with the date, which depends on the time zone.
const summary = (text: RegExp) => screen.getByText(new RegExp(`^${text.source} • `));

describe('a list on the list screen', () => {
  it('shows only the item count and "Start Shopping" with nothing checked', async () => {
    await open(['i1', 'i2'], []);

    expect(summary(/2 items/)).toBeTruthy();
    expect(screen.getByText('Start Shopping')).toBeTruthy();
  });

  it('shows "(1 done)" and "Continue Shopping" with one of two checked', async () => {
    await open(['i1', 'i2'], ['i1']);

    expect(summary(/2 items \(1 done\)/)).toBeTruthy();
    expect(screen.getByText('Continue Shopping')).toBeTruthy();
    expect(screen.queryByText('Start Shopping')).toBeNull();
  });

  it('shows "(All done!)" and "Repeat List" with every item checked', async () => {
    await open(['i1', 'i2'], ['i2', 'i1']);

    expect(summary(/2 items \(All done!\)/)).toBeTruthy();
    expect(screen.getByText('Repeat List')).toBeTruthy();
    expect(screen.queryByText('Continue Shopping')).toBeNull();
  });

  it('is not finished when it has no items: "0 items" and "Start Shopping"', async () => {
    await open([], []);

    expect(summary(/0 items/)).toBeTruthy();
    expect(screen.getByText('Start Shopping')).toBeTruthy();
    expect(screen.queryByText('Repeat List')).toBeNull();
  });
});

describe('a stored list with checks that do not count', () => {
  it('criterion 5: an old check of an item out of the list: "1 item" and "Start Shopping"', async () => {
    await open(['i2'], ['i1']);
    const before = await raw(STORAGE_KEYS.SHOPPINGLISTS);

    expect(summary(/1 item/)).toBeTruthy();
    expect(screen.queryByText(/done/)).toBeNull();
    expect(screen.getByText('Start Shopping')).toBeTruthy();
    expect(await raw(STORAGE_KEYS.SHOPPINGLISTS)).toBe(before);
  });

  it('criterion 5: every item checked beside an old check: "(All done!)" and "Repeat List"', async () => {
    await open(['i2'], ['i1', 'i2']);
    const before = await raw(STORAGE_KEYS.SHOPPINGLISTS);

    expect(summary(/1 item \(All done!\)/)).toBeTruthy();
    expect(screen.getByText('Repeat List')).toBeTruthy();
    expect(await raw(STORAGE_KEYS.SHOPPINGLISTS)).toBe(before);
  });

  it('criterion 6: repeated and foreign ids: "3 items (1 done)"', async () => {
    await open(['i1', 'i2', 'i3'], ['i1', 'i1', 'i9']);

    expect(summary(/3 items \(1 done\)/)).toBeTruthy();
    expect(screen.getByText('Continue Shopping')).toBeTruthy();
  });

  it.each([
    { how: 'missing', itemsIds: undefined },
    { how: 'null', itemsIds: null },
  ])('criterion 6: with `itemsIds` $how: "0 items" and "Start Shopping"', async ({ itemsIds }) => {
    await open(itemsIds, ['i1']);

    expect(summary(/0 items/)).toBeTruthy();
    expect(screen.getByText('Start Shopping')).toBeTruthy();
    expect(screen.queryByText('Repeat List')).toBeNull();
  });

  it('counts a repeated id of `itemsIds` in both figures, so the list can be finished', async () => {
    await open(['i1', 'i1', 'i2'], ['i1', 'i2']);

    expect(summary(/3 items \(All done!\)/)).toBeTruthy();
    expect(screen.getByText('Repeat List')).toBeTruthy();
  });
});
