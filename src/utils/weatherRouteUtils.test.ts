import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveWeatherDrivingAdvisory,
  formatCompassCardinal,
  formatDurationMillis,
  getRecommendedTravelMode,
  interpolateAlongPath,
  mapWeatherConditionToScene,
  metersToDistanceUnit,
  toLatLngPoint,
} from './weatherRouteUtils';

test('metersToDistanceUnit converts meters accurately to km and mi', () => {
  assert.equal(metersToDistanceUnit(150000, 'km'), 150);
  assert.ok(Math.abs(metersToDistanceUnit(16093.4, 'mi') - 10) < 0.01);
  assert.equal(metersToDistanceUnit(-50, 'km'), 0);
});

test('formatDurationMillis formats minutes and hours cleanly', () => {
  assert.equal(formatDurationMillis(45 * 60000), '45 min');
  assert.equal(formatDurationMillis(120 * 60000), '2h');
  assert.equal(formatDurationMillis(158 * 60000), '2h 38m');
});

test('getRecommendedTravelMode picks TWO_WHEELER for bikes and scooters', () => {
  assert.equal(getRecommendedTravelMode('Bike'), 'TWO_WHEELER');
  assert.equal(getRecommendedTravelMode('Scooter'), 'TWO_WHEELER');
  assert.equal(getRecommendedTravelMode('Car'), 'DRIVING');
  assert.equal(getRecommendedTravelMode('SUV'), 'DRIVING');
});

test('mapWeatherConditionToScene categorizes Google Weather API condition types', () => {
  assert.equal(mapWeatherConditionToScene('CLEAR', true), 'clear-day');
  assert.equal(mapWeatherConditionToScene('CLEAR', false), 'clear-night');
  assert.equal(mapWeatherConditionToScene('LIGHT_RAIN', true), 'rain');
  assert.equal(mapWeatherConditionToScene('THUNDERSTORM', true), 'storm');
  assert.equal(mapWeatherConditionToScene('PARTLY_CLOUDY', true), 'partly-cloudy');
  assert.equal(mapWeatherConditionToScene('MIST', true), 'fog');
});

test('deriveWeatherDrivingAdvisory flags rain and heat advisories appropriately', () => {
  const bikeRain = deriveWeatherDrivingAdvisory(
    {
      isDaytime: true,
      weatherCondition: { type: 'HEAVY_RAIN' },
      precipitation: { probability: { percent: 80 } },
      temperature: { degrees: 26 },
      wind: { speed: { value: 18 } },
      visibility: { distance: 6 },
    },
    'Bike'
  );
  assert.equal(bikeRain.level, 'alert');

  const hotCar = deriveWeatherDrivingAdvisory(
    {
      isDaytime: true,
      weatherCondition: { type: 'CLEAR' },
      precipitation: { probability: { percent: 0 } },
      temperature: { degrees: 41 },
      wind: { speed: { value: 10 } },
      visibility: { distance: 16 },
    },
    'SUV'
  );
  assert.equal(hotCar.level, 'caution');
});

test('interpolateAlongPath returns exact endpoints and midpoint', () => {
  const path = [
    { lat: 19.0, lng: 72.8 },
    { lat: 19.0, lng: 73.8 },
  ];
  assert.deepEqual(interpolateAlongPath(path, 0), { lat: 19.0, lng: 72.8 });
  assert.deepEqual(interpolateAlongPath(path, 1), { lat: 19.0, lng: 73.8 });
  const mid = interpolateAlongPath(path, 0.5);
  assert.ok(mid && Math.abs(mid.lng - 73.3) < 1e-6);
  assert.equal(formatCompassCardinal('NORTH_NORTHWEST'), 'NNW');
});

test('toLatLngPoint normalizes LatLng methods, literals, and latitude/longitude objects', () => {
  assert.deepEqual(
    toLatLngPoint({ lat: () => 19.076, lng: () => 72.8777 }),
    { lat: 19.076, lng: 72.8777 }
  );
  assert.deepEqual(toLatLngPoint({ lat: 18.5204, lng: 73.8567 }), {
    lat: 18.5204,
    lng: 73.8567,
  });
  assert.deepEqual(
    toLatLngPoint({ latitude: 12.9716, longitude: 77.5946 }),
    { lat: 12.9716, lng: 77.5946 }
  );
  assert.equal(toLatLngPoint(null), null);
});

