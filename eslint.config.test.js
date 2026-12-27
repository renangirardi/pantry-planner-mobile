/**
 * @jest-environment node
 */
// Brief fix-stale-edit-forms, criterion 6. `npm run lint` still passes if the rule is turned
// off or a file joins the exceptions, so the resolved config is checked here.
/* global describe, beforeAll, it, expect, __dirname */
const { execFileSync } = require('node:child_process');

const RULE = 'react-hooks/exhaustive-deps';
const COVERED = [
  'app/shopping-list/[id]/index.tsx',
  'app/markets/[id]/index.tsx',
  'app/pantry-items/[id]/index.tsx',
  'app/categories/[id]/index.tsx',
  'components/RecordLoader/index.tsx',
  'services/storage.ts',
  'app/shopping-list/index.tsx',
  'app/markets/index.tsx',
  'app/pantry-items/index.tsx',
  'app/categories/index.tsx',
  'app/shopping-list/shop-now/[id]/index.tsx',
];
const EXCEPTIONS = [];

// ESLint loads its config with import(), which Jest cannot run, so ask a plain Node process.
const SCRIPT = `
  const { ESLint } = require('eslint');
  const eslint = new ESLint();
  Promise.all(process.argv.slice(1).map((file) => eslint.calculateConfigForFile(file))).then(
    (configs) => console.log(JSON.stringify(configs.map((c) => c.rules['${RULE}'][0])))
  );
`;

it('criterion 6: exhaustive-deps is an error everywhere but the listed files', () => {
  const output = execFileSync(process.execPath, ['-e', SCRIPT, ...COVERED, ...EXCEPTIONS], {
    cwd: __dirname,
    encoding: 'utf8',
  });

  expect(JSON.parse(output)).toEqual([...COVERED.map(() => 2), ...EXCEPTIONS.map(() => 0)]);
}, 30000);

// Brief async-ready-tests, criterion 3. Each case is one line of a function body, linted as a
// file of the project, so both the rule and where the config applies it are checked.
const TEST_FILE = 'app/probe.test.tsx';
const HELPER_FILE = 'testing/probe.tsx';
const refused = (code, ...names) => ({ code, names, file: TEST_FILE });
const accepted = (code) => ({ code, names: [], file: TEST_FILE });

const CASES = [
  refused('screen.UNSAFE_getByType(View);', 'UNSAFE_getByType'),
  accepted("screen.getByText('a');"),
  refused('node.findByType(View);', 'findByType'),
  accepted("await screen.findByText('a');"),
  refused('node.findAllByType(View);', 'findAllByType'),
  accepted("await screen.findAllByText('a');"),
  refused('node.findByProps({});', 'findByProps'),
  accepted("await screen.findByTestId('a');"),
  refused('node.findAllByProps({});', 'findAllByProps'),
  accepted("await screen.findAllByTestId('a');"),
  refused('render(view);', 'render'),
  accepted('await render(view);'),
  refused('renderRouter(routes);', 'renderRouter'),
  accepted('return renderRouter(routes);'),
  refused('renderApp(routes);', 'renderApp'),
  accepted('await renderApp(routes);'),
  refused("fireEvent(button, 'press');", 'fireEvent'),
  accepted("await fireEvent(button, 'press');"),
  refused('fireEvent.press(button);', 'fireEvent'),
  accepted('await fireEvent.press(button);'),
  refused('act(() => {});', 'act'),
  accepted('await act(async () => {});'),
  refused('await act(async () => { fireEvent.press(button); });', 'fireEvent'),
  accepted('await act(async () => { void fireEvent.press(button); });'),
  accepted('return act(async () => { void fireEvent.press(button); });'),
  accepted('await act(async () => void fireEvent.press(button));'),
  refused('void fireEvent.press(button);', 'fireEvent'),
  refused('act(async () => { void fireEvent.press(button); });', 'act', 'fireEvent'),
  refused('await act(async () => { all.forEach((b) => { void fireEvent(b); }); });', 'fireEvent'),
  refused('await act(async () => void render(view));', 'render'),
];
// The same two forms in a helper of testing/, and in app code, which the rule leaves alone.
const PLACED = [
  { ...refused('fireEvent.press(button);', 'fireEvent'), file: HELPER_FILE },
  { ...refused('node.findByType(View);', 'findByType'), file: HELPER_FILE },
  { ...accepted('fireEvent.press(button);'), file: 'app/probe.tsx' },
  { ...accepted('node.findByType(View);'), file: 'components/probe.tsx' },
];

const LINT_SCRIPT = `
  const { ESLint } = require('eslint');
  const eslint = new ESLint();
  Promise.all(JSON.parse(process.argv[1]).map(async ({ code, file }) => {
    const source = 'export async function probe() { ' + code + ' }';
    const [{ messages }] = await eslint.lintText(source, { filePath: file });
    // A parse error has no rule, and would pass for an accepted form.
    return messages.filter((m) => m.fatal || m.ruleId === 'local/async-testing');
  })).then((found) => console.log(JSON.stringify(found)));
`;

describe('criterion 3: lint refuses the old test calls', () => {
  const all = [...CASES, ...PLACED];
  let found;

  // One process for every case: loading ESLint is the slow part.
  beforeAll(() => {
    const output = execFileSync(process.execPath, ['-e', LINT_SCRIPT, JSON.stringify(all)], {
      cwd: __dirname,
      encoding: 'utf8',
    });
    found = JSON.parse(output);
  }, 60000);

  const titled = all.map((probe, index) => ({
    ...probe,
    index,
    verdict: probe.names.length ? `refuses ${probe.names.join(' and ')}` : 'accepts',
  }));

  it.each(titled)('$verdict in $file: $code', ({ index, names }) => {
    const reported = found[index].map(({ severity, message }) => ({
      severity,
      name: message.split('`')[1],
    }));

    expect(reported).toEqual(names.map((name) => ({ severity: 2, name })));
  });
});
