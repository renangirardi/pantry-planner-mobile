/* global beforeEach */
const storage = require('@react-native-async-storage/async-storage');

// The fake storage keeps its content between tests of one file.
beforeEach(() => (storage.default ?? storage).clear());
