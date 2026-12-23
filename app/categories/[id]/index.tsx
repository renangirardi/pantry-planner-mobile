import React from 'react';
import { ScrollView, StatusBar, KeyboardAvoidingView, Platform, View } from 'react-native';

import { getCategoryById } from 'services/category-service';

import ContentBox from 'components/ContentBox';
import Container from 'components/Container';
import CategoryForm from 'components/CategoryForm';
import MessageBar from 'components/MessageBar';
import RecordLoader from 'components/RecordLoader';

export default function EditCategory() {
  return (
    <Container>
      <MessageBar
        id="tutorial-edit-category"
        title="Editing a Category"
        message="If you change a category's name, all pantry items currently linked to it will automatically reflect the new name. No need to update them one by one!"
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
                  read={getCategoryById}
                  notFoundText="Category not found."
                  errorText="Could not load category.">
                  {(record) => (
                    <CategoryForm key={record.id} isEditing={true} initialData={record} />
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
