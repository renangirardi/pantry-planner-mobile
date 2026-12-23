import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';

import { importDataFromFile } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';
import { seed, stored } from 'testing/app-router';
import { files } from 'testing/file-system';
import { repairReads, UNREADABLE } from 'testing/unreadable';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const { MARKETS, ITEMS, SHOPPINGLISTS, CATEGORIES } = STORAGE_KEYS;
// Spaced by hand, so that reading and saving it again would change the text.
const categoriesText = '[ {"id": "c1", "name": "Pet food", "number": "3"} ]';
const oldBackup = {
  markets: [{ id: 'm1', name: 'Restored market', aisles: [] }],
  items: [{ id: 'i1', name: 'Restored item', categoryId: 'c1' }],
  shoppingLists: [{ id: 'l1', name: 'Restored list' }],
};

const raw = () => AsyncStorage.getItem(CATEGORIES);

async function importOverOldRecords(content: object) {
  for (const key of [MARKETS, ITEMS, SHOPPINGLISTS]) {
    await seed(key, [{ id: 'old', name: 'Old', aisles: [] }]);
  }
  files.set('picked.json', JSON.stringify(content));
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'picked.json' }],
  } as DocumentPicker.DocumentPickerResult);
  await expect(importDataFromFile()).resolves.toBe(true);
}

async function expectRecordsReplaced() {
  expect(await stored(MARKETS)).toEqual(oldBackup.markets);
  expect(await stored(ITEMS)).toEqual(oldBackup.items);
  expect(await stored(SHOPPINGLISTS)).toEqual(oldBackup.shoppingLists);
}

beforeEach(() => files.clear());
afterEach(repairReads);

const STATES = [
  { how: 'stored', arrange: async () => {} },
  { how: 'never stored', arrange: () => AsyncStorage.removeItem(CATEGORIES) },
  ...UNREADABLE.map(({ how, damage }) => ({ how, arrange: () => damage(CATEGORIES) })),
];

describe('import of a file with no version and no categories', () => {
  it.each(STATES)('replaces the records, not the categories: $how', async ({ arrange }) => {
    await AsyncStorage.setItem(CATEGORIES, categoriesText);
    // A rejected read is lifted to take the text as it is, then set up again for the import.
    await arrange();
    repairReads();
    const before = await raw();
    await arrange();

    await importOverOldRecords(oldBackup);

    repairReads();
    expect(await raw()).toBe(before);
    await expectRecordsReplaced();
  });
});

describe('import of a file with no version that has categories', () => {
  it('ignores them and keeps the stored text', async () => {
    await AsyncStorage.setItem(CATEGORIES, categoriesText);

    await importOverOldRecords({ ...oldBackup, categories: [{ id: 'c9', name: 'From file' }] });

    expect(await raw()).toBe(categoriesText);
    await expectRecordsReplaced();
  });
});
