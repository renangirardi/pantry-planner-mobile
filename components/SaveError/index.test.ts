import Toast from 'react-native-toast-message';

import reportSaveError from 'components/SaveError';
import { MissingRecordError } from 'services/storage';
import { toasts } from 'testing/toasts';

const errorToast = (text2: string) => ({ type: 'customError', text1: 'Title', text2 });

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(Toast, 'show').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

it.each(['market', 'item', 'list', 'category'] as const)(
  'says that the %s no longer exists, whatever the other text is',
  (record) => {
    reportSaveError(new MissingRecordError(), 'Title', record, 'Please try again.');

    expect(toasts()).toEqual([errorToast(`This ${record} no longer exists.`)]);
  }
);

it('shows "Something went wrong." for any other failure', () => {
  reportSaveError(new Error('The record to update is not stored.'), 'Title', 'item');

  expect(toasts()).toEqual([errorToast('Something went wrong.')]);
});

it('shows the text of the caller for any other failure, when it gives one', () => {
  reportSaveError(undefined, 'Title', 'list', 'Please try again.');

  expect(toasts()).toEqual([errorToast('Please try again.')]);
});

it('logs the error', () => {
  const error = new MissingRecordError();

  reportSaveError(error, 'Title', 'list');

  expect(console.error).toHaveBeenCalledWith(error);
});
