import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import Categories from 'app/categories';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, list, press } from 'testing/edit-screens';
import { UNREADABLE, raw, repairReads, toastTitles } from 'testing/unreadable';
import { getIcon } from 'testing/lookups';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const finished = { ...list, checkedItemsIds: ['i1'] };

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(repairReads);

async function open(route: string, Screen: () => React.ReactElement, name: string) {
  await renderApp({ [`${route}/index`]: Screen });
  await visit(`/${route}`);
  await screen.findByText(name);
}

/** Opens the menu of the only list; its button has no text, so it is found by its icon. */
async function openOptions() {
  await act(async () => fireEvent.press(getIcon('more-vertical')));
}

async function confirmListDelete() {
  await openOptions();
  await press('Delete List');
  await act(async () => jest.advanceTimersByTime(300));
  await press('Delete');
}

const LIST_ACTIONS = [
  { action: 'repeat', run: () => press('Repeat List'), error: 'Error restarting the list.' },
  {
    action: 'duplicate',
    run: async () => {
      await openOptions();
      await press('Duplicate List');
    },
    error: 'Error duplicating list.',
  },
  { action: 'delete', run: confirmListDelete, error: 'Error deleting list.' },
];

describe.each(UNREADABLE)('a shopping list action after $how', ({ damage }) => {
  it.each(LIST_ACTIONS)('$action writes nothing and toasts only the error', async (spec) => {
    await seed(STORAGE_KEYS.ITEMS, items);
    await seed(SHOPPINGLISTS, [finished]);
    await open('shopping-list', ShoppingLists, finished.name);
    await damage(SHOPPINGLISTS);
    const before = await raw(SHOPPINGLISTS);
    jest.mocked(Toast.show).mockClear();

    await spec.run();

    expect(toastTitles()).toEqual([spec.error]);
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });
});

const DELETES = [
  { route: 'markets', Screen: Markets, key: STORAGE_KEYS.MARKETS },
  { route: 'pantry-items', Screen: PantryItems, key: STORAGE_KEYS.ITEMS },
  { route: 'categories', Screen: Categories, key: STORAGE_KEYS.CATEGORIES },
];
const record = { id: 'r1', name: 'Alpha', aisles: [], categoryId: '' };

describe.each(UNREADABLE)('a delete from a list after $how', ({ damage }) => {
  it.each(DELETES)('writes nothing on $route and toasts no success', async (spec) => {
    await seed(spec.key, [record]);
    await open(spec.route, spec.Screen, 'Alpha');
    await damage(spec.key);
    const before = await raw(spec.key);
    jest.mocked(Toast.show).mockClear();

    await press('Delete');
    const confirm = screen.getAllByText('Delete');
    await act(async () => fireEvent.press(confirm[confirm.length - 1]));

    expect(toastTitles()).toHaveLength(1);
    expect(toastTitles()[0]).not.toMatch(/deleted/i);
    expect(jest.mocked(Toast.show).mock.calls[0][0]).toMatchObject({
      type: expect.stringMatching(/error/i),
    });
    expect(await raw(spec.key)).toBe(before);
  });
});
