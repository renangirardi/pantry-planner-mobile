// Brief upgrade-expo-sdk, "Tests that count calls to `router.back`": the one helper they use must
// be seen counting a real call.
import { Pressable, Text } from 'react-native';
import { fireEvent, screen } from 'expo-router/testing-library';
import { router, useRouter } from 'expo-router';

import { renderApp, visit } from 'testing/app-router';

jest.mock('expo-router', () => jest.requireActual('testing/router-back').expoRouter);

function Leaver() {
  const own = useRouter();
  return (
    <Pressable onPress={() => own.back()}>
      <Text>Leave</Text>
    </Pressable>
  );
}

async function openLeaver() {
  const app = await renderApp({ 'leaver/index': Leaver });
  await visit('/leaver');
  return app;
}

afterEach(() => jest.restoreAllMocks());

it('counts a call of the app once, and the screen really leaves', async () => {
  const app = await openLeaver();
  const back = jest.spyOn(router, 'back');

  await fireEvent.press(screen.getByText('Leave'));

  expect(back).toHaveBeenCalledTimes(1);
  expect(app.getPathname()).toBe('/');
});

it('counts nothing while the app does not call it', async () => {
  const back = jest.spyOn(router, 'back');

  const app = await openLeaver();

  expect(back).toHaveBeenCalledTimes(0);
  expect(app.getPathname()).toBe('/leaver');
});
