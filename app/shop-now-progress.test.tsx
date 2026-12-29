// Brief fix-removed-item-checks, characterization: the header, progress bar and "Finish"
// dialog of shopping mode. The criteria of the brief: checks of items out of the list do not
// count.
import { screen } from 'expo-router/testing-library';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, list, press, seedAll } from 'testing/edit-screens';
import { raw } from 'testing/unreadable';

const AWESOME = 'Awesome! You got everything on the list. Ready to checkout?';
const eggs = { ...items[1], id: 'i3', name: 'Eggs' };
const two = ['i1', 'i2'];
const three = ['i1', 'i2', 'i3'];

async function open(
  itemsIds: string[] | null | undefined,
  checkedItemsIds: string[],
  pantry = [...items, eggs]
) {
  await seedAll();
  await seed(STORAGE_KEYS.ITEMS, pantry);
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [{ ...list, itemsIds, checkedItemsIds }]);
  await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
  await visit('/shopping-list/shop-now/l1');
  await screen.findByText(itemsIds?.includes('i1') ? /Milk/ : list.name);
}

describe('shopping mode with items left', () => {
  it.each([
    { itemsIds: two, checked: [], count: '0 of 2 items', percentage: '0%' },
    { itemsIds: two, checked: ['i1'], count: '1 of 2 items', percentage: '50%' },
    { itemsIds: three, checked: ['i1'], count: '1 of 3 items', percentage: '33%' },
    { itemsIds: three, checked: ['i1', 'i2'], count: '2 of 3 items', percentage: '67%' },
  ])(
    'shows "$count", "$percentage" and is not done',
    async ({ itemsIds, checked, count, percentage }) => {
      await open(itemsIds, checked);

      expect(screen.getByText(count)).toBeTruthy();
      expect(screen.getByText(percentage)).toBeTruthy();
      expect(screen.getByText("Let's get everything.")).toBeTruthy();
      expect(screen.getByText('End Shopping Early')).toBeTruthy();
      expect(screen.queryByText('All done!')).toBeNull();
      expect(screen.queryByText('Finish Shopping!')).toBeNull();
    }
  );

  it('says in the dialog how many items are left', async () => {
    await open(three, ['i1']);

    await press('End Shopping Early');

    expect(screen.getByText('You still have 2 items left. End anyway?')).toBeTruthy();
    expect(screen.queryByText(AWESOME)).toBeNull();
  });
});

describe('shopping mode with every item checked', () => {
  it('shows "All done!", "100%" and "Finish Shopping!"', async () => {
    await open(two, ['i2', 'i1']);

    expect(screen.getByText('All done!')).toBeTruthy();
    expect(screen.getByText('2 of 2 items')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('Finish Shopping!')).toBeTruthy();
    expect(screen.queryByText("Let's get everything.")).toBeNull();
    expect(screen.queryByText('End Shopping Early')).toBeNull();
  });

  it('says in the dialog that everything was got', async () => {
    await open(two, two);

    await press('Finish Shopping!');

    expect(screen.getByText(AWESOME)).toBeTruthy();
    expect(screen.queryByText(/You still have/)).toBeNull();
  });

  it('becomes done when the last item is checked', async () => {
    await open(two, ['i1']);

    await press(/Bread/);

    expect(screen.getByText('All done!')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('Finish Shopping!')).toBeTruthy();
  });
});

describe('shopping mode on a stored list with checks that do not count', () => {
  it('criterion 5: an old check of an item out of the list: "0 of 1 items"', async () => {
    await open(['i2'], ['i1']);
    const before = await raw(STORAGE_KEYS.SHOPPINGLISTS);

    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(screen.getByText("Let's get everything.")).toBeTruthy();
    expect(await raw(STORAGE_KEYS.SHOPPINGLISTS)).toBe(before);
  });

  it('criterion 5: every item checked beside an old check: "1 of 1 items" and "All done!"', async () => {
    await open(['i2'], ['i1', 'i2']);
    const before = await raw(STORAGE_KEYS.SHOPPINGLISTS);

    expect(screen.getByText('1 of 1 items')).toBeTruthy();
    expect(screen.getByText('All done!')).toBeTruthy();
    expect(await raw(STORAGE_KEYS.SHOPPINGLISTS)).toBe(before);
  });

  it.each([
    {
      eggsAre: 'in the pantry',
      pantry: [...items, eggs],
      shown: '1 of 3 items',
      percent: '33%',
      left: 2,
    },
    // fix-deleted-item-refs, criterion 1: a deleted item does not count.
    {
      eggsAre: 'deleted from the pantry',
      pantry: items,
      shown: '1 of 2 items',
      percent: '50%',
      left: 1,
    },
  ])('criterion 6: shows "$shown" with Eggs $eggsAre', async ({ pantry, shown, percent, left }) => {
    await open(three, ['i1', 'i1', 'i9'], pantry);

    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.getByText(percent)).toBeTruthy();
    await press('End Shopping Early');
    expect(screen.getByText(`You still have ${left} items left. End anyway?`)).toBeTruthy();
  });

  // The header and dialog of a list with no items belong to fix-empty-list-done.
  it.each([
    { how: 'missing', itemsIds: undefined },
    { how: 'null', itemsIds: null },
  ])('criterion 6: with `itemsIds` $how: "0 of 0 items" and "0%"', async ({ itemsIds }) => {
    await open(itemsIds, ['i1']);

    expect(screen.getByText('0 of 0 items')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
  });
});
