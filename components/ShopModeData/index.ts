import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';

import { getShoppingListById } from 'services/shopping-list-service';
import { getMarkets } from 'services/market-service';
import { getItems } from 'services/item-service';
import { getCategories } from 'services/category-service';
import { ShoppingList } from 'interfaces/ShoppingList';
import { Item } from 'interfaces/Item';
import { Market } from 'interfaces/Market';
import { Category } from 'interfaces/Category';

export interface ShopModeData {
  list: ShoppingList | null;
  items: Item[];
  markets: Market[];
  categories: Category[];
}

const NOTHING: ShopModeData = { list: null, items: [], markets: [], categories: [] };

const NOT_FOUND = {
  type: 'customError',
  text1: 'List not found.',
  text2: 'The shopping list you are trying to access does not exist.',
};
const LOAD_FAILED = {
  type: 'customError',
  text1: 'Failed to load shopping list.',
  text2: 'Please try again later.',
};

/**
 * Throws when the list or the items cannot be read. Markets and categories only order the
 * items, so without them the list still opens.
 */
async function readShopModeData(listId: string) {
  const list = await getShoppingListById(listId);
  if (!list) return undefined;

  const items = await getItems();
  // The services log what failed.
  const markets = await getMarkets().catch(() => null);
  const categories = await getCategories().catch(() => null);

  return {
    data: { list, items, markets: markets ?? [], categories: categories ?? [] },
    isPartial: !markets || !categories,
  };
}

/**
 * Reads shopping mode's data on each focus and hands it to `show`, which first gets nothing:
 * a list from an earlier visit must not survive a failed read, or it could be saved again.
 * Only the latest visit's load has any effect, so a late one cannot bring back an old list.
 * `show` must keep its identity between renders.
 */
export default function useShopModeData(
  id: string | string[] | undefined,
  show: (data: ShopModeData) => void
) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isLatestVisit = true;

      async function load() {
        if (!id) return;

        setIsLoading(true);
        setLoadFailed(false);
        show(NOTHING);

        try {
          const result = await readShopModeData(Array.isArray(id) ? id[0] : id);
          if (!isLatestVisit) return;

          if (!result) {
            Toast.show(NOT_FOUND);
            router.back();
            return;
          }

          show(result.data);
          if (result.isPartial) {
            Toast.show({ type: 'customError', text1: 'Items may be out of order.' });
          }
        } catch (error) {
          console.error(error);
          if (!isLatestVisit) return;
          setLoadFailed(true);
          Toast.show(LOAD_FAILED);
        } finally {
          if (isLatestVisit) setIsLoading(false);
        }
      }

      load();

      return () => {
        isLatestVisit = false;
      };
    }, [id, show, router])
  );

  return { isLoading, loadFailed };
}
