import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Package id is permanent for installs and updates: app.meridian.study
 * Bumping it would make Android treat the next build as a different app.
 */
const config: CapacitorConfig = {
  appId: "app.meridian.study",
  appName: "Meridian",
  webDir: "dist/android/capacitor-web",
  android: {
    backgroundColor: "#0e0f10",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: "https",
    hostname: "localhost",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchFadeOutDuration: 200,
      backgroundColor: "#0e0f10",
      showSpinner: false,
      androidSplashResourceName: "splash",
      splashFullScreen: true,
      splashImmersive: true,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_meridian",
      iconColor: "#2F9E92",
    },
    SystemBars: {
      insetsHandling: "css",
    },
    StatusBar: {
      overlaysWebView: true,
      style: "LIGHT",
      backgroundColor: "#00000000",
    },
    Keyboard: {
      resize: "native",
      resizeOnFullScreen: true,
    },
  },
};

export default config;
