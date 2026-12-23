import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, visit } from 'testing/app-router';
import { holdReads, press, seedAll } from 'testing/edit-screens';
import { UNREADABLE, rejectReadsAfterWrite, repairReads, toastTitles } from 'testing/unreadable';

const FAILED = 'Could not load some options.';
const { MARKETS, ITEMS, CATEGORIES } = STORAGE_KEYS;

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(repairReads);

const FORMS = {
  list: {
    route: 'shopping-list',
    Screen: CreateNewShoppingList,
    name: 'Ex: Sunday BBQ (Optional)',
  },
  item: { route: 'pantry-items', Screen: CreateNewItem, name: 'Ex: Tomato Sauce' },
};

async function open({ route, Screen, name }: (typeof FORMS)['list']) {
  renderApp({ [`${route}/create-new/index`]: Screen });
  jest.mocked(Toast.show).mockClear();
  await visit(`/${route}/create-new`);
  fireEvent.changeText(screen.getByPlaceholderText(name), 'Typed name');
}

const MARKET_SELECT = 'Select a market (or leave blank)';

/** Which picker cannot be read, and how to see that the other one still offers its records. */
const ONE_BROKEN = [
  {
    form: FORMS.list,
    broken: MARKETS,
    works: async () => {
      await press('Add Items');
      expect(screen.getByText(/Milk/)).toBeTruthy();
      expect(screen.getByText(/Bread/)).toBeTruthy();
    },
  },
  {
    form: FORMS.list,
    broken: ITEMS,
    works: async () => {
      await press(MARKET_SELECT);
      expect(screen.getByText('Corner')).toBeTruthy();
      expect(screen.getByText('Depot')).toBeTruthy();
    },
  },
  {
    form: FORMS.item,
    broken: MARKETS,
    works: async () => {
      await press('Select a category...');
      expect(screen.getByText('Fridge')).toBeTruthy();
      expect(screen.getByText('Shelf')).toBeTruthy();
    },
  },
  {
    form: FORMS.item,
    broken: CATEGORIES,
    works: async () => {
      await press('Add location');
      await press('Select a market...');
      expect(screen.getByText('Corner')).toBeTruthy();
      expect(screen.getByText('Depot')).toBeTruthy();
    },
  },
];

describe.each(UNREADABLE)('a create-new form after $how', ({ damage }) => {
  it.each(ONE_BROKEN)('$form.route without $broken toasts and keeps the other', async (spec) => {
    await damage(spec.broken);

    await open(spec.form);

    expect(toastTitles()).toEqual([FAILED]);
    await spec.works();
    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
  });
});

describe('a picker read that fails after the user left the form', () => {
  it.each([
    { form: FORMS.list, key: MARKETS },
    { form: FORMS.item, key: CATEGORIES },
  ])('shows no toast ($form.route)', async ({ form, key }) => {
    const reads = holdReads(key);
    await open(form);
    await visit('/');

    expect(reads.held.length).toBeGreaterThan(0);
    for (const read of reads.held) await read.fail();

    expect(toastTitles()).toEqual([]);
    reads.restore();
  });
});

const newNameIn = async (placeholder: string, value: string) =>
  fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);

// The picker closes itself and opens the window after a short delay.
const openShortcut = async (button: string) => {
  await press(button);
  await act(async () => jest.advanceTimersByTime(100));
};

const createMarket = async () => {
  await openShortcut('Register New Market');
  await newNameIn('Ex: Supermarket Zaffari', 'Newmart');
  await press('Create Market');
};

const createCategory = async () => {
  await openShortcut('Register New Category');
  await newNameIn('Ex: Dairy & Eggs', 'Newcat');
  await press('Create Category');
};

/** Each opens a shortcut window, creates a record there, and the reload of its picker fails. */
const SHORTCUTS = [
  {
    title: 'a market from the list form',
    form: FORMS.list,
    key: MARKETS,
    create: async () => {
      await press(MARKET_SELECT);
      await press('Depot');
      await press('Depot');
      rejectReadsAfterWrite(MARKETS);
      await createMarket();
    },
    created: 'Market Created!',
    reopen: () => press('Depot'),
    kept: ['Corner', /^Depot$/],
  },
  {
    title: 'a market from the item form',
    form: FORMS.item,
    key: MARKETS,
    create: async () => {
      await press('Select a category...');
      await press('Shelf');
      await press('Add location');
      await press('Select a market...');
      rejectReadsAfterWrite(MARKETS);
      await createMarket();
    },
    created: 'Market Created!',
    reopen: () => press('Select a market...'),
    kept: ['Corner', 'Depot', 'Shelf'],
  },
  {
    title: 'a category from the item form',
    form: FORMS.item,
    key: CATEGORIES,
    create: async () => {
      await press('Select a category...');
      rejectReadsAfterWrite(CATEGORIES);
      await createCategory();
    },
    created: 'Category Created!',
    reopen: () => press('Select a category...'),
    kept: ['Fridge', 'Shelf'],
  },
  {
    title: 'an item from the list form',
    form: FORMS.list,
    key: ITEMS,
    create: async () => {
      await press('Add Items');
      await press(/Bread/);
      await openShortcut('Register New Item');
      await newNameIn('Ex: Tomato Sauce', 'Newitem');
      await press('Select a category...');
      await press('Fridge');
      rejectReadsAfterWrite(ITEMS);
      await press('Create Item');
    },
    created: 'Item Created!',
    reopen: () => press('Add Items'),
    kept: [/Milk/, /Bread/],
  },
];

describe('a reload that fails after a create in a shortcut window', () => {
  it.each(SHORTCUTS)('$title: toasts, keeps the options and the input', async (spec) => {
    await open(spec.form);
    jest.mocked(Toast.show).mockClear();

    await spec.create();

    expect(toastTitles()).toEqual([spec.created, FAILED]);
    await spec.reopen();
    for (const option of spec.kept) expect(screen.getAllByText(option).length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
  });
});
