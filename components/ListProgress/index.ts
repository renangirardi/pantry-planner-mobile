import { createContext, useContext } from 'react';

import { ShoppingList } from 'interfaces/ShoppingList';
import { listProgress, Pantry } from 'utils/list-checks';

/** The pantry read with the lists of the list screen; `undefined` when it could not be read. */
export const PantryContext = createContext<Pantry | undefined>(undefined);

/** The figures of a list, counted against that pantry. The list itself is left as stored. */
export default function useListProgress(list: ShoppingList) {
  return listProgress(list, useContext(PantryContext));
}
