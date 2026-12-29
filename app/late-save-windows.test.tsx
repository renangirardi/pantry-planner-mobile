// Brief fix-late-save-navigation, criterion 5 and its edge cases: a create held in a shortcut
// window that the user closed.
import { act, screen } from 'expo-router/testing-library';

import { STORAGE_KEYS } from 'services/storage';
import { visit } from 'testing/app-router';
import { press, pressHeld, seedAll } from 'testing/edit-screens';
import { closeWindow, FORMS, open, openMarketPicker } from 'testing/form-pickers';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { storedRecords } from 'testing/record-collections';
import { newNameIn, openShortcut } from 'testing/shortcut-windows';
import { success, toasts } from 'testing/toasts';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'created' }));

const { MARKETS, CATEGORIES, ITEMS } = STORAGE_KEYS;

const MARKET_WINDOW = {
  title: 'New Market',
  key: MARKETS,
  register: 'Register New Market',
  placeholder: 'Ex: Supermarket Zaffari',
  button: 'Create Market',
  created: 'Market Created!',
};
const CATEGORY_WINDOW = {
  title: 'New Category',
  key: CATEGORIES,
  register: 'Register New Category',
  placeholder: 'Ex: Dairy & Eggs',
  button: 'Create Category',
  created: 'Category Created!',
};
const ITEM_WINDOW = {
  title: 'New Item',
  key: ITEMS,
  register: 'Register New Item',
  placeholder: 'Ex: Tomato Sauce',
  button: 'Create Item',
  created: 'Item Created!',
};

const itemMarket = {
  ...MARKET_WINDOW,
  where: 'item',
  form: FORMS.item,
  formName: 'Ex: Tomato Sauce',
  openPicker: () => openMarketPicker(FORMS.item),
  reopenPicker: () => press('Select a market...'),
};
const listMarket = {
  ...MARKET_WINDOW,
  where: 'list',
  form: FORMS.list,
  formName: 'Ex: Sunday BBQ (Optional)',
  openPicker: () => openMarketPicker(FORMS.list),
  reopenPicker: () => openMarketPicker(FORMS.list),
};

const WINDOWS = [
  itemMarket,
  {
    ...itemMarket,
    ...CATEGORY_WINDOW,
    openPicker: () => press('Select a category...'),
    reopenPicker: () => press('Select a category...'),
  },
  listMarket,
  {
    ...listMarket,
    ...ITEM_WINDOW,
    openPicker: () => press('Add Items'),
    reopenPicker: () => press('Add Items'),
  },
];

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

type Window = (typeof WINDOWS)[number];

/** In the open window: types "Newrecord", presses its button and holds the write. */
async function createHeld(spec: Window) {
  await newNameIn(spec.placeholder, 'Newrecord');
  // Only the item form requires a second field.
  if (spec.title === ITEM_WINDOW.title) {
    await press('Select a category...');
    await press('Fridge');
  }
  const write = holdWrite(spec.key);
  await pressHeld(screen.getByText(spec.button));
  await write.reached;
  return write;
}

/** Types in the form behind, then creates in its window and closes it with the write held. */
async function createAndClose(spec: Window) {
  await open(spec.form);
  await newNameIn(spec.formName, 'Behind');
  await spec.openPicker();
  await openShortcut(spec.register);
  const write = await createHeld(spec);
  await closeWindow(spec.title);
  expect(screen.queryByText(spec.title)).toBeNull();
  return write;
}

/** The window is closed, and the form kept what it had and offers the record. */
async function expectOffered(spec: Window) {
  expect(screen.queryByText(spec.title)).toBeNull();
  expect(screen.getByDisplayValue('Behind')).toBeTruthy();
  await spec.reopenPicker();
  expect(await screen.findByText(/Newrecord/)).toBeTruthy();
}

describe.each(WINDOWS)('a late create from the $title window of the $where form', (spec) => {
  it('leaves the window opened again as it is, and offers the record', async () => {
    const write = await createAndClose(spec);
    await spec.reopenPicker();
    await openShortcut(spec.register);
    await newNameIn(spec.placeholder, 'Second');

    await act(async () => write.finish());

    expect(screen.getByText(spec.title)).toBeTruthy();
    expect(screen.getByDisplayValue('Second')).toBeTruthy();
    expect(toasts()).toEqual(success(spec.created));

    await closeWindow(spec.title);
    await expectOffered(spec);
  });

  it('keeps the form and offers the record, when the window is not opened again', async () => {
    const write = await createAndClose(spec);

    await act(async () => write.finish());

    expect(toasts()).toEqual(success(spec.created));
    await expectOffered(spec);
  });

  it('moves no one and shows no error, when the user left the form', async () => {
    const write = await createAndClose(spec);
    await visit('/markets');

    await act(async () => write.finish());

    expect(screen.queryByText(spec.title)).toBeNull();
    expect(screen.getByText('Blank screen')).toBeTruthy();
    expect(toasts()).toEqual(success(spec.created));
    expect(await storedRecords(spec.key)).toContainEqual(
      expect.objectContaining({ name: 'Newrecord' })
    );
  });
});

const OTHER_KINDS = [
  { first: WINDOWS[0], second: WINDOWS[1] },
  { first: WINDOWS[1], second: WINDOWS[0] },
  { first: WINDOWS[2], second: WINDOWS[3] },
  { first: WINDOWS[3], second: WINDOWS[2] },
];

describe.each(OTHER_KINDS)(
  'a late create from the $first.title window of the $first.where form',
  ({ first, second }) => {
    it(`leaves the ${second.title} window open`, async () => {
      const write = await createAndClose(first);
      await second.openPicker();
      await openShortcut(second.register);
      await newNameIn(second.placeholder, 'Second');

      await act(async () => write.finish());

      expect(screen.getByText(second.title)).toBeTruthy();
      expect(screen.getByDisplayValue('Second')).toBeTruthy();
      expect(toasts()).toEqual(success(first.created));
    });
  }
);
