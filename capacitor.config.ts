import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.worktrack.proattendance2026',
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
    allowMixedContent: false,
    backgroundColor: '#050807',
  },
};

export default config;
