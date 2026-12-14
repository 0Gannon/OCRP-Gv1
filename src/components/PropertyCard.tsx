import React, { useRef, useState } from 'react';
import { Property } from '../types';
import { 
  ChevronLeft, 
  ChevronRight, 
  Star, 
  MapPin, 
  Bed, 
  Bath, 
  Users, 
  KeyRound, 
  ShieldCheck, 
  Sparkles,
  Waves,
  Dog,
  Car,
  MessageCircleQuestion,
  CalendarCheck,
  Maximize2
} from 'lucide-react';

interface PropertyCardProps {
  property: Property;
  onBookNow: (property: Property) => void;
  onMoreInfo: (property: Property) => void;
  onAskHost: (property: Property) => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onBookNow,
  onMoreInfo,
  onAskHost,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [currentImgIndex, setCurrentImgIndex] = useState(0);

  const handleScroll = () => {
    if (scrollRef.current) {
      const scrollLeft = scrollRef.current.scrollLeft;
      const width = scrollRef.current.clientWidth;
      const newIndex = Math.round(scrollLeft / width);
      setCurrentImgIndex(newIndex);
    }
  };

  const scrollLeft = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scrollRef.current) {
      const width = scrollRef.current.clientWidth;
      scrollRef.current.scrollBy({ left: -width, behavior: 'smooth' });
    }
  };

  const scrollRight = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scrollRef.current) {
      const width = scrollRef.current.clientWidth;
      scrollRef.current.scrollBy({ left: width, behavior: 'smooth' });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col group">
      {/* Horizontal Scrollable Image Carousel */}
      <div className="relative aspect-16/10 w-full overflow-hidden bg-slate-900">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
        >
          {property.images.map((img, idx) => (
            <div
              key={idx}
              className="w-full h-full shrink-0 snap-center relative cursor-pointer"
              onClick={() => onMoreInfo(property)}
            >
              <img
                src={img.url}
                alt={img.caption || property.title}
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                loading="lazy"
              />
              {/* Subtle bottom gradient for image caption */}
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent flex items-end p-3">
                <span className="text-[11px] font-medium text-slate-200 truncate">
                  {img.caption}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Carousel Navigation Chevron Arrows */}
        {property.images.length > 1 && (
          <>
            <button
              onClick={scrollLeft}
              disabled={currentImgIndex === 0}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-md backdrop-blur-xs transition-opacity opacity-0 group-hover:opacity-100 disabled:opacity-0 disabled:cursor-not-allowed z-10"
              aria-label="Previous photo"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={scrollRight}
              disabled={currentImgIndex === property.images.length - 1}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-md backdrop-blur-xs transition-opacity opacity-0 group-hover:opacity-100 disabled:opacity-0 disabled:cursor-not-allowed z-10"
              aria-label="Next photo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10 pointer-events-none">
          {property.isOceanfront && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-sky-600 text-white shadow-md flex items-center gap-1">
              <Waves className="w-3 h-3" /> Oceanfront
            </span>
          )}
          {property.isBayfront && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-teal-600 text-white shadow-md flex items-center gap-1">
              <Waves className="w-3 h-3" /> Bayfront
            </span>
          )}
          {property.hasSmartTech && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-900/90 text-amber-300 border border-amber-400/30 backdrop-blur-xs shadow-md flex items-center gap-1">
              <KeyRound className="w-3 h-3 text-amber-400" /> Smart Home
            </span>
          )}
          {property.isPetFriendly && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-md flex items-center gap-1">
              <Dog className="w-3 h-3" /> Dog Friendly
            </span>
          )}
        </div>

        {/* Image Counter & Pagination Dots */}
        <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
          {currentImgIndex + 1} / {property.images.length}
        </div>

        {/* Dots indicators */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 z-10 pointer-events-none">
          {property.images.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === currentImgIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Property Details Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Location & Rating Header */}
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
            <div className="flex items-center gap-1 font-semibold text-sky-700 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-sky-600" />
              <span>{property.location}</span>
            </div>
            <div className="flex items-center gap-1 font-bold text-slate-800 shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{property.rating.toFixed(2)}</span>
              <span className="text-slate-400 font-normal">({property.reviewCount})</span>
            </div>
          </div>

          {/* Title */}
          <h3 
            onClick={() => onMoreInfo(property)}
            className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-sky-700 transition-colors line-clamp-1 cursor-pointer font-display"
          >
            {property.title}
          </h3>

          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
            {property.tagline}
          </p>

          {/* Specs Micro Pills */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs text-slate-600 font-medium">
            <div className="flex items-center gap-1">
              <Bed className="w-3.5 h-3.5 text-slate-400" />
              <span>{property.bedrooms} Beds</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1">
              <Bath className="w-3.5 h-3.5 text-slate-400" />
              <span>{property.bathrooms} Baths</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>Sleeps {property.sleeps}</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1">
              <Car className="w-3.5 h-3.5 text-slate-400" />
              <span>{property.parkingSpaces} Parking</span>
            </div>
          </div>

          {/* Distance to beach note */}
          <div className="mt-2 text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-emerald-600" />
            <span>{property.distanceToBeach}</span>
          </div>
        </div>

        {/* Pricing & 3 Action Buttons */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="flex items-baseline justify-between mb-3.5">
            <div>
              <span className="text-xl sm:text-2xl font-black text-slate-900 font-display">
                ${property.pricePerNight}
              </span>
              <span className="text-xs text-slate-500 font-medium ml-1">/ night</span>
            </div>
            <div className="text-[11px] text-slate-400 font-medium">
              No extra traveler fees
            </div>
          </div>

          {/* Action Buttons: Book Now, More Info, Ask the Host */}
          <div className="grid grid-cols-12 gap-2">
            <button
              onClick={() => onBookNow(property)}
              className="col-span-5 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-xs transition-colors"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Book Now</span>
            </button>

            <button
              onClick={() => onMoreInfo(property)}
              className="col-span-4 flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs border border-slate-200/80 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
              <span>More Info</span>
            </button>

            <button
              onClick={() => onAskHost(property)}
              className="col-span-3 flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200 transition-colors"
              title="Message property host"
            >
              <MessageCircleQuestion className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden sm:inline">Ask Host</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
