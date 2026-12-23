import React from 'react';
import { ScrollView, StatusBar, KeyboardAvoidingView, Platform, View } from 'react-native';

import { getShoppingListById } from 'services/shopping-list-service';

import ContentBox from 'components/ContentBox';
import Container from 'components/Container';
import ShoppingListForm from 'components/ShoppingListForm';
import MessageBar from 'components/MessageBar';
import RecordLoader from 'components/RecordLoader';

export default function EditShoppingList() {
  return (
    <Container>
      <MessageBar
        id="tutorial-edit-shopping-list"
        title="Editing Your List"
        message="You can update the list name, change the linked market, or manage your items. If you change the market, your items will automatically reorganize to match the new aisles!"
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
                  read={getShoppingListById}
                  loadingText="Loading list data..."
                  notFoundText="Shopping list not found."
                  errorText="Could not load the shopping list data.">
                  {(record) => (
                    <ShoppingListForm key={record.id} isEditing={true} initialData={record} />
                  )}
                </RecordLoader>
              </ContentBox>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </ScrollView>
    </Container>
  );
}
