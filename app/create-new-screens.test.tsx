import { fireEvent, screen } from 'expo-router/testing-library';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewMarket from 'app/markets/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import CreateNewCategory from 'app/categories/create-new';
import { renderApp, visit } from 'testing/app-router';

const SCREENS = [
  { route: 'shopping-list', Screen: CreateNewShoppingList, name: 'Ex: Sunday BBQ (Optional)' },
  { route: 'markets', Screen: CreateNewMarket, name: 'Ex: Supermarket Zaffari' },
  { route: 'pantry-items', Screen: CreateNewItem, name: 'Ex: Tomato Sauce' },
  { route: 'categories', Screen: CreateNewCategory, name: 'Ex: Dairy & Eggs' },
];

describe.each(SCREENS)('create-new screen of $route', ({ route, Screen, name }) => {
  it('starts empty again on the next visit', async () => {
    await renderApp({ [`${route}/create-new/index`]: Screen });
    await visit(`/${route}/create-new`);
    await fireEvent.changeText(screen.getByPlaceholderText(name), 'Left behind');

    await visit('/');
    await visit(`/${route}/create-new`);

    expect(screen.getByPlaceholderText(name).props.value).toBe('');
  });
});
