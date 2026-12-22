// Shape of a backup file. It rejects only what would crash or corrupt the app:
// optional fields may be missing or null, and unknown fields are kept.

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isText = (value: unknown) => typeof value === 'string';

const isOptional = (value: unknown, check: (present: unknown) => boolean) =>
  value === undefined || value === null || check(value);

const isListOf = (value: unknown, check: (element: unknown) => boolean) =>
  Array.isArray(value) && value.every(check);

// Screens show these as they are. A bare 0 would be drawn outside a <Text>.
const isAisleNumber = (value: unknown) => isText(value) || (Number.isFinite(value) && value !== 0);

const isQuantity = (value: unknown) => isText(value) || Number.isFinite(value);

const isQuantities = (value: unknown) =>
  isObject(value) && Object.values(value).every((quantity) => isOptional(quantity, isQuantity));

// Every record is found by its id and sorted or searched by its name.
function isRecord(value: unknown): value is Fields {
  return isObject(value) && isText(value.id) && value.id !== '' && isText(value.name);
}

const isAisle = (value: unknown) => isRecord(value) && isOptional(value.number, isAisleNumber);

const isMarket = (value: unknown) => isRecord(value) && isListOf(value.aisles, isAisle);

const isItem = (value: unknown) =>
  isRecord(value) &&
  isOptional(value.brand, isText) &&
  isOptional(value.locations, (locations) => isListOf(locations, isObject));

const isShoppingList = (value: unknown) =>
  isRecord(value) &&
  isOptional(value.itemsIds, (ids) => isListOf(ids, isText)) &&
  isOptional(value.checkedItemsIds, (ids) => isListOf(ids, isText)) &&
  isOptional(value.itemQuantities, isQuantities);

export function assertValidBackup(backup: unknown): void {
  const valid =
    isObject(backup) &&
    isListOf(backup.markets, isMarket) &&
    isListOf(backup.items, isItem) &&
    isListOf(backup.shoppingLists, isShoppingList);

  if (!valid) {
    throw new Error('Invalid backup file format');
  }
}
