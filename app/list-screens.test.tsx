import { act, fireEvent, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import Categories from 'app/categories';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { getAllIcons } from 'testing/lookups';

const record = {
  id: 'r1',
  name: 'Added later',
  aisles: [],
  categoryId: '',
  locations: [],
  marketId: '',
  itemsIds: [],
  checkedItemsIds: [],
  createdAt: '2026-01-02T00:00:00.000Z',
};

const SCREENS = [
  { route: 'shopping-list', Screen: ShoppingLists, key: STORAGE_KEYS.SHOPPINGLISTS },
  { route: 'markets', Screen: Markets, key: STORAGE_KEYS.MARKETS },
  { route: 'pantry-items', Screen: PantryItems, key: STORAGE_KEYS.ITEMS },
  { route: 'categories', Screen: Categories, key: STORAGE_KEYS.CATEGORIES },
];

describe.each(SCREENS)('$route list screen', ({ route, Screen, key }) => {
  it('reads the records again when status changes while focused', async () => {
    await renderApp({ [`${route}/index`]: Screen });
    await visit(`/${route}`);
    await seed(key, [record]);
    expect(screen.queryByText(/Added later/)).toBeNull();

    await act(async () => router.setParams({ status: 'duplicated' }));

    expect(await screen.findByText(/Added later/)).toBeTruthy();
  });
});

describe('"Edit List" in the menu of a list', () => {
  it('opens the edit screen of that list', async () => {
    await seed(STORAGE_KEYS.SHOPPINGLISTS, [record]);
    const app = await renderApp({
      'shopping-list/index': ShoppingLists,
      'shopping-list/[id]/index': () => <></>,
    });
    await visit('/shopping-list');
    await screen.findByText('Added later');
    await act(async () => fireEvent.press(getAllIcons('more-vertical')[0]));

    await act(async () => fireEvent.press(screen.getByText('Edit List')));

    expect(app.getPathname()).toBe('/shopping-list/r1');
  });
});
