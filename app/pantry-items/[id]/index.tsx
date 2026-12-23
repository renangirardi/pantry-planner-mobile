import React from 'react';
import { ScrollView, StatusBar, KeyboardAvoidingView, Platform, View } from 'react-native';

import { getItemById } from 'services/item-service';

import ContentBox from 'components/ContentBox';
import Container from 'components/Container';
import ItemForm from 'components/ItemForm';
import MessageBar from 'components/MessageBar';
import RecordLoader from 'components/RecordLoader';

export default function EditItem() {
  return (
    <Container>
      <MessageBar
        id="tutorial-edit-item"
        title="Editing an Item"
        message="Update the item's category or map it to a new market aisle. Changes made here will automatically apply to your future shopping lists!"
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
                  read={getItemById}
                  loadingText="Loading item data..."
                  notFoundText="Item not found."
                  errorText="Could not load item data.">
                  {(record) => <ItemForm key={record.id} isEditing={true} initialData={record} />}
                </RecordLoader>
              </ContentBox>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </ScrollView>
    </Container>
  );
}
