import React, { useState, useMemo } from 'react';
import { Property } from '../types';
import { PropertyCard } from './PropertyCard';
import { 
  Filter, 
  Sparkles, 
  Waves, 
  Dog, 
  KeyRound, 
  Check, 
  SlidersHorizontal,
  Home,
  MapPin,
  ArrowUpDown
} from 'lucide-react';

interface PropertyListProps {
  properties: Property[];
  onBookNow: (property: Property) => void;
  onMoreInfo: (property: Property) => void;
  onAskHost: (property: Property) => void;
  appliedFilterCriteria?: any;
  onClearFilters?: () => void;
}

export const PropertyList: React.FC<PropertyListProps> = ({
  properties,
  onBookNow,
  onMoreInfo,
  onAskHost,
  appliedFilterCriteria,
  onClearFilters,
}) => {
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string>('All');
  const [filterOceanfront, setFilterOceanfront] = useState<boolean>(false);
  const [filterPets, setFilterPets] = useState<boolean>(false);
  const [filterPool, setFilterPool] = useState<boolean>(false);
  const [filterSmartTech, setFilterSmartTech] = useState<boolean>(false);
  const [minBedrooms, setMinBedrooms] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'recommended' | 'price-asc' | 'price-desc' | 'rating'>('recommended');

  // React to appliedFilterCriteria from AI Search Router if present
  React.useEffect(() => {
    if (appliedFilterCriteria) {
      if (appliedFilterCriteria.bedrooms) setMinBedrooms(appliedFilterCriteria.bedrooms);
      if (appliedFilterCriteria.oceanfront) setFilterOceanfront(true);
      if (appliedFilterCriteria.petFriendly) setFilterPets(true);
      if (appliedFilterCriteria.pool) setFilterPool(true);
      if (appliedFilterCriteria.location) setSelectedNeighborhood(appliedFilterCriteria.location);
    }
  }, [appliedFilterCriteria]);

  const neighborhoods = [
    'All',
    'Midtown',
    'Boardwalk / Downtown',
    'North OC',
    'Ocean Pines',
    'Fenwick Island',
  ];

  const filteredProperties = useMemo(() => {
    let result = [...properties];

    if (selectedNeighborhood !== 'All') {
      result = result.filter((p) => p.neighborhood.toLowerCase().includes(selectedNeighborhood.toLowerCase()));
    }

    if (filterOceanfront) {
      result = result.filter((p) => p.isOceanfront);
    }

    if (filterPets) {
      result = result.filter((p) => p.isPetFriendly);
    }

    if (filterPool) {
      result = result.filter((p) => p.hasPool);
    }

    if (filterSmartTech) {
      result = result.filter((p) => p.hasSmartTech);
    }

    if (minBedrooms > 0) {
      result = result.filter((p) => p.bedrooms >= minBedrooms);
    }

    // Sort
    if (sortBy === 'price-asc') {
      result.sort((a, b) => a.pricePerNight - b.pricePerNight);
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.pricePerNight - a.pricePerNight);
    } else if (sortBy === 'rating') {
      result.sort((a, b) => b.rating - a.rating);
    }

    return result;
  }, [
    properties,
    selectedNeighborhood,
    filterOceanfront,
    filterPets,
    filterPool,
    filterSmartTech,
    minBedrooms,
    sortBy,
  ]);

  const handleResetFilters = () => {
    setSelectedNeighborhood('All');
    setFilterOceanfront(false);
    setFilterPets(false);
    setFilterPool(false);
    setFilterSmartTech(false);
    setMinBedrooms(0);
    setSortBy('recommended');
    if (onClearFilters) onClearFilters();
  };

  const hasActiveFilters = 
    selectedNeighborhood !== 'All' || 
    filterOceanfront || 
    filterPets || 
    filterPool || 
    filterSmartTech || 
    minBedrooms > 0;

  return (
    <section id="vacation-rentals" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-sky-700 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Featured Vacation Stays</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 font-display mt-1">
            Hand-Picked Ocean City Properties
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
            All homes feature real-time synchronized calendars, keyless smart arrival, and pristine professional turnovers.
          </p>
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-500 font-medium">Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-hidden"
          >
            <option value="recommended">Featured / Recommended</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated (Stars)</option>
          </select>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs mb-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Neighborhood Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1 hidden sm:inline">
              Location:
            </span>
            {neighborhoods.map((n) => (
              <button
                key={n}
                onClick={() => setSelectedNeighborhood(n)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  selectedNeighborhood === n
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/70'
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Reset button */}
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="text-xs font-bold text-sky-700 hover:text-sky-800 underline decoration-sky-300"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Feature Checkbox Chips */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterOceanfront(!filterOceanfront)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              filterOceanfront
                ? 'bg-sky-100 text-sky-800 border border-sky-300'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Waves className="w-3.5 h-3.5 text-sky-600" />
            <span>Oceanfront</span>
            {filterOceanfront && <Check className="w-3 h-3 text-sky-700" />}
          </button>

          <button
            onClick={() => setFilterPets(!filterPets)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              filterPets
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Dog className="w-3.5 h-3.5 text-emerald-600" />
            <span>Dog Friendly</span>
            {filterPets && <Check className="w-3 h-3 text-emerald-700" />}
          </button>

          <button
            onClick={() => setFilterPool(!filterPool)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              filterPool
                ? 'bg-sky-100 text-sky-800 border border-sky-300'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>Swimming Pool</span>
            {filterPool && <Check className="w-3 h-3 text-sky-700" />}
          </button>

          <button
            onClick={() => setFilterSmartTech(!filterSmartTech)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              filterSmartTech
                ? 'bg-slate-900 text-amber-300 border border-slate-800'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
            <span>Smart Home Equipped</span>
            {filterSmartTech && <Check className="w-3 h-3 text-amber-300" />}
          </button>

          {/* Min Bedrooms Pill */}
          <div className="flex items-center gap-1 ml-auto">
            <span className="text-xs text-slate-400 font-semibold">Min Beds:</span>
            {[0, 3, 4, 5].map((b) => (
              <button
                key={b}
                onClick={() => setMinBedrooms(b)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  minBedrooms === b
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {b === 0 ? 'Any' : `${b}+`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Properties Count Indicator */}
      <div className="mb-4 text-xs font-semibold text-slate-500">
        Showing <span className="font-bold text-slate-900">{filteredProperties.length}</span> Ocean City coastal rentals
      </div>

      {/* Grid of Property Cards */}
      {filteredProperties.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
          <Home className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 font-display">No properties match your filter</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try adjusting your search criteria or resetting filters to browse all our Ocean City properties.
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-sky-600 text-white font-bold text-xs"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {filteredProperties.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              onBookNow={onBookNow}
              onMoreInfo={onMoreInfo}
              onAskHost={onAskHost}
            />
          ))}
        </div>
      )}
    </section>
  );
};
