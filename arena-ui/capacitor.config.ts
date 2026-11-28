import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.arenaops.app',
  appName: 'ArenaOps',
  webDir: 'dist/arena-ui-android/browser',
  server: { androidScheme: 'https', cleartext: false },
  // Native HTTP retains BFF HttpOnly cookies and avoids cross-site WebView
  // restrictions. Never copy session cookies or tokens into JavaScript storage.
  plugins: { CapacitorHttp: { enabled: true } }
};
export default config;
