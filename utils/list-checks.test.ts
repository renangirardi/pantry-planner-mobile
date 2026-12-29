import { listProgress, toggled, toggleListItem } from './list-checks';

describe('toggled', () => {
  it('appends an id that is not there', () => {
    expect(toggled(['b'], 'a')).toEqual(['b', 'a']);
  });

  it('removes every copy of an id that is there', () => {
    expect(toggled(['a', 'b', 'a'], 'a')).toEqual(['b']);
  });
});

describe('toggleListItem', () => {
  it('removes an item with its check, and keeps the other checks', () => {
    const list = { itemsIds: ['a', 'b', 'c'], checkedItemsIds: ['a', 'b'] };

    expect(toggleListItem(list, 'a')).toEqual({
      itemsIds: ['b', 'c'],
      checkedItemsIds: ['b'],
    });
  });

  it('adds an item unchecked, dropping an old check of it', () => {
    const list = { itemsIds: ['b'], checkedItemsIds: ['a', 'b', 'a'] };

    expect(toggleListItem(list, 'a')).toEqual({
      itemsIds: ['b', 'a'],
      checkedItemsIds: ['b'],
    });
  });

  it.each([undefined, null])('takes `checkedItemsIds` %s as nothing checked', (checks) => {
    const list = { itemsIds: ['a'], checkedItemsIds: checks as unknown as string[] };

    expect(toggleListItem(list, 'a')).toEqual({ itemsIds: [], checkedItemsIds: [] });
  });

  it('does not change the list it is given', () => {
    const list = { itemsIds: ['a'], checkedItemsIds: ['a'] };

    toggleListItem(list, 'a');

    expect(list).toEqual({ itemsIds: ['a'], checkedItemsIds: ['a'] });
  });
});

describe('listProgress', () => {
  const figures = (itemsIds?: string[] | null, checkedItemsIds?: string[] | null) =>
    listProgress({ itemsIds, checkedItemsIds } as Parameters<typeof listProgress>[0]);

  it('counts only the checks of items in the list, each once', () => {
    expect(figures(['a', 'b', 'c'], ['a', 'a', 'z'])).toEqual({ total: 3, checked: 1, left: 2 });
  });

  it('has nothing left, never less, when old checks outnumber the items', () => {
    expect(figures(['b'], ['a', 'b', 'c'])).toEqual({ total: 1, checked: 1, left: 0 });
  });

  it('counts a repeated item as many times in the total as in the checked figure', () => {
    expect(figures(['a', 'a', 'b'], ['a'])).toEqual({ total: 3, checked: 2, left: 1 });
  });

  it.each([undefined, null])('has nothing checked with `checkedItemsIds` %s', (checks) => {
    expect(figures(['a'], checks)).toEqual({ total: 1, checked: 0, left: 1 });
  });

  it.each([undefined, null])('is all zeros with `itemsIds` %s', (ids) => {
    expect(figures(ids, ['a'])).toEqual({ total: 0, checked: 0, left: 0 });
  });

  it('is all zeros without a list', () => {
    expect(listProgress(null)).toEqual({ total: 0, checked: 0, left: 0 });
  });
});
