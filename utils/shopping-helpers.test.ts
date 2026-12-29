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

// Brief fix-aisle-order, "Not covered, to characterize first": the order of sections and of the items
// inside them.
type Row = { name: string; aisleId?: string; categoryId?: string };

/** Titles and item names, in the order shown, for these items passed in this order. */
function shown(marketId: string, numbers: Record<string, [string, string]>, rows: Row[]) {
  const aisles = Object.entries(numbers).map(([id, [number, name]]) => ({ id, number, name }));
  const items = rows.map(({ name, aisleId, categoryId = 'none' }, index) => ({
    id: `i${index}`,
    name,
    categoryId,
    locations: aisleId ? [{ marketId: 'm1', aisleId }] : [],
  }));
  const categories = [
    { id: 'c-snacks', name: 'Snacks', number: '1' },
    { id: 'c-bakery', name: 'Bakery', number: '2' },
  ];
  return groupItemsForShopping(
    { ...list, marketId, itemsIds: items.map((item) => item.id) },
    [{ ...market, aisles }],
    items,
    categories
  ).map(({ title, data }) => [title, data.map((item) => item.name)]);
}

describe('groupItemsForShopping, the order of a market list', () => {
  it('criterion 2: orders plain aisle numbers by value, negatives and decimals included', () => {
    const numbers = ['10', '2', '1.5', '0', '1.25', '-1'];
    const aisles = Object.fromEntries(
      numbers.map((number): [string, [string, string]] => [number, [number, 'Shelf']])
    );
    const rows = numbers.map((number) => ({ name: `Item ${number}`, aisleId: number }));

    expect(shown('m1', aisles, rows).map(([title]) => title)).toEqual(
      ['-1', '0', '1.25', '1.5', '2', '10'].map((number) => `Aisle ${number} - Shelf`)
    );
  });

  const sevens: Record<string, [string, string]> = {
    dairy: ['7', 'Dairy'],
    bakery: ['7', 'Bakery'],
  };
  const milk = { name: 'Milk', aisleId: 'dairy' };
  const bread = { name: 'Bread', aisleId: 'bakery' };
  const dairy = ['Aisle 7 - Dairy', ['Milk']];
  const bakery = ['Aisle 7 - Bakery', ['Bread']];

  it.each([
    { first: 'Milk', rows: [milk, bread], expected: [dairy, bakery] },
    { first: 'Bread', rows: [bread, milk], expected: [bakery, dairy] },
  ])(
    'criterion 6: keeps two aisles numbered 7 apart, the one of $first first',
    ({ rows, expected }) => {
      expect(shown('m1', sevens, rows)).toEqual(expected);
    }
  );

  it('edge: keeps Other Items after an aisle numbered 10000', () => {
    const rows = [{ name: 'Soap' }, { name: 'Salt', aisleId: 'far' }];

    expect(shown('m1', { far: ['10000', 'Depot'] }, rows)).toEqual([
      ['Aisle 10000 - Depot', ['Salt']],
      ['Other Items', ['Soap']],
    ]);
  });

  it('sorts items by name inside an aisle section and inside Other Items', () => {
    const rows = [
      { name: 'Yogurt', aisleId: 'a1' },
      { name: 'Soap' },
      { name: 'Butter', aisleId: 'a1' },
      { name: 'Batteries' },
    ];

    expect(shown('m1', { a1: ['7', 'Dairy'] }, rows)).toEqual([
      ['Aisle 7 - Dairy', ['Butter', 'Yogurt']],
      ['Other Items', ['Batteries', 'Soap']],
    ]);
  });
});

describe('groupItemsForShopping, the order of a list without a market', () => {
  const rows = [
    { name: 'Soap' },
    { name: 'Nuts', categoryId: 'c-snacks' },
    { name: 'Rolls', categoryId: 'c-bakery' },
    { name: 'Batteries', categoryId: 'gone' },
    { name: 'Chips', categoryId: 'c-snacks' },
    { name: 'Bread', categoryId: 'c-bakery' },
  ];

  it('sorts categories by name with Other Items last, and the items of each by name', () => {
    expect(shown('', {}, rows)).toEqual([
      ['Bakery', ['Bread', 'Rolls']],
      ['Snacks', ['Chips', 'Nuts']],
      ['Other Items', ['Batteries', 'Soap']],
    ]);
  });
});
