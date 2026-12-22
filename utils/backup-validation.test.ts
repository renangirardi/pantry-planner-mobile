import { assertValidBackup } from 'utils/backup-validation';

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
