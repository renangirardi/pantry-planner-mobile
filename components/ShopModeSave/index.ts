import { useCallback, useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { updateShoppingList } from 'services/shopping-list-service';
import { ShoppingList } from 'interfaces/ShoppingList';

type Edit = (current: ShoppingList) => ShoppingList;

/**
 * The list on screen in shopping mode, and the one way it is saved. Every save stores the whole
 * list as it is now, so a success also stores what an earlier one could not. A refused save
 * undoes nothing. `reset` keeps its identity between renders.
 */
export default function useShopModeSave() {
  const [list, setList] = useState<ShoppingList | null>(null);
  const [isUnsaved, setIsUnsaved] = useState(false);
  // Edits start from the ref: a handler of an older render must not bring back older values.
  const latest = useRef<ShoppingList | null>(null);
  // One object per load: a save is newer than another only within the same load.
  const load = useRef({ saves: 0 });

  const reset = useCallback((loaded: ShoppingList | null) => {
    load.current = { saves: 0 };
    latest.current = loaded;
    setList(loaded);
    setIsUnsaved(false);
  }, []);

  /** Changes the screen without saving. */
  const change = (edit: Edit) => {
    if (!latest.current) return null;
    latest.current = edit(latest.current);
    setList(latest.current);
    return latest.current;
  };

  const save = async (edit: Edit) => {
    const updated = change(edit);
    if (!updated) return;

    const savedIn = load.current;
    const thisSave = ++savedIn.saves;
    // services/storage.ts logs the cause.
    const isRefused = await updateShoppingList(updated).then(
      () => false,
      () => true
    );
    // A newer save of the same load carries the same changes, so only its result counts.
    if (thisSave !== savedIn.saves) return;

    if (isRefused) {
      Toast.show({
        type: 'customError',
        text1: 'Error saving list',
        text2: 'Your latest changes are not saved.',
      });
    }
    // A list loaded since then shows what is stored, so the notice no longer applies to it.
    if (savedIn === load.current) setIsUnsaved(isRefused);
  };

  return { list, isUnsaved, reset, change, save };
}
