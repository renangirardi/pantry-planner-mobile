// Brief fix-late-save-navigation, characterization: an action of a list screen that ends while the
// user is still on that screen. Written before the fix, against what the code already did.
import { Text } from 'react-native';
import { act, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, list, press, pressHeld } from 'testing/edit-screens';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { openApp, records, SCREENS, typeSearch, type Spec } from 'testing/list-screens';
import { getAllIcons } from 'testing/lookups';
import { storedRecords } from 'testing/record-collections';
import { success, toasts } from 'testing/toasts';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'copied' }));

const { SHOPPINGLISTS } = STORAGE_KEYS;
const [listScreen] = SCREENS;

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

async function openList(spec: Spec) {
  const app = await openApp(spec);
  jest.mocked(Toast.show).mockClear();
  await visit(`/${spec.route}`);
  await screen.findByText('Alpha');
  return app;
}

/** Opens the menu of "Alpha", the first list. */
async function openListMenu() {
  await pressHeld(getAllIcons('more-vertical')[0]);
}

describe('"Duplicate List", with the user staying on the list screen', () => {
  it('shows the copy in the list in view when the write ends', async () => {
    const app = await openList(listScreen);
    await openListMenu();
    const write = holdWrite(SHOPPINGLISTS);
    await pressHeld(screen.getByText('Duplicate List'));
    await write.reached;
    expect(screen.queryByText('Alpha (Copy)')).toBeNull();

    await act(async () => write.finish());

    expect(await screen.findByText('Alpha (Copy)')).toBeTruthy();
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('Bravo')).toBeTruthy();
    expect(screen.queryByText('Edit List')).toBeNull();
    expect(app.getPathname()).toBe('/shopping-list');
    expect(toasts()).toEqual(success('List duplicated!'));
  });
});

/** Each opens the delete window of "Alpha", the first record. */
const openRowWindow = () => pressHeld(screen.getAllByText('Delete')[0]);
const openListWindow = async () => {
  await openListMenu();
  await press('Delete List');
  // The window opens a moment after the menu closes.
  await act(async () => jest.advanceTimersByTime(300));
};

const DELETES = [
  { open: openListWindow, title: 'Delete Shopping List', deleted: 'List deleted!' },
  { open: openRowWindow, title: 'Delete Market', deleted: 'Market Deleted' },
  { open: openRowWindow, title: 'Delete Item', deleted: 'Item deleted' },
  { open: openRowWindow, title: 'Delete Category', deleted: 'Category Deleted' },
].map((spec, index) => ({ ...SCREENS[index], ...spec }));

describe.each(DELETES)('delete on the $route list screen, with the user staying', (spec) => {
  it('removes the record from the list in view when the write ends', async () => {
    const app = await openList(spec);
    await spec.open();
    expect(screen.getByText(spec.title)).toBeTruthy();
    const write = holdWrite(spec.key);
    // The last "Delete" is the confirmation button of the window.
    await pressHeld(screen.getAllByText('Delete').at(-1)!);
    await write.reached;
    expect(screen.getByText('Alpha')).toBeTruthy();

    await act(async () => write.finish());

    expect(await screen.findByText('Bravo')).toBeTruthy();
    expect(screen.queryByText('Alpha')).toBeNull();
    expect(screen.queryByText(spec.title)).toBeNull();
    expect(app.getPathname()).toBe(`/${spec.route}`);
    expect(toasts()).toEqual(success(spec.deleted));
    expect(await storedRecords(spec.key)).toEqual([records[1]]);
  });
});

describe('"Repeat List" when the user searched while its write was held', () => {
  const finished = { ...list, checkedItemsIds: ['i1'] };

  it.each([
    { searched: 'a term that matches the list', term: 'wee' },
    { searched: 'a term that matches no list', term: 'zzz' },
  ])('opens shopping mode after $searched', async ({ term }) => {
    await seed(STORAGE_KEYS.ITEMS, items);
    await seed(SHOPPINGLISTS, [finished]);
    const app = await renderApp({
      'shopping-list/index': ShoppingLists,
      'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
    });
    jest.mocked(Toast.show).mockClear();
    await visit('/shopping-list');
    await screen.findByText(finished.name);
    const write = holdWrite(SHOPPINGLISTS);
    await pressHeld(screen.getByText('Repeat List'));
    await write.reached;
    await typeSearch(listScreen, term);
    // The search replaced the list, and its read waits for the held write.
    expect(screen.getByText(listScreen.loading)).toBeTruthy();
    expect(app.getPathname()).toBe('/shopping-list');

    await act(async () => write.finish());

    expect(app.getPathname()).toBe('/shopping-list/shop-now/l1');
    expect(screen.getByText('Shopping mode')).toBeTruthy();
    expect(toasts()).toEqual(success('List restarted!'));
    expect(await storedRecords(SHOPPINGLISTS)).toEqual([{ ...finished, checkedItemsIds: [] }]);
  });
});
