// Brief fix-dropped-rows, criteria 1 and 2 and the aisle edge cases: an unnamed aisle refuses
// the save of the market form.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditMarket from 'app/markets/[id]';
import CreateNewMarket from 'app/markets/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { markets, press, seedAll } from 'testing/edit-screens';
import { getAllIcons, getIcon } from 'testing/lookups';

const { MARKETS } = STORAGE_KEYS;
const NAME = 'Ex: Supermarket Zaffari';
const AISLE_NAME = 'Ex: Beverages, Cleaning...';

async function open(path: '/markets/create-new' | '/markets/m1') {
  const app = await renderApp({
    'markets/create-new/index': CreateNewMarket,
    'markets/[id]/index': EditMarket,
  });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit(path);
  return app;
}

/** The toasts since the last call of this. */
function newToasts() {
  const shown = jest.mocked(Toast.show).mock.calls.map(([options]) => options);
  jest.mocked(Toast.show).mockClear();
  return shown;
}

const refusal = (number: string) => ({
  type: 'customError',
  text1: 'Validation Error',
  text2: `Name aisle ${number}, or remove it.`,
});
const success = (text1: string) => [expect.objectContaining({ type: 'customSuccess', text1 })];

/** A new row takes its id from the clock, which the router's fake timers freeze. */
async function addAisle() {
  await act(async () => jest.advanceTimersByTime(1));
  await press('Add aisle');
}

const typeNumber = (row: number, number: string) =>
  fireEvent.changeText(screen.getAllByPlaceholderText('Nº')[row], number);
const typeName = (row: number, name: string) =>
  fireEvent.changeText(screen.getAllByPlaceholderText(AISLE_NAME)[row], name);

/** Stores Corner with these aisles instead of its own. */
const seedCorner = (...aisles: object[]) => seed(MARKETS, [{ ...markets[0], aisles }, markets[1]]);

const corner = async () => (await stored(MARKETS))[0];

beforeEach(seedAll);

describe('criterion 1: a new market with an unnamed aisle is refused', () => {
  it.each([
    { how: 'empty', typed: '' },
    { how: 'only spaces', typed: '   ' },
  ])('stores nothing and keeps the form when the aisle name is $how', async ({ typed }) => {
    const app = await open('/markets/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Newmart');
    await typeNumber(0, '5');
    await typeName(0, typed);

    await press('Create Market');

    expect(newToasts()).toEqual([refusal('5')]);
    expect(await stored(MARKETS)).toEqual(markets);
    expect(app.getPathname()).toBe('/markets/create-new');
    expect(screen.getByPlaceholderText(NAME).props.value).toBe('Newmart');
    expect(screen.getByPlaceholderText('Nº').props.value).toBe('5');
    expect(screen.getByPlaceholderText(AISLE_NAME).props.value).toBe(typed);
  });

  it('stores the market with number "5" once the aisle is named', async () => {
    await open('/markets/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Newmart');
    await typeNumber(0, '5');
    await press('Create Market');
    expect(newToasts()).toEqual([refusal('5')]);

    await typeName(0, 'Bakery');
    await press('Create Market');

    expect(newToasts()).toEqual(success('Market Created!'));
    const created = (await stored(MARKETS)).at(-1);
    expect(created).toMatchObject({ name: 'Newmart', aisles: [{ name: 'Bakery', number: '5' }] });
    expect(created.aisles).toHaveLength(1);
  });
});

describe('criterion 2: editing a market follows the same rule', () => {
  async function clearDairy() {
    const app = await open('/markets/m1');
    await fireEvent.changeText(await screen.findByDisplayValue('Dairy'), '');
    await press('Update Market');
    return app;
  }

  it('refuses the update and leaves Corner as it was', async () => {
    const app = await clearDairy();

    expect(newToasts()).toEqual([refusal('7')]);
    expect(await stored(MARKETS)).toEqual(markets);
    expect(app.getPathname()).toBe('/markets/m1');
    expect(screen.getByDisplayValue('7')).toBeTruthy();
  });

  it('saves Corner with no aisles once the row is removed', async () => {
    await clearDairy();
    expect(newToasts()).toEqual([refusal('7')]);

    await act(async () => fireEvent.press(getIcon('trash-2')));
    await press('Update Market');

    expect(newToasts()).toEqual(success('Market Updated!'));
    expect(await corner()).toEqual({ ...markets[0], aisles: [] });
  });
});

describe('edge: several unnamed aisles', () => {
  it('names the first on screen, trimmed, and the next save names the next', async () => {
    await open('/markets/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Newmart');
    await typeName(0, 'Bakery');
    await addAisle();
    // Not in numeric order: the first on screen is not the lowest number.
    await typeNumber(1, '  8  ');
    await addAisle();
    await typeNumber(2, '3');

    await press('Create Market');
    expect(newToasts()).toEqual([refusal('8')]);

    await typeName(1, 'Drinks');
    await press('Create Market');

    expect(newToasts()).toEqual([refusal('3')]);
    expect(await stored(MARKETS)).toEqual(markets);

    await act(async () => fireEvent.press(getAllIcons('trash-2')[2]));
    await press('Create Market');
    expect(newToasts()).toEqual(success('Market Created!'));
  });
});

describe('edge: no market name and an unnamed aisle', () => {
  it('says only that the market name is required', async () => {
    await open('/markets/create-new');
    await typeNumber(0, '5');

    await press('Create Market');

    expect(newToasts()).toEqual([
      { type: 'customError', text1: 'Validation Error', text2: 'Market name is required.' },
    ]);
    expect(await stored(MARKETS)).toEqual(markets);
  });
});

describe('edge: a stored aisle with both fields cleared', () => {
  it('is dropped with no error', async () => {
    await open('/markets/m1');
    await fireEvent.changeText(await screen.findByDisplayValue('Dairy'), '  ');
    await fireEvent.changeText(screen.getByDisplayValue('7'), '');

    await press('Update Market');

    expect(newToasts()).toEqual(success('Market Updated!'));
    expect(await corner()).toEqual({ ...markets[0], aisles: [] });
  });
});

describe('edge: an aisle stored by an imported backup', () => {
  async function openStored(aisle: object) {
    await seedCorner(aisle);
    await open('/markets/m1');
    await screen.findByDisplayValue('Corner');
    await press('Update Market');
  }

  it.each([
    { how: 'text', number: '5' },
    { how: 'a number', number: 5 },
  ])('refuses an unnamed aisle whose number is stored as $how', async ({ number }) => {
    await openStored({ id: 'a1', name: '', number });

    expect(newToasts()).toEqual([refusal('5')]);
    expect(await corner()).toEqual({ ...markets[0], aisles: [{ id: 'a1', name: '', number }] });
    expect(screen.getByDisplayValue('5')).toBeTruthy();

    await typeName(0, 'Bakery');
    await press('Update Market');

    expect(newToasts()).toEqual(success('Market Updated!'));
    expect((await corner()).aisles).toEqual([{ id: 'a1', name: 'Bakery', number }]);
  });

  it.each([
    { how: 'missing', aisle: { id: 'a1', name: '' } },
    { how: 'null', aisle: { id: 'a1', name: '', number: null } },
  ])('drops an unnamed aisle whose number is $how', async ({ aisle }) => {
    await openStored(aisle);

    expect(newToasts()).toEqual(success('Market Updated!'));
    expect((await corner()).aisles).toEqual([]);
  });

  it.each([
    { how: 'a number', aisle: { id: 'a1', name: 'Dairy', number: 5 } },
    { how: 'missing', aisle: { id: 'a1', name: 'Dairy' } },
  ])('saves a named aisle whose number is $how', async ({ aisle }) => {
    await openStored(aisle);

    expect(newToasts()).toEqual(success('Market Updated!'));
    expect((await corner()).aisles).toEqual([aisle]);
  });
});
