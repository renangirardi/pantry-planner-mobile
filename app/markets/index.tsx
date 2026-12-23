import { View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';

import Search from 'components/Search';
import Container from 'components/Container';
import PageDescription from 'components/PageDescription';
import Button from 'components/Button';
import MarketList from 'components/MarketList';
import { getMarkets, searchMarkets } from 'services/market-service';
import MessageBar from 'components/MessageBar';
import ListLoader from 'components/ListLoader';

const readMarkets = (query: string) => (query ? searchMarkets(query) : getMarkets());

export default function Markets() {
  const router = useRouter();

  return (
    <Container>
      <MessageBar
        id="tutorial-markets-list"
        title="Your Go-To Markets"
        message="Add the supermarkets you visit most. Create aisles in the exact same order you walk through the store, and your shopping lists will sort themselves perfectly!"
      />

      <ScrollView>
        <View className="mt-10 flex-1 items-center justify-center p-6">
          <PageDescription>Search for your favorite markets or a new one.</PageDescription>

          <View className="mb-10">
            <Button
              area="market"
              variant="primary"
              icon="plus"
              onPress={() => router.push('/markets/create-new')}>
              Register New Market
            </Button>
          </View>

          <View className="w-full">
            <Search placeholder="Search by market name..."></Search>
          </View>

          <ListLoader
            read={readMarkets}
            noun="markets"
            loadingText="Loading markets..."
            color="#16a34a">
            {(markets) => <MarketList markets={markets} />}
          </ListLoader>
        </View>
      </ScrollView>
    </Container>
  );
}
