/* global jest */
// AsyncStorage'ın yerel modülü Jest'te yok; resmi mock'u kullan.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
