import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Fuel,
  Gauge,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route as RouteIcon,
} from 'lucide-react';
import {
  CurrencyCode,
  DistanceUnit,
  DrivingMode,
  EfficiencyUnit,
  Vehicle,
} from '../types/vehicle';
import {
  calculateTripFuelCost,
  convertKmplToDisplay,
  formatCurrency,
  getFuelUnitLabel,
  getMileageLabel,
} from '../utils/fuelCalculations';
import {
  LatLngPoint,
  RouteWeatherResponse,
  deriveWeatherDrivingAdvisory,
  formatDurationMillis,
  getRecommendedTravelMode,
  interpolateAlongPath,
  metersToDistanceUnit,
  toLatLngPoint,
} from '../utils/weatherRouteUtils';
import { PlaceSearchInput, SelectedPlaceValue } from './PlaceSearchInput';
import { WeatherSceneAnimated } from './WeatherSceneAnimated';

export interface RouteStepSummary {
  instruction: string;
  distanceMeters: number;
  durationMillis: number;
}

export interface MappedRouteSummary {
  originLabel: string;
  destinationLabel: string;
  distanceMeters: number;
  durationMillis: number;
  travelMode: 'DRIVING' | 'TWO_WHEELER';
  originCoords: LatLngPoint;
  destinationCoords: LatLngPoint;
  pathPoints: LatLngPoint[];
  steps: RouteStepSummary[];
  originWeather: RouteWeatherResponse | null;
  destinationWeather: RouteWeatherResponse | null;
}

interface RouteWeatherViewProps {
  apiKey: string;
  vehicles: Vehicle[];
  selectedVehicle: Vehicle;
  onSelectVehicle: (vehicle: Vehicle) => void;
  distanceUnit: DistanceUnit;
  efficiencyUnit: EfficiencyUnit;
  currency: CurrencyCode;
  isRoundTrip: boolean;
  onRoundTripChange: (roundTrip: boolean) => void;
  drivingMode: DrivingMode;
  customMileageKmPerUnit: number;
  fuelPricePerUnit: number;
  passengers: number;
  mappedRoute: MappedRouteSummary | null;
  onRouteComputed: (route: MappedRouteSummary) => void;
  onGoToCalculator: () => void;
}

const INDIAN_CORRIDOR_PRESETS = [
  {
    label: 'Mumbai → Pune',
    origin: 'Mumbai, Maharashtra, India',
    destination: 'Pune, Maharashtra, India',
  },
  {
    label: 'Delhi → Jaipur',
    origin: 'New Delhi, Delhi, India',
    destination: 'Jaipur, Rajasthan, India',
  },
  {
    label: 'Bengaluru → Mysuru',
    origin: 'Bengaluru, Karnataka, India',
    destination: 'Mysuru, Karnataka, India',
  },
  {
    label: 'Chennai → Puducherry',
    origin: 'Chennai, Tamil Nadu, India',
    destination: 'Puducherry, India',
  },
];

const INDIA_DEFAULT_CENTER: LatLngPoint = { lat: 20.5937, lng: 78.9629 };

interface RouteMapOverlayProps {
  route: MappedRouteSummary | null;
  vehicleLabel: string;
  isSimulating: boolean;
  simulationProgress: number;
}

const RouteMapOverlay: React.FC<RouteMapOverlayProps> = ({
  route,
  vehicleLabel,
  isSimulating,
  simulationProgress,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const pulseTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!map || !mapsLib) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (pulseTimerRef.current !== null) {
      window.clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }

    if (!route || route.pathPoints.length < 2) return;

    const arrowSymbol: google.maps.Symbol = {
      path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
      scale: 3.2,
      strokeColor: '#ffffff',
      strokeWeight: 1.5,
      fillColor: '#0f766e',
      fillOpacity: 1,
    };

    const backdropLine = new mapsLib.Polyline({
      path: route.pathPoints,
      geodesic: true,
      strokeColor: '#134e4a',
      strokeOpacity: 0.35,
      strokeWeight: 9,
      zIndex: 1,
      map,
    });

    const mainLine = new mapsLib.Polyline({
      path: route.pathPoints,
      geodesic: true,
      strokeColor: '#0f766e',
      strokeOpacity: 0.95,
      strokeWeight: 5,
      zIndex: 2,
      icons: [
        {
          icon: arrowSymbol,
          offset: '0%',
          repeat: '120px',
        },
      ],
      map,
    });

    polylinesRef.current = [backdropLine, mainLine];

    const bounds = new google.maps.LatLngBounds();
    route.pathPoints.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });

    if (!prefersReducedMotion) {
      let step = 0;
      pulseTimerRef.current = window.setInterval(() => {
        step = (step + 1) % 100;
        const icons = mainLine.get('icons');
        if (icons && icons[0]) {
          icons[0].offset = `${step}%`;
          mainLine.set('icons', icons);
        }
      }, 65);
    }

    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearInterval(pulseTimerRef.current);
        pulseTimerRef.current = null;
      }
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, mapsLib, route, prefersReducedMotion]);

  const animatedVehiclePos = useMemo(() => {
    if (!route || route.pathPoints.length < 2) return null;
    if (!isSimulating && simulationProgress === 0) return null;
    return interpolateAlongPath(route.pathPoints, simulationProgress);
  }, [route, isSimulating, simulationProgress]);

  if (!route) return null;

  return (
    <>
      <AdvancedMarker
        position={route.originCoords}
        title={`Origin: ${route.originLabel}`}
      >
        <Pin
          background="#0f766e"
          borderColor="#134e4a"
          glyphColor="#ffffff"
          glyphText="A"
        />
      </AdvancedMarker>

      <AdvancedMarker
        position={route.destinationCoords}
        title={`Destination: ${route.destinationLabel}`}
      >
        <Pin
          background="#0f172a"
          borderColor="#020617"
          glyphColor="#ffffff"
          glyphText="B"
        />
      </AdvancedMarker>

      {animatedVehiclePos && (
        <AdvancedMarker
          position={animatedVehiclePos}
          title={vehicleLabel}
          zIndex={10}
        >
          <div className="w-8 h-8 rounded-full bg-amber-500 border-2 border-white shadow-md flex items-center justify-center text-white">
            <Navigation className="w-4 h-4 fill-white" aria-hidden="true" />
          </div>
        </AdvancedMarker>
      )}
    </>
  );
};

async function fetchRouteEndpointWeather(
  coords: LatLngPoint
): Promise<{ data: RouteWeatherResponse | null; error: string | null }> {
  try {
    const res = await fetch(
      `/api/weather?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}`
    );
    const body = (await res.json()) as RouteWeatherResponse & {
      error?: { status?: string; message?: string } | string;
    };

    if (res.status === 429 || (typeof body.error === 'object' && body.error?.status === 'RESOURCE_EXHAUSTED')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return {
        data: null,
        error: 'Live weather quota limit reached for now.',
      };
    }

    if (!res.ok) {
      const msg =
        typeof body.error === 'string'
          ? body.error
          : body.error?.message || `Weather unavailable (${res.status})`;
      return { data: null, error: msg };
    }

    return { data: body, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Unable to reach weather service.',
    };
  }
}

export const RouteWeatherView: React.FC<RouteWeatherViewProps> = ({
  apiKey,
  vehicles,
  selectedVehicle,
  onSelectVehicle,
  distanceUnit,
  efficiencyUnit,
  currency,
  isRoundTrip,
  onRoundTripChange,
  drivingMode,
  customMileageKmPerUnit,
  fuelPricePerUnit,
  passengers,
  mappedRoute,
  onRouteComputed,
  onGoToCalculator,
}) => {
  const routesLib = useMapsLibrary('routes');
  const prefersReducedMotion = useReducedMotion();

  const [originText, setOriginText] = useState(
    mappedRoute?.originLabel || 'Mumbai, Maharashtra, India'
  );
  const [destinationText, setDestinationText] = useState(
    mappedRoute?.destinationLabel || 'Pune, Maharashtra, India'
  );
  const [originCoordsOverride, setOriginCoordsOverride] = useState<
    LatLngPoint | undefined
  >(mappedRoute?.originCoords);
  const [destinationCoordsOverride, setDestinationCoordsOverride] = useState<
    LatLngPoint | undefined
  >(mappedRoute?.destinationCoords);

  const [travelModePref, setTravelModePref] = useState<
    'AUTO' | 'DRIVING' | 'TWO_WHEELER'
  >('AUTO');
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [avoidHighways, setAvoidHighways] = useState(false);

  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherFocus, setWeatherFocus] = useState<'destination' | 'origin'>(
    'destination'
  );
  const [showSteps, setShowSteps] = useState(false);

  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationProgress, setSimulationProgress] = useState(0);

  const routeCacheRef = useRef<Record<string, MappedRouteSummary>>({});
  const autoLoadedRef = useRef(Boolean(mappedRoute));

  const effectiveTravelMode: 'DRIVING' | 'TWO_WHEELER' =
    travelModePref === 'AUTO'
      ? getRecommendedTravelMode(selectedVehicle.category)
      : travelModePref;

  useEffect(() => {
    if (!isSimulating || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setSimulationProgress((prev) => {
        if (prev >= 1) {
          setIsSimulating(false);
          return 1;
        }
        return Math.min(1, prev + 0.012);
      });
    }, 60);
    return () => window.clearInterval(timer);
  }, [isSimulating, prefersReducedMotion]);

  const computeAndApplyRoute = useCallback(
    async (
      origInput: string,
      destInput: string,
      origCoords?: LatLngPoint,
      destCoords?: LatLngPoint,
      modeOverride?: 'DRIVING' | 'TWO_WHEELER'
    ) => {
      if (!routesLib) return;
      const cleanOrig = origInput.trim();
      const cleanDest = destInput.trim();
      if (!cleanOrig || !cleanDest) {
        setRouteError('Enter both a starting location and a destination.');
        return;
      }

      const modeToUse = modeOverride || effectiveTravelMode;
      const cacheKey = `${cleanOrig.toLowerCase()}|${cleanDest.toLowerCase()}|${modeToUse}|${avoidTolls}|${avoidHighways}`;

      const cached = routeCacheRef.current[cacheKey];
      if (cached) {
        setRouteError(null);
        setWeatherError(null);
        setSimulationProgress(0);
        setIsSimulating(false);
        onRouteComputed(cached);
        return;
      }

      setRouteLoading(true);
      setRouteError(null);
      setIsSimulating(false);
      setSimulationProgress(0);

      const buildRequest = (travelMode: 'DRIVING' | 'TWO_WHEELER') => ({
        origin: origCoords || cleanOrig,
        destination: destCoords || cleanDest,
        travelMode,
        routingPreference: 'TRAFFIC_AWARE',
        routeModifiers: {
          avoidTolls,
          avoidHighways,
        },
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      });

      try {
        let usedMode: 'DRIVING' | 'TWO_WHEELER' = modeToUse;
        let result = await (
          routesLib.Route as unknown as {
            computeRoutes: (req: unknown) => Promise<{ routes: unknown[] }>;
          }
        ).computeRoutes(buildRequest(modeToUse));

        if ((!result.routes || result.routes.length === 0) && modeToUse === 'TWO_WHEELER') {
          usedMode = 'DRIVING';
          result = await (
            routesLib.Route as unknown as {
              computeRoutes: (req: unknown) => Promise<{ routes: unknown[] }>;
            }
          ).computeRoutes(buildRequest('DRIVING'));
        }

        if (!result.routes || result.routes.length === 0) {
          setRouteError('No drivable route found between these two locations.');
          setRouteLoading(false);
          return;
        }

        const primaryRoute = result.routes[0] as {
          distanceMeters?: number;
          durationMillis?: number;
          path?: unknown[];
          legs?: Array<{
            startLocation?: unknown;
            endLocation?: unknown;
            steps?: Array<{
              instructions?: string;
              navigationInstruction?: { instructions?: string; maneuver?: string };
              distanceMeters?: number;
              staticDurationMillis?: number;
              durationMillis?: number;
              path?: unknown[];
            }>;
          }>;
        };

        const rawPath = primaryRoute.path || [];
        let pathPoints: LatLngPoint[] = rawPath
          .map((pt) => toLatLngPoint(pt))
          .filter((pt): pt is LatLngPoint => pt !== null);

        const firstLeg = primaryRoute.legs?.[0];
        if (pathPoints.length === 0 && firstLeg?.steps) {
          pathPoints = firstLeg.steps.flatMap((st) =>
            (st.path || [])
              .map((pt) => toLatLngPoint(pt))
              .filter((pt): pt is LatLngPoint => pt !== null)
          );
        }

        const originCoords: LatLngPoint =
          pathPoints[0] ||
          toLatLngPoint(firstLeg?.startLocation) ||
          INDIA_DEFAULT_CENTER;

        const destinationCoords: LatLngPoint =
          pathPoints[pathPoints.length - 1] ||
          toLatLngPoint(firstLeg?.endLocation) ||
          INDIA_DEFAULT_CENTER;

        const steps: RouteStepSummary[] = (firstLeg?.steps || []).map((st) => ({
          instruction:
            st.navigationInstruction?.instructions ||
            st.instructions ||
            st.navigationInstruction?.maneuver ||
            'Continue along route',
          distanceMeters: st.distanceMeters ?? 0,
          durationMillis: st.staticDurationMillis ?? st.durationMillis ?? 0,
        }));

        const baseSummary: MappedRouteSummary = {
          originLabel: cleanOrig,
          destinationLabel: cleanDest,
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          travelMode: usedMode,
          originCoords,
          destinationCoords,
          pathPoints,
          steps,
          originWeather: null,
          destinationWeather: null,
        };

        setRouteLoading(false);
        setWeatherLoading(true);
        setWeatherError(null);
        onRouteComputed(baseSummary);

        const [origW, destW] = await Promise.all([
          fetchRouteEndpointWeather(originCoords),
          fetchRouteEndpointWeather(destinationCoords),
        ]);

        const enrichedSummary: MappedRouteSummary = {
          ...baseSummary,
          originWeather: origW.data,
          destinationWeather: destW.data,
        };

        if (destW.error && origW.error) {
          setWeatherError(destW.error);
        } else {
          setWeatherError(null);
        }

        routeCacheRef.current[cacheKey] = enrichedSummary;
        onRouteComputed(enrichedSummary);
        setWeatherLoading(false);
      } catch (err: unknown) {
        const msg = String(err);
        if (
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('RESOURCE_EXHAUSTED')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setRouteLoading(false);
        setWeatherLoading(false);
        setRouteError(
          err instanceof Error
            ? err.message
            : 'Unable to calculate route. Try selecting suggestions from the dropdown.'
        );
      }
    },
    [routesLib, effectiveTravelMode, avoidTolls, avoidHighways, onRouteComputed]
  );

  // Auto-load Mumbai -> Pune once on first open so users immediately experience live route + weather
  useEffect(() => {
    if (!routesLib || autoLoadedRef.current) return;
    autoLoadedRef.current = true;
    void computeAndApplyRoute(
      'Mumbai, Maharashtra, India',
      'Pune, Maharashtra, India'
    );
  }, [routesLib, computeAndApplyRoute]);

  const handleSubmitRoute = (e: React.FormEvent) => {
    e.preventDefault();
    void computeAndApplyRoute(
      originText,
      destinationText,
      originCoordsOverride,
      destinationCoordsOverride
    );
  };

  const handleSwapLocations = () => {
    setOriginText(destinationText);
    setDestinationText(originText);
    setOriginCoordsOverride(destinationCoordsOverride);
    setDestinationCoordsOverride(originCoordsOverride);
  };

  const handleSelectPreset = (preset: (typeof INDIAN_CORRIDOR_PRESETS)[number]) => {
    setOriginText(preset.origin);
    setDestinationText(preset.destination);
    setOriginCoordsOverride(undefined);
    setDestinationCoordsOverride(undefined);
    void computeAndApplyRoute(preset.origin, preset.destination);
  };

  const handleRetryWeather = async () => {
    if (!mappedRoute) return;
    setWeatherLoading(true);
    setWeatherError(null);
    const [origW, destW] = await Promise.all([
      fetchRouteEndpointWeather(mappedRoute.originCoords),
      fetchRouteEndpointWeather(mappedRoute.destinationCoords),
    ]);
    if (destW.error && origW.error) {
      setWeatherError(destW.error);
    }
    onRouteComputed({
      ...mappedRoute,
      originWeather: origW.data,
      destinationWeather: destW.data,
    });
    setWeatherLoading(false);
  };

  const routeDistanceDisplay = mappedRoute
    ? metersToDistanceUnit(mappedRoute.distanceMeters, distanceUnit)
    : 0;

  const routeFuelCalculation = useMemo(
    () =>
      calculateTripFuelCost({
        vehicle: selectedVehicle,
        distance: routeDistanceDisplay,
        distanceUnit,
        isRoundTrip,
        drivingMode,
        customMileageKmPerUnit,
        fuelPricePerUnit,
        passengers,
      }),
    [
      selectedVehicle,
      routeDistanceDisplay,
      distanceUnit,
      isRoundTrip,
      drivingMode,
      customMileageKmPerUnit,
      fuelPricePerUnit,
      passengers,
    ]
  );

  const activeWeather =
    weatherFocus === 'destination'
      ? mappedRoute?.destinationWeather ?? mappedRoute?.originWeather ?? null
      : mappedRoute?.originWeather ?? mappedRoute?.destinationWeather ?? null;

  const activeWeatherLabel =
    weatherFocus === 'destination'
      ? mappedRoute?.destinationLabel || destinationText
      : mappedRoute?.originLabel || originText;

  const weatherAdvisory = useMemo(
    () =>
      deriveWeatherDrivingAdvisory(
        activeWeather?.current,
        selectedVehicle.category
      ),
    [activeWeather, selectedVehicle.category]
  );

  const fuelUnit = getFuelUnitLabel(selectedVehicle.fuelType);
  const mileageLabel = getMileageLabel(selectedVehicle.fuelType, efficiencyUnit);
  const mileageDisplay = convertKmplToDisplay(
    routeFuelCalculation.effectiveMileageKmPerUnit,
    selectedVehicle.fuelType,
    efficiencyUnit
  );

  if (!apiKey) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <h1 className="font-display text-xl font-bold text-slate-900">
          Google Maps Platform Not Configured
        </h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Add a Google Maps Platform API key in the environment to unlock live Indian navigation routing and route weather forecasts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Route Navigation & Animated Weather
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Plan any Indian car, SUV, or two-wheeler trip on the map, inspect real-time weather along your destination, and sync exact route distance to your INR fuel budget.
          </p>
        </div>

        {/* Active Vehicle Quick Switcher */}
        <div className="w-full lg:w-80 shrink-0">
          <label
            htmlFor="route-vehicle-select"
            className="block text-xs font-medium text-slate-500 mb-1"
          >
            Active Vehicle for Fuel Cost
          </label>
          <select
            id="route-vehicle-select"
            value={selectedVehicle.id}
            onChange={(e) => {
              const found = vehicles.find((v) => v.id === e.target.value);
              if (found) onSelectVehicle(found);
            }}
            className="w-full h-10 px-3 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.make} {v.model} · {v.fuelType} ·{' '}
                {convertKmplToDisplay(
                  v.combinedMileage,
                  v.fuelType,
                  efficiencyUnit
                ).toFixed(1)}{' '}
                {mileageLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Route Form + Animated Weather */}
        <div className="lg:col-span-5 space-y-5">
          {/* Route Planner Card */}
          <form
            onSubmit={handleSubmitRoute}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                01. Route Planner
              </h2>
              <button
                type="button"
                onClick={handleSwapLocations}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
              >
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swap</span>
              </button>
            </div>

            <div className="space-y-3">
              <PlaceSearchInput
                id="route-origin-input"
                label="Starting Location"
                placeholder="Search city or landmark (e.g. Mumbai)"
                value={originText}
                onChangeText={(text) => {
                  setOriginText(text);
                  setOriginCoordsOverride(undefined);
                }}
                onSelectPlace={(place: SelectedPlaceValue) => {
                  setOriginText(place.label);
                  setOriginCoordsOverride(place.coords);
                }}
                accentColor="teal"
              />

              <PlaceSearchInput
                id="route-destination-input"
                label="Destination"
                placeholder="Search destination (e.g. Pune)"
                value={destinationText}
                onChangeText={(text) => {
                  setDestinationText(text);
                  setDestinationCoordsOverride(undefined);
                }}
                onSelectPlace={(place: SelectedPlaceValue) => {
                  setDestinationText(place.label);
                  setDestinationCoordsOverride(place.coords);
                }}
                accentColor="slate"
              />
            </div>

            {/* Travel Mode & Modifiers */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  Routing Mode
                </span>
                <div
                  role="group"
                  aria-label="Route travel mode"
                  className="inline-flex p-0.5 bg-slate-100 rounded-lg text-xs"
                >
                  {(
                    [
                      { id: 'AUTO', label: 'Match Vehicle' },
                      { id: 'DRIVING', label: 'Car / SUV' },
                      { id: 'TWO_WHEELER', label: 'Two-Wheeler' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTravelModePref(opt.id)}
                      aria-pressed={travelModePref === opt.id}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                        travelModePref === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={avoidTolls}
                    onChange={(e) => setAvoidTolls(e.target.checked)}
                    className="rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                  />
                  <span>Avoid FASTag Tolls</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={avoidHighways}
                    onChange={(e) => setAvoidHighways(e.target.checked)}
                    className="rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                  />
                  <span>Avoid Expressways</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRoundTrip}
                    onChange={(e) => onRoundTripChange(e.target.checked)}
                    className="rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                  />
                  <span>Round Trip (×2)</span>
                </label>
              </div>
            </div>

            {routeError && (
              <div
                role="alert"
                className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{routeError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={routeLoading}
              className="w-full h-11 px-4 text-sm font-medium text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center justify-center gap-2"
            >
              <RouteIcon className="w-4 h-4" aria-hidden="true" />
              <span>
                {routeLoading
                  ? 'Computing Navigation Route...'
                  : 'Compute Route & Weather'}
              </span>
            </button>

            {/* Quick Indian Corridors */}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[11px] font-medium text-slate-500 mb-2">
                Popular Indian Corridors
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INDIAN_CORRIDOR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Animated Weather Section */}
          <section
            aria-labelledby="route-weather-heading"
            className="space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="route-weather-heading"
                className="font-display text-base font-semibold text-slate-900"
              >
                02. Animated Route Weather
              </h2>

              {mappedRoute && (
                <div
                  role="group"
                  aria-label="Select weather checkpoint"
                  className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setWeatherFocus('origin')}
                    aria-pressed={weatherFocus === 'origin'}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      weatherFocus === 'origin'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Origin
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeatherFocus('destination')}
                    aria-pressed={weatherFocus === 'destination'}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      weatherFocus === 'destination'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Destination
                  </button>
                </div>
              )}
            </div>

            <WeatherSceneAnimated
              locationLabel={activeWeatherLabel}
              weather={activeWeather}
              loading={weatherLoading}
              error={weatherError}
              onRetry={() => void handleRetryWeather()}
            />

            {/* Mileage & Safety Advisory Card */}
            {mappedRoute && (
              <div
                data-testid="weather-driving-advisory"
                className={`rounded-xl border p-4 space-y-1.5 ${
                  weatherAdvisory.level === 'alert'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : weatherAdvisory.level === 'caution'
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-teal-50/60 border-teal-200 text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Gauge className="w-4 h-4 text-teal-800 shrink-0" aria-hidden="true" />
                  <span>{weatherAdvisory.headline}</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {weatherAdvisory.detail}
                </p>
                <p className="text-xs font-medium text-teal-900">
                  {weatherAdvisory.mileageNote}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Interactive Map, Live Fuel Telemetry & Turn-by-Turn */}
        <div className="lg:col-span-7 space-y-5">
          {/* Map Container (Explicit height required per CF2) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="relative h-[420px] sm:h-[500px] w-full">
              <GoogleMap
                defaultCenter={INDIA_DEFAULT_CENTER}
                defaultZoom={5}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                fullscreenControl={true}
                streetViewControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <RouteMapOverlay
                  route={mappedRoute}
                  vehicleLabel={`${selectedVehicle.make} ${selectedVehicle.model}`}
                  isSimulating={isSimulating}
                  simulationProgress={simulationProgress}
                />
              </GoogleMap>
            </div>

            {/* Playback / Simulation Toolbar (placed below map canvas so Google logo & attribution stay unobstructed) */}
            {mappedRoute && mappedRoute.pathPoints.length > 1 && (
              <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (simulationProgress >= 1) setSimulationProgress(0);
                    setIsSimulating((prev) => !prev);
                  }}
                  aria-label={
                    isSimulating ? 'Pause route preview' : 'Play animated route preview'
                  }
                  className="w-8 h-8 rounded-md bg-teal-800 hover:bg-teal-900 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  {isSimulating ? (
                    <Pause className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                    <span className="truncate">Animated Route Preview</span>
                    <span className="font-mono-nums text-slate-600">
                      {Math.round(simulationProgress * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    aria-label="Route preview progress"
                    value={simulationProgress}
                    onChange={(e) => {
                      setIsSimulating(false);
                      setSimulationProgress(parseFloat(e.target.value));
                    }}
                    className="w-full accent-teal-800 h-1.5 cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsSimulating(false);
                    setSimulationProgress(0);
                  }}
                  aria-label="Reset route preview"
                  className="p-1.5 text-slate-500 hover:text-slate-800 rounded transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Live Route + Fuel Cost Telemetry Strip */}
            {mappedRoute && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="border-t border-slate-200 p-5 bg-white space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-teal-800 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Route distance automatically synced to Calculator ({routeDistanceDisplay.toFixed(1)} {distanceUnit})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onGoToCalculator}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-950 hover:underline"
                  >
                    <span>Open Full Breakdown</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Distance</span>
                    </div>
                    <div
                      data-testid="mapped-route-distance"
                      className="mt-1 font-mono-nums text-lg font-semibold text-slate-900"
                    >
                      {routeFuelCalculation.effectiveDisplayDistance.toFixed(1)}{' '}
                      {distanceUnit}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isRoundTrip ? 'Round trip' : 'One-way'} ·{' '}
                      {mappedRoute.travelMode === 'TWO_WHEELER' ? '2W route' : 'Drive'}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Est. Drive Time</span>
                    </div>
                    <div
                      data-testid="mapped-route-duration"
                      className="mt-1 font-mono-nums text-lg font-semibold text-slate-900"
                    >
                      {formatDurationMillis(
                        mappedRoute.durationMillis * (isRoundTrip ? 2 : 1)
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Traffic-aware ETA
                    </div>
                  </div>

                  <div className="p-3 bg-teal-50/70 rounded-lg border border-teal-200">
                    <div className="text-xs text-teal-900 flex items-center gap-1">
                      <Fuel className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Trip Fuel Cost</span>
                    </div>
                    <div
                      data-testid="mapped-route-fuel-cost"
                      className="mt-1 font-mono-nums text-lg font-semibold text-teal-900"
                    >
                      {formatCurrency(routeFuelCalculation.totalCost, currency)}
                    </div>
                    <div className="text-[11px] text-teal-800 font-mono-nums">
                      {routeFuelCalculation.fuelRequiredUnits.toFixed(2)} {fuelUnit}{' '}
                      {selectedVehicle.fuelType}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
                    <div className="text-xs text-slate-500">
                      Vehicle Mileage
                    </div>
                    <div className="mt-1 font-mono-nums text-lg font-semibold text-slate-900">
                      {mileageDisplay.toFixed(1)} {mileageLabel}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-nums">
                      {formatCurrency(
                        routeFuelCalculation.costPerPassenger,
                        currency
                      )}{' '}
                      / rider
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Turn-by-Turn Navigation Steps Drawer */}
          {mappedRoute && mappedRoute.steps.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSteps((prev) => !prev)}
                aria-expanded={showSteps}
                className="w-full px-5 py-3.5 flex items-center justify-between text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
              >
                <span>
                  Turn-by-Turn Navigation Steps ({mappedRoute.steps.length})
                </span>
                {showSteps ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                )}
              </button>

              {showSteps && (
                <ol className="divide-y divide-slate-100 border-t border-slate-200 max-h-72 overflow-y-auto">
                  {mappedRoute.steps.map((step, index) => (
                    <li
                      key={index}
                      className="px-5 py-2.5 flex items-start justify-between gap-4 text-xs sm:text-sm"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="font-mono-nums text-xs font-semibold text-teal-800 bg-teal-50 w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <span className="text-slate-800">{step.instruction}</span>
                      </div>
                      <div className="font-mono-nums text-xs text-slate-500 whitespace-nowrap shrink-0 mt-1">
                        {step.distanceMeters >= 1000
                          ? `${(step.distanceMeters / 1000).toFixed(1)} km`
                          : `${Math.round(step.distanceMeters)} m`}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
