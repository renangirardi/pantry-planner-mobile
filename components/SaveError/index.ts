import Toast from 'react-native-toast-message';

import { MissingRecordError } from 'services/storage';

/**
 * Logs a refused save and shows its one toast. `record` names what is gone, when that is why;
 * any other failure shows `otherwise`.
 */
export default function reportSaveError(
  error: unknown,
  title: string,
  record: 'market' | 'item' | 'list' | 'category',
  otherwise = 'Something went wrong.'
) {
  console.error(error);
  const text = error instanceof MissingRecordError ? `This ${record} no longer exists.` : otherwise;
  Toast.show({ type: 'customError', text1: title, text2: text });
}
