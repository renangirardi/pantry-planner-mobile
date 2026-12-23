// Brief fix-silent-save-errors, through the real shopping mode screen. The list has Milk, with
// quantity "2 un", and Bread, nothing checked.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { holdReads, list, press, seedAll } from 'testing/edit-screens';
import { UNREADABLE, raw, repairReads } from 'testing/unreadable';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const both = { ...list, itemsIds: ['i1', 'i2'] };
const PATH = '/shopping-list/shop-now/l1';
const NOTICE = 'Not saved yet. Your next change will try again.';
const REFUSED = {
  type: 'customError',
  text1: 'Error saving list',
  text2: 'Your latest changes are not saved.',
};
// The brand in parentheses is written only in the Add window, never in the list behind it.
const BREAD_OPTION = /\(Oven\)/;

const setItem = jest.mocked(AsyncStorage.setItem);
const realSet = setItem.getMockImplementation()!;
const refuseWrites = () =>
  void setItem.mockImplementation(() => Promise.reject(new Error('disk full')));
const WRITE_LOG = `Error when saving data to key ${SHOPPINGLISTS}:`;
const READ_LOG = `Error when reading data from key ${SHOPPINGLISTS}:`;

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

type Held = { finish: () => Promise<void>; fail: () => Promise<void> }[];

/** Holds every write until the test ends it. */
function holdWrites() {
  const held: Held = [];
  setItem.mockImplementation(
    (key, value) =>
      new Promise((resolve, reject) => {
        held.push({
          finish: async () => act(async () => resolve(await realSet(key, value))),
          fail: async () => act(async () => reject(new Error('disk full'))),
        });
      })
  );
  return held;
}

const HELD = [
  { how: 'a failed write', logged: WRITE_LOG, hold: holdWrites },
  { how: 'an unreadable collection', logged: READ_LOG, hold: () => holdReads(SHOPPINGLISTS).held },
];

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

async function open(record: typeof list = both) {
  await seedAll();
  await seed(SHOPPINGLISTS, [record]);
  renderApp({
    'shopping-list/index': () => <Text>Every list</Text>,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit(PATH);
  await screen.findByText(/Milk/);
  jest.mocked(Toast.show).mockClear();
}

/** Presses without waiting for the save, which the test holds open. */
const tap = async (text: string | RegExp) =>
  act(async () => void fireEvent.press(screen.getByText(text)));

const typeQuantity = async (from: string, to: string) =>
  act(async () => fireEvent.changeText(screen.getByDisplayValue(from), to));

const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);
const notice = () => screen.queryByText(NOTICE);
const storedList = async () => (await stored(SHOPPINGLISTS))[0];
const checked = async () => (await storedList()).checkedItemsIds;
const expectLogged = (message: string) =>
  expect(console.error).toHaveBeenCalledWith(message, expect.anything());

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

describe.each(HELD)('two running saves, the older refused by $how', ({ hold, logged }) => {
  it('criterion 5: an older failure after a newer success changes nothing', async () => {
    await open();
    const held = hold();
    await tap(/Milk/);
    await tap(/Bread/);
    expect(held).toHaveLength(2);

    await held[1].finish();
    await held[0].fail();

    expectLogged(logged);
    expect(JSON.parse((await raw(SHOPPINGLISTS))!)[0].checkedItemsIds).toEqual(['i1', 'i2']);
    expect(toasts()).toEqual([]);
    expect(notice()).toBeNull();
  });
});

describe('shopping mode, the order of results', () => {
  it('keeps the notice when an older save succeeds after the newer one failed', async () => {
    await open();
    const held = holdWrites();
    await tap(/Milk/);
    await tap(/Bread/);

    await held[1].fail();
    await held[0].finish();

    expectLogged(WRITE_LOG);
    expect(await checked()).toEqual(['i1']);
    expect(notice()).toBeTruthy();
    expect(toasts()).toEqual([REFUSED]);
  });

  it('says nothing about an older failure while the newer save is running', async () => {
    await open();
    const held = holdWrites();
    await tap(/Milk/);
    await tap(/Bread/);

    await held[0].fail();

    expectLogged(WRITE_LOG);
    expect(notice()).toBeNull();
    expect(toasts()).toEqual([]);
    await held[1].fail();
    expect(notice()).toBeTruthy();
    expect(toasts()).toEqual([REFUSED]);
  });

  it.each([
    { when: 'while the user is away', returnsFirst: false },
    { when: 'after the user came back', returnsFirst: true },
  ])('shows the toast but no notice for a save that fails $when', async ({ returnsFirst }) => {
    await open();
    const held = holdWrites();
    await tap(/Milk/);
    await visit('/');
    if (returnsFirst) await visit(PATH);
    jest.mocked(Toast.show).mockClear();

    await held[0].fail();
    if (!returnsFirst) await visit(PATH);

    expectLogged(WRITE_LOG);
    expect(await screen.findByText('0 of 2 items')).toBeTruthy();
    expect(toasts()).toEqual([REFUSED]);
    expect(notice()).toBeNull();
  });
});

describe('shopping mode, later changes and quick taps', () => {
  it('stores both checks tapped before the screen rendered again', async () => {
    await open();
    const milk = screen.getByText(/Milk/);
    const bread = screen.getByText(/Bread/);

    await act(async () => {
      fireEvent.press(milk);
      fireEvent.press(bread);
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
