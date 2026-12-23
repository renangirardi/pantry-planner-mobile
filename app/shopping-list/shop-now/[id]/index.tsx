import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, SectionList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';

import { Item } from 'interfaces/Item';
import { Market } from 'interfaces/Market';
import { Category } from 'interfaces/Category';

import { groupItemsForShopping } from 'utils/shopping-helpers';
import ActiveShoppingListItem from 'components/ActiveShoppingListItem';
import ShoppingProgressBar from 'components/ShoppingProgressBar';
import MultiSelectModal from 'components/MultiSelectModal';
import Modal from 'components/Modal';
import MiniButton from 'components/MiniButton';
import MessageBar from 'components/MessageBar';
import useShopModeData, { ShopModeData } from 'components/ShopModeData';
import useShopModeSave from 'components/ShopModeSave';
import UnsavedNotice from 'components/ShopModeSave/UnsavedNotice';

const toggled = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];

export default function ActiveShopping() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const { list, isUnsaved, reset, change, save } = useShopModeSave();
  const [isFinishModalOpen, setIsFinishModalOpen] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);

  const [allItems, setAllItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);

  const checkedItems = list?.checkedItemsIds || [];
  const quantities = list?.itemQuantities || {};
  const sections = useMemo(
    () => (list ? groupItemsForShopping(list, markets, allItems, categories) : []),
    [list, markets, allItems, categories]
  );

  const show = useCallback(
    ({ list, items, markets, categories }: ShopModeData) => {
      reset(list);
      setMarkets(markets);
      setAllItems(items);
      setCategories(categories);
    },
    [reset]
  );
  const { isLoading, loadFailed } = useShopModeData(id, show);

  const handleToggleCheck = (itemId: string) =>
    save((current) => ({
      ...current,
      checkedItemsIds: toggled(current.checkedItemsIds || [], itemId),
    }));

  const handleToggleAddList = (itemId: string) =>
    save((current) => {
      const itemQuantities = { ...current.itemQuantities };
      if (current.itemsIds!.includes(itemId)) delete itemQuantities[itemId];
      return { ...current, itemsIds: toggled(current.itemsIds!, itemId), itemQuantities };
    });

  const handleQuantityChange = (itemId: string, value: string) => {
    change((current) => ({
      ...current,
      itemQuantities: { ...current.itemQuantities, [itemId]: value },
    }));
  };

  const handleCloseItemModal = () => {
    setIsItemModalOpen(false);
    return save((current) => ({ ...current, itemQuantities: { ...current.itemQuantities } }));
  };

  const handleFinishShopping = () => {
    setIsFinishModalOpen(true);
  };

  const handleConfirmFinish = async () => {
    setIsFinishing(true);
    try {
      setIsFinishModalOpen(false);
      Toast.show({
        type: 'customSuccess',
        text1: 'Shopping Complete! 🎉',
        text2: 'Great job finishing your shopping. Time to check out!',
        props: { area: 'shopping', icon: 'shopping-cart' },
      });
      router.replace('/shopping-list/');
    } catch (error) {
      console.error(error);
      Toast.show({
        type: 'customError',
        text1: 'Error finishing list',
        text2: 'Could not complete the shopping list.',
      });
    } finally {
      setIsFinishing(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-zinc-950">
        <ActivityIndicator size="large" color="#16a34a" />
      </SafeAreaView>
    );
  }

  if (loadFailed) {
    return (
      <View className="flex-1 items-center justify-center bg-zinc-950 p-10">
        <Text className="text-center text-lg text-zinc-400">
          Could not load this shopping list.
        </Text>
      </View>
    );
  }

  const totalItemsCount = list?.itemsIds?.length || 0;

  return (
    <View className="flex-1 bg-zinc-950">
      <MessageBar
        id="tutorial-active-shopping"
        title="Shopping Mode"
        message="Tap items as you pick them up to cross them off. Forgot something? Use the Add button in the corner to quickly add items directly to your list without leaving this screen."
      />
      <View className="flex-row items-center border-b border-zinc-800 bg-zinc-900 px-4 py-4 shadow-md">
        <View className="flex-1">
          <Text className="text-xl font-bold text-white" numberOfLines={1}>
            {list?.name}
          </Text>
          <Text className="text-sm text-zinc-400">
            {checkedItems.length === totalItemsCount ? 'All done!' : "Let's get everything."}
          </Text>
        </View>

        <MiniButton
          icon="plus"
          area="shopping"
          label="Add Items"
          onPress={() => setIsItemModalOpen(true)}
          className="ml-2"
        />
      </View>

      <View className="flex-1">
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={true}
          contentContainerStyle={{ paddingBottom: 20 }}
          renderSectionHeader={({ section: { title } }) => (
            <View className="border-b border-zinc-700 bg-zinc-800/90 px-4 py-2 backdrop-blur-md">
              <Text className="text-sm font-bold uppercase tracking-wider text-orange-500">
                {title}
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ActiveShoppingListItem
              item={item}
              isChecked={checkedItems.includes(item.id)}
              onToggle={handleToggleCheck}
              quantity={list?.itemQuantities?.[item.id]}
            />
          )}
          ListEmptyComponent={
            <View className="mt-10 items-center justify-center p-10">
              <Text className="text-center text-lg text-zinc-400">
                This list is empty.{'\n'}Tap &quot;Add&quot; in the corner!
              </Text>
            </View>
          }
        />
      </View>

      <UnsavedNotice visible={isUnsaved} />

      <ShoppingProgressBar
        totalItems={totalItemsCount}
        checkedItems={checkedItems.length}
        onFinish={handleFinishShopping}
      />

      <MultiSelectModal
        visible={isItemModalOpen}
        title="Add Forgotten Items"
        options={allItems}
        selectedIds={list?.itemsIds || []}
        onClose={handleCloseItemModal}
        onToggle={handleToggleAddList}
        quantities={quantities}
        onQuantityChange={handleQuantityChange}
      />

      <Modal
        isOpen={isFinishModalOpen}
        onClose={() => setIsFinishModalOpen(false)}
        onConfirm={handleConfirmFinish}
        title="Finish Shopping"
        isLoading={isFinishing}
        confirmText="Finish"
        confirmVariant="primary">
        <Text className="text-base text-zinc-300">
          {checkedItems.length === totalItemsCount
            ? 'Awesome! You got everything on the list. Ready to checkout?'
            : `You still have ${totalItemsCount - checkedItems.length} items left. End anyway?`}
        </Text>
      </Modal>
    </View>
  );
}
