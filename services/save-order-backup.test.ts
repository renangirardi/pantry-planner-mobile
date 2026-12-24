// Criteria 5 and 6 of fix-overlapping-saves: the import and the seed take their turn, the export
// includes earlier saves, and waiting for the user blocks nothing.
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import starterData from 'data/default-data.json';
import { exportDataToDevice, exportDataToShare, importDataFromFile } from 'services/backup-service';
import { createCategory, updateCategory } from 'services/category-service';
import { createItem, getItems, updateItem } from 'services/item-service';
import { populateDatabaseWhenEmpty } from 'services/seed';
import { STORAGE_KEYS } from 'services/storage';
import { collections, currentBackup, pickFile, storedTexts, storeOtherData } from 'testing/backup';
import { files, pickedFolder } from 'testing/file-system';
import {
  holdMultiSet,
  holdWrite,
  releaseStorage,
  settle,
  storageCalls,
} from 'testing/held-storage';
import { rowOf, storeRecords, storedRecords } from 'testing/record-collections';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const { MARKETS, ITEMS, SHOPPINGLISTS, CATEGORIES } = STORAGE_KEYS;
const parsed = async () => (await storedTexts()).map((text) => JSON.parse(text!));
const restored = [
  collections.markets,
  collections.items,
  collections.shoppingLists,
  collections.categories,
];

beforeEach(() => {
  files.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
});

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

describe('criterion 5: the import takes its turn', () => {
  beforeEach(storeOtherData);

  it('waits for a held item update, and leaves exactly the backup stored', async () => {
    pickFile(JSON.stringify(currentBackup));
    const held = holdWrite(ITEMS);
    const updated = updateItem({ id: 'old', name: 'Updated', categoryId: 'c1' });
    await held.reached;
    const calls = storageCalls();
    const imported = importDataFromFile();
    await settle();

    expect(storageCalls()).toBe(calls);
    held.finish();
    await updated;
    await expect(imported).resolves.toBe(true);
    expect(await parsed()).toEqual(restored);
  });

  it('keeps an item created during the held import beside the items of the backup', async () => {
    pickFile(JSON.stringify(currentBackup));
    const held = holdMultiSet();
    const imported = importDataFromFile();
    await held.reached;
    const calls = storageCalls();
    const created = createItem(rowOf('new'));
    await settle();

    expect(storageCalls()).toBe(calls);
    held.finish();
    await Promise.all([imported, created]);
    expect(await storedRecords(ITEMS)).toEqual([...collections.items, rowOf('new')]);
  });

  it('changes nothing when refused by the storage, and the next save works', async () => {
    pickFile(JSON.stringify(currentBackup));
    const before = await storedTexts();
    const held = holdMultiSet();
    const refused = expect(importDataFromFile()).rejects.toThrow('held call refused');
    await held.reached;
    const created = createItem(rowOf('new'));

    held.fail();

    await refused;
    await created;
    expect(await storedRecords(ITEMS)).toEqual([rowOf('new'), JSON.parse(before[1]!)[0]]);
    const after = await storedTexts();
    expect([after[0], after[2], after[3]]).toEqual([before[0], before[2], before[3]]);
  });

  it('keeps a held category update when an old backup has no categories', async () => {
    const { markets, items, shoppingLists } = collections;
    pickFile(JSON.stringify({ markets, items, shoppingLists }));
    const held = holdWrite(CATEGORIES);
    const updated = updateCategory('old', { name: 'Updated' });
    await held.reached;
    const imported = importDataFromFile();

    held.finish();
    await Promise.all([updated, imported]);

    expect(await storedRecords(CATEGORIES)).toEqual([{ id: 'old', name: 'Updated', aisles: [] }]);
    expect(await storedRecords(ITEMS)).toEqual(items);
  });
});

describe('criterion 5: the seed takes its turn', () => {
  it('keeps a category created during the held seed beside the starter data', async () => {
    const held = holdMultiSet();
    const seeded = populateDatabaseWhenEmpty();
    await held.reached;
    const calls = storageCalls();
    const created = createCategory({ id: 'new', name: 'Pet food' });
    await settle();

    expect(storageCalls()).toBe(calls);
    held.finish();
    await Promise.all([seeded, created]);
    const categories = await storedRecords(CATEGORIES);
    expect(categories).toHaveLength(41);
    expect(categories).toEqual(
      expect.arrayContaining([...starterData.categories, { id: 'new', name: 'Pet food' }])
    );
    const items = await storedRecords(ITEMS);
    expect(items).toHaveLength(337);
    expect(items).toEqual(expect.arrayContaining(starterData.items));
  });

  it('writes nothing when called during a held first creation of an item', async () => {
    const held = holdWrite(ITEMS);
    const created = createItem(rowOf('first'));
    await held.reached;
    const calls = storageCalls();
    const seeded = populateDatabaseWhenEmpty();
    await settle();

    expect(storageCalls()).toBe(calls);
    held.finish();
    await Promise.all([created, seeded]);
    expect(await storedRecords(ITEMS)).toEqual([rowOf('first')]);
    expect(await storedTexts()).toEqual([null, JSON.stringify([rowOf('first')]), null, null]);
  });
});

const EXPORTS = [
  { name: 'share', platform: 'ios', run: exportDataToShare },
  { name: 'save to an Android folder', platform: 'android', run: exportDataToDevice },
  { name: 'save on iOS', platform: 'ios', run: exportDataToDevice },
] as const;

describe.each(EXPORTS)('export by $name', ({ platform, run }) => {
  beforeEach(async () => {
    jest.replaceProperty(Platform, 'OS', platform);
    await storeRecords(MARKETS);
    await storeRecords(ITEMS, rowOf('a'));
    await storeRecords(SHOPPINGLISTS);
    await storeRecords(CATEGORIES);
  });

  /** Makes the folder picker or the share sheet stay open until `close` is called. */
  function keepWindowOpen() {
    let close!: () => void;
    let opened!: () => void;
    const isOpen = new Promise<void>((resolve) => (opened = resolve));
    const window = () => {
      opened();
      // The value is the chosen folder; the share sheet ignores it.
      return new Promise<void>((resolve) => (close = () => resolve(pickedFolder as never)));
    };
    jest.mocked(Sharing.shareAsync).mockImplementation(window);
    jest.mocked(Directory.pickDirectoryAsync).mockImplementation(window as never);
    return { isOpen, close: () => close() };
  }

  it('criterion 6: a save and a read finish while its window is open', async () => {
    const { isOpen, close } = keepWindowOpen();
    const exported = run();
    await isOpen;

    await createItem(rowOf('new'));

    await expect(getItems()).resolves.toHaveLength(2);
    close();
    await exported;
  });

  it('includes a save called before it and still held', async () => {
    const { isOpen, close } = keepWindowOpen();
    const held = holdWrite(ITEMS);
    const updated = updateItem(rowOf('a', 'Updated'));
    await held.reached;
    const exported = run();
    await settle();

    held.finish();
    await updated;
    await isOpen;
    close();
    await exported;

    expect(files.size).toBe(1);
    const [content] = [...files.values()];
    expect(JSON.parse(content).items).toEqual([rowOf('a', 'Updated')]);
  });
});

describe('criterion 6: while the file picker of the import is open', () => {
  it('lets a save finish and a read return', async () => {
    let cancel!: () => void;
    jest.mocked(DocumentPicker.getDocumentAsync).mockImplementation(
      () =>
        new Promise((resolve) => {
          cancel = () => resolve({ canceled: true, assets: null });
        })
    );
    const imported = importDataFromFile();

    await createItem(rowOf('new'));

    await expect(getItems()).resolves.toEqual([rowOf('new')]);
    cancel();
    await expect(imported).resolves.toBe(false);
  });
});
