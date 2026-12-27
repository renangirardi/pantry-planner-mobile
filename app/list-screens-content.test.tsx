import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import Categories from 'app/categories';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';

const shared = { aisles: [], categoryId: '', createdAt: '2026-01-02T00:00:00.000Z' };
const records = [
  { ...shared, id: 'r1', name: 'Alpha' },
  { ...shared, id: 'r2', name: 'Bravo' },
];

const SCREENS = [
  {
    route: 'shopping-list',
    Screen: ShoppingLists,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    empty: 'No shopping lists found.',
    search: 'Search lists by name...',
  },
  {
    route: 'markets',
    Screen: Markets,
    key: STORAGE_KEYS.MARKETS,
    empty: 'No markets found.',
    search: 'Search by market name...',
  },
  {
    route: 'pantry-items',
    Screen: PantryItems,
    key: STORAGE_KEYS.ITEMS,
    empty: 'No items found.',
    search: 'Search by item name or brand...',
  },
  {
    route: 'categories',
    Screen: Categories,
    key: STORAGE_KEYS.CATEGORIES,
    empty: 'No categories found.',
    search: 'Search categories...',
  },
];

async function open(route: string, Screen: () => React.ReactElement) {
  await renderApp({ [`${route}/index`]: Screen });
  await visit(`/${route}`);
}

describe.each(SCREENS)('$route list screen', ({ route, Screen, key, empty, search }) => {
  it('shows the stored records', async () => {
    await seed(key, records);

    await open(route, Screen);

    expect(await screen.findByText('Alpha')).toBeTruthy();
    expect(screen.getByText('Bravo')).toBeTruthy();
    expect(screen.queryByText(empty)).toBeNull();
  });

  it('says nothing was found when there are no records', async () => {
    await open(route, Screen);

    expect(await screen.findByText(empty)).toBeTruthy();
  });

  it('shows only the records that match the search', async () => {
    await seed(key, records);
    await open(route, Screen);
    await screen.findByText('Alpha');

    await fireEvent.changeText(screen.getByPlaceholderText(search), 'brav');

    await waitFor(() => expect(screen.queryByText('Alpha')).toBeNull());
    expect(await screen.findByText('Bravo')).toBeTruthy();
  });

  it('says nothing was found when no record matches the search', async () => {
    await seed(key, records);
    await open(route, Screen);
    await screen.findByText('Alpha');

    await fireEvent.changeText(screen.getByPlaceholderText(search), 'zzz');

    expect(await screen.findByText(empty)).toBeTruthy();
  });
});
