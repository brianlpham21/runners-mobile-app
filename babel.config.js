module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Force-transpile private class fields (#field) to WeakMap equivalents.
    // Several SDK 54 dependencies ship private class field syntax in their
    // distributed JS, and the Expo Go bundled Hermes does not support it.
    // These plugins run after babel-preset-expo on every file, including
    // files in node_modules, ensuring no raw #field syntax reaches Hermes.
    plugins: [
      ['@babel/plugin-transform-class-properties', { loose: true }],
      ['@babel/plugin-transform-private-methods', { loose: true }],
      ['@babel/plugin-transform-private-property-in-object', { loose: true }],
    ],
  };
};
