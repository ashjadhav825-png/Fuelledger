import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  Car,
  Check,
  MapPin,
  Scale,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CurrencyCode,
  DistanceUnit,
  DrivingMode,
  EfficiencyUnit,
  FuelType,
  TripCalculationResult,
  Vehicle,
  VehicleCategory,
} from '../types/vehicle';
import { INDIAN_CITY_FUEL_PRESETS } from '../data/vehicles';
import {
  CURRENCY_CONFIG,
  convertDisplayToKmpl,
  convertKmplToDisplay,
  formatCurrency,
  getFuelUnitLabel,
  getMileageLabel,
  getVehicleMileageForMode,
} from '../utils/fuelCalculations';
import { formatDurationMillis, metersToDistanceUnit } from '../utils/weatherRouteUtils';
import type { MappedRouteSummary } from './RouteWeatherView';

const CATEGORIES: Array<'All' | VehicleCategory> = [
  'All',
  'Car',
  'SUV',
  'Bike',
  'Scooter',
  'EV & Hybrid',
  'Truck & Van',
];

const TRIP_PRESETS_KM = [
  { label: '20 km · Office Commute', km: 20 },
  { label: '60 km · Metro Cross-City', km: 60 },
  { label: '150 km · Mumbai–Pune', km: 150 },
  { label: '350 km · Highway Run', km: 350 },
];

interface CalculatorViewProps {
  vehicles: Vehicle[];
  selectedVehicle: Vehicle;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onDeleteCustomVehicle?: (id: string) => void;
  distance: number;
  onDistanceChange: (distance: number) => void;
  distanceUnit: DistanceUnit;
  onDistanceUnitChange: (unit: DistanceUnit) => void;
  efficiencyUnit: EfficiencyUnit;
  onEfficiencyUnitChange: (unit: EfficiencyUnit) => void;
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  isRoundTrip: boolean;
  onRoundTripChange: (roundTrip: boolean) => void;
  drivingMode: DrivingMode;
  onDrivingModeChange: (mode: DrivingMode) => void;
  customMileageKmPerUnit: number;
  onCustomMileageChange: (kmpl: number) => void;
  fuelPricePerUnit: number;
  onFuelPriceChange: (price: number) => void;
  selectedCity: string;
  onSelectCityPreset: (city: string) => void;
  passengers: number;
  onPassengersChange: (count: number) => void;
  calculation: TripCalculationResult;
  onSaveTrip: (tripName: string) => void;
  onGoToCompare: () => void;
  mappedRoute?: MappedRouteSummary | null;
  onOpenRoutePlanner?: () => void;
}

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  vehicles,
  selectedVehicle,
  onSelectVehicle,
  onDeleteCustomVehicle,
  distance,
  onDistanceChange,
  distanceUnit,
  onDistanceUnitChange,
  efficiencyUnit,
  onEfficiencyUnitChange,
  currency,
  onCurrencyChange,
  isRoundTrip,
  onRoundTripChange,
  drivingMode,
  onDrivingModeChange,
  customMileageKmPerUnit,
  onCustomMileageChange,
  fuelPricePerUnit,
  onFuelPriceChange,
  selectedCity,
  onSelectCityPreset,
  passengers,
  onPassengersChange,
  calculation,
  onSaveTrip,
  onGoToCompare,
  mappedRoute,
  onOpenRoutePlanner,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | VehicleCategory>('All');
  const [brandFilter, setBrandFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [tripNameInput, setTripNameInput] = useState('');
  const [tripSavedFeedback, setTripSavedFeedback] = useState(false);

  const availableBrands = useMemo(() => {
    const base =
      categoryFilter === 'All'
        ? vehicles
        : vehicles.filter((v) => v.category === categoryFilter);
    const brands = Array.from(new Set(base.map((v) => v.make))).sort();
    return ['All', ...brands];
  }, [vehicles, categoryFilter]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (categoryFilter !== 'All' && v.category !== categoryFilter) return false;
      if (brandFilter !== 'All' && v.make !== brandFilter) return false;
      if (q) {
        const hay = `${v.make} ${v.model} ${v.category} ${v.fuelType} ${v.engineSpec}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vehicles, categoryFilter, brandFilter, searchQuery]);

  const fuelUnit = getFuelUnitLabel(selectedVehicle.fuelType);
  const mileageLabel = getMileageLabel(selectedVehicle.fuelType, efficiencyUnit);
  const activeMileageDisplay = convertKmplToDisplay(
    calculation.effectiveMileageKmPerUnit,
    selectedVehicle.fuelType,
    efficiencyUnit
  );

  const customMileageDisplayValue = Number(
    convertKmplToDisplay(
      customMileageKmPerUnit,
      selectedVehicle.fuelType,
      efficiencyUnit
    ).toFixed(1)
  );

  const handleCategoryChange = (cat: 'All' | VehicleCategory) => {
    setCategoryFilter(cat);
    setBrandFilter('All');
  };

  const handleSaveTripSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      tripNameInput.trim() ||
      `${selectedVehicle.make} ${selectedVehicle.model} (${distance} ${distanceUnit})`;
    onSaveTrip(label);
    setTripNameInput('');
    setTripSavedFeedback(true);
    setTimeout(() => setTripSavedFeedback(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Unit/Currency Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Indian Vehicle Fuel Cost Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Select any Indian car, SUV, bike, scooter, EV, or commercial vehicle to compute exact trip, commute, and annual fuel costs in INR or other currencies.
          </p>
        </div>

        {/* Regional & Unit Preferences */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="currency-select"
              className="text-xs font-medium text-slate-500"
            >
              Currency
            </label>
            <select
              id="currency-select"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {Object.entries(CURRENCY_CONFIG).map(([code, cfg]) => (
                <option key={code} value={code}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor="distance-unit-select"
              className="text-xs font-medium text-slate-500"
            >
              Distance
            </label>
            <select
              id="distance-unit-select"
              value={distanceUnit}
              onChange={(e) => onDistanceUnitChange(e.target.value as DistanceUnit)}
              className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="km">Kilometers (km)</option>
              <option value="mi">Miles (mi)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor="efficiency-unit-select"
              className="text-xs font-medium text-slate-500"
            >
              Mileage
            </label>
            <select
              id="efficiency-unit-select"
              value={efficiencyUnit}
              onChange={(e) => onEfficiencyUnitChange(e.target.value as EfficiencyUnit)}
              className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="kmpl">km/L</option>
              <option value="mpg">MPG (US)</option>
              <option value="l100km">L/100km</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Vehicle Selection & Trip Parameters */}
        <div className="lg:col-span-7 space-y-6">
          {/* Vehicle Selector Surface */}
          <section
            aria-labelledby="vehicle-selection-heading"
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                id="vehicle-selection-heading"
                className="font-display text-base font-semibold text-slate-900"
              >
                01. Choose Vehicle Model & Type
              </h2>
              <span className="text-xs font-mono-nums text-slate-500 whitespace-nowrap shrink-0">
                {filteredVehicles.length} of {vehicles.length} models
              </span>
            </div>

            {/* Category Filter Tabs */}
            <div
              role="group"
              aria-label="Filter by vehicle category"
              className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg"
            >
              {CATEGORIES.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Search & Brand Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 relative">
                <label htmlFor="vehicle-search-input" className="sr-only">
                  Search vehicle by name
                </label>
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="vehicle-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search e.g. Swift, Classic 350, Activa, Creta..."
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="sm:col-span-5">
                <label htmlFor="brand-filter-select" className="sr-only">
                  Filter by brand
                </label>
                <select
                  id="brand-filter-select"
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  {availableBrands.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand === 'All' ? 'All Brands / Makes' : brand}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Primary Vehicle Dropdown */}
            <div>
              <label
                htmlFor="vehicle-model-select"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Select Vehicle ({filteredVehicles.length} matching)
              </label>
              <select
                id="vehicle-model-select"
                value={
                  filteredVehicles.some((v) => v.id === selectedVehicle.id)
                    ? selectedVehicle.id
                    : ''
                }
                onChange={(e) => {
                  const found = vehicles.find((v) => v.id === e.target.value);
                  if (found) onSelectVehicle(found);
                }}
                className="w-full h-11 px-3 text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {!filteredVehicles.some((v) => v.id === selectedVehicle.id) && (
                  <option value="">
                    Current: {selectedVehicle.make} {selectedVehicle.model} (outside filter)
                  </option>
                )}
                {filteredVehicles.map((v) => {
                  const avgDisplay = convertKmplToDisplay(
                    v.combinedMileage,
                    v.fuelType,
                    efficiencyUnit
                  ).toFixed(1);
                  const unitStr = getMileageLabel(v.fuelType, efficiencyUnit);
                  return (
                    <option key={v.id} value={v.id}>
                      {v.make} {v.model} · {v.category} · {v.fuelType} · {avgDisplay} {unitStr}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Quick-Pick Filtered Vehicle List (Scrollable compact rows) */}
            {filteredVehicles.length > 0 ? (
              <div
                aria-label="Quick pick matching vehicles"
                className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100"
              >
                {filteredVehicles.map((v) => {
                  const isSelected = v.id === selectedVehicle.id;
                  const avgDisplay = convertKmplToDisplay(
                    v.combinedMileage,
                    v.fuelType,
                    efficiencyUnit
                  ).toFixed(1);
                  const unitStr = getMileageLabel(v.fuelType, efficiencyUnit);
                  return (
                    <div
                      key={v.id}
                      className={`flex items-center justify-between gap-3 px-3 py-2 text-sm transition-colors ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectVehicle(v)}
                        className="flex-1 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-medium truncate ${
                              isSelected ? 'text-teal-900' : 'text-slate-900'
                            }`}
                          >
                            {v.make} {v.model}
                          </span>
                          {v.isCustom && (
                            <span className="text-xs text-teal-700 font-medium">
                              · Custom
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {v.category} · {v.fuelType} · {v.engineSpec}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-nums text-xs font-semibold text-slate-800">
                          {avgDisplay} {unitStr}
                        </span>
                        {v.isCustom && onDeleteCustomVehicle && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomVehicle(v.id)}
                            aria-label={`Delete custom vehicle ${v.make} ${v.model}`}
                            className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center border border-slate-200 rounded-lg bg-slate-50">
                <p className="text-sm text-slate-600">
                  No vehicles match "{searchQuery}".
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('All');
                    setBrandFilter('All');
                    setSearchQuery('');
                  }}
                  className="mt-2 text-xs font-medium text-teal-800 hover:underline"
                >
                  Clear filters
                </button>
              </div>
            )}

            {/* Selected Vehicle Profile Summary Strip */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                  <Car className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-semibold text-slate-900 truncate">
                    {selectedVehicle.make} {selectedVehicle.model}
                  </div>
                  <div className="text-xs text-slate-500">
                    {selectedVehicle.category} · {selectedVehicle.fuelType} ·{' '}
                    {selectedVehicle.engineSpec} · Tank {selectedVehicle.tankCapacity}{' '}
                    {fuelUnit}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div>
                  <div className="text-slate-500">City</div>
                  <div className="font-mono-nums font-semibold text-slate-800">
                    {convertKmplToDisplay(
                      selectedVehicle.cityMileage,
                      selectedVehicle.fuelType,
                      efficiencyUnit
                    ).toFixed(1)}{' '}
                    {mileageLabel}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Combined</div>
                  <div className="font-mono-nums font-semibold text-slate-900">
                    {convertKmplToDisplay(
                      selectedVehicle.combinedMileage,
                      selectedVehicle.fuelType,
                      efficiencyUnit
                    ).toFixed(1)}{' '}
                    {mileageLabel}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Highway</div>
                  <div className="font-mono-nums font-semibold text-slate-800">
                    {convertKmplToDisplay(
                      selectedVehicle.highwayMileage,
                      selectedVehicle.fuelType,
                      efficiencyUnit
                    ).toFixed(1)}{' '}
                    {mileageLabel}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Trip Distance, Driving Mode & Fuel Rate Surface */}
          <section
            aria-labelledby="trip-inputs-heading"
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <h2
              id="trip-inputs-heading"
              className="font-display text-base font-semibold text-slate-900"
            >
              02. Trip Distance, Average & Fuel Rate
            </h2>

            {/* Driving Mode Selector */}
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Mileage Condition
              </span>
              <div
                role="group"
                aria-label="Driving condition mileage mode"
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg"
              >
                {(
                  [
                    { id: 'combined', label: 'Combined' },
                    { id: 'city', label: 'City Traffic' },
                    { id: 'highway', label: 'Highway' },
                    { id: 'custom', label: 'Custom Avg' },
                  ] as const
                ).map((mode) => {
                  const active = drivingMode === mode.id;
                  const modeAvg =
                    mode.id === 'custom'
                      ? customMileageDisplayValue
                      : convertKmplToDisplay(
                          getVehicleMileageForMode(selectedVehicle, mode.id),
                          selectedVehicle.fuelType,
                          efficiencyUnit
                        ).toFixed(1);
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onDrivingModeChange(mode.id)}
                      aria-pressed={active}
                      className={`px-3 py-2 text-left rounded-md transition-colors ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <div className="text-xs font-medium whitespace-nowrap">
                        {mode.label}
                      </div>
                      <div className="font-mono-nums text-xs text-slate-500 mt-0.5">
                        {modeAvg} {mileageLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {drivingMode === 'custom' && (
                <div className="mt-3">
                  <label
                    htmlFor="custom-mileage-input"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Custom Vehicle Average ({mileageLabel})
                  </label>
                  <input
                    id="custom-mileage-input"
                    type="number"
                    min="0.5"
                    max="200"
                    step="0.1"
                    value={customMileageDisplayValue || ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!Number.isNaN(val) && val > 0) {
                        onCustomMileageChange(
                          convertDisplayToKmpl(
                            val,
                            selectedVehicle.fuelType,
                            efficiencyUnit
                          )
                        );
                      } else if (e.target.value === '') {
                        onCustomMileageChange(0.1);
                      }
                    }}
                    className="w-full sm:w-56 h-10 px-3 font-mono-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>
              )}
            </div>

            {/* Distance + Round Trip */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-7">
                <label
                  htmlFor="distance-input"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  One-Way Distance ({distanceUnit})
                </label>
                <div className="relative">
                  <input
                    id="distance-input"
                    type="number"
                    min="0"
                    step="1"
                    value={distance || ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onDistanceChange(Number.isNaN(val) ? 0 : Math.max(0, val));
                    }}
                    className="w-full h-11 pl-3 pr-12 font-mono-nums text-base font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500">
                    {distanceUnit}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isRoundTrip}
                  onClick={() => onRoundTripChange(!isRoundTrip)}
                  className={`w-full h-11 px-3.5 rounded-lg border text-sm font-medium flex items-center justify-between transition-colors ${
                    isRoundTrip
                      ? 'bg-teal-50 border-teal-700 text-teal-900'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                    <span>Round Trip (×2)</span>
                  </span>
                  <span className="font-mono-nums text-xs font-semibold">
                    {isRoundTrip ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>

            {/* Distance Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              {TRIP_PRESETS_KM.map((preset) => {
                const displayVal =
                  distanceUnit === 'mi'
                    ? Math.round(preset.km / 1.60934)
                    : preset.km;
                return (
                  <button
                    key={preset.km}
                    type="button"
                    onClick={() => onDistanceChange(displayVal)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                );
              })}

              {onOpenRoutePlanner && (
                <button
                  type="button"
                  onClick={onOpenRoutePlanner}
                  className="px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Plan on Map & Check Weather</span>
                </button>
              )}
            </div>

            {mappedRoute && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900">
                    {mappedRoute.originLabel.split(',')[0]} →{' '}
                    {mappedRoute.destinationLabel.split(',')[0]}
                  </span>
                  <span className="text-slate-600 font-mono-nums ml-2">
                    {metersToDistanceUnit(
                      mappedRoute.distanceMeters,
                      distanceUnit
                    ).toFixed(1)}{' '}
                    {distanceUnit} · {formatDurationMillis(mappedRoute.durationMillis)}
                  </span>
                  {mappedRoute.destinationWeather?.current?.temperature?.degrees !==
                    undefined && (
                    <span className="text-teal-800 font-medium ml-2">
                      ·{' '}
                      {Math.round(
                        mappedRoute.destinationWeather.current.temperature.degrees
                      )}
                      °C{' '}
                      {mappedRoute.destinationWeather.current.weatherCondition
                        ?.description?.text || ''}
                    </span>
                  )}
                </div>
                {onOpenRoutePlanner && (
                  <button
                    type="button"
                    onClick={onOpenRoutePlanner}
                    className="text-teal-800 font-semibold hover:underline shrink-0"
                  >
                    View Map & Weather
                  </button>
                )}
              </div>
            )}

            {/* Fuel Rate & Indian City Presets */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="fuel-price-input"
                    className="block text-xs font-medium text-slate-600 mb-1.5"
                  >
                    {selectedVehicle.fuelType} Price ({CURRENCY_CONFIG[currency].symbol} per{' '}
                    {fuelUnit})
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">
                      {CURRENCY_CONFIG[currency].symbol}
                    </span>
                    <input
                      id="fuel-price-input"
                      type="number"
                      min="0"
                      step="0.1"
                      value={fuelPricePerUnit || ''}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onFuelPriceChange(Number.isNaN(val) ? 0 : Math.max(0, val));
                      }}
                      className="w-full h-11 pl-7 pr-14 font-mono-nums text-base font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                      /{fuelUnit}
                    </span>
                  </div>
                </div>

                {currency === 'INR' && (
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="indian-city-select"
                      className="block text-xs font-medium text-slate-600 mb-1.5"
                    >
                      Indian City Rate
                    </label>
                    <select
                      id="indian-city-select"
                      value={selectedCity}
                      onChange={(e) => onSelectCityPreset(e.target.value)}
                      className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    >
                      {INDIAN_CITY_FUEL_PRESETS.map((c) => (
                        <option key={c.city} value={c.city}>
                          {c.city} (₹
                          {c[selectedVehicle.fuelType as FuelType].toFixed(2)})
                        </option>
                      ))}
                      <option value="Custom">Custom Price</option>
                    </select>
                  </div>
                )}

                <div className={currency === 'INR' ? 'sm:col-span-3' : 'sm:col-span-7'}>
                  <label
                    htmlFor="passengers-select"
                    className="block text-xs font-medium text-slate-600 mb-1.5"
                  >
                    Split Riders
                  </label>
                  <select
                    id="passengers-select"
                    value={passengers}
                    onChange={(e) => onPassengersChange(Number(e.target.value))}
                    className="w-full h-11 px-3 text-sm font-mono-nums bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                      <option key={num} value={num}>
                        {num} {num === 1 ? 'Person' : 'People'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Live Fuel Cost Breakdown */}
        <aside
          aria-labelledby="cost-summary-heading"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-22"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="cost-summary-heading"
                className="text-xs font-medium text-slate-500"
              >
                Estimated Trip Fuel Cost
              </h2>
              <div
                data-testid="total-fuel-cost"
                className="mt-1 font-mono-nums text-4xl font-semibold tracking-tight text-slate-900"
              >
                {formatCurrency(calculation.totalCost, currency)}
              </div>
              <p className="mt-1 text-xs text-slate-600 font-mono-nums">
                {calculation.fuelRequiredUnits.toFixed(2)} {fuelUnit} {selectedVehicle.fuelType}{' '}
                · {calculation.effectiveDisplayDistance.toFixed(0)} {distanceUnit} ·{' '}
                {activeMileageDisplay.toFixed(1)} {mileageLabel}
              </p>
            </div>
          </div>

          {/* Key Cost & Fuel Metrics */}
          <dl className="divide-y divide-slate-100 border-y border-slate-200">
            <div className="py-3 flex items-center justify-between text-sm">
              <dt className="text-slate-600">
                Running Cost per {distanceUnit}
              </dt>
              <dd
                data-testid="cost-per-unit"
                className="font-mono-nums font-semibold text-slate-900"
              >
                {formatCurrency(calculation.costPerDisplayUnit, currency)} / {distanceUnit}
              </dd>
            </div>

            <div className="py-3 flex items-center justify-between text-sm">
              <dt className="text-slate-600">
                Fuel / Energy Required
              </dt>
              <dd
                data-testid="fuel-required"
                className="font-mono-nums font-semibold text-slate-900"
              >
                {calculation.fuelRequiredUnits.toFixed(2)} {fuelUnit}
                <span className="text-xs font-normal text-slate-500 ml-1.5">
                  ({Math.min(999, calculation.tankPercentageUsed).toFixed(1)}% of{' '}
                  {selectedVehicle.tankCapacity} {fuelUnit})
                </span>
              </dd>
            </div>

            <div className="py-3 flex items-center justify-between text-sm">
              <dt className="text-slate-600">
                Cost per Rider ({passengers})
              </dt>
              <dd className="font-mono-nums font-semibold text-teal-800">
                {formatCurrency(calculation.costPerPassenger, currency)}
              </dd>
            </div>

            <div className="py-3 flex items-center justify-between text-sm">
              <dt className="text-slate-600">Est. CO₂ Footprint</dt>
              <dd className="font-mono-nums font-medium text-slate-700">
                {calculation.estimatedCo2Kg.toFixed(1)} kg CO₂
              </dd>
            </div>
          </dl>

          {/* Daily Commute Projections */}
          <div>
            <h3 className="text-xs font-medium text-slate-500 mb-2.5">
              If Repeated Daily (Commute Projection)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
                <div className="text-xs text-slate-500">Monthly (22 days)</div>
                <div className="mt-1 font-mono-nums text-lg font-semibold text-slate-900">
                  {formatCurrency(calculation.monthlyCommuteCost, currency, 0)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
                <div className="text-xs text-slate-500">Annual (260 days)</div>
                <div className="mt-1 font-mono-nums text-lg font-semibold text-slate-900">
                  {formatCurrency(calculation.annualCommuteCost, currency, 0)}
                </div>
              </div>
            </div>
          </div>

          {/* Save Trip Form */}
          <form onSubmit={handleSaveTripSubmit} className="pt-2 space-y-2.5">
            <label
              htmlFor="save-trip-name"
              className="block text-xs font-medium text-slate-600"
            >
              Save Calculation to Trip Ledger
            </label>
            <div className="flex gap-2">
              <input
                id="save-trip-name"
                type="text"
                value={tripNameInput}
                onChange={(e) => setTripNameInput(e.target.value)}
                placeholder="e.g. Daily Office Run"
                className="flex-1 min-w-0 h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {tripSavedFeedback ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Save Trip</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Quick Jump to Compare */}
          <button
            type="button"
            onClick={onGoToCompare}
            className="w-full h-10 px-4 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Scale className="w-4 h-4 text-teal-800 shrink-0" aria-hidden="true" />
            <span className="truncate">Compare Against Another Vehicle</span>
          </button>
        </aside>
      </div>
    </div>
  );
};
