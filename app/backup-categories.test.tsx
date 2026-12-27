import { screen } from 'expo-router/testing-library';
import { Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import Toast from 'react-native-toast-message';

import Categories from 'app/categories';
import CreateItem from 'app/pantry-items/create-new';
import Settings from 'app/settings';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, visit } from 'testing/app-router';
import {
  currentBackup,
  failWrite,
  pickFile,
  repairWrites,
  storedTexts,
  storeOtherData,
} from 'testing/backup';
import { press } from 'testing/edit-screens';
import { files } from 'testing/file-system';
import { repairReads, toastTitles, UNREADABLE } from 'testing/unreadable';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

beforeEach(() => {
  files.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockReset();
  jest.mocked(Directory.pickDirectoryAsync).mockReset();
});

afterEach(() => {
  repairReads();
  repairWrites();
  jest.restoreAllMocks();
});

async function openSettings() {
  await renderApp({
    'settings/index': Settings,
    'categories/index': Categories,
    'pantry-items/create-new/index': CreateItem,
  });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit('/settings');
}

async function confirmImport() {
  await press('Import Data (Restore)');
  await press('Yes, Replace');
}

async function importContent(content: object) {
  pickFile(JSON.stringify(content));
  await openSettings();
  await confirmImport();
}

const toasts = () =>
  jest.mocked(Toast.show).mock.calls.map(([options]) => [options?.text1, options?.text2]);

describe('criterion 1: Settings refuses to export damaged categories', () => {
  it.each([
    ['Share File', 'Error sharing file.'],
    ['Save to Device', 'Error saving to device.'],
  ])('shows the error toast of %s', async (choice, title) => {
    await storeOtherData();
    await UNREADABLE[1].damage(STORAGE_KEYS.CATEGORIES);
    await openSettings();

    await press('Export Data (Backup)');
    await press(choice);

    expect(toastTitles()).toEqual([title]);
    expect(files.size).toBe(0);
  });
});

describe('criterion 4: Settings says why a file is refused', () => {
  it.each([
    ['of version 2', { ...currentBackup, schemaVersion: 2 }],
    ['of a later version and another shape', { schemaVersion: 7, records: {} }],
  ])('asks for an app update for a backup %s', async (_name, content) => {
    await importContent(content);

    expect(toasts()).toEqual([
      ['Update the app to import this backup.', 'It was made by a newer version.'],
    ]);
  });

  it.each([
    ['of version null', { ...currentBackup, schemaVersion: null }],
    ['of version 0', { ...currentBackup, schemaVersion: 0 }],
    ['of version "1"', { ...currentBackup, schemaVersion: '1' }],
    ['of version 1 without categories', { ...currentBackup, categories: undefined }],
  ])('calls a backup %s an invalid file', async (_name, content) => {
    await importContent(content);

    expect(toasts()).toEqual([
      ['The selected file is invalid.', 'Please select a valid backup file to import.'],
    ]);
  });
});

describe('criterion 5: Settings reports no success when saving fails', () => {
  it('keeps the stored data and shows no success toast', async () => {
    await storeOtherData();
    const before = await storedTexts();
    pickFile(JSON.stringify(currentBackup));
    await openSettings();
    failWrite(1);

    await confirmImport();

    // The wording of this error belongs to fix-backup-messages.
    expect(toastTitles()).toHaveLength(1);
    expect(toastTitles()).not.toContain('Your data has been restored!');
    expect(await storedTexts()).toEqual(before);
  });
});

describe('criterion 6: restored categories reach the screens', () => {
  it.each(UNREADABLE)('lists and offers them after $how', async ({ damage }) => {
    await damage(STORAGE_KEYS.CATEGORIES);
    pickFile(JSON.stringify(currentBackup));
    await openSettings();
    await visit('/categories');
    expect(screen.queryByText('Pet food')).toBeNull();
    await visit('/settings');

    await confirmImport();
    repairReads();

    expect(toastTitles()).toEqual(['Your data has been restored!']);
    await visit('/categories');
    expect(await screen.findByText('Pet food')).toBeTruthy();
    await visit('/pantry-items/create-new');
    expect(screen.queryByText('Pet food')).toBeNull();
    await press('Select a category...');
    expect(screen.getByText('Pet food')).toBeTruthy();
  });
});

describe('criterion 6: Settings texts', () => {
  it('warns in the import dialog that older backups keep the current categories', async () => {
    await openSettings();

    await press('Import Data (Restore)');

    expect(
      screen.getByText(
        /all your current data\.\s+Older backups have no categories\. If you import one, your current categories are kept\.\s+Do you wish to continue\?/
      )
    ).toBeTruthy();
  });

  it('names categories in the Data Management text', async () => {
    await openSettings();

    expect(
      screen.getByText(
        'Create a backup of your markets, items, categories, and shopping lists to avoid losing your data if you change phones or reinstall the app.'
      )
    ).toBeTruthy();
  });
});
