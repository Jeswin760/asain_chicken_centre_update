export default ({
  config
}) => ({
  ...config,
  name: "Asian Chicken Centre",
  slug: "asian-chicken-centre",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "light",
  newArchEnabled: true,
  scheme: "asianchicken",
  ios: {
    supportsTablet: false,
    bundleIdentifier: "in.asianchickencentre.app",
    config: {
      googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
    }
  },
  android: {
    package: "in.asianchickencentre.app",
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
    config: {
      googleMaps: {
        apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
      }
    }
  },
  plugins: ["expo-secure-store", ["expo-location", {
    locationWhenInUsePermission: "Allow Asian Chicken Centre to use your location to deliver your order."
  }], "expo-notifications"],
  extra: {
    eas: {
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID || "replace-with-eas-project-id"
    }
  }
});
