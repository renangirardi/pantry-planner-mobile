// Brief async-ready-tests, criterion 4, and the edge cases of testing/lookups. `isMenuOpen` is the
// sign that upgrade-expo-sdk authorises for the menu tests, and must fail while the menu is closed.
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { render } from '@testing-library/react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { Feather } from '@expo/vector-icons';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { list, seedAll } from 'testing/edit-screens';
import { holdRead, releaseStorage } from 'testing/held-storage';
import {
  getAllIcons,
  getLoadingIndicator,
  getNearestIcon,
  isMenuOpen,
  queryLoadingIndicator,
} from 'testing/lookups';

const pressed = jest.fn();

const Button = ({ label }: { label: string }) => (
  <Pressable onPress={() => pressed(label)}>
    <Feather name="x" />
  </Pressable>
);

/** An icon shows its glyph only after its font has loaded. */
async function renderWithIcons(view: React.ReactElement) {
  await render(view);
  await act(async () => {});
}

beforeEach(() => pressed.mockClear());

afterEach(releaseStorage);

it('criterion 4: the indicator is found while a read is held, and not after it ends', async () => {
  await seedAll();
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [list]);
  await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
  const read = holdRead(STORAGE_KEYS.CATEGORIES);

  await visit('/shopping-list/shop-now/l1');
  await read.reached;

  expect(queryLoadingIndicator()).not.toBeNull();

  read.finish();
  await screen.findByText(/Milk/);

  expect(queryLoadingIndicator()).toBeNull();
});

it('refuses to choose between several loading indicators', async () => {
  await render(
    <View>
      <ActivityIndicator />
      <ActivityIndicator />
    </View>
  );

  expect(queryLoadingIndicator).toThrow('Found 2 loading indicators');
});

it('throws from getLoadingIndicator when there is none', async () => {
  await render(<Text>Ready</Text>);

  expect(getLoadingIndicator).toThrow('Found no loading indicator');
});

it('gives several icons of one name in the order they are rendered', async () => {
  await renderWithIcons(
    <View>
      <Button label="first" />
      <Button label="second" />
    </View>
  );

  for (const icon of getAllIcons('x')) await fireEvent.press(icon);

  expect(pressed.mock.calls).toEqual([['first'], ['second']]);
});

it('takes the icon nearest to the element, not an earlier one further away', async () => {
  await renderWithIcons(
    <View>
      <Button label="outer" />
      <View>
        <View>
          <Text>Title</Text>
        </View>
        <Button label="near" />
      </View>
    </View>
  );

  await fireEvent.press(getNearestIcon(screen.getByText('Title'), 'x'));

  expect(pressed.mock.calls).toEqual([['near']]);
});

it('says the drawer menu is open only after its button is pressed', async () => {
  await renderApp({});
  expect(isMenuOpen()).toBe(false);

  await act(async () => fireEvent.press(screen.getByLabelText('Show navigation menu')));

  expect(isMenuOpen()).toBe(true);
});
