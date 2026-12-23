import { assertValidBackup, NewerBackupError } from 'utils/backup-validation';

const empty = { markets: [], items: [], shoppingLists: [] };

it('accepts a backup with no records', () => {
  expect(() => assertValidBackup(empty)).not.toThrow();
});

it('rejects a value that is not an object', () => {
  expect(() => assertValidBackup('backup')).toThrow('Invalid backup file format');
});

it('rejects a record with an empty id', () => {
  const backup = { ...empty, items: [{ id: '', name: 'Milk' }] };

  expect(() => assertValidBackup(backup)).toThrow('Invalid backup file format');
});

const current = { ...empty, schemaVersion: 1, categories: [] as unknown[] };
const refusal = (backup: unknown) => {
  try {
    assertValidBackup(backup);
  } catch (error) {
    return error;
  }
};

describe('criterion 4: the version of a backup', () => {
  it.each([null, 0, 1.5, '1', '2', -1, true])('refuses %p as an invalid file', (schemaVersion) => {
    const error = refusal({ ...current, schemaVersion });

    expect(error).toEqual(new Error('Invalid backup file format'));
    expect(error).not.toBeInstanceOf(NewerBackupError);
  });

  it.each([2, 99])('refuses version %p as newer', (schemaVersion) => {
    expect(refusal({ ...current, schemaVersion })).toBeInstanceOf(NewerBackupError);
  });

  it('refuses a newer version before looking at records of another shape', () => {
    const backup = { schemaVersion: 2, markets: {}, items: 'packed', categories: [null] };

    expect(refusal(backup)).toBeInstanceOf(NewerBackupError);
  });
});

describe('criterion 4: the categories of a version 1 backup', () => {
  it.each([
    ['are missing', undefined],
    ['are null', null],
    ['are not a list', {}],
    ['hold a record that is not an object', ['c1']],
    ['hold a record with no id', [{ name: 'Pet food' }]],
    ['hold a record with an empty id', [{ id: '', name: 'Pet food' }]],
    ['hold a record with a number as id', [{ id: 1, name: 'Pet food' }]],
    ['hold a record with no name', [{ id: 'c1' }]],
    ['hold a record with a number as name', [{ id: 'c1', name: 5 }]],
  ])('refuses the file when they %s', (_how, categories) => {
    expect(refusal({ ...current, categories })).toEqual(new Error('Invalid backup file format'));
  });

  it.each([
    ['none', []],
    ['one without a number', [{ id: 'c1', name: 'Pet food' }]],
    ['an unchecked number', [{ id: 'c1', name: 'Pet food', number: { aisle: 0 } }]],
    ['unknown fields', [{ id: 'c1', name: 'Pet food', color: 'red' }]],
  ])('accepts categories with %s', (_how, categories) => {
    expect(refusal({ ...current, categories })).toBeUndefined();
  });
});
