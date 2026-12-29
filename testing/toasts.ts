/* global jest */
// The toasts a test saw, through the spy on `Toast.show`.
import Toast from 'react-native-toast-message';

export const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);

/** What `toasts` gives when one success toast, with this title, is all that showed. */
export const success = (text1: string) => [
  expect.objectContaining({ type: 'customSuccess', text1 }),
];
