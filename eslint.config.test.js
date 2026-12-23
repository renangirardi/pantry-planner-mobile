/**
 * @jest-environment node
 */
// Brief fix-stale-edit-forms, criterion 6. `npm run lint` still passes if the rule is turned
// off or a file joins the exceptions, so the resolved config is checked here.
/* global it, expect, __dirname */
const { execFileSync } = require('node:child_process');

const RULE = 'react-hooks/exhaustive-deps';
const COVERED = [
  'app/shopping-list/[id]/index.tsx',
  'app/markets/[id]/index.tsx',
  'app/pantry-items/[id]/index.tsx',
  'app/categories/[id]/index.tsx',
  'components/RecordLoader/index.tsx',
  'services/storage.ts',
];
const EXCEPTIONS = [
  'app/shopping-list/index.tsx',
  'app/markets/index.tsx',
  'app/pantry-items/index.tsx',
  'app/categories/index.tsx',
  'app/shopping-list/shop-now/[id]/index.tsx',
];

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
