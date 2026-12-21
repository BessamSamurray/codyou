import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "codyou.app",
  appName: "Cod You",
  // Capacitor mobile build outputs the SPA shell to dist/client/_shell.html.
  // The build:mobile script copies it to index.html for Capacitor.
  webDir: "dist/client",
  server: {
    androidScheme: "https",
  },
  ios: {
    contentInset: "automatic",
  },
};

export default config;
