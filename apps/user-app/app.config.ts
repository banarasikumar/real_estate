import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

  return {
    ...config,
    name: 'Real Estate - Seeker',
    slug: 'real-estate-user',
    scheme: 'userapp',
    version: '1.0.0',
    plugins: [
      'expo-router',
      'expo-status-bar',
      [
        'expo-audio',
        {
          microphonePermission:
            'Allow $(PRODUCT_NAME) to record voice notes in property chats.',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission:
            'Allow $(PRODUCT_NAME) to update your profile photo and share photos in property chats.',
          cameraPermission:
            'Allow $(PRODUCT_NAME) to take a profile photo or share photos in property chats.',
        },
      ],
      'expo-document-picker',
    ],
    ios: {
      bundleIdentifier: 'com.realestate.seeker',
      supportsTablet: true,
      infoPlist: {
        CADisableMinimumFrameDurationOnPhone: true,
      },
    },
    android: {
      package: 'com.realestate.seeker',
      permissions: ['RECORD_AUDIO'],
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
