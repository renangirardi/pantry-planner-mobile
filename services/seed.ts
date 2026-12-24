import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, readStorageData } from './storage';
import { saveInTurn } from './save-order';
import mockData from 'data/default-data.json';

// Runs in a turn, so no record can be created between the reads and the write.
async function writeStarterData() {
  // Both are read before deciding: either one being unreadable must stop the seed.
  const items = await readStorageData(STORAGE_KEYS.ITEMS);
  const categories = await readStorageData(STORAGE_KEYS.CATEGORIES);

  // An empty list was emptied by the user or by an import, so it is not a first launch.
  if (items === null && categories === null) {
    console.log('Empty database, creating mass mock...');

    // Must stay one call: on Android it is one SQLite transaction, so both keys are written or
    // neither is, and the next launch can try again.
    await AsyncStorage.multiSet([
      [STORAGE_KEYS.CATEGORIES, JSON.stringify(mockData.categories)],
      [STORAGE_KEYS.ITEMS, JSON.stringify(mockData.items)],
    ]);

    console.log('Massive Mock created successfully! 🎉');
  } else {
    console.log('Database already has data, skipping mock creation.');
  }
}

export async function populateDatabaseWhenEmpty() {
  try {
    await saveInTurn(writeStarterData);
  } catch (error) {
    console.error('Error populating database:', error);
  }
}
