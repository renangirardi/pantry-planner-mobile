// Brief fix-dropped-rows, criterion 6: the shortcut windows follow the rules of the screens.
import { screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import { STORAGE_KEYS } from 'services/storage';
import { markets, press, seedAll } from 'testing/edit-screens';
import { FORMS, open, openMarketPicker } from 'testing/form-pickers';
import { storedRecords } from 'testing/record-collections';
import { newNameIn, openShortcut } from 'testing/shortcut-windows';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'created' }));

const { MARKETS, ITEMS } = STORAGE_KEYS;

const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);

beforeEach(seedAll);

describe('criterion 6: the market window refuses an unnamed aisle', () => {
  it.each([
    { where: 'item', form: FORMS.item, typed: 'Ex: Tomato Sauce' },
    { where: 'list', form: FORMS.list, typed: 'Ex: Sunday BBQ (Optional)' },
  ])('stays open, and the $where form keeps its typed name', async ({ form, typed }) => {
    await open(form);
    await newNameIn(typed, 'Typed name');
    await openMarketPicker(form);
    await openShortcut('Register New Market');
    await newNameIn('Ex: Supermarket Zaffari', 'Newmart');
    await newNameIn('Nº', '5');

    await press('Create Market');

    expect(toasts()).toEqual([
      { type: 'customError', text1: 'Validation Error', text2: 'Name aisle 5, or remove it.' },
    ]);
    expect(await storedRecords(MARKETS)).toEqual(markets);
    expect(screen.getByText('New Market')).toBeTruthy();
    expect(screen.getByDisplayValue('Newmart')).toBeTruthy();
    expect(screen.getByDisplayValue('5')).toBeTruthy();
    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
  });
});

describe('criterion 6: the item window of the list form', () => {
  it('creates an item with Depot and no aisle, and closes', async () => {
    await open(FORMS.list);
    await press('Add Items');
    await openShortcut('Register New Item');
    await newNameIn('Ex: Tomato Sauce', 'Newitem');
    await press('Select a category...');
    await press('Fridge');
    await press('Add location');
    await press('Select a market...');
    await press('Depot');

    await press('Create Item');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Item Created!' })]);
    expect(await storedRecords(ITEMS)).toContainEqual(
      expect.objectContaining({ name: 'Newitem', locations: [{ marketId: 'm2', aisleId: '' }] })
    );
    expect(screen.queryByText('New Item')).toBeNull();
  });
});
