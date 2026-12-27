import { screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditItem from 'app/pantry-items/[id]';
import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { items, list, press, seedAll } from 'testing/edit-screens';
import { toastTitles } from 'testing/unreadable';

// The state an old backup leaves on a new phone: the item's category is not stored.
const orphan = { ...items[0], categoryId: 'gone' };

beforeEach(async () => {
  await seedAll();
  await seed(STORAGE_KEYS.ITEMS, [orphan, items[1]]);
});

describe('an item whose category does not exist', () => {
  it('is under Other Items when shopping without a market', async () => {
    const record = { ...list, marketId: '', itemsIds: ['i1', 'i2'], itemQuantities: {} };
    await seed(STORAGE_KEYS.SHOPPINGLISTS, [record]);
    await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
    await visit('/shopping-list/shop-now/l1');
    await screen.findByText('Other Items');

    const shown = screen
      .getAllByText(/^(Shelf|Bread|Other Items|Milk)$/)
      .map((node) => [node.props.children].flat().join(''));

    expect(shown).toEqual(['Shelf', 'Bread', 'Other Items', 'Milk']);
  });

  it('asks for a category in its form and keeps the stored one on save', async () => {
    await renderApp({ 'pantry-items/[id]/index': EditItem });
    // The spy outlives each test; only this test's toasts may count.
    jest.mocked(Toast.show).mockClear();
    await visit('/pantry-items/i1');
    // The market label comes with the categories, so both are loaded.
    await screen.findByText(/Corner/);
    expect(screen.getByText('Select a category...')).toBeTruthy();

    await press('Update Item');

    expect(toastTitles()).toEqual(['Item Updated!']);
    const saved = await stored(STORAGE_KEYS.ITEMS);
    expect(saved).toHaveLength(2);
    expect(saved).toEqual(expect.arrayContaining([orphan, items[1]]));
  });
});
