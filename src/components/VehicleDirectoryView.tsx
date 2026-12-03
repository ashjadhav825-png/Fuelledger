import React, { useMemo, useState } from 'react';
import { Calculator, Search, Trash2 } from 'lucide-react';
import {
  CurrencyCode,
  EfficiencyUnit,
  FuelType,
  Vehicle,
  VehicleCategory,
} from '../types/vehicle';
import {
  CURRENCY_CONFIG,
  convertKmplToDisplay,
  formatCurrency,
  getMileageLabel,
} from '../utils/fuelCalculations';
import { INDIAN_CITY_FUEL_PRESETS } from '../data/vehicles';

const CATEGORIES: Array<'All' | VehicleCategory> = [
  'All',
  'Car',
  'SUV',
  'Bike',
  'Scooter',
  'EV & Hybrid',
  'Truck & Van',
];

const FUEL_TYPES: Array<'All' | FuelType> = [
  'All',
  'Petrol',
  'Diesel',
  'CNG',
  'Electric',
];

type SortOption = 'name-asc' | 'mileage-desc' | 'cost-asc';

interface VehicleDirectoryViewProps {
  vehicles: Vehicle[];
  selectedVehicleId: string;
  currency: CurrencyCode;
  efficiencyUnit: EfficiencyUnit;
  selectedCity: string;
  onSelectForCalculator: (vehicle: Vehicle) => void;
  onDeleteCustomVehicle: (id: string) => void;
}

export const VehicleDirectoryView: React.FC<VehicleDirectoryViewProps> = ({
  vehicles,
  selectedVehicleId,
  currency,
  efficiencyUnit,
  selectedCity,
  onSelectForCalculator,
  onDeleteCustomVehicle,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | VehicleCategory>('All');
  const [fuelFilter, setFuelFilter] = useState<'All' | FuelType>('All');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');

  const cityPreset =
    INDIAN_CITY_FUEL_PRESETS.find((c) => c.city === selectedCity) ||
    INDIAN_CITY_FUEL_PRESETS[0];

  const getFuelRate = (fuelType: FuelType): number => {
    if (currency === 'INR') {
      return cityPreset[fuelType];
    }
    return CURRENCY_CONFIG[currency].defaultPrices[fuelType];
  };

  const getCostPer100Km = (v: Vehicle): number => {
    const rate = getFuelRate(v.fuelType);
    return (100 / v.combinedMileage) * rate;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (category !== 'All' && v.category !== category) return false;
      if (fuelFilter !== 'All' && v.fuelType !== fuelFilter) return false;
      if (q) {
        const text = `${v.make} ${v.model} ${v.category} ${v.fuelType} ${v.engineSpec}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'mileage-desc') {
        return b.combinedMileage - a.combinedMileage;
      }
      if (sortBy === 'cost-asc') {
        return getCostPer100Km(a) - getCostPer100Km(b);
      }
      return `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`);
    });
  }, [vehicles, search, category, fuelFilter, sortBy, currency, selectedCity]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            All Indian Vehicles & Mileage Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse {vehicles.length} cars, SUVs, bikes, scooters, EVs, and commercial vehicles with city, combined, and highway averages.
          </p>
        </div>
        <div className="text-xs font-mono-nums text-slate-500">
          Showing {filtered.length} vehicles
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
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

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <label htmlFor="directory-search" className="sr-only">
              Search vehicles
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="directory-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by brand, model, or engine (e.g. Tata, Royal Enfield, CNG)..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="directory-fuel-filter" className="sr-only">
              Filter by fuel type
            </label>
            <select
              id="directory-fuel-filter"
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value as 'All' | FuelType)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {FUEL_TYPES.map((ft) => (
                <option key={ft} value={ft}>
                  {ft === 'All' ? 'All Fuel Types' : ft}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="directory-sort" className="sr-only">
              Sort vehicles
            </label>
            <select
              id="directory-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="name-asc">Sort: Name (A–Z)</option>
              <option value="mileage-desc">Sort: Highest Mileage</option>
              <option value="cost-asc">Sort: Lowest Cost / 100 km</option>
            </select>
          </div>
        </div>
      </div>

      {/* High-Density Data Table */}
      {filtered.length > 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Vehicle Model</th>
                  <th className="py-3 px-4">Type · Fuel</th>
                  <th className="py-3 px-4 text-right">City Avg</th>
                  <th className="py-3 px-4 text-right">Combined Avg</th>
                  <th className="py-3 px-4 text-right">Highway Avg</th>
                  <th className="py-3 px-4 text-right">Cost / 100 km</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((v) => {
                  const unitLabel = getMileageLabel(v.fuelType, efficiencyUnit);
                  const cityVal = convertKmplToDisplay(
                    v.cityMileage,
                    v.fuelType,
                    efficiencyUnit
                  ).toFixed(1);
                  const combVal = convertKmplToDisplay(
                    v.combinedMileage,
                    v.fuelType,
                    efficiencyUnit
                  ).toFixed(1);
                  const hwyVal = convertKmplToDisplay(
                    v.highwayMileage,
                    v.fuelType,
                    efficiencyUnit
                  ).toFixed(1);
                  const cost100 = getCostPer100Km(v);
                  const isCurrent = v.id === selectedVehicleId;

                  return (
                    <tr
                      key={v.id}
                      className={`transition-colors ${
                        isCurrent ? 'bg-teal-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {v.make} {v.model}
                          {v.isCustom && (
                            <span className="ml-1.5 text-xs font-medium text-teal-700">
                              · Custom
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{v.engineSpec}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {v.category} · {v.fuelType}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums text-slate-700 whitespace-nowrap">
                        {cityVal} {unitLabel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums font-semibold text-slate-900 whitespace-nowrap">
                        {combVal} {unitLabel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums text-slate-700 whitespace-nowrap">
                        {hwyVal} {unitLabel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(cost100, currency, 0)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectForCalculator(v)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                              isCurrent
                                ? 'bg-teal-800 text-white'
                                : 'bg-slate-100 hover:bg-teal-800 text-slate-800 hover:text-white'
                            }`}
                          >
                            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isCurrent ? 'Active' : 'Calculate'}</span>
                          </button>
                          {v.isCustom && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomVehicle(v.id)}
                              aria-label={`Delete ${v.make} ${v.model}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            No vehicles found matching your current filters.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search term or switching category and fuel filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
              setFuelFilter('All');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
};
