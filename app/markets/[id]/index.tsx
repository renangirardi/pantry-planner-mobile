import React from 'react';
import { ScrollView, StatusBar, KeyboardAvoidingView, Platform, View } from 'react-native';

import { getMarketById } from 'services/market-service';

import ContentBox from 'components/ContentBox';
import Container from 'components/Container';
import MarketForm from 'components/MarketForm';
import MessageBar from 'components/MessageBar';
import RecordLoader from 'components/RecordLoader';

export default function EditMarket() {
  return (
    <Container>
      <MessageBar
        id="tutorial-edit-market"
        title="Editing a Market"
        message="Need to reorganize? Updating aisle names or their order here will automatically update all the items and shopping lists linked to this market!"
      />
      <ScrollView>
        <View className="flex-1 p-6">
          <StatusBar barStyle="default" />

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            className="flex-1">
            <ScrollView
              className="flex-1"
              contentContainerStyle={{ paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled">
              <ContentBox>
                <RecordLoader
                  read={getMarketById}
                  loadingText="Loading market data..."
                  notFoundText="Market not found."
                  errorText="Could not load market data.">
                  {(record) => <MarketForm key={record.id} isEditing={true} initialData={record} />}
                </RecordLoader>
              </ContentBox>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </ScrollView>
    </Container>
  );
}
