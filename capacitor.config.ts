import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.magictext.app',
  appName: 'MagicText',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#090e1a',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
