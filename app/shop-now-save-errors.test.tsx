// Brief fix-silent-save-errors, through the real shopping mode screen. The list has Milk, with
// quantity "2 un", and Bread, nothing checked. The order of results: shop-now-save-order.test.tsx.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

import { STORAGE_KEYS } from 'services/storage';
import { visit } from 'testing/app-router';
import { list, press } from 'testing/edit-screens';
import { UNREADABLE, raw, repairReads } from 'testing/unreadable';
import {
  PATH,
  READ_LOG,
  REFUSED,
  WRITE_LOG,
  checked,
  expectLogged,
  notice,
  open,
  storedList,
  toasts,
} from 'testing/shop-mode';

const { SHOPPINGLISTS } = STORAGE_KEYS;
// The brand in parentheses is written only in the Add window, never in the list behind it.
const BREAD_OPTION = /\(Oven\)/;

const setItem = jest.mocked(AsyncStorage.setItem);
const refuseWrites = () =>
  void setItem.mockImplementation(() => Promise.reject(new Error('disk full')));
/** Each refuses every save until repaired; `logged` proves that the stubbed failure happened. */
const REFUSALS = [
  {
    how: 'a failed write',
    logged: WRITE_LOG,
    refuse: async () => {
      refuseWrites();
      return repairReads;
    },
  },
  ...UNREADABLE.map(({ how, damage }) => ({
    how,
    logged: READ_LOG,
    refuse: () => damage(SHOPPINGLISTS),
  })),
];

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

const typeQuantity = async (from: string, to: string) =>
  act(async () => fireEvent.changeText(screen.getByDisplayValue(from), to));

describe.each(REFUSALS)('shopping mode when saves are refused by $how', ({ refuse, logged }) => {
  it('criterion 1: a refused check is reported and kept', async () => {
    await open();
    await refuse();
    const before = await raw(SHOPPINGLISTS);

    await press(/Milk/); // rejects, and fails the test, if the handler does

    expectLogged(logged);
    expect(await raw(SHOPPINGLISTS)).toBe(before);
    expect(screen.getByText('1 of 2 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
    expect(toasts()).toEqual([REFUSED]);
  });

  it('criterion 2: the next successful save stores the refused check too', async () => {
    await open();
    const repair = await refuse();
    await press(/Milk/);
    expectLogged(logged);
    await repair();

    await press(/Bread/);

    expect(await checked()).toEqual(['i1', 'i2']);
    expect(notice()).toBeNull();
    expect(toasts()).toEqual([REFUSED]);
  });

  it('criterion 2: a refused second check leaves only the first one stored', async () => {
    await open();
    await press(/Milk/);
    expect(await checked()).toEqual(['i1']);
    const repair = await refuse();
    const before = await raw(SHOPPINGLISTS);

    await press(/Bread/);

    expectLogged(logged);
    expect(await raw(SHOPPINGLISTS)).toBe(before);
    expect(screen.getByText('2 of 2 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
    expect(toasts()).toEqual([REFUSED]);
    await repair();
    expect(await checked()).toEqual(['i1']);
  });

  it('criterion 4: a refused save in the Add window keeps items and quantities', async () => {
    await open();
    const repair = await refuse();
    const before = await raw(SHOPPINGLISTS);
    await press('Add Items');

    await press(BREAD_OPTION);
    await typeQuantity('2 un', '3 un');
    await press('Done');

    expectLogged(logged);
    expect(await raw(SHOPPINGLISTS)).toBe(before);
    expect(screen.getByText('3 un • Milk')).toBeTruthy();
    expect(screen.queryByText(/Bread/)).toBeNull();
    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
    expect(toasts()).toEqual([REFUSED, REFUSED]);

    await repair();
    await press(/Milk/);
    expect(await storedList()).toEqual({
      ...list,
      checkedItemsIds: ['i1'],
      itemQuantities: { i1: '3 un' },
    });
    expect(notice()).toBeNull();
    expect(toasts()).toHaveLength(2);
  });

  it('criterion 5: leaving and coming back shows the stored checks and no notice', async () => {
    await open();
    await press(/Bread/);
    const repair = await refuse();
    await press(/Milk/);
    expectLogged(logged);
    expect(notice()).toBeTruthy();

    await visit('/');
    await repair();
    jest.mocked(Toast.show).mockClear();
    await visit(PATH);

    expect(await screen.findByText('1 of 2 items')).toBeTruthy();
    expect(await checked()).toEqual(['i2']);
    expect(notice()).toBeNull();
    expect(toasts()).toEqual([]);
  });
});

it('criterion 3: neither save of the Add window drops a check', async () => {
  await open();
  await press(/Milk/);
  await press('Add Items');
  setItem.mockClear();

  await press(BREAD_OPTION);

  expect(setItem).toHaveBeenCalledTimes(1);
  expect(await checked()).toEqual(['i1']);
  await press('Done');
  expect(setItem).toHaveBeenCalledTimes(2);
  expect(await checked()).toEqual(['i1']);
});

describe('shopping mode, later changes and quick taps', () => {
  it('stores both checks tapped before the screen rendered again', async () => {
    await open();
    const milk = screen.getByText(/Milk/);
    const bread = screen.getByText(/Bread/);

    await act(async () => {
      void fireEvent.press(milk);
      void fireEvent.press(bread);
    });

    expect(screen.getByText('2 of 2 items')).toBeTruthy();
    expect(await checked()).toEqual(['i1', 'i2']);
  });

  it('toasts each change while storage stays broken, and keeps the notice', async () => {
    await open();
    refuseWrites();

    await press(/Milk/);
    await press(/Bread/);
    await press(/Milk/);

    expectLogged(WRITE_LOG);
    expect(toasts()).toEqual([REFUSED, REFUSED, REFUSED]);
    expect(screen.getByText('1 of 2 items')).toBeTruthy();
    expect(notice()).toBeTruthy();
    // The "Finish" dialog stores nothing, so the notice stays until it is confirmed.
    await press('End Shopping Early');
    expect(notice()).toBeTruthy();
  });

  it('removes the notice when unchecking after a refused check works', async () => {
    await open();
    refuseWrites();
    await press(/Milk/);
    expect(notice()).toBeTruthy();
    repairReads();

    await press(/Milk/);

    expect(await checked()).toEqual([]);
    expect(notice()).toBeNull();
  });

  it('stores a refused last change on "Done", with no other change in the Add window', async () => {
    await open();
    refuseWrites();
    await press(/Milk/);
    expectLogged(WRITE_LOG);
    repairReads();
    await press('Add Items');

    await press('Done');

    expect(await checked()).toEqual(['i1']);
    expect(notice()).toBeNull();
  });

  it('keeps an item whose addition was refused, and stores it on "Done"', async () => {
    await open(list);
    refuseWrites();
    await press('Add Items');
    await press(BREAD_OPTION);
    expectLogged(WRITE_LOG);
    expect(screen.getByText('0 of 2 items')).toBeTruthy();
    expect((await storedList()).itemsIds).toEqual(['i1']);
    repairReads();

    await press('Done');

    expect((await storedList()).itemsIds).toEqual(['i1', 'i2']);
    expect(notice()).toBeNull();
    expect(toasts()).toEqual([REFUSED]);
  });
});
