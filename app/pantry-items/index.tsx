import { View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';

import Search from 'components/Search';
import Container from 'components/Container';
import PageDescription from 'components/PageDescription';
import Button from 'components/Button';
import ItemList from 'components/ItemList';
import { getItems, searchItems } from 'services/item-service';
import MessageBar from 'components/MessageBar';
import ListLoader from 'components/ListLoader';

const readItems = (query: string) => (query ? searchItems(query) : getItems());

export default function Markets() {
  const router = useRouter();

  return (
    <Container>
      <MessageBar
        id="tutorial-pantry-items"
        title="Your Master Pantry"
        message="This is your main database. Register all the groceries you usually buy, assign them to categories or specific market aisles, and they'll organize your future shopping lists like magic!"
      />

      <ScrollView>
        <View className="mt-10 flex-1 items-center justify-center p-6">
          <PageDescription>Search for your items or register a new one.</PageDescription>

          <View className="mb-10">
            <Button
              area="pantry"
              variant="primary"
              icon="plus"
              onPress={() => router.push('/pantry-items/create-new')}>
              Register New Item
            </Button>
          </View>

          <View className="w-full">
            <Search placeholder="Search by item name or brand..."></Search>
          </View>

          <ListLoader read={readItems} noun="items" loadingText="Loading items..." color="#16a34a">
            {(items) => <ItemList items={items} />}
          </ListLoader>
        </View>
      </ScrollView>
    </Container>
  );
}
