import React, { useState } from 'react';
import { SmartTechProduct } from '../types';
import { SMART_TECH_PRODUCTS } from '../data/mockData';
import { 
  Cpu, 
  KeyRound, 
  Volume2, 
  Thermometer, 
  Wifi, 
  Droplets, 
  ShieldCheck, 
  Wrench, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight, 
  DollarSign, 
  Clock, 
  Calendar,
  Layers,
  PhoneCall,
  SlidersHorizontal
} from 'lucide-react';

export const SmartTechPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedItems, setSelectedItems] = useState<{ [id: string]: number }>({
    'tech-schlage-encode': 1,
    'tech-minut-sensor': 1,
  });
  const [propertyAddress, setPropertyAddress] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);

  const categories = [
    'All',
    'Smart Locks',
    'Noise Monitoring',
    'Smart Thermostats',
    'Mesh Wi-Fi',
    'Water Protection',
    'Security',
  ];

  const filteredProducts = selectedCategory === 'All'
    ? SMART_TECH_PRODUCTS
    : SMART_TECH_PRODUCTS.filter((p) => p.category === selectedCategory);

  // Toggle item in quote builder
  const toggleItem = (id: string) => {
    setSelectedItems((prev) => {
      const next = { ...prev };
      if (next[id]) {
        delete next[id];
      } else {
        next[id] = 1;
      }
      return next;
    });
  };

  // Calculate quote totals
  const hardwareSubtotal = Object.entries(selectedItems).reduce((acc, [id, qty]) => {
    const prod = SMART_TECH_PRODUCTS.find((p) => p.id === id);
    return acc + (prod ? prod.hardwarePrice * qty : 0);
  }, 0);

  const installSubtotal = Object.entries(selectedItems).reduce((acc, [id, qty]) => {
    const prod = SMART_TECH_PRODUCTS.find((p) => p.id === id);
    return acc + (prod ? prod.installFee * qty : 0);
  }, 0);

  const monthlyServiceSubtotal = Object.entries(selectedItems).reduce((acc, [id, qty]) => {
    const prod = SMART_TECH_PRODUCTS.find((p) => p.id === id);
    return acc + (prod && prod.monthlyServiceFee ? prod.monthlyServiceFee * qty : 0);
  }, 0);

  const totalQuote = hardwareSubtotal + installSubtotal;

  const handleApplyPackage = (packageType: 'essential' | 'shield' | 'pro') => {
    if (packageType === 'essential') {
      setSelectedItems({ 'tech-schlage-encode': 1 });
    } else if (packageType === 'shield') {
      setSelectedItems({ 'tech-schlage-encode': 1, 'tech-minut-sensor': 1 });
    } else {
      setSelectedItems({
        'tech-schlage-encode': 1,
        'tech-minut-sensor': 1,
        'tech-ecobee-balcony': 1,
        'tech-eero-mesh': 1,
        'tech-water-protect': 1,
      });
    }
  };

  const handleSubmitQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName || !ownerEmail) return;
    setQuoteSubmitted(true);
  };

  return (
    <div className="bg-slate-50 min-h-screen py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header Hero Banner */}
        <div className="bg-slate-900 rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden shadow-2xl border border-slate-800">
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-15 mix-blend-overlay"
            style={{ backgroundImage: `url('https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=1600&q=80')` }}
          />
          <div className="relative max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold uppercase tracking-wider">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              <span>Smart Coastal Vacation Rental Hardware & Installation</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight font-display text-white leading-tight">
              Turnkey Smart Vacation Rental Tech for Ocean City Owners.
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Salt-fog corrosion, high summer turnover, and strict municipal rules require specialized technology. 
              We sell, configure, and professionally install commercial smart locks, party sensors, and energy cutoffs 
              backed by our local Ocean City field technicians.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-300">
              <div className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Zero 2 AM Lockout Calls</span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Avoid $1,000 Town Noise Fines</span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>30% Delmarva Power AC Savings</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Pre-configured Bundles */}
        <div>
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-display">
              Turnkey Coastal Automation Packages
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Engineered specifically for Ocean City condos, townhomes, and bayside properties. Includes hardware, professional on-site installation, and PMS integration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Package 1 */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between shadow-xs hover:shadow-lg transition-all">
              <div>
                <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">Entry Level</span>
                <h3 className="text-xl font-black text-slate-900 font-display mt-1">
                  The Keyless Turnover
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Eliminates physical keys, lockboxes, and guest arrival confusion.
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline gap-1">
                  <span className="text-3xl font-black text-slate-900 font-display">$445</span>
                  <span className="text-xs text-slate-500 font-medium">Hardware + Installation</span>
                </div>

                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Schlage Encode Plus™ Smart Deadbolt</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Automated Guest PIN sync (Airbnb/VRBO)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Cleaner / Vendor permanent master codes</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Professional door jamb alignment & install</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => handleApplyPackage('essential')}
                className="mt-6 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 text-sky-700 hover:text-sky-800 font-bold text-xs border border-slate-200 transition-colors"
              >
                Select in Quote Builder
              </button>
            </div>

            {/* Package 2: Most Popular */}
            <div className="bg-white rounded-2xl border-2 border-sky-600 p-6 flex flex-col justify-between shadow-xl relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sky-600 text-white text-[10px] font-black uppercase tracking-wider px-3 py-0.5 rounded-full shadow-sm">
                Recommended for OC Owners
              </div>

              <div>
                <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">Bestseller</span>
                <h3 className="text-xl font-black text-slate-900 font-display mt-1">
                  The Party & Noise Shield
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Complete access control plus town quiet hours compliance protection.
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline gap-1">
                  <span className="text-3xl font-black text-slate-900 font-display">$719</span>
                  <span className="text-xs text-slate-500 font-medium">Hardware + Installation</span>
                </div>

                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Schlage Encode Plus™ Smart Lock</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Minut 100% Privacy-Safe Decibel Monitor</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Automated guest gentle SMS on noise threshold</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Cigarette & Vape smoke detection</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Full PMS Webhook sync & onboarding</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => handleApplyPackage('shield')}
                className="mt-6 w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md transition-colors"
              >
                Select in Quote Builder
              </button>
            </div>

            {/* Package 3: Total Automation Pro */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between shadow-xs hover:shadow-lg transition-all">
              <div>
                <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">Ultimate Coastal Protection</span>
                <h3 className="text-xl font-black text-slate-900 font-display mt-1">
                  The Coastal Automation Pro
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Full ecosystem: lock, noise sentry, HVAC cutoff, Wi-Fi 7 & leak protection.
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline gap-1">
                  <span className="text-3xl font-black text-slate-900 font-display">$1,995</span>
                  <span className="text-xs text-slate-500 font-medium">Full House Suite</span>
                </div>

                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Schlage Encode Plus™ Smart Lock</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Minut Noise Sentry & Smoke Sensor</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Ecobee Smart HVAC + Balcony Slider Sensors</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>eero Pro 6E Tri-Band Mesh System</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Moen Flo Smart Water Leak Shutoff</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => handleApplyPackage('pro')}
                className="mt-6 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 text-sky-700 hover:text-sky-800 font-bold text-xs border border-slate-200 transition-colors"
              >
                Select in Quote Builder
              </button>
            </div>
          </div>
        </div>

        {/* Catalog & Custom Quote Builder Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Product Catalog */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900 font-display">
                  Hardware & Component Catalog
                </h3>
                <p className="text-xs text-slate-500">
                  Click any item to add or remove it from your customized installation quote.
                </p>
              </div>

              {/* Category Pills */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                      selectedCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {filteredProducts.map((product) => {
                const isSelected = !!selectedItems[product.id];
                return (
                  <div
                    key={product.id}
                    onClick={() => toggleItem(product.id)}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                      isSelected
                        ? 'bg-sky-50/60 border-sky-500 ring-2 ring-sky-500/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-slate-100">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {product.category}
                          </span>
                          {product.badge && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              {product.badge}
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm sm:text-base font-bold text-slate-900 font-display">
                          {product.name}
                        </h4>

                        <p className="text-xs text-slate-500 leading-snug">
                          {product.tagline}
                        </p>

                        <div className="text-[11px] font-medium text-emerald-700 flex items-center gap-1 pt-1">
                          <Sparkles className="w-3 h-3 text-emerald-600" />
                          <span>{product.coastalBenefit}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right sm:shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-0 border-slate-100 flex sm:flex-col justify-between items-end">
                      <div>
                        <div className="text-lg font-black text-slate-900 font-display">
                          ${product.hardwarePrice}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          +${product.installFee} local install
                        </div>
                      </div>

                      <div className={`mt-2 px-3 py-1 rounded-lg text-xs font-bold ${
                        isSelected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {isSelected ? 'Selected' : 'Add to Quote'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Interactive Quote Builder Sidebar */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xl sticky top-24 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-sky-600" />
                  <h3 className="text-lg font-bold text-slate-900 font-display">
                    Custom Installation Quote
                  </h3>
                </div>
                <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">
                  {Object.keys(selectedItems).length} Selected
                </span>
              </div>

              {quoteSubmitted ? (
                <div className="text-center py-6 space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-slate-900 font-display">
                      Installation Request Received!
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Our Ocean City certified technician team will contact <span className="font-semibold text-slate-800">{ownerEmail}</span> within 4 hours to verify door thickness and schedule installation.
                    </p>
                  </div>
                  <button
                    onClick={() => setQuoteSubmitted(false)}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs"
                  >
                    Build Another Quote
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitQuote} className="space-y-4">
                  {/* Selected items list */}
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {Object.keys(selectedItems).length === 0 ? (
                      <p className="text-xs text-slate-400 italic text-center py-4">
                        No equipment selected. Click items from the catalog or pick a bundle.
                      </p>
                    ) : (
                      Object.keys(selectedItems).map((id) => {
                        const prod = SMART_TECH_PRODUCTS.find((p) => p.id === id);
                        if (!prod) return null;
                        return (
                          <div key={id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="font-medium text-slate-800 truncate pr-2">{prod.name}</span>
                            <div className="font-bold text-slate-900 shrink-0">
                              ${prod.hardwarePrice + prod.installFee}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Calculations breakdown */}
                  <div className="p-4 bg-slate-50 rounded-xl space-y-2 text-xs border border-slate-200">
                    <div className="flex justify-between text-slate-600">
                      <span>Hardware Equipment:</span>
                      <span className="font-semibold">${hardwareSubtotal}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>On-Site Professional Installation:</span>
                      <span className="font-semibold">${installSubtotal}</span>
                    </div>
                    {monthlyServiceSubtotal > 0 && (
                      <div className="flex justify-between text-indigo-700 font-medium">
                        <span>PMS Sync & Cloud Cloud:</span>
                        <span>${monthlyServiceSubtotal}/mo</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900 text-sm">
                      <span>Total Installation Due:</span>
                      <span className="text-sky-700 font-display">${totalQuote}</span>
                    </div>
                  </div>

                  {/* Property & Contact Details */}
                  <div className="space-y-2 pt-2">
                    <input
                      type="text"
                      required
                      placeholder="Rental Address (e.g., 7401 Coastal Hwy, Unit 402) *"
                      value={propertyAddress}
                      onChange={(e) => setPropertyAddress(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Owner Name *"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Email Address *"
                        value={ownerEmail}
                        onChange={(e) => setOwnerEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={Object.keys(selectedItems).length === 0}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
                  >
                    <span>Schedule Professional Installation</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <p className="text-[11px] text-slate-400 text-center">
                    All hardware covered by 2-year Ocean City coastal warranty & 24/7 emergency dispatch.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
