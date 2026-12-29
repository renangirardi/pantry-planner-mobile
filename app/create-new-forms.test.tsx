import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import CreateNewMarket from 'app/markets/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, stored, visit } from 'testing/app-router';
import { press, seedAll } from 'testing/edit-screens';

async function open(route: string, Screen: () => React.ReactElement) {
  await seedAll();
  await renderApp({ [`${route}/create-new/index`]: Screen });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit(`/${route}/create-new`);
}

const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);

describe('item form', () => {
  it('offers the stored categories, markets and aisles, then creates with a toast', async () => {
    await open('pantry-items', CreateNewItem);
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Tomato Sauce'), 'Butter');

    await press('Select a category...');
    expect(screen.getByText('Fridge')).toBeTruthy();
    expect(screen.getByText('Shelf')).toBeTruthy();
    await press('Fridge');

    await press('Add location');
    await press('Select a market...');
    expect(screen.getByText('Corner')).toBeTruthy();
    expect(screen.getByText('Depot')).toBeTruthy();
    await press('Depot');
    await press('Select an aisle...');
    await press('Frozen');
    await press('Create Item');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Item Created!' })]);
    expect(await stored(STORAGE_KEYS.ITEMS)).toContainEqual(
      expect.objectContaining({
        name: 'Butter',
        categoryId: 'c1',
        locations: [{ marketId: 'm2', aisleId: 'a2' }],
      })
    );
  });

  it('creates nothing without a category', async () => {
    await open('pantry-items', CreateNewItem);
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Tomato Sauce'), 'Butter');

    await press('Create Item');

    expect(toasts()).toEqual([expect.objectContaining({ text2: 'Please select a category.' })]);
    expect(await stored(STORAGE_KEYS.ITEMS)).toHaveLength(2);
  });
});

describe('shopping list form', () => {
  it('offers the stored markets and items, then creates with a toast', async () => {
    await open('shopping-list', CreateNewShoppingList);
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Sunday BBQ (Optional)'), 'Party');

    await press('Select a market (or leave blank)');
    expect(screen.getByText('Corner')).toBeTruthy();
    await press('Depot');

    await press('Add Items');
    expect(screen.getByText(/Milk/)).toBeTruthy();
    await press(/Bread/);
    await press('Done');
    await act(async () => fireEvent.press(screen.getByText('Save List')));

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'List Created!' })]);
    expect(await stored(STORAGE_KEYS.SHOPPINGLISTS)).toContainEqual(
      expect.objectContaining({ name: 'Party', marketId: 'm2', itemsIds: ['i2'] })
    );
  });
});

// Brief upgrade-expo-sdk, "Lint": the first aisle's id is computed once, when the form is built.
describe('market form', () => {
  it('stores the first aisle with the id it was built with, however late it is saved', async () => {
    await open('markets', CreateNewMarket);
    const built = String(Date.now());

    jest.advanceTimersByTime(60_000);
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Supermarket Zaffari'), 'New shop');
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Beverages, Cleaning...'), 'Bakery');
    await press('Create Market');

    const markets = await stored(STORAGE_KEYS.MARKETS);
    expect(markets.at(-1).aisles).toEqual([expect.objectContaining({ id: built, name: 'Bakery' })]);
  });
});
