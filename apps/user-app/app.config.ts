import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAndroidManifest, withAndroidStyles } from 'expo/config-plugins';

const DEFAULT_OWNER_DOWNLOAD_URL = 'https://abodeme.in/download/android';

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  const ownerDownloadUrl =
    process.env.EXPO_PUBLIC_OWNER_DOWNLOAD_URL?.trim() || DEFAULT_OWNER_DOWNLOAD_URL;

  const baseConfig: ExpoConfig = {
    ...config,
    name: 'Real Estate - Seeker',
    slug: 'real-estate-user',
    scheme: 'userapp',
    version: '1.0.0',
    icon: './assets/images/icon.png',
    backgroundColor: '#06242B',
    androidStatusBar: {
      translucent: true,
      backgroundColor: 'transparent',
      barStyle: 'light-content',
    },
    extra: {
      ...config.extra,
      ownerDownloadUrl,
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: '#06242B',
          image: './assets/images/splash-icon.png',
          imageWidth: 160,
          resizeMode: 'contain',
        },
      ],
      'expo-status-bar',
      [
        'expo-audio',
        {
          microphonePermission:
            'Allow $(PRODUCT_NAME) to record voice notes in property chats.',
        },
      ],
      [
        'expo-speech-recognition',
        {
          microphonePermission:
            'Allow $(PRODUCT_NAME) to use the microphone for voice property search.',
          speechRecognitionPermission:
            'Allow $(PRODUCT_NAME) to convert your voice into property search queries.',
          androidSpeechServicePackages: ['com.google.android.googlequicksearchbox'],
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
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'Allow $(PRODUCT_NAME) to display your current location and directional heading on the map.',
        },
      ],
    ],
    ios: {
      bundleIdentifier: 'com.realestate.seeker',
      supportsTablet: true,
      infoPlist: {
        CADisableMinimumFrameDurationOnPhone: true,
        LSApplicationQueriesSchemes: ['ownerapp'],
        NSLocationWhenInUseUsageDescription:
          'Allow $(PRODUCT_NAME) to display your current location and directional heading on the map.',
      },
    },
    android: {
      package: 'com.realestate.seeker',
      adaptiveIcon: {
        foregroundImage: './assets/images/adaptive-icon.png',
        backgroundColor: '#06242B',
      },
      permissions: ['RECORD_AUDIO', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'],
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

  const manifestConfig = withAndroidManifest(baseConfig, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    if (!Array.isArray(manifest.queries)) {
      manifest.queries = [];
    }

    const hasOwnerSchemeQuery = manifest.queries.some((query) =>
      query.intent?.some(
        (intent) =>
          intent.action?.some(
            (action) => action.$?.['android:name'] === 'android.intent.action.VIEW'
          ) &&
          intent.data?.some((data) => data.$?.['android:scheme'] === 'ownerapp')
      )
    );

    if (!hasOwnerSchemeQuery) {
      manifest.queries.push({
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
            data: [{ $: { 'android:scheme': 'ownerapp' } }],
          },
        ],
      });
    }

    return modConfig;
  });

  return withAndroidStyles(manifestConfig, (modConfig) => {
    const styles = modConfig.modResults.resources.style ?? [];
    modConfig.modResults.resources.style = styles;

    let appTheme = styles.find((s) => s.$?.name === 'AppTheme');
    if (!appTheme) {
      appTheme = {
        $: { name: 'AppTheme', parent: 'Theme.AppCompat.DayNight.NoActionBar' },
        item: [],
      };
      styles.push(appTheme);
    }

    if (!Array.isArray(appTheme.item)) {
      appTheme.item = [];
    }

    const transparentBarItems: Array<{ name: string; value: string }> = [
      { name: 'android:statusBarColor', value: '@android:color/transparent' },
      { name: 'android:navigationBarColor', value: '@android:color/transparent' },
      { name: 'android:enforceNavigationBarContrast', value: 'false' },
      { name: 'android:enforceStatusBarContrast', value: 'false' },
    ];

    for (const entry of transparentBarItems) {
      const existing = appTheme.item.find((item) => item.$?.name === entry.name);
      if (existing) {
        existing._ = entry.value;
      } else {
        appTheme.item.push({ $: { name: entry.name }, _: entry.value });
      }
    }

    return modConfig;
  });
};
