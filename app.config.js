// Adds settings that must not live in this public repo. Everything else stays in app.json.
// GOOGLE_MAPS_ANDROID_KEY: the Google Maps key for Android store builds (set it in .env on your Mac, or as an
// EAS environment variable for cloud builds). Without it, Expo Go and test builds still show maps.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY;
  if (!key) return config;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: key }]],
  };
};
