// Brief upgrade-expo-sdk, "Setup and helpers that depend on the library versions": `renderApp`
// waits for the app of the previous test to be unmounted. The second test needs the first.
import { Text } from 'react-native';
import { screen, waitFor } from 'expo-router/testing-library';

import { renderApp, visit } from 'testing/app-router';

const First = () => <Text>First app</Text>;
const Second = () => <Text>Second app</Text>;

describe('renderApp after a test that ended on an async `waitFor`', () => {
  it('leaves an async `waitFor` as the last step', async () => {
    const app = await renderApp({ 'first/index': First });
    await visit('/first');

    await waitFor(async () => expect(app.getPathname()).toBe('/first'));
  });

  it('drives the new app, not the one before', async () => {
    const app = await renderApp({ 'second/index': Second });

    await visit('/second');

    expect(app.getPathname()).toBe('/second');
    expect(screen.getByText('Second app')).toBeTruthy();
  });
});
