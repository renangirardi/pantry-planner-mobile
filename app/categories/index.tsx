import { View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';

import { getCategories, searchCategories } from 'services/category-service';

import Search from 'components/Search';
import Container from 'components/Container';
import PageDescription from 'components/PageDescription';
import Button from 'components/Button';
import CategoryList from 'components/CategoryList';
import MessageBar from 'components/MessageBar';
import ListLoader from 'components/ListLoader';

const readCategories = (query: string) => (query ? searchCategories(query) : getCategories());

export default function Categories() {
  const router = useRouter();

  return (
    <Container>
      <MessageBar
        id="tutorial-categories-list"
        title="Organize Your Pantry"
        message="Categories keep your master pantry tidy. Also, if you create a Shopping List without assigning a specific market, your items will automatically be grouped using these categories!"
      />
      <ScrollView>
        <View className="mt-10 flex-1 items-center justify-center p-6">
          <PageDescription>Manage your pantry and shopping item categories.</PageDescription>

          <View className="mb-10 w-full">
            <Button
              area="categories"
              variant="primary"
              icon="plus"
              onPress={() => router.push('/categories/create-new')}>
              Register New Category
            </Button>
          </View>

          <View className="mb-6 w-full">
            <Search placeholder="Search categories..." />
          </View>

          <ListLoader
            read={readCategories}
            noun="categories"
            loadingText="Loading categories..."
            color="#16a34a">
            {(categories) => <CategoryList categories={categories} />}
          </ListLoader>
        </View>
      </ScrollView>
    </Container>
  );
}
