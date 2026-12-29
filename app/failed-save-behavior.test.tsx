// What a failed save and a delete closed by its X did before fix-false-save-success.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, stored, visit } from 'testing/app-router';
import { EDIT_SCREENS, list, press, routeOf, seedAll } from 'testing/edit-screens';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { getNearestIcon } from 'testing/lookups';
import { toasts } from 'testing/toasts';
import { raw } from 'testing/unreadable';

const { SHOPPINGLISTS } = STORAGE_KEYS;

const errorToast = (text1: string, text2: string) => ({ type: 'customError', text1, text2 });

const refuseNextWrite = () =>
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

const SPECS = [
  { screenName: 'list', saveError: 'Error saving list', deleted: 'List Deleted!' },
  { screenName: 'market', saveError: 'Error saving market', deleted: 'Market Deleted' },
  { screenName: 'item', saveError: 'Error saving item', deleted: 'Item Deleted!' },
  { screenName: 'category', saveError: 'Error', deleted: 'Category Deleted' },
].map((spec) => ({ ...EDIT_SCREENS.find((s) => s.screenName === spec.screenName)!, ...spec }));

describe.each(SPECS)('edit $screenName screen', (spec) => {
  const [first] = spec.earlier.values;
  let app: Awaited<ReturnType<typeof renderApp>>;

  const open = async () => {
    app = await renderApp({ [routeOf(spec)]: spec.Screen });
    await visit(`/${spec.route}`);
    await visit(`/${spec.route}/${spec.record.id}`);
    await screen.findByDisplayValue(first);
    jest.mocked(Toast.show).mockClear();
  };

  const failToSave = async () => {
    await open();
    await fireEvent.changeText(screen.getByDisplayValue(first), 'Renamed');
    refuseNextWrite();
    await press(spec.update);
  };

  it('shows exactly one error toast, with its full text, when the write fails', async () => {
    await failToSave();

    expect(toasts()).toEqual([errorToast(spec.saveError, 'Something went wrong.')]);
  });

  it('saves when the update button is pressed again after a failed write', async () => {
    await failToSave();

    await press(spec.update);

    expect(await stored(spec.key)).toContainEqual(
      expect.objectContaining({ id: spec.record.id, name: 'Renamed' })
    );
    expect(app.getPathname()).toBe(`/${spec.route}`);
  });

  it('lets the X close the delete dialog while the delete runs, which then ends as usual', async () => {
    await open();
    const write = holdWrite(spec.key);
    await press('Delete');
    // The last "Delete" is the confirmation button of the dialog. A press resolves only when its
    // handler does, so this one is not waited for.
    await act(async () => void fireEvent.press(screen.getAllByText('Delete').at(-1)!));
    await write.reached;

    await fireEvent.press(getNearestIcon(screen.getByText(spec.deleteTitle), 'x'));

    expect(screen.queryByText(spec.deleteTitle)).toBeNull();
    expect(screen.getByText(spec.update)).toBeTruthy();
    expect(toasts()).toEqual([]);

    await act(async () => write.finish());

    const ids = (await stored(spec.key)).map((record: { id: string }) => record.id);
    expect(ids).not.toContain(spec.record.id);
    expect(toasts()).toEqual([
      expect.objectContaining({ type: 'customSuccess', text1: spec.deleted }),
    ]);
    // Categories call router.back(), which returns home; the others go to their list.
    expect(app.getPathname()).toBe(spec.route === 'categories' ? '/' : `/${spec.route}`);
  });
});

describe('"Repeat List" when the write fails', () => {
  const finished = { ...list, checkedItemsIds: ['i1'] };

  it('shows one error toast, stays on the list screen and keeps the list', async () => {
    await AsyncStorage.setItem(SHOPPINGLISTS, JSON.stringify([finished]));
    const app = await renderApp({
      'shopping-list/index': ShoppingLists,
      'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
    });
    await visit('/shopping-list');
    await screen.findByText(finished.name);
    const before = await raw(SHOPPINGLISTS);
    jest.mocked(Toast.show).mockClear();
    refuseNextWrite();

    await press('Repeat List');

    expect(toasts()).toEqual([errorToast('Error restarting the list.', 'Please try again.')]);
    expect(app.getPathname()).toBe('/shopping-list');
    expect(screen.getByText(finished.name)).toBeTruthy();
    expect(screen.getByText('Repeat List')).toBeTruthy();
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });
});
