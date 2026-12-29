// Brief fix-aisle-order, criterion 1: the order of the section titles on the shopping mode screen.
import { act, fireEvent, screen } from 'expo-router/testing-library';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { list } from 'testing/edit-screens';

const NUMBERS = ['B1', '10A', 'A10', '2', 'A1', '11', 'A2', '10'];

it('criterion 1: shows the section titles of mixed aisle numbers in natural order', async () => {
  const aisles = NUMBERS.map((number) => ({ id: number, name: 'Shelf', number }));
  const items = NUMBERS.map((number) => ({
    id: number,
    name: `Item ${number}`,
    categoryId: 'c1',
    locations: [{ marketId: 'm1', aisleId: number }],
  }));
  await seed(STORAGE_KEYS.MARKETS, [{ id: 'm1', name: 'Corner', aisles }]);
  await seed(STORAGE_KEYS.ITEMS, items);
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [{ ...list, itemsIds: NUMBERS }]);
  await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
  await visit('/shopping-list/shop-now/l1');
  // The list draws its first cells only; a scroll on a tall screen makes it draw the rest.
  await screen.findByText('Aisle 2 - Shelf');
  const [scroll] = screen.container.queryAll((node) => node.type === 'RCTScrollView');
  const size = { width: 400, height: 4000 };
  await fireEvent(scroll, 'layout', { nativeEvent: { layout: size } });
  await fireEvent(scroll, 'contentSizeChange', size.width, size.height);
  // 24 cells, drawn in batches of 10: each scroll asks for the next one.
  for (let batch = 0; batch < 3; batch++) {
    await fireEvent.scroll(scroll, {
      nativeEvent: { contentOffset: { x: 0, y: 0 }, contentSize: size, layoutMeasurement: size },
    });
    await act(async () => void jest.advanceTimersByTime(1000));
  }

  const shown = screen.getAllByText(/^Aisle /).map((title) => title.props.children);

  expect(shown).toEqual(
    ['2', '10', '10A', '11', 'A1', 'A2', 'A10', 'B1'].map((number) => `Aisle ${number} - Shelf`)
  );
});
