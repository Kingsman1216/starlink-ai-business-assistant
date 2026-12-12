import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ke.co.starlinkmasters.businessai",
  appName: "STARLINK AI Business Assistant",
  webDir: "apps/web/dist",
  android: {
    path: "android",
  },
  server: {
    androidScheme: "https",
    cleartext: false,
  },
};

export default config;
