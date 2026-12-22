/** Module boundaries: guilds/stack/build.md, "Module boundaries". */
const LOGIC = '^(utils|services|interfaces)/';
const UI = '^(app|components)/|node_modules/(react|react-native|expo-router)/';

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'logic-not-ui',
      comment: 'Pure logic and data access never import from the UI.',
      severity: 'error',
      from: { path: LOGIC, pathNot: '\\.(test|spec)\\.[jt]sx?$' },
      to: { path: UI },
    },
    {
      name: 'components-not-routes',
      comment: 'Imports go one way: app, then components.',
      severity: 'error',
      from: { path: '^components/' },
      to: { path: '^app/' },
    },
    {
      name: 'no-unresolvable',
      comment: 'An import that does not resolve would pass the rules above unseen.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
