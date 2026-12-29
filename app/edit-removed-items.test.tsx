// Brief fix-removed-item-checks, through the real edit screen of a list: an item removed in the
// form loses its check, and an added one starts unchecked. The list has Milk and Bread.
import { fireEvent, screen } from 'expo-router/testing-library';

import EditShoppingList from 'app/shopping-list/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { list, press, seedAll } from 'testing/edit-screens';
import { getNearestIcon } from 'testing/lookups';
import { storedList } from 'testing/shop-mode';
import { raw } from 'testing/unreadable';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const bothChecked = { itemsIds: ['i1', 'i2'], checkedItemsIds: ['i1', 'i2'] };

async function open(contents: { itemsIds: string[]; checkedItemsIds?: string[] | null }) {
  await seedAll();
  await seed(SHOPPINGLISTS, [{ ...list, ...contents }]);
  await renderApp({ 'shopping-list/[id]/index': EditShoppingList });
  await visit('/shopping-list/l1');
  await screen.findByText(/Bread/);
}

const removeByCross = async () => fireEvent.press(getNearestIcon(screen.getByText(/Milk/), 'x'));

/** Adds or removes Milk in the "Add Items" window, and closes it. */
async function toggleInWindow() {
  await press('Add Items');
  // With the window open, Milk may be written in the form too; the window's comes last.
  await fireEvent.press(screen.getAllByText(/Milk/).at(-1)!);
  await press('Done');
}

const WAYS = [
  { how: 'the "x" beside it', remove: removeByCross },
  { how: 'the "Add Items" window', remove: toggleInWindow },
];

describe.each(WAYS)('an item removed with $how', ({ remove }) => {
  it('criterion 3: loses its check on "Update List"', async () => {
    await open(bothChecked);

    await remove();
    await press('Update List');

    expect(await storedList()).toMatchObject({ itemsIds: ['i2'], checkedItemsIds: ['i2'] });
  });

  it('criterion 4: is unchecked when added back before saving', async () => {
    await open(bothChecked);

    await remove();
    await toggleInWindow();
    await press('Update List');

    expect(await storedList()).toMatchObject({
      itemsIds: ['i2', 'i1'],
      checkedItemsIds: ['i2'],
    });
  });
});

describe('the edit form of a list', () => {
  it('criterion 4: adds an item with an old check stored as unchecked', async () => {
    await open({ itemsIds: ['i2'], checkedItemsIds: ['i1', 'i2'] });

    await toggleInWindow();
    await press('Update List');

    expect(await storedList()).toMatchObject({
      itemsIds: ['i2', 'i1'],
      checkedItemsIds: ['i2'],
    });
  });

  it('changes neither items nor checks when closed without saving', async () => {
    await open(bothChecked);
    const before = await raw(SHOPPINGLISTS);
    await removeByCross();

    await visit('/');

    expect(await raw(SHOPPINGLISTS)).toBe(before);
    await visit('/shopping-list/l1');
    await screen.findByText(/Milk/);
    await press('Update List');
    expect(await storedList()).toMatchObject(bothChecked);
  });

  it('leaves no check after the last item is removed', async () => {
    await open(bothChecked);

    await removeByCross();
    await fireEvent.press(getNearestIcon(screen.getByText(/Bread/), 'x'));
    await press('Update List');

    expect(await storedList()).toMatchObject({ itemsIds: [], checkedItemsIds: [] });
  });

  it.each([
    { how: 'missing', checkedItemsIds: undefined },
    { how: 'null', checkedItemsIds: null },
  ])('removes, adds and saves with `checkedItemsIds` $how', async ({ checkedItemsIds }) => {
    await open({ itemsIds: ['i1', 'i2'], checkedItemsIds });

    await removeByCross();
    await toggleInWindow();
    await press('Update List');

    expect(await storedList()).toMatchObject({ itemsIds: ['i2', 'i1'], checkedItemsIds: [] });
  });
});
