// Brief fix-silent-save-errors, "The save fails after the user left" and the order of results,
// through the real shopping mode screen.
import { act, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

import { STORAGE_KEYS } from 'services/storage';
import { stored, visit } from 'testing/app-router';
import { holdReads, press } from 'testing/edit-screens';
import { raw, repairReads } from 'testing/unreadable';
import {
  PATH,
  READ_LOG,
  REFUSED,
  WRITE_LOG,
  both,
  checked,
  expectLogged,
  notice,
  open,
  tap,
  toasts,
} from 'testing/shop-mode';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const second = { ...both, id: 'l2', name: 'Other' };

const setItem = jest.mocked(AsyncStorage.setItem);
const realSet = setItem.getMockImplementation()!;
/** Lets the writes made from now on through; the held ones stay held. */
const releaseWrites = () => void setItem.mockImplementation(realSet);
const refuseWrites = () =>
  void setItem.mockImplementation(() => Promise.reject(new Error('disk full')));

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

async function leaveAndOpen(path: string, name: string) {
  await visit('/');
  await visit(path);
  expect(await screen.findByText(name)).toBeTruthy();
}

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

describe('shopping mode, a save that fails after its list was loaded again', () => {
  it.each([
    { again: 'the same list', path: PATH, name: 'Week', id: 'l1' },
    { again: 'another list', path: '/shopping-list/shop-now/l2', name: 'Other', id: 'l2' },
  ])(
    'toasts the old refusal, with no notice, after a newer save of $again worked',
    async ({ path, name, id }) => {
      await open(both, second);
      const held = holdWrites();
      await tap(/Milk/);
      expect(held).toHaveLength(1);
      releaseWrites();
      await leaveAndOpen(path, name);
      await press(/Bread/);
      const lists: (typeof both)[] = await stored(SHOPPINGLISTS);
      expect(lists.find((other) => other.id === id)?.checkedItemsIds).toEqual(['i2']);
      jest.mocked(Toast.show).mockClear();

      await held[0].fail();

      expectLogged(WRITE_LOG);
      expect(toasts()).toEqual([REFUSED]);
      expect(notice()).toBeNull();
    }
  );

  it('says nothing about an older save that a newer one of its own load replaced', async () => {
    await open();
    const held = holdWrites();
    await tap(/Milk/);
    await tap(/Bread/);
    expect(held).toHaveLength(2);
    await held[1].finish();
    releaseWrites();
    await leaveAndOpen(PATH, 'Week');
    expect(screen.getByText('2 of 2 items')).toBeTruthy();
    await press(/Milk/);
    expect(await checked()).toEqual(['i2']);

    await held[0].fail();

    expectLogged(WRITE_LOG);
    expect(toasts()).toEqual([]);
    expect(notice()).toBeNull();
  });

  it('keeps the notice of a newer refused save when the old refusal arrives', async () => {
    await open();
    const held = holdWrites();
    await tap(/Milk/);
    releaseWrites();
    await leaveAndOpen(PATH, 'Week');
    refuseWrites();
    await press(/Bread/);
    expect(toasts()).toEqual([REFUSED]);
    expect(notice()).toBeTruthy();

    await held[0].fail();

    const refusals = jest.mocked(console.error).mock.calls.filter(([log]) => log === WRITE_LOG);
    expect(refusals).toHaveLength(2);
    expect(toasts()).toEqual([REFUSED, REFUSED]);
    expect(notice()).toBeTruthy();
  });
});
