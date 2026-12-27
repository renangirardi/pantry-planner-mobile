import { act, fireEvent, screen } from 'expo-router/testing-library';

import EditShoppingList from 'app/shopping-list/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'created-id' }));

const list = {
  id: 'l1',
  name: 'Week',
  marketId: '',
  itemsIds: ['i1'],
  checkedItemsIds: ['i1'],
  createdAt: '2026-01-02T00:00:00.000Z',
};
const press = async (text: string) => fireEvent.press(await screen.findByText(text));

describe('edit list screen', () => {
  beforeEach(async () => {
    await seed(STORAGE_KEYS.ITEMS, [{ id: 'i1', name: 'Milk', categoryId: 'c1', locations: [] }]);
    await seed(STORAGE_KEYS.CATEGORIES, [{ id: 'c1', name: 'Fridge' }]);
    await seed(STORAGE_KEYS.SHOPPINGLISTS, [list]);
    await renderApp({ 'shopping-list/[id]/index': EditShoppingList });
    await visit('/shopping-list/l1');
    await fireEvent.changeText(await screen.findByDisplayValue('Week'), 'Typed name');
  });

  it('keeps checkedItemsIds and createdAt when saving', async () => {
    await act(async () => fireEvent.press(screen.getByText('Update List')));

    expect((await stored(STORAGE_KEYS.SHOPPINGLISTS))[0]).toMatchObject({
      name: 'Typed name',
      checkedItemsIds: ['i1'],
      createdAt: list.createdAt,
    });
  });

  it('keeps the typed name and offers a market created in the shortcut window', async () => {
    await press('Select a market (or leave blank)');
    await press('Register New Market');
    await fireEvent.changeText(
      await screen.findByPlaceholderText('Ex: Supermarket Zaffari'),
      'New shop'
    );
    await act(async () => fireEvent.press(screen.getByText('Create Market')));

    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
    await press('Select a market (or leave blank)');
    expect(await screen.findByText('New shop')).toBeTruthy();
  });

  it('keeps the typed name and offers an item created in the shortcut window', async () => {
    await press('Add Items');
    await press('Register New Item');
    await fireEvent.changeText(await screen.findByPlaceholderText('Ex: Tomato Sauce'), 'Bread');
    await press('Select a category...');
    await press('Fridge');
    await act(async () => fireEvent.press(screen.getByText('Create Item')));

    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
    await press('Add Items');
    expect(await screen.findByText(/Bread/)).toBeTruthy();
  });
});
