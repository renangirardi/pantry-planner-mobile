// Criteria 3, 4 and 6 of fix-false-save-success, through the list screen and shopping mode.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShoppingLists from 'app/shopping-list';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { holdReads, items, list, press } from 'testing/edit-screens';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { getIcon, getNearestIcon } from 'testing/lookups';
import { both, notice, open, tap, toasts } from 'testing/shop-mode';
import { raw, rejectReads, repairReads } from 'testing/unreadable';

const { SHOPPINGLISTS } = STORAGE_KEYS;
// The brand in parentheses is written only in the Add window, never in the list behind it.
const BREAD_OPTION = /\(Oven\)/;

const errorToast = (text1: string, text2: string) => ({ type: 'customError', text1, text2 });
const GONE = 'This list no longer exists.';
const NOT_RESTARTED = errorToast('Error restarting the list.', GONE);
const NOT_SAVED = errorToast('Error saving list', GONE);

/** Takes l1 out of the storage, behind the back of the screen. */
const removeList = () => seed(SHOPPINGLISTS, []);

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

afterEach(() => {
  releaseStorage();
  repairReads();
  jest.restoreAllMocks();
});

describe('"Repeat List"', () => {
  const finished = { ...list, checkedItemsIds: ['i1'] };
  let app: Awaited<ReturnType<typeof renderApp>>;

  beforeEach(async () => {
    await seed(STORAGE_KEYS.ITEMS, items);
    await seed(SHOPPINGLISTS, [finished]);
    app = await renderApp({
      'shopping-list/index': ShoppingLists,
      'shopping-list/shop-now/[id]/index': () => <Text>Shopping mode</Text>,
    });
    await visit('/shopping-list');
    await screen.findByText(finished.name);
    jest.mocked(Toast.show).mockClear();
  });

  it('criterion 3: does not restart a missing list', async () => {
    await removeList();
    const before = await raw(SHOPPINGLISTS);

    await press('Repeat List');

    expect(toasts()).toEqual([NOT_RESTARTED]);
    expect(await raw(SHOPPINGLISTS)).toBe(before);
    expect(app.getPathname()).toBe('/shopping-list');
  });

  it('does not claim success when pressed while the list is being deleted', async () => {
    const write = holdWrite(SHOPPINGLISTS);
    await act(async () => fireEvent.press(getIcon('more-vertical')));
    await press('Delete List');
    await act(async () => jest.advanceTimersByTime(300));
    await act(async () => void fireEvent.press(screen.getByText('Delete')));
    await write.reached;
    await fireEvent.press(getNearestIcon(screen.getByText('Delete Shopping List'), 'x'));
    await tap('Repeat List');

    await act(async () => write.finish());

    expect(toasts()).toEqual([
      expect.objectContaining({ type: 'customSuccess', text1: 'List deleted!' }),
      NOT_RESTARTED,
    ]);
    expect(await raw(SHOPPINGLISTS)).toBe('[]');
    expect(app.getPathname()).toBe('/shopping-list');
  });

  it('criterion 6: an unreadable collection keeps "Please try again."', async () => {
    rejectReads(SHOPPINGLISTS);

    await press('Repeat List');

    expect(toasts()).toEqual([errorToast('Error restarting the list.', 'Please try again.')]);
  });
});

describe('shopping mode on a list that was removed', () => {
  let before: string | null;

  beforeEach(async () => {
    await open();
    await removeList();
    before = await raw(SHOPPINGLISTS);
  });

  it('criterion 4: a check says the list is gone and stays on screen', async () => {
    await press(/Milk/);

    expect(toasts()).toEqual([NOT_SAVED]);
    expect(screen.getByText('1 of 2 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });

  it('criterion 4: removing an item in the Add window says the list is gone', async () => {
    await press('Add Items');

    await press(BREAD_OPTION);

    expect(toasts()).toEqual([NOT_SAVED]);
    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });

  it('criterion 4: "Done" in the Add window says the list is gone', async () => {
    await press('Add Items');

    await press('Done');

    expect(toasts()).toEqual([NOT_SAVED]);
    expect(notice()).toBeTruthy();
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });

  it('shows the error where the user is, when they left before it arrived', async () => {
    const { held, restore } = holdReads(SHOPPINGLISTS);
    await tap(/Milk/);
    restore();
    await visit('/');

    await held[0].finish();

    expect(toasts()).toEqual([NOT_SAVED]);
    expect(screen.getByText('Blank screen')).toBeTruthy();
  });
});

describe('two saves in a row, the older one finding the list gone', () => {
  /** Both saves read the storage one after the other; each read is ended by the test. */
  async function checkBoth() {
    await open();
    await removeList();
    const reads = holdReads(SHOPPINGLISTS);
    await tap(/Milk/);
    await tap(/Bread/);
    expect(reads.held).toHaveLength(1);
    return reads;
  }

  it('shows nothing when the newer one stores the list, which was restored', async () => {
    const { held, restore } = await checkBoth();
    await seed(SHOPPINGLISTS, [both]);

    await held[0].finish();
    restore();
    await held[1].finish();

    expect(toasts()).toEqual([]);
    expect(notice()).toBeNull();
    expect(JSON.parse((await raw(SHOPPINGLISTS))!)[0].checkedItemsIds).toEqual(['i1', 'i2']);
  });

  it('shows one toast when the newer one finds it gone too', async () => {
    const { held, restore } = await checkBoth();

    await held[0].finish();
    expect(toasts()).toEqual([]);
    restore();
    await held[1].finish();

    expect(toasts()).toEqual([NOT_SAVED]);
    expect(notice()).toBeTruthy();
  });
});
