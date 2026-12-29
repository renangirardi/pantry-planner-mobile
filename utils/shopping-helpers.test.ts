// Brief fix-dropped-rows, "Not covered, to characterize first" and criterion 5: where shopping mode
// places an item.
import { groupItemsForShopping } from 'utils/shopping-helpers';

const market = {
  id: 'm1',
  name: 'Corner',
  aisles: [
    { id: 'a1', name: 'Dairy', number: '7' },
    { id: 'a2', name: 'Frozen', number: '9' },
  ],
};
const list = {
  id: 'l1',
  name: 'Week',
  marketId: 'm1',
  itemsIds: ['i1'],
  createdAt: '2026-01-02T00:00:00.000Z',
};

/** The section titles and item names for Milk, stored with these aisles of the list's market. */
function placed(...aisleIds: string[]) {
  const locations = aisleIds.map((aisleId) => ({ marketId: 'm1', aisleId }));
  const milk = { id: 'i1', name: 'Milk', categoryId: 'c1', locations };
  return groupItemsForShopping(list, [market], [milk]).map(({ title, data }) => [
    title,
    data.map((item) => item.name),
  ]);
}

describe('groupItemsForShopping, the aisle of an item', () => {
  it('puts an item whose location has an empty aisle id under Other Items', () => {
    expect(placed('')).toEqual([['Other Items', ['Milk']]]);
  });

  it('puts an item whose aisle no longer exists under Other Items', () => {
    expect(placed('gone')).toEqual([['Other Items', ['Milk']]]);
  });

  it.each([
    { aisleIds: ['a1', 'a2'], title: 'Aisle 7 - Dairy' },
    { aisleIds: ['a2', 'a1'], title: 'Aisle 9 - Frozen' },
  ])(
    'places an item with two aisles in one market by the first, $aisleIds',
    ({ aisleIds, title }) => {
      expect(placed(...aisleIds)).toEqual([[title, ['Milk']]]);
    }
  );
});

const depot = { id: 'm2', name: 'Depot', aisles: [{ id: 'a9', name: 'Frozen', number: '9' }] };

/** As `placed`, for a list of the market Depot and an item with these aisle ids there. */
function placedInDepot(...aisleIds: string[]) {
  const locations = aisleIds.map((aisleId) => ({ marketId: 'm2', aisleId }));
  const milk = { id: 'i1', name: 'Milk', categoryId: 'c1', locations };
  return groupItemsForShopping({ ...list, marketId: 'm2' }, [depot], [milk]).map(
    ({ title, data }) => [title, data.map((item) => item.name)]
  );
}

describe('criterion 5: shopping mode places the item by its aisle, if it has one', () => {
  it('puts an item whose only location is Depot without an aisle in Other Items', () => {
    expect(placedInDepot('')).toEqual([['Other Items', ['Milk']]]);
  });

  it.each([{ aisleIds: ['', 'a9'] }, { aisleIds: ['a9', ''] }])(
    'skips a location without an aisle, $aisleIds',
    ({ aisleIds }) => {
      expect(placedInDepot(...aisleIds)).toEqual([['Aisle 9 - Frozen', ['Milk']]]);
    }
  );

  it.each([{ aisleIds: ['gone', 'a9'] }, { aisleIds: ['a9', 'gone'] }])(
    'skips a location whose aisle no longer exists, $aisleIds',
    ({ aisleIds }) => {
      expect(placedInDepot(...aisleIds)).toEqual([['Aisle 9 - Frozen', ['Milk']]]);
    }
  );

  it('edge: lists an item once in Other Items when neither of its locations has an aisle', () => {
    expect(placedInDepot('', '')).toEqual([['Other Items', ['Milk']]]);
  });
});
