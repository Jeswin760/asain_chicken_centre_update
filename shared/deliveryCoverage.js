const STORE_LOCATION = Object.freeze({
  lat: 12.728857,
  lng: 77.832637
});
const DELIVERY_RADIUS_KM = 20;
const EARTH_RADIUS_KM = 6371.0088;
const DELIVERY_COVERAGE_ENABLED = !(
  typeof process !== 'undefined' && (
    process.env.DISABLE_DELIVERY_COVERAGE === 'true' ||
    process.env.EXPO_PUBLIC_DISABLE_DELIVERY_COVERAGE === 'true'
  )
);

function getDistanceFromStoreKm(location) {
  if (!location || typeof location !== 'object') return null;
  const { lat: rawLat, lng: rawLng } = location;
  if (
    (typeof rawLat !== 'number' && typeof rawLat !== 'string') ||
    (typeof rawLng !== 'number' && typeof rawLng !== 'string') ||
    String(rawLat).trim() === '' ||
    String(rawLng).trim() === ''
  ) return null;

  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  const toRadians = degrees => degrees * Math.PI / 180;
  const deltaLat = toRadians(lat - STORE_LOCATION.lat);
  const deltaLng = toRadians(lng - STORE_LOCATION.lng);
  const haversine = Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(STORE_LOCATION.lat)) * Math.cos(toRadians(lat)) *
    Math.sin(deltaLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(haversine));
}

function isWithinDeliveryArea(location) {
  if (!DELIVERY_COVERAGE_ENABLED) return true;
  const distance = getDistanceFromStoreKm(location);
  return distance !== null && distance <= DELIVERY_RADIUS_KM;
}

module.exports = {
  DELIVERY_RADIUS_KM,
  DELIVERY_COVERAGE_ENABLED,
  STORE_LOCATION,
  getDistanceFromStoreKm,
  isWithinDeliveryArea
};
