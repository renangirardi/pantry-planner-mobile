import { File, Directory, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { BACKUP_VERSION, assertValidBackup, type Backup } from 'utils/backup-validation';
import { STORAGE_KEYS, getStorageData } from './storage';
import { readAfterSaves, saveInTurn } from './save-order';

// Does not wait for saves: see `getBackupDataString`.
async function readBackupDataString() {
  // Each read throws on an unreadable collection, so a backup is never missing one.
  const markets = await getStorageData(STORAGE_KEYS.MARKETS);
  const items = await getStorageData(STORAGE_KEYS.ITEMS);
  const shoppingLists = await getStorageData(STORAGE_KEYS.SHOPPINGLISTS);
  const categories = await getStorageData(STORAGE_KEYS.CATEGORIES);

  const backupData = {
    schemaVersion: BACKUP_VERSION,
    markets,
    items,
    shoppingLists,
    categories,
    exportDate: new Date().toISOString(),
  };

  return JSON.stringify(backupData, null, 2);
}

// The file holds every save called before the export.
function getBackupDataString() {
  return readAfterSaves(readBackupDataString);
}

// Reads nothing stored, so it also replaces damaged data.
async function replaceStoredData(backup: Backup) {
  const collections: [string, unknown[]][] = [
    [STORAGE_KEYS.MARKETS, backup.markets],
    [STORAGE_KEYS.ITEMS, backup.items],
    [STORAGE_KEYS.SHOPPINGLISTS, backup.shoppingLists],
  ];
  // An old backup has no categories: the stored ones are not written at all.
  if (backup.schemaVersion === BACKUP_VERSION) {
    collections.push([STORAGE_KEYS.CATEGORIES, backup.categories]);
  }

  // Must stay one call: on Android it is one SQLite transaction, so every key changes or none does.
  await AsyncStorage.multiSet(collections.map(([key, value]) => [key, JSON.stringify(value)]));
}

export async function exportDataToShare() {
  try {
    const jsonString = await getBackupDataString();
    const dateStr = new Date().toISOString().split('T')[0];
    const file = new File(Paths.document, `shopping_backup_${dateStr}.json`);

    await file.write(jsonString);

    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Share your Backup',
      });
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error sharing data:', error);
    throw error;
  }
}

export async function exportDataToDevice() {
  try {
    const jsonString = await getBackupDataString();
    const dateStr = new Date().toISOString().split('T')[0];
    const fileName = `shopping_backup_${dateStr}`;

    if (Platform.OS === 'android') {
      const directory = await Directory.pickDirectoryAsync();

      if (directory) {
        const newFile = directory.createFile(fileName, 'application/json');

        await newFile.write(jsonString);
        return true;
      } else {
        return false;
      }
    } else {
      const file = new File(Paths.document, `${fileName}.json`);
      await file.write(jsonString);
      await Sharing.shareAsync(file.uri, { UTI: 'public.json' });
      return true;
    }
  } catch (error) {
    console.error('Error saving data to device:', error);
    throw error;
  }
}

export async function importDataFromFile() {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return false;
    }

    const file = new File(result.assets[0].uri);
    const fileContent = await file.text();
    const backupData = JSON.parse(fileContent);

    assertValidBackup(backupData);

    // Only the write takes a turn: an open file picker must not block the app.
    await saveInTurn(() => replaceStoredData(backupData));

    return true;
  } catch (error) {
    console.error('Error importing data:', error);
    throw error;
  }
}
