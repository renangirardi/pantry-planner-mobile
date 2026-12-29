// The hook on its own: what an action may still do, by when it ends.
import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { act, screen } from 'expo-router/testing-library';
import { useNavigation } from 'expo-router';

import useVisit from 'components/Visit';
import { renderApp, visit } from 'testing/app-router';
import { pressHeld } from 'testing/edit-screens';

let finish: () => void;
let fail: (reason: Error) => void;
const ended = () =>
  new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
const seen = jest.fn();
/** What the last render of the screen gave: its navigation, and the handler of its buttons. */
type Listening = { addListener: (type: string, listener: () => void) => () => void };
let shown: {
  navigation: Listening;
  run: (move: 'replace' | 'setParams') => Promise<void>;
};

function Probe() {
  const { inVisit } = useVisit();
  const run = inVisit(async (visit, move: 'replace' | 'setParams') => {
    await ended();
    seen(visit.isOpen());
    if (move === 'replace') visit.replace('/markets');
    else visit.setParams({ status: 'done' });
  });
  const navigation = useNavigation() as unknown as Listening;
  useEffect(() => {
    shown = { navigation, run };
  });
  return (
    <>
      {(['replace', 'setParams'] as const).map((move) => (
        <Pressable key={move} onPress={() => run(move)}>
          <Text>{move}</Text>
        </Pressable>
      ))}
    </>
  );
}

beforeEach(() => seen.mockClear());

async function openProbe() {
  const app = await renderApp({ 'probe/index': Probe });
  await visit('/probe');
  return app;
}

async function start(move: 'replace' | 'setParams') {
  const app = await openProbe();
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

/** Watches the listeners added from now on: one mock for each removal of a `blur` listener. */
function watchBlurListeners() {
  const { navigation } = shown;
  const add = navigation.addListener;
  const removals: jest.Mock[] = [];
  jest.spyOn(navigation, 'addListener').mockImplementation((type, listener) => {
    const remove = add(type, listener);
    if (type !== 'blur') return remove;
    const removal = jest.fn(remove);
    removals.push(removal);
    return removal;
  });
  return removals;
}

describe('the blur listener of an action', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is removed when the action ends, and not before', async () => {
    await openProbe();
    const removals = watchBlurListeners();
    let ending: Promise<void>;
    await act(async () => void (ending = shown.run('setParams')));
    expect(removals).toHaveLength(1);
    expect(removals[0]).not.toHaveBeenCalled();

    await act(async () => {
      finish();
      await ending;
    });

    expect(removals[0]).toHaveBeenCalledTimes(1);
  });

  it('is removed when the action throws', async () => {
    await openProbe();
    const removals = watchBlurListeners();
    let outcome: Promise<unknown>;
    await act(async () => void (outcome = shown.run('setParams').catch((error) => error)));

    await act(async () => {
      fail(new Error('boom'));
      expect(await outcome).toEqual(new Error('boom'));
    });

    expect(removals).toHaveLength(1);
    expect(removals[0]).toHaveBeenCalledTimes(1);
  });
});
