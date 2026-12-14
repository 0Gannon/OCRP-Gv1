import React, { useState } from 'react';
import { GuidePlace } from '../types';
import { LOCAL_GUIDE_PLACES } from '../data/mockData';
import { 
  Compass, 
  Star, 
  MapPin, 
  PhoneCall, 
  Sparkles, 
  Utensils, 
  Sunset, 
  Coffee, 
  Waves, 
  ShieldCheck, 
  Search,
  ExternalLink
} from 'lucide-react';

export const LocalGuidePage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchFilter, setSearchFilter] = useState('');

  const categories = [
    'All',
    'Crab Houses & Seafood',
    'Sunset & Nightlife',
    'Breakfast & Cafes',
    'Boardwalk & Attractions',
    'Outdoor & Water Sports',
    'Local Essentials & Rules',
  ];

  const filteredPlaces = LOCAL_GUIDE_PLACES.filter((place) => {
    const matchesCat = selectedCategory === 'All' || place.category === selectedCategory;
    const matchesSearch = 
      place.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
      place.description.toLowerCase().includes(searchFilter.toLowerCase()) ||
      place.insiderTip.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="bg-slate-50 min-h-screen py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Hero Header */}
        <div className="bg-slate-900 rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden shadow-xl border border-slate-800">
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-20 mix-blend-overlay"
            style={{ backgroundImage: `url('https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1600&q=80')` }}
          />
          <div className="relative max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              <span>Curated by Ocean City Locals & Property Hosts</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black font-display text-white">
              The Insider's Guide to Ocean City, MD
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Skip tourist traps. Here are our team's favorite Maryland steamed blue crab houses, 
              sunset piers, hidden breakfast cafes, beach tips, and wildlife day trips across Worcester County.
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Category tabs */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  selectedCategory === cat
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search crabs, sunset, fries..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 focus:ring-2 focus:ring-sky-500 focus:outline-hidden w-60"
            />
          </div>
        </div>

        {/* Places Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPlaces.map((place) => (
            <div
              key={place.id}
              className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl transition-all flex flex-col justify-between group"
            >
              <div>
                {/* Photo with badge */}
                <div className="relative aspect-16/10 overflow-hidden bg-slate-900">
                  <img
                    src={place.image}
                    alt={place.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {place.badge && (
                    <div className="absolute top-3 left-3 bg-slate-900/90 text-amber-300 font-bold text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full backdrop-blur-xs border border-amber-400/30">
                      {place.badge}
                    </div>
                  )}
                  <div className="absolute bottom-3 right-3 bg-white/95 text-slate-900 font-bold text-xs px-2 py-0.5 rounded-md shadow-md flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>{place.rating.toFixed(1)}</span>
                    <span className="text-slate-400 font-normal">({place.priceLevel})</span>
                  </div>
                </div>

                {/* Details */}
                <div className="p-5 space-y-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full">
                    {place.category}
                  </span>

                  <h3 className="text-lg font-bold text-slate-900 font-display">
                    {place.title}
                  </h3>

                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{place.address}</span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    {place.description}
                  </p>
                </div>
              </div>

              {/* Insider Tip Box */}
              <div className="p-5 pt-0">
                <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200/80 text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1 text-[11px] text-amber-800 uppercase tracking-wide">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Host Insider Secret</span>
                  </div>
                  <p className="text-[11px] leading-snug">
                    {place.insiderTip}
                  </p>
                </div>

                {place.phone && (
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <a href={`tel:${place.phone.replace(/\D/g, '')}`} className="flex items-center gap-1 hover:text-sky-600 font-semibold">
                      <PhoneCall className="w-3 h-3 text-sky-600" />
                      <span>{place.phone}</span>
                    </a>
                    <span className="text-[11px] text-emerald-700 font-medium">Guest Recommended</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
