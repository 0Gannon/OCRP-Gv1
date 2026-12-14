export type UserRole = 'Guest' | 'Host' | 'Property Owner' | 'Admin' | 'Cleaner' | 'Maintenance Tech';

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

export type TemplateCategory =
  | 'contract'
  | 'owner_booking_notification'
  | 'guest_booking_confirmation'
  | 'owner_comm'
  | 'guest_comm'
  | 'cleaning_template'
  | 'maintenance_template';

export interface OpsTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  subject: string;
  body: string;
  checklist?: string[];
  isDefault: boolean;
  updatedAt: string;
}

export interface GroupMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleTag: string;
  active: boolean;
  specialties?: string[];
  propertyIds?: string[];
}

export interface ContactGroup {
  id: string;
  name: string;
  description: string;
  color: string;
  routingCapability: 'None' | 'Cleaning' | 'Maintenance' | 'Owner' | 'Guest' | 'Vendor';
  isSystem?: boolean;
  members: GroupMember[];
  createdAt: string;
}

export interface RoutingRule {
  id: string;
  name: string;
  requestType: 'Cleaning' | 'Maintenance';
  triggerSource: 'BookingCheckout' | 'ManualRequest' | 'Any';
  priorityMatch: 'Any' | 'Standard' | 'Urgent';
  keywordMatch: string;
  targetGroupId: string;
  assignmentMode: 'ManagerQueue' | 'AutoRoundRobin' | 'SpecificMember';
  specificMemberId?: string;
  templateId: string;
  enabled: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface OpsTask {
  id: string;
  type: 'Cleaning' | 'Maintenance' | 'ManagerAssignment';
  propertyId: string;
  propertyTitle: string;
  propertyAddress: string;
  bookingId?: string;
  linkedTaskId?: string;
  title: string;
  description: string;
  scheduledDate: string;
  scheduledTime: string;
  priority: 'Standard' | 'Urgent';
  status: 'Unassigned' | 'Assigned' | 'In Progress' | 'Completed';
  targetGroupId: string;
  assignedMemberId?: string;
  assignedMemberName?: string;
  assignedMemberEmail?: string;
  templateId?: string;
  checklist: ChecklistItem[];
  completionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OpsMessage {
  id: string;
  taskId?: string;
  participantEmail: string;
  senderName: string;
  senderEmail: string;
  senderRole: 'Admin' | 'Property Manager' | 'Cleaner' | 'Maintenance Tech';
  body: string;
  createdAt: string;
}

export interface OpsNotification {
  id: string;
  recipientEmail: string;
  recipientRole: 'Manager' | 'Cleaner' | 'Maintenance Tech' | 'Owner' | 'Guest';
  title: string;
  body: string;
  category: 'Assignment' | 'TaskUpdate' | 'Booking' | 'Message';
  relatedTaskId?: string;
  read: boolean;
  createdAt: string;
}

export interface OpsSessionUser {
  accountId: string;
  name: string;
  email: string;
  role: 'Admin' | 'Cleaner' | 'Maintenance Tech';
  memberId?: string;
}

export interface CrewDirectoryEntry {
  id: string;
  name: string;
  email: string;
  role: 'Cleaner' | 'Maintenance Tech';
  hasAccount: boolean;
}

export interface BookingAutomationResult {
  cleaningTask: OpsTask;
  managerTask: OpsTask | null;
  matchedRuleName: string;
  ownerNotification: {
    templateName: string;
    toEmail: string;
    toName: string;
    subject: string;
    body: string;
  };
  guestConfirmation: {
    templateName: string;
    toEmail: string;
    toName: string;
    subject: string;
    body: string;
  };
}
