// The four create-new forms: their screen, what they store and what they say.
import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewMarket from 'app/markets/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import CreateNewCategory from 'app/categories/create-new';
import { STORAGE_KEYS } from 'services/storage';

// In the order of `EDIT_SCREENS`.
export const CREATE_FORMS = [
  {
    route: 'shopping-list',
    CreateScreen: CreateNewShoppingList,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    placeholder: 'Ex: Sunday BBQ (Optional)',
    button: 'Save List',
    created: 'List Created!',
    failed: 'Error saving list',
  },
  {
    route: 'markets',
    CreateScreen: CreateNewMarket,
    key: STORAGE_KEYS.MARKETS,
    placeholder: 'Ex: Supermarket Zaffari',
    button: 'Create Market',
    created: 'Market Created!',
    failed: 'Error saving market',
  },
  {
    route: 'pantry-items',
    CreateScreen: CreateNewItem,
    key: STORAGE_KEYS.ITEMS,
    placeholder: 'Ex: Tomato Sauce',
    button: 'Create Item',
    created: 'Item Created!',
    failed: 'Error saving item',
  },
  {
    route: 'categories',
    CreateScreen: CreateNewCategory,
    key: STORAGE_KEYS.CATEGORIES,
    placeholder: 'Ex: Dairy & Eggs',
    button: 'Create Category',
    created: 'Category Created!',
    failed: 'Error',
  },
];
