// The acceptance criteria of fix-reseed-overwrite. "Writes nothing" is checked on `multiSet`, which
// the fake `setItem` writes through, and on the stored text.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';

import starterData from 'data/default-data.json';
import { importDataFromFile } from 'services/backup-service';
import { deleteItem } from 'services/item-service';
import { populateDatabaseWhenEmpty } from 'services/seed';
import { STORAGE_KEYS } from 'services/storage';
import {
  collections,
  failWrite,
  pickFile,
  repairWrites,
  storedTexts,
  storeOtherData,
} from 'testing/backup';
import { files } from 'testing/file-system';
import { raw, repairReads, UNREADABLE } from 'testing/unreadable';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const { MARKETS, ITEMS, CATEGORIES } = STORAGE_KEYS;
// Spaced by hand, so that reading and saving it again would change the text.
const marketsText = '[ {"id": "m1", "name": "Corner shop", "aisles": []} ]';
const petFood = { id: 'c1', name: 'Pet food' };
const petFoodText = '[ {"id": "c1", "name": "Pet food"} ]';
const starter = [starterData.categories, starterData.items];

/** The categories and items, parsed; `null` for a key never written. */
const seededKeys = async () =>
  [await raw(CATEGORIES), await raw(ITEMS)].map((text) =>
    text === null ? null : JSON.parse(text)
  );

async function launch() {
  jest.mocked(AsyncStorage.multiSet).mockClear();
  await expect(populateDatabaseWhenEmpty()).resolves.toBeUndefined();
}

beforeEach(() => {
  files.clear();
  jest.mocked(DocumentPicker.getDocumentAsync).mockReset();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  repairReads();
  repairWrites();
  jest.restoreAllMocks();
});

describe('criterion 1: a new install gets the starter data, all or nothing', () => {
  it('seeds when only a market is stored, and leaves the market unchanged', async () => {
    await AsyncStorage.setItem(MARKETS, marketsText);

    await launch();

    expect(await seededKeys()).toEqual(starter);
    expect(await raw(MARKETS)).toBe(marketsText);
  });

  it.each([1, 2])(
    'stores both keys or neither when storage write %i fails, and both on the next launch',
    async (nth) => {
      failWrite(nth);

      await launch();

      expect([[null, null], starter]).toContainEqual(await seededKeys());

      repairWrites();
      await launch();

      expect(await seededKeys()).toEqual(starter);
    }
  );
});

describe('criterion 2: emptying the app is respected', () => {
  it('writes nothing after the last item is deleted', async () => {
    await AsyncStorage.setItem(CATEGORIES, petFoodText);
    await AsyncStorage.setItem(ITEMS, JSON.stringify([collections.items[0]]));
    await deleteItem(collections.items[0].id);

    await launch();

    expect(AsyncStorage.multiSet).not.toHaveBeenCalled();
    expect(await raw(CATEGORIES)).toBe(petFoodText);
    expect(await raw(ITEMS)).toBe('[]');
  });

  it.each([
    { how: 'one category', text: petFoodText },
    { how: 'an empty list', text: '[]' },
  ])('writes nothing when only categories are stored: $how', async ({ text }) => {
    await AsyncStorage.setItem(CATEGORIES, text);

    await launch();

    expect(AsyncStorage.multiSet).not.toHaveBeenCalled();
    expect(await raw(CATEGORIES)).toBe(text);
    expect(await raw(ITEMS)).toBeNull();
  });
});

const noItems = {
  markets: collections.markets,
  shoppingLists: [{ ...collections.shoppingLists[0], itemsIds: [] }],
  items: [],
};
const current = { schemaVersion: 1, ...noItems };

const RESTORES = [
  {
    how: 'version 1 with a category',
    file: { ...current, categories: [petFood] },
    arrange: storeOtherData,
  },
  {
    how: 'version 1 with no categories left',
    file: { ...current, categories: [] },
    arrange: storeOtherData,
  },
  {
    how: 'no version, over a stored category',
    file: noItems,
    arrange: () => AsyncStorage.setItem(CATEGORIES, petFoodText),
  },
  { how: 'no version, with no categories key', file: noItems, arrange: async () => {} },
];

describe('criterion 3: a restored backup with no items stays as restored', () => {
  it.each(RESTORES)('writes nothing after importing: $how', async ({ file, arrange }) => {
    await arrange();
    pickFile(JSON.stringify(file));
    await expect(importDataFromFile()).resolves.toBe(true);
    const imported = await storedTexts();

    await launch();

    expect(AsyncStorage.multiSet).not.toHaveBeenCalled();
    expect(await storedTexts()).toEqual(imported);
  });
});

describe.each([
  { name: 'items', key: ITEMS, other: CATEGORIES },
  { name: 'categories', key: CATEGORIES, other: ITEMS },
])('criterion 4: unreadable $name, the other key never written', ({ key, other }) => {
  it.each(UNREADABLE)('writes nothing after $how', async ({ damage }) => {
    await AsyncStorage.setItem(key, petFoodText);
    await damage(key);
    const before = await raw(key);

    await launch();

    expect(AsyncStorage.multiSet).not.toHaveBeenCalled();
    expect(await raw(key)).toBe(before);
    expect(await raw(other)).toBeNull();
  });
});
