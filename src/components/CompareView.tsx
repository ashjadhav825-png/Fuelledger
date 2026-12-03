import React, { useMemo } from 'react';
import {
  CurrencyCode,
  DistanceUnit,
  DrivingMode,
  EfficiencyUnit,
  FuelType,
  Vehicle,
} from '../types/vehicle';
import { INDIAN_CITY_FUEL_PRESETS } from '../data/vehicles';
import {
  CURRENCY_CONFIG,
  calculateTripFuelCost,
  convertKmplToDisplay,
  formatCurrency,
  getFuelUnitLabel,
  getMileageLabel,
} from '../utils/fuelCalculations';

const QUICK_COMPARE_PAIRS = [
  {
    label: 'Swift Petrol vs WagonR CNG',
    aId: 'maruti-swift',
    bId: 'maruti-wagonr-cng',
  },
  {
    label: 'Creta Petrol vs Creta Diesel',
    aId: 'hyundai-creta-petrol',
    bId: 'hyundai-creta-diesel',
  },
  {
    label: 'Activa 6G vs Ather 450X EV',
    aId: 'honda-activa-6g',
    bId: 'ather-450x',
  },
  {
    label: 'Nexon Petrol vs Nexon.ev 45',
    aId: 'tata-nexon-petrol',
    bId: 'tata-nexon-ev',
  },
  {
    label: 'Classic 350 vs Splendor Plus',
    aId: 're-classic-350',
    bId: 'hero-splendor',
  },
];

interface CompareViewProps {
  vehicles: Vehicle[];
  vehicleAId: string;
  vehicleBId: string;
  onChangeVehicleA: (id: string) => void;
  onChangeVehicleB: (id: string) => void;
  distance: number;
  onDistanceChange: (distance: number) => void;
  distanceUnit: DistanceUnit;
  isRoundTrip: boolean;
  onRoundTripChange: (roundTrip: boolean) => void;
  drivingMode: DrivingMode;
  efficiencyUnit: EfficiencyUnit;
  currency: CurrencyCode;
  selectedCity: string;
  passengers: number;
}

export const CompareView: React.FC<CompareViewProps> = ({
  vehicles,
  vehicleAId,
  vehicleBId,
  onChangeVehicleA,
  onChangeVehicleB,
  distance,
  onDistanceChange,
  distanceUnit,
  isRoundTrip,
  onRoundTripChange,
  drivingMode,
  efficiencyUnit,
  currency,
  selectedCity,
  passengers,
}) => {
  const vehicleA =
    vehicles.find((v) => v.id === vehicleAId) || vehicles[0];
  const vehicleB =
    vehicles.find((v) => v.id === vehicleBId) || vehicles[1] || vehicles[0];

  const cityPreset =
    INDIAN_CITY_FUEL_PRESETS.find((c) => c.city === selectedCity) ||
    INDIAN_CITY_FUEL_PRESETS[0];

  const getRate = (fuelType: FuelType): number => {
    if (currency === 'INR') return cityPreset[fuelType];
    return CURRENCY_CONFIG[currency].defaultPrices[fuelType];
  };

  const effectiveMode: DrivingMode =
    drivingMode === 'custom' ? 'combined' : drivingMode;

  const resultA = useMemo(
    () =>
      calculateTripFuelCost({
        vehicle: vehicleA,
        distance,
        distanceUnit,
        isRoundTrip,
        drivingMode: effectiveMode,
        fuelPricePerUnit: getRate(vehicleA.fuelType),
        passengers,
      }),
    [vehicleA, distance, distanceUnit, isRoundTrip, effectiveMode, currency, selectedCity, passengers]
  );

  const resultB = useMemo(
    () =>
      calculateTripFuelCost({
        vehicle: vehicleB,
        distance,
        distanceUnit,
        isRoundTrip,
        drivingMode: effectiveMode,
        fuelPricePerUnit: getRate(vehicleB.fuelType),
        passengers,
      }),
    [vehicleB, distance, distanceUnit, isRoundTrip, effectiveMode, currency, selectedCity, passengers]
  );

  const tripDiff = Math.abs(resultA.totalCost - resultB.totalCost);
  const annualDiff = Math.abs(
    resultA.annualCommuteCost - resultB.annualCommuteCost
  );
  const cheaperVehicle =
    resultA.totalCost < resultB.totalCost
      ? vehicleA
      : resultB.totalCost < resultA.totalCost
        ? vehicleB
        : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Side-by-Side Vehicle Fuel Comparison
          </h1>
          <p className="mt-1 text-sm text-slate-600 font-mono-nums">
            Comparing on {resultA.effectiveDisplayDistance.toFixed(0)} {distanceUnit}{' '}
            ({isRoundTrip ? 'Round Trip' : 'One-Way'}) · {effectiveMode} driving ·{' '}
            {currency === 'INR' ? `${cityPreset.city} fuel rates` : CURRENCY_CONFIG[currency].label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="compare-distance-input"
              className="text-xs font-medium text-slate-500"
            >
              One-Way ({distanceUnit})
            </label>
            <input
              id="compare-distance-input"
              type="number"
              min="1"
              value={distance || ''}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onDistanceChange(Number.isNaN(val) ? 0 : Math.max(0, val));
              }}
              className="w-24 h-9 px-2.5 font-mono-nums text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isRoundTrip}
            onClick={() => onRoundTripChange(!isRoundTrip)}
            className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              isRoundTrip
                ? 'bg-teal-50 border-teal-700 text-teal-900'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Round Trip: {isRoundTrip ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Quick Comparison Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 mr-1">
          Popular comparisons:
        </span>
        {QUICK_COMPARE_PAIRS.map((pair) => (
          <button
            key={pair.label}
            type="button"
            onClick={() => {
              onChangeVehicleA(pair.aId);
              onChangeVehicleB(pair.bId);
            }}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:border-teal-700 hover:text-teal-800 text-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            {pair.label}
          </button>
        ))}
      </div>

      {/* Savings Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Cost Comparison Outcome
          </div>
          {cheaperVehicle ? (
            <p className="mt-1 font-display text-lg font-semibold text-slate-900">
              {cheaperVehicle.make} {cheaperVehicle.model} saves{' '}
              <span className="font-mono-nums text-teal-800">
                {formatCurrency(tripDiff, currency)}
              </span>{' '}
              per trip
            </p>
          ) : (
            <p className="mt-1 font-display text-lg font-semibold text-slate-900">
              Both vehicles have the exact same fuel cost for this trip.
            </p>
          )}
        </div>
        {cheaperVehicle && (
          <div className="sm:text-right">
            <div className="text-xs text-slate-500">Annual Commute Savings (260 days)</div>
            <div className="font-mono-nums text-xl font-semibold text-teal-800">
              {formatCurrency(annualDiff, currency, 0)} / year
            </div>
          </div>
        )}
      </div>

      {/* Two-Column Vehicle Selectors + Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          {
            slot: 'Vehicle A',
            vehicle: vehicleA,
            result: resultA,
            onChange: onChangeVehicleA,
            isCheaper: cheaperVehicle?.id === vehicleA.id,
          },
          {
            slot: 'Vehicle B',
            vehicle: vehicleB,
            result: resultB,
            onChange: onChangeVehicleB,
            isCheaper: cheaperVehicle?.id === vehicleB.id,
          },
        ].map(({ slot, vehicle, result, onChange, isCheaper }) => {
          const fuelUnit = getFuelUnitLabel(vehicle.fuelType);
          const mileageLabel = getMileageLabel(vehicle.fuelType, efficiencyUnit);
          const avgDisplay = convertKmplToDisplay(
            result.effectiveMileageKmPerUnit,
            vehicle.fuelType,
            efficiencyUnit
          ).toFixed(1);
          const rate = getRate(vehicle.fuelType);

          return (
            <div
              key={slot}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor={`compare-select-${slot}`}
                    className="text-xs font-medium text-slate-500"
                  >
                    {slot}
                  </label>
                  {isCheaper && (
                    <span className="text-xs font-semibold text-teal-800">
                      Lower Cost Option
                    </span>
                  )}
                </div>
                <select
                  id={`compare-select-${slot}`}
                  value={vehicle.id}
                  onChange={(e) => onChange(e.target.value)}
                  className="w-full h-11 px-3 text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make} {v.model} ({v.category} · {v.fuelType})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">
                  {vehicle.category} · {vehicle.fuelType} · {vehicle.engineSpec}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-500">Trip Fuel Cost</div>
                <div className="mt-1 font-mono-nums text-3xl font-semibold text-slate-900">
                  {formatCurrency(result.totalCost, currency)}
                </div>
              </div>

              <dl className="divide-y divide-slate-100 border-t border-slate-200 text-sm">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Mileage Average</dt>
                  <dd className="font-mono-nums font-medium text-slate-900">
                    {avgDisplay} {mileageLabel}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Fuel Rate</dt>
                  <dd className="font-mono-nums text-slate-800">
                    {formatCurrency(rate, currency)} / {fuelUnit}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Fuel Needed</dt>
                  <dd className="font-mono-nums text-slate-900">
                    {result.fuelRequiredUnits.toFixed(2)} {fuelUnit}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Cost per {distanceUnit}</dt>
                  <dd className="font-mono-nums font-medium text-slate-900">
                    {formatCurrency(result.costPerDisplayUnit, currency)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Monthly Commute (22d)</dt>
                  <dd className="font-mono-nums font-medium text-slate-900">
                    {formatCurrency(result.monthlyCommuteCost, currency, 0)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Annual Commute (260d)</dt>
                  <dd className="font-mono-nums font-semibold text-slate-900">
                    {formatCurrency(result.annualCommuteCost, currency, 0)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Est. CO₂ Emissions</dt>
                  <dd className="font-mono-nums text-slate-700">
                    {result.estimatedCo2Kg.toFixed(1)} kg
                  </dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
};
