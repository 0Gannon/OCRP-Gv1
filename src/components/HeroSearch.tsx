import React, { useState, useEffect } from 'react';
import { UserRole, SearchMemoryItem, AISearchResult } from '../types';
import { 
  Search, 
  Sparkles, 
  ArrowRight, 
  History, 
  Trash2, 
  CheckCircle2, 
  Cpu, 
  Building2, 
  Compass, 
  Home, 
  HelpCircle,
  Loader2,
  Clock
} from 'lucide-react';

interface HeroSearchProps {
  currentRole: UserRole;
  onNavigateTab: (tab: string, filter?: any) => void;
  onApplyPropertyFilter: (filters: any) => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({
  currentRole,
  onNavigateTab,
  onApplyPropertyFilter,
}) => {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AISearchResult | null>(null);
  const [searchHistory, setSearchHistory] = useState<SearchMemoryItem[]>([]);
  const [showHistoryDropdown, setShowHistoryDropdown] = useState(false);

  // Load search history from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('oc_rental_search_memory');
      if (stored) {
        const parsed: SearchMemoryItem[] = JSON.parse(stored);
        setSearchHistory(parsed);
      }
    } catch (e) {
      console.warn('Failed to parse search history', e);
    }
  }, []);

  // Save history to localStorage
  const saveToHistory = (item: SearchMemoryItem) => {
    const updated = [item, ...searchHistory.filter((h) => h.query.toLowerCase() !== item.query.toLowerCase())].slice(0, 8);
    setSearchHistory(updated);
    try {
      localStorage.setItem('oc_rental_search_memory', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save search history', e);
    }
  };

  const clearHistory = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchHistory([]);
    try {
      localStorage.removeItem('oc_rental_search_memory');
    } catch (e) {
      console.warn('Failed to clear search history', e);
    }
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = searchHistory.filter((h) => h.id !== id);
    setSearchHistory(updated);
    try {
      localStorage.setItem('oc_rental_search_memory', JSON.stringify(updated));
    } catch (e) {}
  };

  const handleSearch = async (searchTerm: string) => {
    const term = searchTerm.trim();
    if (!term) return;

    setIsLoading(true);
    setShowHistoryDropdown(false);

    try {
      const res = await fetch('/api/gemini/search-router', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: term,
          role: currentRole,
          history: searchHistory.slice(0, 3).map((h) => ({ query: h.query, intent: h.intent, timestamp: h.timestamp })),
        }),
      });

      if (!res.ok) throw new Error('Search routing failed');

      const data: AISearchResult = await res.json();
      setAiResult(data);

      // Save to role-attached memory
      const memoryItem: SearchMemoryItem = {
        id: `mem-${Date.now()}`,
        query: term,
        intent: data.intent,
        summary: data.summary,
        timestamp: Date.now(),
        role: currentRole,
        targetTab: data.recommendedTab,
      };
      saveToHistory(memoryItem);
    } catch (err) {
      console.error('Search error:', err);
      // Fallback response
      const fallbackResult: AISearchResult = {
        intent: 'PROPERTY_SEARCH',
        categoryTitle: 'Ocean City Vacation Rentals',
        summary: `Showing top vacation properties in Ocean City matching "${term}". Explore our oceanfront penthouses and coastal cottages.`,
        recommendedTab: 'listings',
        aiGenerated: false,
        source: 'local-fallback',
        suggestedNextSteps: ['View Oceanfront Condos', 'Check Weekend Rates'],
      };
      setAiResult(fallbackResult);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteRoute = () => {
    if (!aiResult) return;

    if (aiResult.recommendedTab === 'listings') {
      if (aiResult.filterCriteria) {
        onApplyPropertyFilter(aiResult.filterCriteria);
      }
      onNavigateTab('listings');
    } else {
      onNavigateTab(aiResult.recommendedTab, aiResult.filterCriteria);
    }
  };

  const quickPrompts = [
    { label: '4-Bed Oceanfront with Balcony & Pool', query: 'Looking for a 4 bedroom luxury oceanfront penthouse with balcony and pool' },
    { label: 'Smart Locks & Noise Sentry for my Rental', query: 'I need keyless entry smart locks and noise party prevention sensors installed' },
    { label: 'How much commission to manage my beach condo?', query: 'What are your property management commission rates and services for owners?' },
    { label: 'Best steamed blue crabs near 30th St', query: 'Where are the best steamed blue crabs and crab houses in Ocean City?' },
  ];

  const getIntentBadge = (intent: string) => {
    switch (intent) {
      case 'SMART_TECH':
        return { label: 'Smart Home & Rental Tech', icon: Cpu, color: 'bg-indigo-600 text-white' };
      case 'OWNER_SERVICES':
        return { label: 'Owner & Management Services', icon: Building2, color: 'bg-amber-600 text-white' };
      case 'LOCAL_GUIDE':
        return { label: 'Ocean City Local Guide', icon: Compass, color: 'bg-emerald-600 text-white' };
      case 'HOST_INQUIRY':
        return { label: 'Host & Guest Support', icon: HelpCircle, color: 'bg-blue-600 text-white' };
      default:
        return { label: 'Vacation Property Search', icon: Home, color: 'bg-sky-600 text-white' };
    }
  };

  return (
    <div className="relative bg-slate-900 text-white overflow-hidden py-14 sm:py-20 border-b border-slate-800">
      {/* Background imagery with ocean gradient overlay */}
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-25 mix-blend-luminosity transform scale-105"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=80')`,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900/90 to-sky-950/80" />

      {/* Decorative coastal light glow */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Coastal pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700/80 text-xs font-semibold text-amber-300 mb-6 backdrop-blur-xs">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Ocean City • Ocean Pines • Fenwick Island • Bethany Beach</span>
        </div>

        {/* Headline */}
        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white font-display max-w-4xl mx-auto leading-tight sm:leading-tight">
          Exceptional Ocean City Rentals <br />
          <span className="bg-gradient-to-r from-sky-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
            Powered by Smart Coastal Tech.
          </span>
        </h1>

        <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
          Seamless vacation stays with digital keyless check-in, real-time channel sync, 
          dedicated owner management, and coastal-grade smart automation.
        </p>

        {/* AI Smart Search Box */}
        <div className="mt-8 max-w-3xl mx-auto relative text-left">
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch(query);
            }}
            className="relative flex items-center bg-white rounded-2xl p-2 shadow-2xl shadow-sky-950/50 border border-white/20 focus-within:ring-4 focus-within:ring-sky-500/30 transition-all"
          >
            <div className="pl-3.5 pr-2 text-sky-600">
              <Sparkles className="w-5 h-5 text-sky-600 animate-pulse" />
            </div>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setShowHistoryDropdown(true)}
              placeholder="Ask anything: '4-bed oceanfront condo', 'install smart locks & noise sensors', or 'best crab cakes'..."
              className="w-full bg-transparent py-2.5 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
            />

            {/* History Toggle button */}
            {searchHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistoryDropdown(!showHistoryDropdown)}
                className="hidden sm:flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1.5 rounded-md hover:bg-slate-100 transition-colors mr-1"
                title="View attached search memory"
              >
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Memory ({searchHistory.length})</span>
              </button>
            )}

            <button
              type="submit"
              disabled={isLoading || !query.trim()}
              className="flex items-center gap-2 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold px-5 py-3 rounded-xl text-sm shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">Routing...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span className="hidden sm:inline">Smart Search</span>
                </>
              )}
            </button>
          </form>

          {/* Search Memory / History Dropdown */}
          {showHistoryDropdown && searchHistory.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 text-slate-800 p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 px-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  Your Attached Search Memory ({currentRole})
                </span>
                <button
                  onClick={clearHistory}
                  className="flex items-center gap-1 text-red-500 hover:text-red-700 text-xs font-semibold"
                >
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                {searchHistory.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setQuery(item.query);
                      handleSearch(item.query);
                    }}
                    className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 cursor-pointer group transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <History className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-xs font-semibold text-slate-800">{item.query}</span>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                          <span className="font-medium text-sky-600 uppercase">{item.intent}</span>
                          <span>•</span>
                          <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => deleteHistoryItem(item.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 transition-opacity"
                      title="Remove from history"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Result Card Banner */}
          {aiResult && (
            <div className="mt-4 bg-slate-800/95 border border-sky-500/30 rounded-2xl p-4 sm:p-5 text-white backdrop-blur-md shadow-xl animate-in fade-in slide-in-from-top-3 duration-200">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  {(() => {
                    const badge = getIntentBadge(aiResult.intent);
                    const BadgeIcon = badge.icon;
                    return (
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${badge.color}`}>
                        <BadgeIcon className="w-3.5 h-3.5" />
                        {badge.label}
                      </span>
                    );
                  })()}
                  <span className="text-xs text-slate-400 font-medium">
                    AI Concierge Routing
                  </span>
                </div>

                <div className="text-[11px] text-amber-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Intent Identified
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-200 leading-relaxed font-normal">
                {aiResult.summary}
              </p>

              {/* Action Button & Suggestions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-700/60">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Suggested:</span>
                  {aiResult.suggestedNextSteps?.map((step, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setQuery(step);
                        handleSearch(step);
                      }}
                      className="px-2 py-0.5 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-200 text-[11px] font-medium transition-colors"
                    >
                      {step}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleExecuteRoute}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition-transform hover:scale-102"
                >
                  <span>
                    {aiResult.recommendedTab === 'smart-tech' ? 'View Smart Tech Catalog' :
                     aiResult.recommendedTab === 'owners-portal' ? 'Open Owner Services' :
                     aiResult.recommendedTab === 'local-guide' ? 'Explore Local Guide' :
                     'View Matching Properties'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Quick Prompts Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-slate-400 font-medium mr-1">Popular inquiries:</span>
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setQuery(p.query);
                  handleSearch(p.query);
                }}
                className="text-xs bg-slate-800/80 hover:bg-slate-700/90 text-slate-300 hover:text-white px-3 py-1.5 rounded-full border border-slate-700 transition-all font-medium"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Feature Highlights micro bar */}
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center max-w-4xl mx-auto border-t border-slate-800/80 pt-8">
          <div>
            <div className="text-xl sm:text-2xl font-black text-amber-400 font-display">100% Direct</div>
            <div className="text-xs text-slate-400 font-medium mt-0.5">Zero Third-Party Booking Fees</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-sky-400 font-display">Smart Locks</div>
            <div className="text-xs text-slate-400 font-medium mt-0.5">Automated PINs at Check-In</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-teal-400 font-display">Multi-Channel</div>
            <div className="text-xs text-slate-400 font-medium mt-0.5">Live Sync: Airbnb, VRBO & Direct</div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-amber-300 font-display">24/7 Local</div>
            <div className="text-xs text-slate-400 font-medium mt-0.5">Ocean City In-Town Teams</div>
          </div>
        </div>
      </div>
    </div>
  );
};
