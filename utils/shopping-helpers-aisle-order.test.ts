// Brief fix-aisle-order: the natural order of aisle numbers in shopping mode. Criterion 2 and the
// tie of two aisles numbered "7" are in shopping-helpers.test.ts.
import { groupItemsForShopping } from 'utils/shopping-helpers';

/** What an imported backup may hold, beyond the text the form writes. */
type Stored = string | number | null | undefined;
type Row = { number?: Stored; item: string; aisle?: string; noAisle?: boolean };

/** Sections for one item per row, passed in this order, each in an aisle of its own. */
function sections(rows: Row[], unused: string[] = []) {
  const aisles = rows.map(({ number, aisle = 'Shelf' }, index) => ({
    id: `a${index}`,
    name: aisle,
    number: number as string,
  }));
  unused.forEach((number) => aisles.push({ id: `u${number}`, name: 'Empty', number }));
  const items = rows.map(({ item, noAisle }, index) => ({
    id: `i${index}`,
    name: item,
    categoryId: 'c1',
    locations: noAisle ? [] : [{ marketId: 'm1', aisleId: `a${index}` }],
  }));
  const list = {
    id: 'l1',
    name: 'Week',
    marketId: 'm1',
    itemsIds: items.map((item) => item.id),
    createdAt: '2026-01-02T00:00:00.000Z',
  };
  return groupItemsForShopping(list, [{ id: 'm1', name: 'Corner', aisles }], items);
}

const rowsOf = (numbers: Stored[]) => numbers.map((number, i) => ({ number, item: `Item ${i}` }));
const titles = (...numbers: Stored[]) => sections(rowsOf(numbers)).map(({ title }) => title);
const shelves = (...numbers: Stored[]) => numbers.map((number) => `Aisle ${number} - Shelf`);

describe('shopping mode, the order of aisle numbers', () => {
  it('criterion 1: orders mixed numbers naturally, numbered aisles before lettered ones', () => {
    expect(titles('B1', '10A', 'A10', '2', 'A1', '11', 'A2', '10')).toEqual(
      shelves('2', '10', '10A', '11', 'A1', 'A2', 'A10', 'B1')
    );
  });

  it.each([
    { stored: ['10B', '11', '10A', '10'], expected: ['10', '10A', '10B', '11'] },
    { stored: ['10A10', '10A2'], expected: ['10A2', '10A10'] },
  ])(
    'criterion 1: orders aisles with the same number by what follows it, $stored',
    ({ stored, expected }) => {
      expect(titles(...stored)).toEqual(shelves(...expected));
    }
  );

  it.each([
    {
      rule: 'case and outer spaces',
      stored: ['A10', 'a2', ' A1 '],
      expected: [' A1 ', 'a2', 'A10'],
    },
    { rule: 'zeros and spaces', stored: ['10', '02', ' 3 '], expected: ['02', ' 3 ', '10'] },
    {
      rule: 'a space before a letter',
      stored: ['11', '10 A', '10'],
      expected: ['10', '10 A', '11'],
    },
  ])('criterion 3: ignores $rule, and titles show the number as stored', ({ stored, expected }) => {
    expect(titles(...stored)).toEqual(shelves(...expected));
  });

  // Each pair counts as one number, so it stays in the order passed in, before what follows.
  it.each([
    { pair: ['A 1', 'A1'], next: 'A2' },
    { pair: ['A01', 'A1'], next: 'A2' },
    { pair: ['02', '2'], next: '3' },
    { pair: ['10 A', '10a'], next: '10B' },
  ])('criterion 3: counts $pair as the same number, in either order', ({ pair, next }) => {
    const [one, other] = pair;

    expect(titles(next, one, other)).toEqual(shelves(one, other, next));
    expect(titles(next, other, one)).toEqual(shelves(other, one, next));
  });

  it('criterion 4: puts blank numbers after the others and before Other Items', () => {
    const rows = [
      { item: 'Soap', noAisle: true },
      ...['', 'A1', '  ', '3'].map((number) => ({ number, item: `Item ${number}` })),
    ];

    expect(sections(rows).map(({ title }) => title)).toEqual([
      ...shelves('3', 'A1', '', '  '),
      'Other Items',
    ]);
  });

  it('criterion 5: keeps Other Items after the aisles 10000 and Z99', () => {
    const rows = [
      { item: 'Soap', noAisle: true },
      { number: 'Z99', item: 'Rice' },
      { number: '10000', item: 'Salt' },
    ];

    expect(sections(rows).map(({ title }) => title)).toEqual([
      ...shelves('10000', 'Z99'),
      'Other Items',
    ]);
  });

  const milk = { number: 'A1', aisle: 'Dairy', item: 'Milk' };
  const bread = { number: 'a1', aisle: 'Bakery', item: 'Bread' };
  const dairy = ['Aisle A1 - Dairy', ['Milk']];
  const bakery = ['Aisle a1 - Bakery', ['Bread']];

  it.each([
    { first: 'Milk', rows: [milk, bread], expected: [dairy, bakery] },
    { first: 'Bread', rows: [bread, milk], expected: [bakery, dairy] },
  ])('criterion 6: keeps aisles A1 and a1 apart, the one of $first first', ({ rows, expected }) => {
    const shown = sections(rows).map(({ title, data }) => [title, data.map(({ name }) => name)]);

    expect(shown).toEqual(expected);
  });
});

describe('shopping mode, unusual aisle numbers', () => {
  it('edge: reads a number stored as a number by its value', () => {
    expect(titles('A1', 12, 5, '3')).toEqual(shelves('3', 5, 12, 'A1'));
  });

  it('edge: counts 5 stored as a number the same as "5", in either order', () => {
    const rows = [
      { number: '6', item: 'Rice' },
      { number: 5, aisle: 'Dairy', item: 'Milk' },
      { number: '5', aisle: 'Bakery', item: 'Bread' },
    ];
    const names = (input: Row[]) => sections(input).map(({ data }) => data[0].name);

    expect(names(rows)).toEqual(['Milk', 'Bread', 'Rice']);
    expect(names([...rows].reverse())).toEqual(['Bread', 'Milk', 'Rice']);
  });

  // Item names only: what the title of such an aisle says is an open question of the brief.
  it('edge: treats a null or missing number as blank', () => {
    const rows = [
      { number: null, item: 'Null' },
      { number: 'Z9', item: 'Lettered' },
      { item: 'Missing' },
      { number: '3', item: 'Numbered' },
    ];

    expect(sections(rows).map(({ data }) => data[0].name)).toEqual([
      'Numbered',
      'Lettered',
      'Null',
      'Missing',
    ]);
  });

  it.each(['10-12', '10,5', '10 5'])('edge: puts "%s" after aisle 10 and before 11', (number) => {
    expect(titles('11', number, '10')).toEqual(shelves('10', number, '11'));
  });

  it('edge: counts "+3" the same as "3", in either order', () => {
    expect(titles('4', '+3', '3')).toEqual(shelves('+3', '3', '4'));
    expect(titles('4', '3', '+3')).toEqual(shelves('3', '+3', '4'));
  });

  it('edge: reads ".5", with no digit before the point, as between 0 and 1', () => {
    expect(titles('1', '.5', '0')).toEqual(shelves('0', '.5', '1'));
  });

  it('edge: reads 1E3 as 1 followed by text, not as a thousand', () => {
    expect(titles('1000', '2', '1E3', '1')).toEqual(shelves('1', '1E3', '2', '1000'));
  });

  it.each(['#5', 'Aisle 5'])(
    'edge: puts "%s" after the numbers and before blank ones',
    (number) => {
      expect(titles('', number, '7')).toEqual(shelves('7', number, ''));
    }
  );

  it('edge: shows no section for an aisle without an item of the list', () => {
    const result = sections([{ number: 'A2', item: 'Milk' }], ['1', '', 'A1']);

    expect(result.map(({ title }) => title)).toEqual(['Aisle A2 - Shelf']);
  });
});
