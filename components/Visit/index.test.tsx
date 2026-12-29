// The hook on its own: what an action may still do, by when it ends.
import { Pressable, Text } from 'react-native';
import { act, screen } from 'expo-router/testing-library';

import useVisit from 'components/Visit';
import { renderApp, visit } from 'testing/app-router';
import { pressHeld } from 'testing/edit-screens';

let finish: () => void;
const ended = () => new Promise<void>((resolve) => (finish = resolve));
const seen = jest.fn();

function Probe() {
  const { inVisit } = useVisit();
  const act = inVisit(async (visit, move: 'replace' | 'setParams') => {
    await ended();
    seen(visit.isOpen());
    if (move === 'replace') visit.replace('/markets');
    else visit.setParams({ status: 'done' });
  });
  return (
    <>
      {(['replace', 'setParams'] as const).map((move) => (
        <Pressable key={move} onPress={() => act(move)}>
          <Text>{move}</Text>
        </Pressable>
      ))}
    </>
  );
}

beforeEach(() => seen.mockClear());

async function start(move: 'replace' | 'setParams') {
  const app = await renderApp({ 'probe/index': Probe });
  await visit('/probe');
  await pressHeld(screen.getByText(move));
  return app;
}

describe.each([
  { move: 'replace' as const, moved: '/markets' },
  { move: 'setParams' as const, moved: '/probe?status=done' },
])('$move', ({ move, moved }) => {
  it('works when the action ends in its visit', async () => {
    const app = await start(move);

    await act(async () => finish());

    expect(app.getPathnameWithParams()).toBe(moved);
    expect(seen).toHaveBeenCalledWith(true);
  });

  it('does nothing when the user left and came back', async () => {
    const app = await start(move);
    await visit('/');
    await visit('/probe');

    await act(async () => finish());

    expect(app.getPathnameWithParams()).toBe('/probe');
  });
});
