import { screen } from 'expo-router/testing-library';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Directory } from 'expo-file-system';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';

import Settings from 'app/settings';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, stored, visit } from 'testing/app-router';
import { press } from 'testing/edit-screens';
import { files, pickedFolder } from 'testing/file-system';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

beforeEach(() => {
  files.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockResolvedValue();
  jest.mocked(Directory.pickDirectoryAsync).mockResolvedValue(pickedFolder as never);
});

async function open() {
  await renderApp({ 'settings/index': Settings });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit('/settings');
}

async function exportBy(choice: string) {
  await open();
  await press('Export Data (Backup)');
  await press(choice);
}

async function importFile(content: string) {
  files.set('picked.json', content);
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'picked.json' }],
  } as DocumentPicker.DocumentPickerResult);
  await open();
  await press('Import Data (Restore)');
  await press('Yes, Replace');
  expect(screen.queryByText('Yes, Replace')).toBeNull();
}

const titles = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options?.text1);

describe('settings export', () => {
  it('toasts that the file is ready to share', async () => {
    await exportBy('Share File');

    expect(titles()).toEqual(['File ready to share!']);
  });

  it('toasts an error when sharing fails', async () => {
    jest.mocked(Sharing.shareAsync).mockRejectedValue(new Error('no app'));

    await exportBy('Share File');

    expect(titles()).toEqual(['Error sharing file.']);
  });

  it('toasts that the file was saved to the device', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    await exportBy('Save to Device');

    expect(titles()).toEqual(['Saved to your device successfully!']);
  });

  it('toasts an error when saving fails', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.mocked(Directory.pickDirectoryAsync).mockRejectedValue(new Error('no access'));

    await exportBy('Save to Device');

    expect(titles()).toEqual(['Error saving to device.']);
  });
});

describe('settings import', () => {
  it('toasts that the data was restored', async () => {
    await importFile(JSON.stringify({ markets: [], items: [], shoppingLists: [] }));

    expect(titles()).toEqual(['Your data has been restored!']);
    expect(await stored(STORAGE_KEYS.ITEMS)).toEqual([]);
  });

  it('toasts an error for a file that is not a backup', async () => {
    await importFile('not json');

    expect(titles()).toEqual(['The selected file is invalid.']);
  });
});
