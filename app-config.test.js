/**
 * @jest-environment node
 */
// Brief upgrade-expo-sdk. The native app is built from app.json and no other test reads it, so a
// setting lost there would show only on a phone.
/* global it, expect */
const { expo } = require('./app.json');

const pluginOptions = (name) =>
  expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === name)?.[1];

// Decided by the developer: the records are not copied to the Google account. On some phones
// Android can still transfer them straight to a new phone, which is allowed.
it('keeps Android backup off', () => {
  expect(expo.android.allowBackup).toBe(false);
});

// SDK 58 draws the splash screen only from this plugin.
it('gives the splash screen plugin the image and background of the app', () => {
  expect(pluginOptions('expo-splash-screen')).toMatchObject({
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#09090b',
  });
});
