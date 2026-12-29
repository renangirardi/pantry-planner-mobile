import { MissingRecordError, STORAGE_KEYS, getStorageData, setStorageData } from './storage';
import { readAfterSaves, saveInTurn } from './save-order';
import { Category } from 'interfaces/Category';
import * as Crypto from 'expo-crypto';

// Does not wait for saves, so it is the read a save uses.
async function readCategories(): Promise<Category[]> {
  const categories = await getStorageData<Category>(STORAGE_KEYS.CATEGORIES);

  return categories.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCategories(): Promise<Category[]> {
  return readAfterSaves(readCategories);
}

export async function getCategoryById(id: string): Promise<Category | undefined> {
  const categories = await getCategories();
  return categories.find((c) => c.id === id);
}

export async function createCategory(newCategory: Partial<Category>): Promise<void> {
  return saveInTurn(async () => {
    const categories = await readCategories();
    const categoryToSave = {
      ...newCategory,
      id: newCategory.id ? newCategory.id : Crypto.randomUUID(),
    };
    categories.push(categoryToSave as Category);
    await setStorageData(STORAGE_KEYS.CATEGORIES, categories);
  });
}

export async function updateCategory(
  categoryId: string,
  categoryUpdated: Partial<Category>
): Promise<void> {
  return saveInTurn(async () => {
    const categories = await readCategories();
    const index = categories.findIndex((c) => c.id === categoryId);
    if (index === -1) throw new MissingRecordError();

    categories[index] = { ...categories[index], ...categoryUpdated };
    await setStorageData(STORAGE_KEYS.CATEGORIES, categories);
  });
}

export async function deleteCategory(id: string): Promise<void> {
  return saveInTurn(async () => {
    const categories = await readCategories();
    const filteredCategories = categories.filter((c) => c.id !== id);
    await setStorageData(STORAGE_KEYS.CATEGORIES, filteredCategories);
  });
}

export async function searchCategories(query: string): Promise<Category[]> {
  const categories = await getCategories();
  const lowerQuery = query.toLowerCase();
  return categories.filter((c) => c.name.toLowerCase().includes(lowerQuery));
}
