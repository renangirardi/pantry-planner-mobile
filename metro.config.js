const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Expo Router turns every file in app/ into a route. Keep tests out of the bundle.
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  // Dependencies are left alone.
  /^(?!.*node_modules).*\.(test|spec)\.[jt]sx?$/,
];

module.exports = withNativeWind(config, { input: './global.css' });
