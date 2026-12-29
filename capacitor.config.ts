import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.worktrack.app',
  appName: 'WorkTrack',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#050807',
    },
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#050807',
  },
};

export default config;
