// Brief fix-removed-item-checks, through the real shopping mode screen: an item removed in the
// Add window loses its check. The list has Milk and Bread. Stored lists: shop-now-progress.test.tsx.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from 'services/storage';
import { visit } from 'testing/app-router';
import { list, press } from 'testing/edit-screens';
import { raw, repairReads } from 'testing/unreadable';
import { PATH, both, checked, notice, open, storedList } from 'testing/shop-mode';

const { SHOPPINGLISTS } = STORAGE_KEYS;
// The brand in parentheses is written only in the Add window, never in the list behind it.
const MILK_OPTION = /\(Farm\)/;
const milkChecked = { ...both, checkedItemsIds: ['i1'] };
/** A stored list whose `checkedItemsIds` is not the array the type promises. */
const withChecks = (checkedItemsIds: unknown) =>
  ({ ...both, checkedItemsIds }) as unknown as typeof list;

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

/** Adds or removes Milk in the Add window, and closes it. */
async function toggleMilk() {
  await press('Add Items');
  await press(MILK_OPTION);
  await press('Done');
}

describe('removing and adding in shopping mode', () => {
  it('criterion 1: removing the only checked item leaves nothing checked', async () => {
    await open(milkChecked);

    await toggleMilk();

    expect(await storedList()).toMatchObject({ itemsIds: ['i2'], checkedItemsIds: [] });
    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText("Let's get everything.")).toBeTruthy();
    await press('End Shopping Early');
    expect(screen.getByText('You still have 1 items left. End anyway?')).toBeTruthy();
  });

  it('criterion 1: removing one of two checked items keeps the check of the other', async () => {
    await open({ ...both, checkedItemsIds: ['i1', 'i2'] });

    await toggleMilk();

    expect(await storedList()).toMatchObject({ itemsIds: ['i2'], checkedItemsIds: ['i2'] });
    expect(screen.getByText('1 of 1 items')).toBeTruthy();
    expect(screen.getByText('All done!')).toBeTruthy();
    expect(screen.getByText('Finish Shopping!')).toBeTruthy();
  });

  it('criterion 2: an item removed and added again is unchecked', async () => {
    await open(milkChecked);
    await toggleMilk();

    await toggleMilk();

    expect(await storedList()).toMatchObject({ itemsIds: ['i2', 'i1'], checkedItemsIds: [] });
    expect(screen.getByText('0 of 2 items')).toBeTruthy();
  });

  it('criterion 2: an added item with an old check stored is unchecked', async () => {
    await open({ ...list, itemsIds: ['i2'], checkedItemsIds: ['i1'] });

    await toggleMilk();

    expect(await storedList()).toMatchObject({ itemsIds: ['i2', 'i1'], checkedItemsIds: [] });
    expect(screen.getByText('0 of 2 items')).toBeTruthy();
  });

  it('leaves an item unchecked after two quick taps in the Add window', async () => {
    await open(milkChecked);
    await press('Add Items');
    const milk = screen.getByText(MILK_OPTION);

    await act(async () => {
      void fireEvent.press(milk);
      void fireEvent.press(milk);
    });

    expect(await storedList()).toMatchObject({ itemsIds: ['i2', 'i1'], checkedItemsIds: [] });
    expect(screen.getByText('0 of 2 items')).toBeTruthy();
  });

  it('leaves no check after the last item is removed', async () => {
    await open({ ...list, checkedItemsIds: ['i1'] });

    await toggleMilk();

    expect(await storedList()).toMatchObject({ itemsIds: [], checkedItemsIds: [] });
    expect(screen.getByText('0 of 0 items')).toBeTruthy();
  });
});

describe('a removal whose save is refused', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

  async function removeMilkRefused() {
    await open(milkChecked);
    jest
      .mocked(AsyncStorage.setItem)
      .mockImplementation(() => Promise.reject(new Error('disk full')));
    const before = await raw(SHOPPINGLISTS);
    await toggleMilk();
    expect(await raw(SHOPPINGLISTS)).toBe(before);
  }

  it('shows the item removed and unchecked, with the notice', async () => {
    await removeMilkRefused();

    expect(screen.queryByText(/Milk/)).toBeNull();
    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
  });

  it('stores the removal of the item and of its check with the next save', async () => {
    await removeMilkRefused();
    repairReads();

    await press(/Bread/);

    expect(await storedList()).toMatchObject({ itemsIds: ['i2'], checkedItemsIds: ['i2'] });
  });

  it('brings the item and its check back when left before that', async () => {
    await removeMilkRefused();

    await visit('/');
    repairReads();
    await visit(PATH);

    expect(await screen.findByText('1 of 2 items')).toBeTruthy();
    expect(await checked()).toEqual(['i1']);
  });
});

describe('shopping mode on an imported list', () => {
  it.each([
    { how: 'missing', value: undefined },
    { how: 'null', value: null },
  ])('adds, removes and saves with `checkedItemsIds` $how', async ({ value }) => {
    await open(withChecks(value));
    expect(screen.getByText('0 of 2 items')).toBeTruthy();

    await toggleMilk();
    expect(await storedList()).toMatchObject({ itemsIds: ['i2'], checkedItemsIds: [] });
    await toggleMilk();

    expect(await storedList()).toMatchObject({ itemsIds: ['i2', 'i1'], checkedItemsIds: [] });
  });

  it('counts a repeated check once, and unchecking removes every copy', async () => {
    await open({ ...both, checkedItemsIds: ['i1', 'i1'] });
    expect(screen.getByText('1 of 2 items')).toBeTruthy();

    await press(/Milk/);

    expect(await checked()).toEqual([]);
    expect(screen.getByText('0 of 2 items')).toBeTruthy();
  });

  it('can complete a list with a repeated id in `itemsIds`', async () => {
    await open({ ...both, itemsIds: ['i1', 'i1', 'i2'], checkedItemsIds: ['i1'] });
    expect(screen.getByText('2 of 3 items')).toBeTruthy();

    await press(/Bread/);

    expect(screen.getByText('3 of 3 items')).toBeTruthy();
    expect(screen.getByText('All done!')).toBeTruthy();
  });
});
