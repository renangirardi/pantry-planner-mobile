import { fireEvent, screen } from 'expo-router/testing-library';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import Categories from 'app/categories';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { everywhere } from 'testing/edit-screens';
import { UNREADABLE, repairReads } from 'testing/unreadable';

const shared = { aisles: [], categoryId: '', createdAt: '2026-01-02T00:00:00.000Z' };
const records = [{ ...shared, id: 'r1', name: 'Alpha' }];

const SCREENS = [
  {
    route: 'shopping-list',
    Screen: ShoppingLists,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    noun: 'shopping lists',
    empty: 'No shopping lists found.',
    search: 'Search lists by name...',
  },
  {
    route: 'markets',
    Screen: Markets,
    key: STORAGE_KEYS.MARKETS,
    noun: 'markets',
    empty: 'No markets found.',
    search: 'Search by market name...',
  },
  {
    route: 'pantry-items',
    Screen: PantryItems,
    key: STORAGE_KEYS.ITEMS,
    noun: 'items',
    empty: 'No items found.',
    search: 'Search by item name or brand...',
  },
  {
    route: 'categories',
    Screen: Categories,
    key: STORAGE_KEYS.CATEGORIES,
    noun: 'categories',
    empty: 'No categories found.',
    search: 'Search categories...',
  },
];

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(repairReads);

describe.each(SCREENS)('$route list screen', ({ route, Screen, key, noun, empty, search }) => {
  const failure = `Could not load your ${noun}.`;

  const expectFailure = async () => {
    expect(await screen.findByText(failure)).toBeTruthy();
    expect(
      screen.getByText('Your saved data was not changed. Please try again later.')
    ).toBeTruthy();
    expect(screen.queryByText(empty, everywhere)).toBeNull();
    expect(screen.queryByText('Alpha', everywhere)).toBeNull();
  };

  describe.each(UNREADABLE)('after $how', ({ damage }) => {
    it('drops the earlier records, says it could not load, and recovers on focus', async () => {
      await seed(key, records);
      await renderApp({ [`${route}/index`]: Screen });
      await visit(`/${route}`);
      expect(await screen.findByText('Alpha')).toBeTruthy();
      await visit('/');
      const repair = await damage(key);

      await visit(`/${route}`);
      await expectFailure();

      await visit('/');
      await repair();
      await visit(`/${route}`);
      expect(await screen.findByText('Alpha')).toBeTruthy();
      expect(screen.queryByText(failure)).toBeNull();
    });

    it('says it could not load on the first visit', async () => {
      await seed(key, records);
      await damage(key);
      await renderApp({ [`${route}/index`]: Screen });

      await visit(`/${route}`);

      await expectFailure();
    });

    it('says it could not load when the read of a search fails', async () => {
      await seed(key, records);
      await renderApp({ [`${route}/index`]: Screen });
      await visit(`/${route}`);
      await screen.findByText('Alpha');
      await damage(key);

      await fireEvent.changeText(screen.getByPlaceholderText(search), 'alp');

      await expectFailure();
    });
  });
});
