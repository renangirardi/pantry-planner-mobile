// Brief fix-dropped-rows, "Not covered, to characterize first": the aisle rows of the market form.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditMarket from 'app/markets/[id]';
import CreateNewMarket from 'app/markets/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { markets, press, seedAll } from 'testing/edit-screens';
import { getAllIcons } from 'testing/lookups';

const { MARKETS } = STORAGE_KEYS;
const NAME = 'Ex: Supermarket Zaffari';
const AISLE_NAME = 'Ex: Beverages, Cleaning...';

async function open(path: '/markets/create-new' | '/markets/m1') {
  await renderApp({
    'markets/create-new/index': CreateNewMarket,
    'markets/[id]/index': EditMarket,
  });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit(path);
}

const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);

/** A new row takes its id from the clock, which the router's fake timers freeze. */
async function addAisle() {
  await act(async () => jest.advanceTimersByTime(1));
  await press('Add aisle');
}

const typeAisle = async (row: number, number: string, name: string) => {
  await fireEvent.changeText(screen.getAllByPlaceholderText('Nº')[row], number);
  await fireEvent.changeText(screen.getAllByPlaceholderText(AISLE_NAME)[row], name);
};

beforeEach(seedAll);

describe('market form, aisle rows on save', () => {
  it('drops the rows with nothing or only spaces in them when creating', async () => {
    await open('/markets/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Newmart');
    await addAisle();
    await typeAisle(1, '5', 'Bakery');
    await addAisle();
    await typeAisle(2, '  ', '  ');

    await press('Create Market');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Market Created!' })]);
    const created = (await stored(MARKETS)).find((m: { name: string }) => m.name === 'Newmart');
    expect(created.aisles).toEqual([{ id: expect.any(String), name: 'Bakery', number: '5' }]);
  });

  it('stores an aisle that has a name and no number', async () => {
    await open('/markets/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText(NAME), 'Newmart');
    await typeAisle(0, '', 'Bakery');

    await press('Create Market');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Market Created!' })]);
    const created = (await stored(MARKETS)).find((m: { name: string }) => m.name === 'Newmart');
    expect(created.aisles).toEqual([{ id: expect.any(String), name: 'Bakery', number: '' }]);
  });

  it('stores the other aisles unchanged after a row is removed', async () => {
    const dairy = { id: 'a1', name: 'Dairy', number: '1' };
    const bakery = { id: 'a3', name: 'Bakery', number: '2' };
    const drinks = { id: 'a4', name: 'Drinks', number: '3' };
    await seed(MARKETS, [{ ...markets[0], aisles: [dairy, bakery, drinks] }, markets[1]]);
    await open('/markets/m1');
    await screen.findByDisplayValue('Bakery');

    await act(async () => fireEvent.press(getAllIcons('trash-2')[1]));
    await press('Update Market');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Market Updated!' })]);
    expect(await stored(MARKETS)).toEqual([{ ...markets[0], aisles: [dairy, drinks] }, markets[1]]);
  });
});

describe('market form, no market name', () => {
  it.each([
    { path: '/markets/create-new' as const, save: 'Create Market' },
    { path: '/markets/m1' as const, save: 'Update Market' },
  ])('says the name is required and stores nothing on "$save"', async ({ path, save }) => {
    await open(path);
    await screen.findByText(save);
    await fireEvent.changeText(screen.getByPlaceholderText(NAME), '');
    await typeAisle(0, '5', 'Bakery');

    await press(save);

    expect(toasts()).toEqual([
      { type: 'customError', text1: 'Validation Error', text2: 'Market name is required.' },
    ]);
    expect(await stored(MARKETS)).toEqual(markets);
    expect(screen.getByDisplayValue('Bakery')).toBeTruthy();
  });
});
