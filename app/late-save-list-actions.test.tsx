// Brief fix-late-save-navigation, criterion 4: an action of a list screen stays on it.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { everywhere, items as pantry, list, press, pressHeld } from 'testing/edit-screens';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { records, SCREENS, type Spec } from 'testing/list-screens';
import { getAllIcons, getNearestIcon } from 'testing/lookups';
import { storedRecords } from 'testing/record-collections';
import { success, toasts } from 'testing/toasts';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'copied' }));

const { SHOPPINGLISTS } = STORAGE_KEYS;

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

describe('"Repeat List" of Week, when the user opened shopping mode for Party', () => {
  const week = { ...list, checkedItemsIds: ['i1'] };
  const party = { ...list, id: 'l2', name: 'Party', itemsIds: ['i1', 'i2'] };

  it('keeps Party open, says "List restarted!" and stores Week with no checks', async () => {
    await seed(STORAGE_KEYS.ITEMS, pantry);
    await seed(SHOPPINGLISTS, [week, party]);
    const app = await renderApp({
      'shopping-list/index': ShoppingLists,
      'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
    });
    jest.mocked(Toast.show).mockClear();
    await visit('/shopping-list');
    await screen.findByText('Week');
    const write = holdWrite(SHOPPINGLISTS);
    await pressHeld(screen.getByText('Repeat List'));
    await write.reached;
    await visit('/shopping-list/shop-now/l2');

    await act(async () => write.finish());

    expect(app.getPathname()).toBe('/shopping-list/shop-now/l2');
    expect(toasts()).toEqual(success('List restarted!'));
    expect(await storedRecords(SHOPPINGLISTS)).toEqual([{ ...week, checkedItemsIds: [] }, party]);
  });
});

describe('a menu of Party still open over shopping mode, which "Repeat List" of Week opened', () => {
  const week = { ...list, checkedItemsIds: ['i1'] };
  const party = { ...list, id: 'l2', name: 'Party', itemsIds: ['i1', 'i2'] };

  it('copies Party from "Duplicate List" there, and leaves shopping mode as it is', async () => {
    await seed(STORAGE_KEYS.ITEMS, pantry);
    await seed(SHOPPINGLISTS, [party, week]);
    const app = await renderApp({
      'shopping-list/index': ShoppingLists,
      'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
    });
    jest.mocked(Toast.show).mockClear();
    await visit('/shopping-list');
    await screen.findByText('Party');
    const write = holdWrite(SHOPPINGLISTS);
    await pressHeld(screen.getByText('Repeat List'));
    await write.reached;
    // Party is the first list on the screen.
    await pressHeld(getAllIcons('more-vertical')[0]);
    await act(async () => write.finish());
    expect(app.getPathname()).toBe('/shopping-list/shop-now/l1');
    const shopping = app.getPathnameWithParams();
    jest.mocked(Toast.show).mockClear();

    // The list screen is out of view, and its menu is still mounted.
    await pressHeld(screen.getByText('Duplicate List', everywhere));

    expect(await storedRecords(SHOPPINGLISTS)).toContainEqual(
      expect.objectContaining({ id: 'copied', name: 'Party (Copy)' })
    );
    expect(toasts()).toEqual(success('List duplicated!'));
    expect(app.getPathnameWithParams()).toBe(shopping);
  });
});

const [lists, markets, items, categories] = SCREENS;

/** Opens the menu of "Alpha", the first list. */
const openListMenu = () => pressHeld(getAllIcons('more-vertical')[0]);

/** The delete window of "Alpha", the first record, on a market, item or category screen. */
const openRowWindow = () => pressHeld(screen.getAllByText('Delete')[0]);
const openListWindow = async () => {
  await openListMenu();
  await press('Delete List');
  // The window opens a moment after the menu closes.
  await act(async () => jest.advanceTimersByTime(300));
};
const confirm = () => pressHeld(screen.getAllByText('Delete').at(-1)!);
const closeWith = (title: string) => async () => {
  await fireEvent.press(getNearestIcon(screen.getByText(title), 'x'));
};

const deletion = (spec: Spec, open: () => Promise<unknown>, title: string, toast: string) => ({
  ...spec,
  action: 'a delete',
  open,
  start: confirm,
  close: closeWith(title),
  toast,
  after: ['Bravo'],
});

const ACTIONS = [
  {
    ...lists,
    action: '"Duplicate List"',
    open: openListMenu,
    start: () => pressHeld(screen.getByText('Duplicate List')),
    // Found by an option: the menu's title repeats the name of the list.
    close: closeWith('Edit List'),
    toast: 'List duplicated!',
    after: ['Alpha', 'Alpha (Copy)', 'Bravo'],
  },
  deletion(lists, openListWindow, 'Delete Shopping List', 'List deleted!'),
  deletion(markets, openRowWindow, 'Delete Market', 'Market Deleted'),
  deletion(items, openRowWindow, 'Delete Item', 'Item deleted'),
  deletion(categories, openRowWindow, 'Delete Category', 'Category Deleted'),
].map((spec) => ({ ...spec, other: spec.route === 'markets' ? categories : markets }));

/** Stores "Alpha" and "Bravo" for both screens, under ids that do not collide. */
async function openBoth(spec: (typeof ACTIONS)[number]) {
  await seed(spec.key, records);
  await seed(spec.other.key, [{ ...records[0], id: 'o1', name: 'Other record' }]);
  const app = await renderApp({
    [`${spec.route}/index`]: spec.Screen,
    [`${spec.other.route}/index`]: spec.other.Screen,
  });
  jest.mocked(Toast.show).mockClear();
  await visit(`/${spec.route}`);
  await screen.findByText('Alpha');
  return app;
}

describe.each(ACTIONS)('$action on the $route screen, after the user left', (spec) => {
  it('writes no status on the other screen, and the first list is up to date', async () => {
    const app = await openBoth(spec);
    await spec.open();
    const write = holdWrite(spec.key);
    await spec.start();
    await write.reached;
    await spec.close();
    await visit(`/${spec.other.route}`);
    expect(screen.getByText(spec.other.loading)).toBeTruthy();

    await act(async () => write.finish());

    expect(await screen.findByText('Other record')).toBeTruthy();
    expect(app.getPathnameWithParams()).toBe(`/${spec.other.route}`);
    expect(toasts()).toEqual(success(spec.toast));

    await visit(`/${spec.route}`);
    expect(await screen.findByText('Bravo')).toBeTruthy();
    for (const name of ['Alpha', 'Alpha (Copy)']) {
      expect(screen.queryAllByText(name)).toHaveLength(spec.after.includes(name) ? 1 : 0);
    }
  });
});
