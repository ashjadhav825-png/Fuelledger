import { DistanceUnit, VehicleCategory } from '../types/vehicle';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export function toLatLngPoint(pt: unknown): LatLngPoint | null {
  if (!pt || typeof pt !== 'object') return null;
  const obj = pt as Record<string, unknown>;
  const rawLat = obj.lat ?? obj.latitude;
  const rawLng = obj.lng ?? obj.longitude;
  const lat = typeof rawLat === 'function' ? Number((rawLat as () => number).call(pt)) : Number(rawLat);
  const lng = typeof rawLng === 'function' ? Number((rawLng as () => number).call(pt)) : Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export type WeatherSceneType =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy'
  | 'cloudy'
  | 'rain'
  | 'storm'
  | 'fog'
  | 'wind';

export interface WeatherCurrentCondition {
  currentTime?: string;
  isDaytime?: boolean;
  weatherCondition?: {
    type?: string;
    description?: { text?: string };
    iconBaseUri?: string;
  };
  temperature?: { degrees?: number; unit?: string };
  feelsLikeTemperature?: { degrees?: number; unit?: string };
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  thunderstormProbability?: number;
  wind?: {
    direction?: { degrees?: number; cardinal?: string };
    speed?: { value?: number; unit?: string };
    gust?: { value?: number; unit?: string };
  };
  visibility?: { distance?: number; unit?: string };
  cloudCover?: number;
}

export interface WeatherHourlyItem {
  interval?: { startTime?: string; endTime?: string };
  displayDateTime?: { hours?: number; day?: number; month?: number };
  isDaytime?: boolean;
  weatherCondition?: {
    type?: string;
    description?: { text?: string };
  };
  temperature?: { degrees?: number };
  precipitation?: { probability?: { percent?: number } };
  wind?: { speed?: { value?: number } };
}

export interface RouteWeatherResponse {
  current: WeatherCurrentCondition;
  hourly: WeatherHourlyItem[];
  timeZone?: string;
}

export interface DrivingWeatherAdvisory {
  level: 'good' | 'caution' | 'alert';
  headline: string;
  detail: string;
  mileageNote: string;
}

export function metersToDistanceUnit(meters: number, unit: DistanceUnit): number {
  if (!Number.isFinite(meters) || meters <= 0) return 0;
  const km = meters / 1000;
  return unit === 'mi' ? km / 1.60934 : km;
}

export function formatDurationMillis(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return '0 min';
  const totalMinutes = Math.round(durationMs / 60000);
  if (totalMinutes < 60) {
    return `${Math.max(1, totalMinutes)} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

export function getRecommendedTravelMode(
  category: VehicleCategory
): 'DRIVING' | 'TWO_WHEELER' {
  return category === 'Bike' || category === 'Scooter' ? 'TWO_WHEELER' : 'DRIVING';
}

export function mapWeatherConditionToScene(
  conditionType?: string,
  isDaytime = true
): WeatherSceneType {
  const code = (conditionType || '').toUpperCase();
  if (code.includes('THUNDER') || code.includes('STORM')) return 'storm';
  if (
    code.includes('RAIN') ||
    code.includes('DRIZZLE') ||
    code.includes('SHOWER')
  ) {
    return 'rain';
  }
  if (code.includes('FOG') || code.includes('MIST') || code.includes('HAZE')) {
    return 'fog';
  }
  if (code.includes('WIND') || code.includes('BREEZ')) return 'wind';
  if (code.includes('PARTLY') || code.includes('MOSTLY_CLEAR') || code.includes('SCATTERED')) {
    return 'partly-cloudy';
  }
  if (code.includes('CLOUD') || code.includes('OVERCAST')) return 'cloudy';
  return isDaytime ? 'clear-day' : 'clear-night';
}

export function deriveWeatherDrivingAdvisory(
  weather: WeatherCurrentCondition | null | undefined,
  vehicleCategory: VehicleCategory
): DrivingWeatherAdvisory {
  if (!weather) {
    return {
      level: 'good',
      headline: 'Route weather ready',
      detail: 'Compute a route to load live atmospheric conditions.',
      mileageNote: 'Standard real-world mileage applies.',
    };
  }

  const scene = mapWeatherConditionToScene(
    weather.weatherCondition?.type,
    weather.isDaytime ?? true
  );
  const temp = weather.temperature?.degrees ?? 28;
  const windKmh = weather.wind?.speed?.value ?? 10;
  const visibilityKm = weather.visibility?.distance ?? 10;
  const rainProb = weather.precipitation?.probability?.percent ?? 0;
  const isTwoWheeler = vehicleCategory === 'Bike' || vehicleCategory === 'Scooter';

  if (scene === 'storm' || (scene === 'rain' && rainProb >= 55)) {
    return {
      level: 'alert',
      headline: isTwoWheeler
        ? 'Wet-road & rain alert for two-wheelers'
        : 'Heavy rain & reduced braking grip',
      detail: isTwoWheeler
        ? 'High rain risk along route. Allow extra stopping distance and avoid waterlogged stretches.'
        : 'Wet tarmac and wipers/defogger load increase drag and stop-and-go traffic.',
      mileageNote: 'Expect ~8–12% lower real-world mileage due to rolling resistance & traffic.',
    };
  }

  if (scene === 'fog' || visibilityKm < 3) {
    return {
      level: 'alert',
      headline: `Low visibility (${visibilityKm.toFixed(1)} km)`,
      detail: 'Use low-beam fog lamps and maintain steady speeds on expressways.',
      mileageNote: 'Lower cruising speeds keep fuel burn moderate, though idling delays can add 5%.',
    };
  }

  if (scene === 'rain') {
    return {
      level: 'caution',
      headline: 'Light rain / showers expected',
      detail: 'Watch for slick patches on concrete highways and urban flyovers.',
      mileageNote: 'Expect ~4–7% mileage dip from wet road drag and AC defogging.',
    };
  }

  if (temp >= 37) {
    return {
      level: 'caution',
      headline: `High heat (${temp.toFixed(0)}°C)`,
      detail: isTwoWheeler
        ? 'High ambient heat; plan hydration halts on long highway stretches.'
        : 'Cabin AC compressor runs near peak load in Indian afternoon heat.',
      mileageNote: isTwoWheeler
        ? 'Hot air density slightly trims peak power; stay hydrated.'
        : 'Continuous full-blast AC typically trims 8–12% off highway/city mileage.',
    };
  }

  if (windKmh >= 32) {
    return {
      level: 'caution',
      headline: `Strong crosswinds (${Math.round(windKmh)} km/h)`,
      detail: isTwoWheeler
        ? 'Crosswinds can unsettle lightweight bikes and scooters on open flyovers.'
        : 'Aerodynamic drag increases notably above 70 km/h against headwinds.',
      mileageNote: 'Crosswinds or headwinds can increase fuel consumption by 5–9%.',
    };
  }

  return {
    level: 'good',
    headline: 'Favorable driving conditions',
    detail: `Clear visibility (${visibilityKm.toFixed(0)} km) and mild wind (${Math.round(windKmh)} km/h).`,
    mileageNote: 'Optimal conditions to match or exceed rated combined mileage.',
  };
}

export function interpolateAlongPath(
  path: LatLngPoint[],
  progress01: number
): LatLngPoint | null {
  if (!path || path.length === 0) return null;
  if (path.length === 1 || progress01 <= 0) return path[0];
  if (progress01 >= 1) return path[path.length - 1];

  const segments: number[] = [];
  let totalLength = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const dLat = path[i + 1].lat - path[i].lat;
    const dLng = path[i + 1].lng - path[i].lng;
    const len = Math.hypot(dLat, dLng);
    segments.push(len);
    totalLength += len;
  }

  if (totalLength === 0) return path[0];

  const target = totalLength * progress01;
  let accumulated = 0;

  for (let i = 0; i < segments.length; i++) {
    const segLen = segments[i];
    if (accumulated + segLen >= target && segLen > 0) {
      const localT = (target - accumulated) / segLen;
      return {
        lat: path[i].lat + (path[i + 1].lat - path[i].lat) * localT,
        lng: path[i].lng + (path[i + 1].lng - path[i].lng) * localT,
      };
    }
    accumulated += segLen;
  }

  return path[path.length - 1];
}

export function formatCompassCardinal(cardinal?: string): string {
  if (!cardinal) return 'Calm';
  const map: Record<string, string> = {
    NORTH: 'N',
    NORTH_NORTHEAST: 'NNE',
    NORTHEAST: 'NE',
    EAST_NORTHEAST: 'ENE',
    EAST: 'E',
    EAST_SOUTHEAST: 'ESE',
    SOUTHEAST: 'SE',
    SOUTH_SOUTHEAST: 'SSE',
    SOUTH: 'S',
    SOUTH_SOUTHWEST: 'SSW',
    SOUTHWEST: 'SW',
    WEST_SOUTHWEST: 'WSW',
    WEST: 'W',
    WEST_NORTHWEST: 'WNW',
    NORTHWEST: 'NW',
    NORTH_NORTHWEST: 'NNW',
  };
  return map[cardinal.toUpperCase()] || cardinal;
}
