// The four shortcut windows: a market and a category in the item form, a market and an item in the
// list form.
import { CREATE_FORMS } from 'testing/create-forms';
import { press } from 'testing/edit-screens';
import { FORMS, openMarketPicker } from 'testing/form-pickers';
import { newNameIn } from 'testing/shortcut-windows';

const [, market, item, category] = CREATE_FORMS;

/** What a window shares with the create form of its record. */
const windowOf = ({
  key,
  placeholder,
  button,
  created,
  failed,
}: (typeof CREATE_FORMS)[number]) => ({
  key,
  placeholder,
  button,
  created,
  failed,
  /** Fills what the window requires, with "Newrecord". */
  fill: () => newNameIn(placeholder, 'Newrecord'),
});

const MARKET_WINDOW = {
  ...windowOf(market),
  title: 'New Market',
  register: 'Register New Market',
};
const CATEGORY_WINDOW = {
  ...windowOf(category),
  title: 'New Category',
  register: 'Register New Category',
};
const ITEM_WINDOW = {
  ...windowOf(item),
  title: 'New Item',
  register: 'Register New Item',
  // Only the item requires a second field.
  fill: async () => {
    await newNameIn(item.placeholder, 'Newrecord');
    await press('Select a category...');
    await press('Fridge');
  },
};

const itemMarket = {
  ...MARKET_WINDOW,
  where: 'item',
  form: FORMS.item,
  formName: item.placeholder,
  openPicker: () => openMarketPicker(FORMS.item),
  reopenPicker: () => press('Select a market...'),
};
const listMarket = {
  ...MARKET_WINDOW,
  where: 'list',
  form: FORMS.list,
  formName: CREATE_FORMS[0].placeholder,
  openPicker: () => openMarketPicker(FORMS.list),
  reopenPicker: () => openMarketPicker(FORMS.list),
};

export const WINDOWS = [
  itemMarket,
  {
    ...itemMarket,
    ...CATEGORY_WINDOW,
    openPicker: () => press('Select a category...'),
    reopenPicker: () => press('Select a category...'),
  },
  listMarket,
  {
    ...listMarket,
    ...ITEM_WINDOW,
    openPicker: () => press('Add Items'),
    reopenPicker: () => press('Add Items'),
  },
];
