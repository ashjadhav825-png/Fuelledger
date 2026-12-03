import React, { useState } from 'react';
import { X } from 'lucide-react';
import { FuelType, Vehicle, VehicleCategory } from '../types/vehicle';
import { getFuelUnitLabel, validateCustomVehicle } from '../utils/fuelCalculations';

const CATEGORIES: VehicleCategory[] = [
  'Car',
  'SUV',
  'Bike',
  'Scooter',
  'EV & Hybrid',
  'Truck & Van',
];

const FUEL_TYPES: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric'];

interface CustomVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveVehicle: (vehicle: Vehicle) => void;
}

export const CustomVehicleModal: React.FC<CustomVehicleModalProps> = ({
  isOpen,
  onClose,
  onSaveVehicle,
}) => {
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState<VehicleCategory>('Car');
  const [fuelType, setFuelType] = useState<FuelType>('Petrol');
  const [combinedMileage, setCombinedMileage] = useState('');
  const [cityMileage, setCityMileage] = useState('');
  const [highwayMileage, setHighwayMileage] = useState('');
  const [tankCapacity, setTankCapacity] = useState('40');
  const [engineSpec, setEngineSpec] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const fuelUnit = getFuelUnitLabel(fuelType);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCombined = parseFloat(combinedMileage);
    const parsedTank = parseFloat(tankCapacity);

    const validationErrors = validateCustomVehicle({
      make,
      model,
      combinedMileage: parsedCombined,
      tankCapacity: parsedTank,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const parsedCity = parseFloat(cityMileage);
    const parsedHighway = parseFloat(highwayMileage);

    const newVehicle: Vehicle = {
      id: `custom-${Date.now()}`,
      make: make.trim(),
      model: model.trim(),
      category,
      fuelType,
      combinedMileage: parsedCombined,
      cityMileage:
        !Number.isNaN(parsedCity) && parsedCity > 0
          ? parsedCity
          : Number((parsedCombined * 0.85).toFixed(1)),
      highwayMileage:
        !Number.isNaN(parsedHighway) && parsedHighway > 0
          ? parsedHighway
          : Number((parsedCombined * 1.15).toFixed(1)),
      tankCapacity: parsedTank,
      engineSpec: engineSpec.trim() || `${fuelType} Custom`,
      isCustom: true,
    };

    onSaveVehicle(newVehicle);
    setMake('');
    setModel('');
    setCombinedMileage('');
    setCityMileage('');
    setHighwayMileage('');
    setTankCapacity('40');
    setEngineSpec('');
    setErrors({});
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-vehicle-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2
            id="custom-vehicle-modal-title"
            className="font-display text-lg font-semibold text-slate-900"
          >
            Add Custom Vehicle
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="custom-make"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Brand / Make *
              </label>
              <input
                id="custom-make"
                type="text"
                value={make}
                onChange={(e) => {
                  setMake(e.target.value);
                  setErrors((prev) => ({ ...prev, make: '' }));
                }}
                placeholder="e.g. Maruti, Bajaj, Ather"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {errors.make && (
                <p className="mt-1 text-xs text-red-600">{errors.make}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="custom-model"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Model Name *
              </label>
              <input
                id="custom-model"
                type="text"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setErrors((prev) => ({ ...prev, model: '' }));
                }}
                placeholder="e.g. Jimny Alpha, Bullet 350"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {errors.model && (
                <p className="mt-1 text-xs text-red-600">{errors.model}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="custom-category"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Vehicle Category
              </label>
              <select
                id="custom-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="custom-fuel"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Fuel Type
              </label>
              <select
                id="custom-fuel"
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value as FuelType)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {FUEL_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {ft}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="custom-combined-mileage"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Combined Avg (km/{fuelUnit}) *
              </label>
              <input
                id="custom-combined-mileage"
                type="number"
                step="0.1"
                min="0.5"
                value={combinedMileage}
                onChange={(e) => {
                  setCombinedMileage(e.target.value);
                  setErrors((prev) => ({ ...prev, combinedMileage: '' }));
                }}
                placeholder="e.g. 18.5"
                className="w-full h-10 px-3 font-mono-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {errors.combinedMileage && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.combinedMileage}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="custom-city-mileage"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                City Avg (optional)
              </label>
              <input
                id="custom-city-mileage"
                type="number"
                step="0.1"
                min="0.5"
                value={cityMileage}
                onChange={(e) => setCityMileage(e.target.value)}
                placeholder="Auto"
                className="w-full h-10 px-3 font-mono-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="custom-highway-mileage"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Highway Avg (optional)
              </label>
              <input
                id="custom-highway-mileage"
                type="number"
                step="0.1"
                min="0.5"
                value={highwayMileage}
                onChange={(e) => setHighwayMileage(e.target.value)}
                placeholder="Auto"
                className="w-full h-10 px-3 font-mono-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="custom-tank"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Tank / Battery ({fuelUnit}) *
              </label>
              <input
                id="custom-tank"
                type="number"
                step="0.1"
                min="1"
                value={tankCapacity}
                onChange={(e) => {
                  setTankCapacity(e.target.value);
                  setErrors((prev) => ({ ...prev, tankCapacity: '' }));
                }}
                className="w-full h-10 px-3 font-mono-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {errors.tankCapacity && (
                <p className="mt-1 text-xs text-red-600">{errors.tankCapacity}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="custom-engine"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Engine / Spec (optional)
              </label>
              <input
                id="custom-engine"
                type="text"
                value={engineSpec}
                onChange={(e) => setEngineSpec(e.target.value)}
                placeholder="e.g. 1462 cc · 4x4"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors"
            >
              Save Vehicle
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
