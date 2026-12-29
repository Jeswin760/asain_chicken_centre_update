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
    usesCleartextTraffic: true,
    config: {
      googleMaps: {
        apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
      }
    }
  },
  plugins: ["expo-secure-store", "expo-video", ["expo-location", {
    locationWhenInUsePermission: "Allow Asian Chicken Centre to use your location to deliver your order."
  }], "expo-notifications"],
  extra: {
    eas: {
      projectId: "8e5786d3-8993-4d34-a5bb-f28491052b57" || "replace-with-eas-project-id"
    }
  }
});
