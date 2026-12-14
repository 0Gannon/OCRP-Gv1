export type UserRole = 'Guest' | 'Host' | 'Property Owner' | 'Admin';

export interface PropertyImage {
  url: string;
  caption: string;
}

export interface AmenityGroup {
  category: string;
  items: string[];
}

export interface Property {
  id: string;
  title: string;
  tagline: string;
  location: string;
  neighborhood: 'Midtown' | 'Boardwalk / Downtown' | 'North OC' | 'Ocean Pines' | 'Fenwick Island' | 'West Ocean City';
  address: string;
  distanceToBeach: string;
  pricePerNight: number;
  rating: number;
  reviewCount: number;
  bedrooms: number;
  bathrooms: number;
  sleeps: number;
  sqft: number;
  parkingSpaces: number;
  images: PropertyImage[];
  isOceanfront: boolean;
  isBayfront: boolean;
  hasPool: boolean;
  isPetFriendly: boolean;
  hasElevator: boolean;
  hasSmartTech: boolean;
  overview: string;
  bedConfiguration: string[];
  amenities: AmenityGroup[];
  houseRules: {
    checkIn: string;
    checkOut: string;
    quietHours: string;
    minAge: number;
    petPolicy: string;
    smokingPolicy: string;
    partyPolicy: string;
  };
  smartFeatures: string[];
  calendarBlockedDates: string[]; // YYYY-MM-DD
  ownerId: string;
}

export interface Booking {
  id: string;
  propertyId: string;
  propertyName: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  guestsCount: number;
  totalPrice: number;
  channel: 'Direct (OC Rental Pro)' | 'Airbnb' | 'VRBO' | 'Booking.com' | 'Expedia';
  status: 'Confirmed' | 'Checked-In' | 'Completed' | 'Cancelled';
  paymentStatus: 'Paid' | 'Pending' | 'Refunded';
  smartDoorCode?: string;
  turnoverCleaningStatus: 'Pending' | 'In Progress' | 'Cleaned & Inspected';
  notes?: string;
  createdAt: string;
}

export interface ChannelStatus {
  name: 'Airbnb' | 'VRBO' | 'Booking.com' | 'Expedia' | 'Direct (OC Rental Pro)';
  connected: boolean;
  lastSync: string;
  latencyMs: number;
  syncFeedUrl: string;
  activeListingsCount: number;
  health: 'Healthy' | 'Syncing' | 'Attention Required';
}

export interface SmartTechProduct {
  id: string;
  name: string;
  tagline: string;
  category: 'Smart Locks' | 'Noise Monitoring' | 'Smart Thermostats' | 'Mesh Wi-Fi' | 'Water Protection' | 'Security';
  hardwarePrice: number;
  installFee: number;
  monthlyServiceFee?: number;
  coastalBenefit: string;
  features: string[];
  specs: string;
  image: string;
  recommendedFor: string;
  badge?: string;
}

export interface GuidePlace {
  id: string;
  title: string;
  category: 'Crab Houses & Seafood' | 'Sunset & Nightlife' | 'Breakfast & Cafes' | 'Boardwalk & Attractions' | 'Outdoor & Water Sports' | 'Local Essentials & Rules';
  address: string;
  rating: number;
  priceLevel: '$' | '$$' | '$$$' | '$$$$';
  description: string;
  insiderTip: string;
  image: string;
  phone?: string;
  badge?: string;
}

export interface SearchMemoryItem {
  id: string;
  query: string;
  intent: string;
  summary: string;
  timestamp: number;
  role: UserRole;
  targetTab?: string;
}

export interface AISearchResult {
  intent: 'PROPERTY_SEARCH' | 'SMART_TECH' | 'OWNER_SERVICES' | 'LOCAL_GUIDE' | 'HOST_INQUIRY';
  categoryTitle: string;
  summary: string;
  recommendedTab: string;
  filterCriteria?: {
    bedrooms?: number;
    location?: string;
    oceanfront?: boolean;
    petFriendly?: boolean;
    pool?: boolean;
    techFocus?: boolean;
    ownerServices?: boolean;
  };
  suggestedNextSteps?: string[];
  aiGenerated: boolean;
  source: string;
}

export interface OwnerStatement {
  propertyId: string;
  month: string;
  grossRent: number;
  managementCommission: number; // e.g. 18%
  cleaningFeesEarned: number;
  maintenanceCosts: number;
  netPayout: number;
  occupancyRate: number;
  bookedNights: number;
  averageDailyRate: number;
}
