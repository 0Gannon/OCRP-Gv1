import React from 'react';
import { KeyRound, PhoneCall, Mail, MapPin, Sparkles, ShieldCheck, Heart } from 'lucide-react';

interface FooterProps {
  onTabChange: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onTabChange }) => {
  return (
    <footer className="bg-slate-950 text-slate-400 text-xs border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-600 via-sky-600 to-blue-800 text-white flex items-center justify-center shadow-md">
                <KeyRound className="w-5 h-5 text-amber-300 transform -rotate-45" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-xl text-white tracking-tight font-display">
                    OC RENTAL
                  </span>
                  <span className="bg-amber-400 text-slate-950 text-xs font-black px-1.5 py-0.5 rounded-sm uppercase">
                    PRO
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-medium">
                  Vacation Rentals & Smart Coastal Management
                </p>
              </div>
            </div>

            <p className="text-slate-400 leading-relaxed text-xs max-w-sm">
              Ocean City, Maryland’s premier vacation rental management company. 
              Delivering effortless guest stays, certified keyless smart automation, 
              and maximum revenue for property owners across Worcester & Sussex counties.
            </p>

            <div className="space-y-1 text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
                <span>4800 Coastal Highway, Suite 200, Ocean City, MD 21842</span>
              </div>
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-amber-400 shrink-0" />
                <a href="tel:4102897767" className="hover:text-white font-semibold">(410) 289-PROS (7767)</a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                <a href="mailto:info@ocrentalpro.com" className="hover:text-white">info@ocrentalpro.com</a>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Explore Properties
            </h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onTabChange('listings')} className="hover:text-white transition-colors">
                  Midtown Oceanfront Condos
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('listings')} className="hover:text-white transition-colors">
                  Downtown Boardwalk Villas
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('listings')} className="hover:text-white transition-colors">
                  North Ocean City Family Homes
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('listings')} className="hover:text-white transition-colors">
                  Bayside Deep-Water Boat Slips
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('listings')} className="hover:text-white transition-colors">
                  Ocean Pines Waterfront Retreats
                </button>
              </li>
            </ul>
          </div>

          {/* Smart Tech & Owners */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Smart Tech & Owners
            </h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onTabChange('smart-tech')} className="hover:text-white transition-colors">
                  Keyless Smart Locks (Schlage)
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('smart-tech')} className="hover:text-white transition-colors">
                  Minut Decibel & Party Sensors
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('smart-tech')} className="hover:text-white transition-colors">
                  Balcony Slider HVAC Cutoffs
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('owners-portal')} className="hover:text-white transition-colors">
                  Free Owner Revenue Calculator
                </button>
              </li>
              <li>
                <button onClick={() => onTabChange('booking-management')} className="hover:text-white transition-colors">
                  Multi-Channel iCal Sync Feed
                </button>
              </li>
            </ul>
          </div>

          {/* Ocean City Rules & Badges */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Local Compliance
            </h4>
            <p className="text-[11px] text-slate-400 leading-snug">
              Fully compliant with Town of Ocean City Rental Housing Ordinance #2026-08 and Worcester County Accommodations Tax.
            </p>
            <div className="pt-2 space-y-1.5 text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Town Licensed & Inspected</span>
              </div>
              <div className="flex items-center gap-1.5 text-sky-400 font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>24/7 Local In-Town Crew</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            © {new Date().getFullYear()} OC Rental Pro, LLC. All rights reserved. Ocean City, MD.
          </div>
          <div className="flex items-center gap-4">
            <span className="hover:text-slate-400 cursor-pointer">Privacy Policy</span>
            <span>•</span>
            <span className="hover:text-slate-400 cursor-pointer">Terms of Rental</span>
            <span>•</span>
            <span className="hover:text-slate-400 cursor-pointer">Town Noise Guidelines</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
