import React from 'react';
import { Booking, Property } from '../types';
import { 
  X, 
  KeyRound, 
  Wifi, 
  Clock, 
  MapPin, 
  PhoneCall, 
  ShieldCheck, 
  CheckCircle2, 
  Sparkles, 
  Car, 
  Trash2, 
  Thermometer,
  CalendarCheck
} from 'lucide-react';

interface GuestHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookings: Booking[];
  properties: Property[];
}

export const GuestHubModal: React.FC<GuestHubModalProps> = ({
  isOpen,
  onClose,
  bookings,
  properties,
}) => {
  if (!isOpen) return null;

  // Active or upcoming booking for the guest
  const activeBooking = bookings[0];
  const matchedProperty = properties.find((p) => p.id === activeBooking?.propertyId) || properties[0];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col relative border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 sm:p-6 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-400 flex items-center justify-center border border-amber-400/30">
              <KeyRound className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Digital Guest Portal & Stay Guide
              </div>
              <h3 className="text-base sm:text-lg font-bold font-display text-white">
                {matchedProperty?.title}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-6">
          {/* Smart Lock Door Code Showcase Card */}
          <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 text-white p-6 rounded-2xl border border-sky-500/30 shadow-xl text-center space-y-3 relative overflow-hidden">
            <div className="absolute top-3 right-3 bg-emerald-500/20 text-emerald-400 border border-emerald-400/30 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
              Smart Lock Online
            </div>

            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Your Personalized Smart Lock PIN
            </span>

            <div className="text-4xl sm:text-5xl font-black font-mono tracking-widest text-amber-400 py-1">
              {activeBooking?.smartDoorCode || '8901#'}
            </div>

            <p className="text-xs text-slate-300 max-w-sm mx-auto">
              Touch the keypad to awaken, enter code, and press checkmark. 
              Active from 4:00 PM on arrival date until 10:00 AM on departure.
            </p>
          </div>

          {/* Quick Stay Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="text-slate-400 font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-sky-600" /> Check-in Time
              </div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">4:00 PM</div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="text-slate-400 font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-sky-600" /> Check-out Time
              </div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">10:00 AM</div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 col-span-2 sm:col-span-1">
              <div className="text-slate-400 font-semibold flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-sky-600" /> Assigned Parking
              </div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">Space #104 & #105</div>
            </div>
          </div>

          {/* Wi-Fi & Unit Essentials */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Wifi className="w-4 h-4 text-sky-600" /> High-Speed Mesh Wi-Fi
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                <span className="text-slate-400 text-[10px] uppercase font-bold">Network Name:</span>
                <div className="font-mono font-bold text-slate-900 text-xs">OCRentalPro-Guest-5G</div>
              </div>
              <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                <span className="text-slate-400 text-[10px] uppercase font-bold">Password:</span>
                <div className="font-mono font-bold text-slate-900 text-xs">SunAndSand2026!</div>
              </div>
            </div>
          </div>

          {/* Departure Checklist */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5 text-xs text-slate-700">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <CalendarCheck className="w-4 h-4 text-emerald-600" /> Easy Check-Out Instructions
            </h4>
            <div className="space-y-1.5">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Load and start dishwasher with provided Cascade tablet</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Empty kitchen and bathroom trash into hallway chute or ground dumpster</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Close and lock sliding balcony glass doors</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Press Schlage lock button on door keypad when departing</span>
              </div>
            </div>
          </div>

          {/* 24/7 Guest Care Contact */}
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-amber-950">Need assistance during your stay?</span>
              <p className="text-amber-800 text-[11px] mt-0.5">Local Ocean City host concierge is on standby 24/7.</p>
            </div>
            <a
              href="tel:4102897767"
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
              <span>(410) 289-PROS</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
