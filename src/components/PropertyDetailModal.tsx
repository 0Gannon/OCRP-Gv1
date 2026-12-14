import React, { useState } from 'react';
import { Property } from '../types';
import { 
  X, 
  Star, 
  MapPin, 
  Bed, 
  Bath, 
  Users, 
  Maximize, 
  Car, 
  CheckCircle2, 
  ShieldCheck, 
  KeyRound, 
  Sparkles, 
  Waves, 
  Dog, 
  Calendar, 
  MessageCircleQuestion, 
  Clock, 
  AlertTriangle,
  Wifi,
  Coffee,
  Tv,
  ArrowRight
} from 'lucide-react';

interface PropertyDetailModalProps {
  property: Property | null;
  onClose: () => void;
  onBookNow: (property: Property) => void;
  onAskHost: (property: Property) => void;
}

export const PropertyDetailModal: React.FC<PropertyDetailModalProps> = ({
  property,
  onClose,
  onBookNow,
  onAskHost,
}) => {
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  if (!property) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col relative border border-slate-200">
        {/* Floating Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-xs transition-colors shadow-lg"
          aria-label="Close details"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Scrollable Content */}
        <div className="overflow-y-auto flex-1">
          {/* Photo Gallery Grid */}
          <div className="p-4 sm:p-6 bg-slate-950">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Main Large Hero Image */}
              <div className="lg:col-span-8 aspect-16/10 rounded-2xl overflow-hidden relative shadow-inner">
                <img
                  src={property.images[activePhotoIdx]?.url || property.images[0].url}
                  alt={property.title}
                  className="w-full h-full object-cover transition-all duration-300"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent p-4 flex justify-between items-end">
                  <span className="text-xs font-semibold text-slate-100">
                    {property.images[activePhotoIdx]?.caption}
                  </span>
                  <span className="text-[11px] font-bold text-white bg-slate-900/80 px-2 py-0.5 rounded-full">
                    {activePhotoIdx + 1} of {property.images.length}
                  </span>
                </div>
              </div>

              {/* Thumbnails Sidebar */}
              <div className="lg:col-span-4 grid grid-cols-4 lg:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto no-scrollbar">
                {property.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`aspect-16/10 rounded-xl overflow-hidden relative border-2 transition-all ${
                      activePhotoIdx === idx
                        ? 'border-amber-400 ring-2 ring-amber-400/40'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt={img.caption} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Property Body: Details & Booking Sidebar */}
          <div className="p-6 sm:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Specs, Amenities, Rules */}
              <div className="lg:col-span-7 space-y-8">
                {/* Header & Badges */}
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="bg-sky-50 text-sky-700 text-xs font-bold px-3 py-1 rounded-full border border-sky-200 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {property.neighborhood}
                    </span>
                    {property.isOceanfront && (
                      <span className="bg-sky-600 text-white text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                        <Waves className="w-3.5 h-3.5" /> Oceanfront
                      </span>
                    )}
                    {property.hasSmartTech && (
                      <span className="bg-slate-900 text-amber-300 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                        <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Smart Home Equipped
                      </span>
                    )}
                    {property.isPetFriendly && (
                      <span className="bg-emerald-600 text-white text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                        <Dog className="w-3.5 h-3.5" /> Dog Friendly
                      </span>
                    )}
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-display">
                    {property.title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                    <span>{property.address}</span>
                    <span>•</span>
                    <span className="text-emerald-700 font-semibold">{property.distanceToBeach}</span>
                  </p>

                  <div className="flex items-center gap-3 mt-3">
                    <div className="flex items-center gap-1 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 text-amber-800 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{property.rating.toFixed(2)}</span>
                    </div>
                    <span className="text-xs font-semibold text-slate-600">
                      Based on {property.reviewCount} verified guest reviews
                    </span>
                  </div>
                </div>

                {/* Key Specifications Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                  <div className="p-2">
                    <Bed className="w-5 h-5 mx-auto text-sky-600 mb-1" />
                    <div className="text-sm font-bold text-slate-900">{property.bedrooms} Bedrooms</div>
                    <div className="text-[11px] text-slate-500">Sleeps up to {property.sleeps}</div>
                  </div>
                  <div className="p-2">
                    <Bath className="w-5 h-5 mx-auto text-sky-600 mb-1" />
                    <div className="text-sm font-bold text-slate-900">{property.bathrooms} Bathrooms</div>
                    <div className="text-[11px] text-slate-500">Full Linens Provided</div>
                  </div>
                  <div className="p-2">
                    <Maximize className="w-5 h-5 mx-auto text-sky-600 mb-1" />
                    <div className="text-sm font-bold text-slate-900">{property.sqft.toLocaleString()} Sq Ft</div>
                    <div className="text-[11px] text-slate-500">Living Space</div>
                  </div>
                  <div className="p-2">
                    <Car className="w-5 h-5 mx-auto text-sky-600 mb-1" />
                    <div className="text-sm font-bold text-slate-900">{property.parkingSpaces} Vehicles</div>
                    <div className="text-[11px] text-slate-500">Assigned Parking</div>
                  </div>
                </div>

                {/* Overview Description */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2 font-display">About this Property</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {property.overview}
                  </p>
                </div>

                {/* Bed Configurations */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-3 font-display">Sleeping Arrangements</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {property.bedConfiguration.map((bed, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-white">
                        <Bed className="w-4 h-4 text-sky-600 shrink-0" />
                        <span className="text-xs font-semibold text-slate-800">{bed}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Amenities Breakdown */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-3 font-display">Amenities & Smart Features</h3>
                  <div className="space-y-4">
                    {property.amenities.map((group, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                          {group.category}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {group.items.map((item, itemIdx) => (
                            <div key={itemIdx} className="flex items-start gap-2 text-xs text-slate-600">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* House Rules & Ocean City Municipal Guidelines */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-3 font-display flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-600" />
                    <span>House Rules & Ocean City Town Policies</span>
                  </h3>
                  <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/40 space-y-3 text-xs text-slate-700">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <span className="font-bold text-slate-900 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-indigo-600" /> Check-in:
                        </span>
                        <p className="mt-0.5 text-slate-600">{property.houseRules.checkIn}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-indigo-600" /> Check-out:
                        </span>
                        <p className="mt-0.5 text-slate-600">{property.houseRules.checkOut}</p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-indigo-100/80">
                      <span className="font-bold text-slate-900">Quiet Hours:</span>
                      <p className="mt-0.5 text-slate-600">{property.houseRules.quietHours}</p>
                    </div>

                    <div className="pt-2 border-t border-indigo-100/80">
                      <span className="font-bold text-slate-900">Pet & Smoking Policies:</span>
                      <p className="mt-0.5 text-slate-600">{property.houseRules.petPolicy} • {property.houseRules.smokingPolicy}</p>
                    </div>

                    <div className="pt-2 border-t border-indigo-100/80 flex items-start gap-2 text-amber-900 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Party Prevention Policy:</span>
                        <p className="text-[11px] mt-0.5">{property.houseRules.partyPolicy}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Sticky Booking Card & Host Messaging */}
              <div className="lg:col-span-5">
                <div className="sticky top-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-6">
                  {/* Price Banner */}
                  <div className="flex items-baseline justify-between pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-3xl font-black text-slate-900 font-display">
                        ${property.pricePerNight}
                      </span>
                      <span className="text-xs text-slate-500 font-medium ml-1">/ night</span>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-emerald-600">Direct Booking Guaranteed</div>
                      <div className="text-[11px] text-slate-400">Zero service markup</div>
                    </div>
                  </div>

                  {/* Multi-channel live sync indicator */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between text-slate-600">
                    <div className="flex items-center gap-1.5 font-medium">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      <span>Live Channel Sync</span>
                    </div>
                    <span className="text-[11px] text-slate-400">Airbnb • VRBO • Booking</span>
                  </div>

                  {/* Summary Features List */}
                  <div className="space-y-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Smart Lock Personalized PIN code issued instantly</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Free cancellation up to 14 days before arrival</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Professional coastal linen & towel service included</span>
                    </div>
                  </div>

                  {/* Primary CTA: Easy Booking */}
                  <div className="space-y-2.5">
                    <button
                      onClick={() => {
                        onClose();
                        onBookNow(property);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold text-sm shadow-md transition-all hover:scale-101"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Start Easy Booking</span>
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        onAskHost(property);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs border border-slate-200 transition-colors"
                    >
                      <MessageCircleQuestion className="w-4 h-4 text-sky-600" />
                      <span>Ask the Host a Question</span>
                    </button>
                  </div>

                  {/* 24/7 Local Support Guarantee */}
                  <div className="text-center pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                    Managed locally by <span className="font-bold text-slate-800">OC Rental Pro</span> • Ocean City, MD
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
