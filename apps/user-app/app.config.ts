import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

  return {
    ...config,
    name: 'Real Estate - Seeker',
    slug: 'real-estate-user',
    scheme: 'userapp',
    version: '1.0.0',
    plugins: ['expo-router', 'expo-status-bar'],
    ios: {
      bundleIdentifier: 'com.realestate.seeker',
      supportsTablet: true,
    },
    android: {
      package: 'com.realestate.seeker',
      ...(googleMapsApiKey
        ? {
            config: {
              googleMaps: {
                apiKey: googleMapsApiKey,
              },
            },
          }
        : {}),
    },
  };
};
