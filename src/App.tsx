import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { INDIAN_CITY_FUEL_PRESETS, VEHICLE_CATALOG } from './data/vehicles';
import {
  CurrencyCode,
  DistanceUnit,
  DrivingMode,
  EfficiencyUnit,
  SavedTrip,
  Vehicle,
} from './types/vehicle';
import {
  CURRENCY_CONFIG,
  calculateTripFuelCost,
} from './utils/fuelCalculations';
import { metersToDistanceUnit } from './utils/weatherRouteUtils';
import { ActiveTab, Header } from './components/Header';
import { CalculatorView } from './components/CalculatorView';
import { MappedRouteSummary, RouteWeatherView } from './components/RouteWeatherView';
import { VehicleDirectoryView } from './components/VehicleDirectoryView';
import { CompareView } from './components/CompareView';
import { SavedTripsView } from './components/SavedTripsView';
import { CustomVehicleModal } from './components/CustomVehicleModal';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const STORAGE_CUSTOM_VEHICLES = 'fuelledger_custom_vehicles_v1';
const STORAGE_SAVED_TRIPS = 'fuelledger_saved_trips_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'route';
  const hash = window.location.hash.replace('#', '');
  if (
    hash === 'calculator' ||
    hash === 'route' ||
    hash === 'directory' ||
    hash === 'compare' ||
    hash === 'trips'
  ) {
    return hash;
  }
  return 'route';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(getInitialTab);
  const [customVehicles, setCustomVehicles] = useState<Vehicle[]>(() =>
    readStoredJson<Vehicle[]>(STORAGE_CUSTOM_VEHICLES, [])
  );
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>(() =>
    readStoredJson<SavedTrip[]>(STORAGE_SAVED_TRIPS, [])
  );

  const allVehicles = useMemo(
    () => [...customVehicles, ...VEHICLE_CATALOG],
    [customVehicles]
  );

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('maruti-swift');
  const selectedVehicle = useMemo(
    () =>
      allVehicles.find((v) => v.id === selectedVehicleId) ||
      allVehicles[0],
    [allVehicles, selectedVehicleId]
  );

  const [compareVehicleAId, setCompareVehicleAId] = useState<string>('maruti-swift');
  const [compareVehicleBId, setCompareVehicleBId] = useState<string>('re-classic-350');

  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>('km');
  const [efficiencyUnit, setEfficiencyUnit] = useState<EfficiencyUnit>('kmpl');
  const [selectedCity, setSelectedCity] = useState<string>('Mumbai');

  const [distance, setDistance] = useState<number>(60);
  const [isRoundTrip, setIsRoundTrip] = useState<boolean>(false);
  const [drivingMode, setDrivingMode] = useState<DrivingMode>('combined');
  const [customMileageKmPerUnit, setCustomMileageKmPerUnit] = useState<number>(
    selectedVehicle.combinedMileage
  );
  const [fuelPricePerUnit, setFuelPricePerUnit] = useState<number>(
    INDIAN_CITY_FUEL_PRESETS[0].Petrol
  );
  const [passengers, setPassengers] = useState<number>(1);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [mappedRoute, setMappedRoute] = useState<MappedRouteSummary | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_CUSTOM_VEHICLES,
        JSON.stringify(customVehicles)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customVehicles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_TRIPS, JSON.stringify(savedTrips));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedTrips]);

  const getCityOrDefaultFuelPrice = (
    vehicle: Vehicle,
    curr: CurrencyCode,
    city: string
  ): number => {
    if (curr === 'INR') {
      const found =
        INDIAN_CITY_FUEL_PRESETS.find((c) => c.city === city) ||
        INDIAN_CITY_FUEL_PRESETS[0];
      return found[vehicle.fuelType];
    }
    return CURRENCY_CONFIG[curr].defaultPrices[vehicle.fuelType];
  };

  const handleSelectVehicle = (vehicle: Vehicle) => {
    setSelectedVehicleId(vehicle.id);
    setCustomMileageKmPerUnit(vehicle.combinedMileage);
    if (selectedCity !== 'Custom') {
      setFuelPricePerUnit(
        getCityOrDefaultFuelPrice(vehicle, currency, selectedCity)
      );
    } else if (currency !== 'INR') {
      setFuelPricePerUnit(CURRENCY_CONFIG[currency].defaultPrices[vehicle.fuelType]);
    }
  };

  const handleCurrencyChange = (newCurrency: CurrencyCode) => {
    setCurrency(newCurrency);
    setFuelPricePerUnit(
      getCityOrDefaultFuelPrice(selectedVehicle, newCurrency, selectedCity)
    );
  };

  const handleSelectCityPreset = (city: string) => {
    setSelectedCity(city);
    if (city !== 'Custom') {
      setFuelPricePerUnit(
        getCityOrDefaultFuelPrice(selectedVehicle, currency, city)
      );
    }
  };

  const handleFuelPriceManualChange = (price: number) => {
    setFuelPricePerUnit(price);
    setSelectedCity('Custom');
  };

  const calculation = useMemo(
    () =>
      calculateTripFuelCost({
        vehicle: selectedVehicle,
        distance,
        distanceUnit,
        isRoundTrip,
        drivingMode,
        customMileageKmPerUnit,
        fuelPricePerUnit,
        passengers,
      }),
    [
      selectedVehicle,
      distance,
      distanceUnit,
      isRoundTrip,
      drivingMode,
      customMileageKmPerUnit,
      fuelPricePerUnit,
      passengers,
    ]
  );

  const handleSaveTrip = (tripName: string) => {
    const newTrip: SavedTrip = {
      id: `trip-${Date.now()}`,
      name: tripName,
      createdAt: new Date().toISOString(),
      vehicleId: selectedVehicle.id,
      vehicleName: `${selectedVehicle.make} ${selectedVehicle.model}`,
      fuelType: selectedVehicle.fuelType,
      distance,
      distanceUnit,
      isRoundTrip,
      drivingMode,
      effectiveMileageKmPerUnit: calculation.effectiveMileageKmPerUnit,
      fuelPricePerUnit,
      currency,
      passengers,
      totalCost: calculation.totalCost,
      fuelRequiredUnits: calculation.fuelRequiredUnits,
    };
    setSavedTrips((prev) => [newTrip, ...prev]);
  };

  const handleLoadTrip = (trip: SavedTrip) => {
    const foundVehicle = allVehicles.find((v) => v.id === trip.vehicleId);
    if (foundVehicle) {
      setSelectedVehicleId(foundVehicle.id);
    }
    setCurrency(trip.currency);
    setDistance(trip.distance);
    setDistanceUnit(trip.distanceUnit);
    setIsRoundTrip(trip.isRoundTrip);
    setDrivingMode(trip.drivingMode);
    setCustomMileageKmPerUnit(trip.effectiveMileageKmPerUnit);
    setFuelPricePerUnit(trip.fuelPricePerUnit);
    setSelectedCity('Custom');
    setPassengers(trip.passengers);
    setActiveTab('calculator');
  };

  const handleDeleteTrip = (id: string) => {
    setSavedTrips((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSaveCustomVehicle = (vehicle: Vehicle) => {
    setCustomVehicles((prev) => [vehicle, ...prev]);
    handleSelectVehicle(vehicle);
    setActiveTab('calculator');
  };

  const handleDeleteCustomVehicle = (id: string) => {
    setCustomVehicles((prev) => prev.filter((v) => v.id !== id));
    if (selectedVehicleId === id) {
      handleSelectVehicle(VEHICLE_CATALOG[0]);
    }
  };

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.replaceState(null, '', `#${tab}`);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(getInitialTab());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleRouteComputed = useCallback(
    (route: MappedRouteSummary) => {
      setMappedRoute(route);
      if (route.distanceMeters > 0) {
        const syncedDistance = Number(
          metersToDistanceUnit(route.distanceMeters, distanceUnit).toFixed(1)
        );
        setDistance(syncedDistance);
      }
    },
    [distanceUnit]
  );

  const appShell = (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        savedTripsCount={savedTrips.length}
        onOpenCustomVehicleModal={() => setIsCustomModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'calculator' && (
          <CalculatorView
            vehicles={allVehicles}
            selectedVehicle={selectedVehicle}
            onSelectVehicle={handleSelectVehicle}
            onDeleteCustomVehicle={handleDeleteCustomVehicle}
            distance={distance}
            onDistanceChange={setDistance}
            distanceUnit={distanceUnit}
            onDistanceUnitChange={setDistanceUnit}
            efficiencyUnit={efficiencyUnit}
            onEfficiencyUnitChange={setEfficiencyUnit}
            currency={currency}
            onCurrencyChange={handleCurrencyChange}
            isRoundTrip={isRoundTrip}
            onRoundTripChange={setIsRoundTrip}
            drivingMode={drivingMode}
            onDrivingModeChange={setDrivingMode}
            customMileageKmPerUnit={customMileageKmPerUnit}
            onCustomMileageChange={setCustomMileageKmPerUnit}
            fuelPricePerUnit={fuelPricePerUnit}
            onFuelPriceChange={handleFuelPriceManualChange}
            selectedCity={selectedCity}
            onSelectCityPreset={handleSelectCityPreset}
            passengers={passengers}
            onPassengersChange={setPassengers}
            calculation={calculation}
            onSaveTrip={handleSaveTrip}
            onGoToCompare={() => {
              setCompareVehicleAId(selectedVehicle.id);
              handleTabChange('compare');
            }}
            mappedRoute={mappedRoute}
            onOpenRoutePlanner={() => handleTabChange('route')}
          />
        )}

        {activeTab === 'route' && (
          <RouteWeatherView
            apiKey={MAPS_API_KEY}
            vehicles={allVehicles}
            selectedVehicle={selectedVehicle}
            onSelectVehicle={handleSelectVehicle}
            distanceUnit={distanceUnit}
            efficiencyUnit={efficiencyUnit}
            currency={currency}
            isRoundTrip={isRoundTrip}
            onRoundTripChange={setIsRoundTrip}
            drivingMode={drivingMode}
            customMileageKmPerUnit={customMileageKmPerUnit}
            fuelPricePerUnit={fuelPricePerUnit}
            passengers={passengers}
            mappedRoute={mappedRoute}
            onRouteComputed={handleRouteComputed}
            onGoToCalculator={() => handleTabChange('calculator')}
          />
        )}

        {activeTab === 'directory' && (
          <VehicleDirectoryView
            vehicles={allVehicles}
            selectedVehicleId={selectedVehicle.id}
            currency={currency}
            efficiencyUnit={efficiencyUnit}
            selectedCity={selectedCity}
            onSelectForCalculator={(v) => {
              handleSelectVehicle(v);
              handleTabChange('calculator');
            }}
            onDeleteCustomVehicle={handleDeleteCustomVehicle}
          />
        )}

        {activeTab === 'compare' && (
          <CompareView
            vehicles={allVehicles}
            vehicleAId={compareVehicleAId}
            vehicleBId={compareVehicleBId}
            onChangeVehicleA={setCompareVehicleAId}
            onChangeVehicleB={setCompareVehicleBId}
            distance={distance}
            onDistanceChange={setDistance}
            distanceUnit={distanceUnit}
            isRoundTrip={isRoundTrip}
            onRoundTripChange={setIsRoundTrip}
            drivingMode={drivingMode}
            efficiencyUnit={efficiencyUnit}
            currency={currency}
            selectedCity={selectedCity}
            passengers={passengers}
          />
        )}

        {activeTab === 'trips' && (
          <SavedTripsView
            trips={savedTrips}
            onLoadTrip={handleLoadTrip}
            onDeleteTrip={handleDeleteTrip}
            onGoToCalculator={() => handleTabChange('calculator')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            FuelLedger · Indian Vehicle Fuel & Mileage Calculator (INR ₹)
          </span>
          <span>
            Averages reflect real-world driving conditions; adjust via Custom Avg or City Rate anytime.
          </span>
        </div>
      </footer>

      <CustomVehicleModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        onSaveVehicle={handleSaveCustomVehicle}
      />
    </div>
  );

  if (!MAPS_API_KEY) {
    return appShell;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} region="IN" language="en">
      {appShell}
    </APIProvider>
  );
}
