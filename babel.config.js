module.exports = function (api) {
  api.cache(false); // 🔥 FORCE WIPE CACHE
  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      'react-native-worklets-core/plugin',
      ['react-native-reanimated/plugin', { processNestedWorklets: true }],
      ['module:react-native-dotenv', {
        moduleName: '@env',
        path: '.env',
      }],
    ],
  };
};
