import { act, fireEvent, screen } from 'expo-router/testing-library';

import EditItem from 'app/pantry-items/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'created-id' }));

const item = { id: 'i1', name: 'Milk', categoryId: 'c1', locations: [] };
const press = async (text: string) => fireEvent.press(await screen.findByText(text));

describe('edit item screen shortcut windows', () => {
  beforeEach(async () => {
    await seed(STORAGE_KEYS.CATEGORIES, [{ id: 'c1', name: 'Fridge' }]);
    await seed(STORAGE_KEYS.ITEMS, [item]);
    await renderApp({ 'pantry-items/[id]/index': EditItem });
    await visit('/pantry-items/i1');
    await fireEvent.changeText(await screen.findByDisplayValue('Milk'), 'Typed name');
  });

  it('keeps the typed name and offers a category created in the shortcut window', async () => {
    await press('Fridge');
    await press('Register New Category');
    await fireEvent.changeText(await screen.findByPlaceholderText('Ex: Dairy & Eggs'), 'Bakery');
    await act(async () => fireEvent.press(screen.getByText('Create Category')));

    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
    await press('Fridge');
    expect(await screen.findByText('Bakery')).toBeTruthy();
  });

  it('keeps the typed name and offers a market created in the shortcut window', async () => {
    await press('Add location');
    await press('Select a market...');
    await press('Register New Market');
    await fireEvent.changeText(
      await screen.findByPlaceholderText('Ex: Supermarket Zaffari'),
      'New shop'
    );
    await act(async () => fireEvent.press(screen.getByText('Create Market')));

    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
    await press('Select a market...');
    expect(await screen.findByText('New shop')).toBeTruthy();
  });
});
