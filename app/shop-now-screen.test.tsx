import { screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { list, press, seedAll } from 'testing/edit-screens';

const ROUTE = 'shopping-list/shop-now/[id]/index';
const both = { ...list, itemsIds: ['i1', 'i2'] };

async function open(id: string, record: object = both) {
  await seedAll();
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [record]);
  await renderApp({ [ROUTE]: ShopNow });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit(`/shopping-list/shop-now/${id}`);
}

const checked = async () => (await stored(STORAGE_KEYS.SHOPPINGLISTS))[0].checkedItemsIds;

describe('shopping mode', () => {
  it('groups by the aisles of the market, with the rest under Other Items', async () => {
    await open('l1');

    expect(await screen.findByText('Aisle 7 - Dairy')).toBeTruthy();
    expect(screen.getByText('Other Items')).toBeTruthy();
    expect(screen.getByText(/Milk/)).toBeTruthy();
    expect(screen.getByText(/Bread/)).toBeTruthy();
    expect(screen.queryByText('Fridge')).toBeNull();
  });

  it('groups by category when the list has no market', async () => {
    await open('l1', { ...both, marketId: '' });

    expect(await screen.findByText('Fridge')).toBeTruthy();
    expect(screen.getByText('Shelf')).toBeTruthy();
    expect(screen.queryByText(/Aisle/)).toBeNull();
  });

  it('stores a check and its removal', async () => {
    await open('l1');
    await screen.findByText(/Milk/);

    await press(/Milk/);
    expect(await checked()).toEqual(['i1']);

    await press(/Milk/);
    expect(await checked()).toEqual([]);
  });

  it('says the list was not found for an unknown id', async () => {
    await open('nope');

    expect(jest.mocked(Toast.show).mock.calls).toEqual([
      [expect.objectContaining({ text1: 'List not found.' })],
    ]);
  });
});
