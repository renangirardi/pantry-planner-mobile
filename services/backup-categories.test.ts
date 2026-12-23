import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { exportDataToDevice, exportDataToShare, importDataFromFile } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';
import { stored } from 'testing/app-router';
import {
  BACKUP_KEYS,
  collections,
  currentBackup,
  failWrite,
  pickFile,
  repairWrites,
  storedTexts,
  storeOtherData,
} from 'testing/backup';
import { files, pickedFolder } from 'testing/file-system';
import { raw, repairReads, UNREADABLE } from 'testing/unreadable';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const EXPORTS = [
  { name: 'share', platform: 'ios', run: exportDataToShare },
  { name: 'save to an Android folder', platform: 'android', run: exportDataToDevice },
  { name: 'save on iOS', platform: 'ios', run: exportDataToDevice },
] as const;

const allStored = () => Promise.all(BACKUP_KEYS.map(stored));

beforeEach(() => {
  files.clear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockReset();
  jest.mocked(Directory.pickDirectoryAsync).mockReset();
  jest.mocked(Directory.pickDirectoryAsync).mockResolvedValue(pickedFolder as never);
});

afterEach(() => {
  repairReads();
  repairWrites();
  jest.restoreAllMocks();
});

describe.each(EXPORTS)('criterion 1: export by $name', ({ platform, run }) => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', platform));

  it('writes version 1 and an empty list for each collection never stored', async () => {
    await expect(run()).resolves.toBe(true);

    expect([...files.values()].map((text) => JSON.parse(text))).toEqual([
      {
        schemaVersion: 1,
        markets: [],
        items: [],
        shoppingLists: [],
        categories: [],
        exportDate: expect.any(String),
      },
    ]);
  });

  it.each(UNREADABLE)('creates no file when categories are $how', async ({ damage }) => {
    await storeOtherData();
    await damage(STORAGE_KEYS.CATEGORIES);

    await expect(run()).rejects.toThrow();

    expect(files.size).toBe(0);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    expect(Directory.pickDirectoryAsync).not.toHaveBeenCalled();
  });
});

/** Exports the four collections and leaves the storage empty, with the file ready to pick. */
async function exportThenWipe() {
  for (const [index, records] of Object.values(collections).entries()) {
    await AsyncStorage.setItem(BACKUP_KEYS[index], JSON.stringify(records));
  }
  await exportDataToShare();
  const [exported] = [...files.values()];
  await AsyncStorage.clear();
  pickFile(exported);
}

describe('criterion 2: a round trip gives back the same data', () => {
  it.each([
    ['an empty device', async () => {}],
    ['a device with other data', storeOtherData],
  ])('restores the four collections onto %s', async (_device, arrange) => {
    await exportThenWipe();
    await arrange();

    await expect(importDataFromFile()).resolves.toBe(true);

    expect(await allStored()).toEqual(Object.values(collections));
  });
});

const invalid = 'Invalid backup file format';
const newer = 'Backup made by a newer version of the app';
const { categories: _categories, ...withoutCategories } = currentBackup;

describe('criterion 4: a refused file changes nothing', () => {
  it.each([
    ['version null', { ...currentBackup, schemaVersion: null }, invalid],
    ['version 0', { ...currentBackup, schemaVersion: 0 }, invalid],
    ['version 1.5', { ...currentBackup, schemaVersion: 1.5 }, invalid],
    ['version "1"', { ...currentBackup, schemaVersion: '1' }, invalid],
    ['version -1', { ...currentBackup, schemaVersion: -1 }, invalid],
    ['version 1 without categories', withoutCategories, invalid],
    ['a category with no id', { ...currentBackup, categories: [{ name: 'A' }] }, invalid],
    [
      'a category with an empty id',
      { ...currentBackup, categories: [{ id: '', name: 'A' }] },
      invalid,
    ],
    ['a category with no name', { ...currentBackup, categories: [{ id: 'c1' }] }, invalid],
    ['version 2', { ...currentBackup, schemaVersion: 2 }, newer],
    ['version 2 of another shape', { schemaVersion: 2, records: {} }, newer],
  ])('%s', async (_name, content, message) => {
    await storeOtherData();
    const before = await storedTexts();
    pickFile(JSON.stringify(content));

    await expect(importDataFromFile()).rejects.toThrow(message);

    expect(await storedTexts()).toEqual(before);
  });
});

const { categories: _none, schemaVersion: _version, ...oldBackup } = { ...currentBackup };

/**
 * Imports with the nth write failing. A refused import must leave every stored text as it was; one
 * that reports success, having made fewer than n writes, must have stored the whole file.
 */
async function importWithFailingWrite(content: object, nth: number) {
  await storeOtherData();
  const before = await storedTexts();
  const untouched = before.map((text) => JSON.parse(text!));
  pickFile(JSON.stringify(content));
  failWrite(nth);

  const succeeded = await importDataFromFile().catch(() => false);

  return { succeeded, before, untouched, after: await storedTexts() };
}

describe('criterion 5: the import is all or nothing', () => {
  it.each([1, 2, 3, 4])('never mixes old and new data when write %i fails', async (nth) => {
    const { succeeded, before, after } = await importWithFailingWrite(currentBackup, nth);

    const wanted = Object.values(collections).map((records) => JSON.stringify(records));
    expect(after).toEqual(succeeded ? wanted : before);
  });

  it.each([1, 2, 3])('never mixes data of an old backup when write %i fails', async (nth) => {
    const { succeeded, before, untouched, after } = await importWithFailingWrite(oldBackup, nth);

    const { markets, items, shoppingLists } = collections;
    const wanted = [markets, items, shoppingLists, untouched[3]];
    expect(after.map((text) => JSON.parse(text!))).toEqual(succeeded ? wanted : untouched);
    expect(after[3]).toBe(before[3]);
  });

  it('refuses the import and changes nothing when saving fails', async () => {
    const { succeeded, before, after } = await importWithFailingWrite(currentBackup, 1);

    expect(succeeded).toBe(false);
    expect(after).toEqual(before);
  });
});

describe('criterion 3: categories in a file with no version', () => {
  it('are ignored even when they are not valid records', async () => {
    await storeOtherData();
    const before = await raw(STORAGE_KEYS.CATEGORIES);
    pickFile(JSON.stringify({ ...oldBackup, categories: [null, { id: '' }] }));

    await expect(importDataFromFile()).resolves.toBe(true);

    expect(await raw(STORAGE_KEYS.CATEGORIES)).toBe(before);
  });
});

describe('criterion 6: a version 1 backup recovers damaged categories', () => {
  it.each(UNREADABLE)('imports over categories left as $how', async ({ damage }) => {
    await storeOtherData();
    await damage(STORAGE_KEYS.CATEGORIES);
    pickFile(JSON.stringify(currentBackup));

    await expect(importDataFromFile()).resolves.toBe(true);

    repairReads();
    expect(await stored(STORAGE_KEYS.CATEGORIES)).toEqual(collections.categories);
  });
});

describe('a version 1 backup with no categories', () => {
  it('leaves the device with none', async () => {
    await storeOtherData();
    pickFile(JSON.stringify({ ...currentBackup, categories: [] }));

    await expect(importDataFromFile()).resolves.toBe(true);

    expect(await stored(STORAGE_KEYS.CATEGORIES)).toEqual([]);
  });
});
