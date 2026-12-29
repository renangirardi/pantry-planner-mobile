import { Item } from 'interfaces/Item';
import { ShoppingList } from 'interfaces/ShoppingList';

type ListContents = Pick<ShoppingList, 'itemsIds' | 'checkedItemsIds'>;

export const toggled = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];

/**
 * Adds the item to the list or removes it. Either way its check is dropped, so a removed item keeps
 * none and an added one starts unchecked. Throws if the list has no `itemsIds`.
 */
export function toggleListItem(list: ListContents, itemId: string) {
  return {
    itemsIds: toggled(list.itemsIds!, itemId),
    checkedItemsIds: (list.checkedItemsIds || []).filter((id) => id !== itemId),
  };
}

/** The items as last read. An empty one was read: it is not the same as no pantry at all. */
export type Pantry = readonly Pick<Item, 'id'>[];

/**
 * The figures of a list. An id counts only if its item is in `pantry`; without a pantry nothing is
 * known to be deleted, so every id counts. A check counts only if its id does: stored lists may
 * hold others. An id repeated in `itemsIds` counts each time, in both figures.
 */
export function listProgress(list: ListContents | null, pantry?: Pantry) {
  const existing = pantry && new Set(pantry.map((item) => item.id));
  const listed = list?.itemsIds || [];
  const ids = existing ? listed.filter((id) => existing.has(id)) : listed;
  const checks = new Set(list?.checkedItemsIds || []);
  const checked = ids.filter((id) => checks.has(id)).length;
  return { total: ids.length, checked, left: ids.length - checked };
}
