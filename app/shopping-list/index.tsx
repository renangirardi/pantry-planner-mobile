import { View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';

import { getShoppingLists, searchShoppingLists } from 'services/shopping-list-service';
import { getItems } from 'services/item-service';

import Search from 'components/Search';
import Container from 'components/Container';
import PageDescription from 'components/PageDescription';
import Button from 'components/Button';
import ShoppingListsList from 'components/ShoppingListList';
import MessageBar from 'components/MessageBar';
import ListLoader from 'components/ListLoader';
import { PantryContext } from 'components/ListProgress';

// Newest first, with the pantry that says which of their ids count. Both reads end before either
// is used.
async function readShoppingLists(query: string) {
  const [found, items] = await Promise.allSettled([
    query ? searchShoppingLists(query) : getShoppingLists(),
    getItems(),
  ]);
  if (found.status === 'rejected') throw found.reason;

  const lists = found.value.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  // The service logs a failed read of the items; then no id is taken as deleted.
  return { lists, pantry: items.status === 'fulfilled' ? items.value : undefined };
}

export default function ShoppingLists() {
  const router = useRouter();

  return (
    <Container>
      <MessageBar
        id="tutorial-shopping-lists"
        title="Smart Shopping Lists"
        message="Create a new list and link it to a specific Market to automatically sort your items by aisles. If you leave the market blank, your list will be neatly grouped by Categories instead."
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="mt-10 flex-1 items-center justify-center p-6">
          <PageDescription>
            Plan your next supermarket run. Create a new list or use an existing one.
          </PageDescription>

          <View className="mb-10">
            <Button
              area="shopping"
              variant="primary"
              icon="plus"
              onPress={() => router.push('/shopping-list/create-new')}>
              Start New Shopping List
            </Button>
          </View>

          <View className="w-full">
            <Search placeholder="Search lists by name..." />
          </View>

          <ListLoader
            read={readShoppingLists}
            noun="shopping lists"
            loadingText="Loading your lists..."
            color="#2b7fff">
            {({ lists, pantry }) => (
              <PantryContext.Provider value={pantry}>
                <ShoppingListsList lists={lists} />
              </PantryContext.Provider>
            )}
          </ListLoader>
        </View>
      </ScrollView>
    </Container>
  );
}
