// Brief fix-removed-item-checks, characterization: the header, progress bar and "Finish"
// dialog of shopping mode, when every check belongs to an item in the list.
import { screen } from 'expo-router/testing-library';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, list, press, seedAll } from 'testing/edit-screens';

const AWESOME = 'Awesome! You got everything on the list. Ready to checkout?';
const eggs = { ...items[1], id: 'i3', name: 'Eggs' };
const two = ['i1', 'i2'];
const three = ['i1', 'i2', 'i3'];

async function open(itemsIds: string[], checkedItemsIds: string[]) {
  await seedAll();
  await seed(STORAGE_KEYS.ITEMS, [...items, eggs]);
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [{ ...list, itemsIds, checkedItemsIds }]);
  await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
  await visit('/shopping-list/shop-now/l1');
  await screen.findByText(/Milk/);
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
