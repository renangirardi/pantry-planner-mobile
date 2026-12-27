import { fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewMarket from 'app/markets/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import CreateNewCategory from 'app/categories/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, visit } from 'testing/app-router';
import { press, seedAll } from 'testing/edit-screens';
import { UNREADABLE, raw, repairReads, toastTitles } from 'testing/unreadable';

const FORMS = [
  {
    route: 'shopping-list',
    Screen: CreateNewShoppingList,
    name: 'Ex: Sunday BBQ (Optional)',
    key: STORAGE_KEYS.SHOPPINGLISTS,
    button: 'Save List',
    error: 'Error saving list',
  },
  {
    route: 'markets',
    Screen: CreateNewMarket,
    name: 'Ex: Supermarket Zaffari',
    key: STORAGE_KEYS.MARKETS,
    button: 'Create Market',
    error: 'Error saving market',
  },
  {
    route: 'pantry-items',
    Screen: CreateNewItem,
    name: 'Ex: Tomato Sauce',
    key: STORAGE_KEYS.ITEMS,
    button: 'Create Item',
    error: 'Error saving item',
  },
  {
    route: 'categories',
    Screen: CreateNewCategory,
    name: 'Ex: Dairy & Eggs',
    key: STORAGE_KEYS.CATEGORIES,
    button: 'Create Category',
    error: 'Error',
  },
];

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(repairReads);

describe.each(UNREADABLE)('saving on a create-new screen after $how', ({ damage }) => {
  it.each(FORMS)('$route toasts the error and keeps the name', async (form) => {
    const app = await renderApp({ [`${form.route}/create-new/index`]: form.Screen });
    await visit(`/${form.route}/create-new`);
    await fireEvent.changeText(screen.getByPlaceholderText(form.name), 'Typed name');
    if (form.route === 'pantry-items') {
      await press('Select a category...');
      await press('Fridge');
    }
    await damage(form.key);
    const before = await raw(form.key);
    jest.mocked(Toast.show).mockClear();

    await press(form.button);

    expect(toastTitles()).toEqual([form.error]);
    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
    expect(app.getPathname()).toBe(`/${form.route}/create-new`);
    expect(await raw(form.key)).toBe(before);
  });
});

describe('a new item while the categories cannot be read', () => {
  it('cannot be saved, because a category is required', async () => {
    const before = await raw(STORAGE_KEYS.ITEMS);
    await UNREADABLE[0].damage(STORAGE_KEYS.CATEGORIES);
    await renderApp({ 'pantry-items/create-new/index': CreateNewItem });
    await visit('/pantry-items/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Tomato Sauce'), 'Typed name');
    jest.mocked(Toast.show).mockClear();

    await press('Create Item');

    expect(toastTitles()).toEqual(['Validation Error']);
    expect(await raw(STORAGE_KEYS.ITEMS)).toBe(before);
  });
});
