import type { ExpoConfig } from 'expo/config';
import { productConfig } from '@link-reminder/config';

const config: ExpoConfig = {
  name: productConfig.appDisplayName,
  slug: productConfig.projectName,
  version: '0.1.0',
  orientation: 'portrait',
  scheme: process.env.EXPO_PUBLIC_DEEP_LINK_SCHEME ?? productConfig.deepLinkScheme,
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.example.linkreminder',
    entitlements: {
      'com.apple.security.application-groups': ['group.com.example.linkreminder'],
    },
  },
  android: {
    package: 'com.example.linkreminder',
  },
  plugins: ['expo-router', 'expo-sqlite', 'expo-secure-store'],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    product: productConfig,
    sharedContainer: 'group.com.example.linkreminder',
  },
};

export default config;
