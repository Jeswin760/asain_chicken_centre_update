export default {
  expo: {
    name: "Asian Chicken Centre",
    slug: "asian-chicken-centre",

    android: {
      package: "in.asianchickencentre.app",
    },

    plugins: [
      "expo-secure-store",

      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Allow Asian Chicken Centre to use your location to deliver your order.",
        },
      ],

      "expo-notifications",
    ],

    extra: {
      eas: {
        projectId: "8e5786d3-8993-4d34-a5bb-f28491052b57",
      },
    },
  },
};