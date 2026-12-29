const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DELIVERY_RADIUS_KM,
  STORE_LOCATION,
  getDistanceFromStoreKm,
  isWithinDeliveryArea
} = require('./deliveryCoverage');

test('store pin is inside the delivery area', () => {
  assert.equal(getDistanceFromStoreKm(STORE_LOCATION), 0);
  assert.equal(isWithinDeliveryArea(STORE_LOCATION), true);
});

test('delivery coverage includes locations within 20 km and excludes locations beyond it', () => {
  const degreesPerKm = 180 / (Math.PI * 6371.0088);
  const inside = {
    lat: STORE_LOCATION.lat + (DELIVERY_RADIUS_KM - 0.1) * degreesPerKm,
    lng: STORE_LOCATION.lng
  };
  const outside = {
    lat: STORE_LOCATION.lat + (DELIVERY_RADIUS_KM + 0.1) * degreesPerKm,
    lng: STORE_LOCATION.lng
  };

  assert.equal(isWithinDeliveryArea(inside), true);
  assert.equal(isWithinDeliveryArea(outside), false);
});

test('invalid or missing coordinates cannot pass coverage validation', () => {
  assert.equal(getDistanceFromStoreKm(null), null);
  assert.equal(getDistanceFromStoreKm({ lat: 12.7, lng: 181 }), null);
  assert.equal(isWithinDeliveryArea({ lat: '', lng: '' }), false);
});
