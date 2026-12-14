import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../.data');
const STORE_PATH = path.resolve(DATA_DIR, 'ops-store.json');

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
  linkedTaskId?: string; // ManagerAssignment points to the Cleaning/Maintenance task to assign
  title: string;
  description: string;
  scheduledDate: string; // YYYY-MM-DD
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
  participantEmail: string; // crew member email for scoping thread
  senderName: string;
  senderEmail: string;
  senderRole: 'Admin' | 'Property Manager' | 'Cleaner' | 'Maintenance Tech';
  body: string;
  createdAt: string;
}

export interface OpsNotification {
  id: string;
  recipientEmail: string; // 'MANAGER' for property manager queue, or specific member email
  recipientRole: 'Manager' | 'Cleaner' | 'Maintenance Tech' | 'Owner' | 'Guest';
  title: string;
  body: string;
  category: 'Assignment' | 'TaskUpdate' | 'Booking' | 'Message';
  relatedTaskId?: string;
  read: boolean;
  createdAt: string;
}

export interface StaffAccount {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Cleaner' | 'Maintenance Tech';
  groupId?: string;
  memberId?: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface OpsDatabase {
  templates: OpsTemplate[];
  groups: ContactGroup[];
  routingRules: RoutingRule[];
  tasks: OpsTask[];
  messages: OpsMessage[];
  notifications: OpsNotification[];
  accounts: StaffAccount[];
  roundRobinCursor: Record<string, number>;
}

const SESSION_SECRET =
  process.env.OPS_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface SessionPayload {
  accountId: string;
  name: string;
  email: string;
  role: 'Admin' | 'Cleaner' | 'Maintenance Tech';
  memberId?: string;
  exp: number;
}

export function createSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const payload: SessionPayload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function renderTemplateString(template: string, variables: Record<string, string | number>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
    const value = variables[key];
    return value !== undefined && value !== null ? String(value) : `{{${key}}}`;
  });
}

function createInitialSeed(): OpsDatabase {
  const now = new Date().toISOString();
  return {
    templates: [
      {
        id: 'tpl-contract-full',
        name: 'Standard Full-Service Management Agreement (18%)',
        category: 'contract',
        subject: 'Management Agreement - {{property_title}} ({{owner_name}})',
        body: [
          'VACATION RENTAL PROPERTY MANAGEMENT AGREEMENT',
          'OC RENTAL PRO, LLC — OCEAN CITY, MARYLAND',
          '====================================================================',
          '',
          'Effective Date: {{effective_date}}',
          'Property Owner ("Owner"): {{owner_name}} ({{owner_email}})',
          'Management Company ("Manager"): OC Rental Pro, LLC, 4800 Coastal Highway, Suite 200, Ocean City, MD 21842',
          '',
          '1. MANAGED PROPERTY',
          'Unit Title: {{property_title}}',
          'Address: {{property_address}}',
          '',
          '2. COMMISSION & DISBURSEMENT TERMS',
          'Manager shall market and manage reservations across Direct, Airbnb, VRBO, Booking.com, and Expedia at a management fee of {{commission_rate}}% of gross rent. Net owner payouts are issued via ACH on the 1st business day of each month.',
          '',
          '3. SMART COASTAL TECHNOLOGY & TOWN ORDINANCES',
          'Property utilizes keyless smart locks and privacy-safe noise monitoring in compliance with Ocean City Town Ordinance quiet hours (10:00 PM - 8:00 AM).',
          '',
          '4. TURNOVER CLEANING & MAINTENANCE',
          'Manager coordinates automated checkout cleaning tasks and preventative maintenance dispatch through local Ocean City crews. Single repairs over $350 require prior Owner approval except for emergency leaks or HVAC failures.',
          '',
          '5. CONTRACT TERM',
          'Initial Term: {{term_months}} months. Owner retains unlimited personal stays at 0% commission.',
        ].join('\n'),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl-contract-cohost',
        name: 'Co-Hosting & Smart Tech Automation Addendum (12%)',
        category: 'contract',
        subject: 'Co-Hosting & Smart Tech Agreement - {{property_title}} ({{owner_name}})',
        body: [
          'CO-HOSTING & SMART RENTAL AUTOMATION AGREEMENT',
          'OC RENTAL PRO, LLC — OCEAN CITY, MARYLAND',
          '====================================================================',
          '',
          'Effective Date: {{effective_date}}',
          'Owner: {{owner_name}} ({{owner_email}})',
          'Property: {{property_title}} — {{property_address}}',
          '',
          '1. SCOPE OF CO-HOSTING',
          'OC Rental Pro provides 24/7 guest messaging, multi-channel calendar synchronization, smart lock PIN automation, and turnover crew coordination for a {{commission_rate}}% co-hosting commission.',
          '',
          '2. SMART HARDWARE MONITORING',
          'Includes Schlage Encode smart deadbolt code management, Minut noise alert response, and Ecobee balcony HVAC energy cutoff monitoring.',
        ].join('\n'),
        isDefault: false,
        updatedAt: now,
      },
      {
        id: 'tpl-owner-booking',
        name: 'Owner New Booking Notification',
        category: 'owner_booking_notification',
        subject: '[Owner Notice] New Booking Confirmed for {{property_title}} ({{check_in}} – {{check_out}})',
        body: [
          'Hello {{owner_name}},',
          '',
          'Great news! A new reservation has been confirmed for your property:',
          '',
          '• Rental Unit: {{property_title}}',
          '• Reservation ID: {{booking_id}}',
          '• Booking Channel: {{channel}}',
          '• Dates: {{check_in}} to {{check_out}} ({{nights}} nights)',
          '• Party Size: {{guests_count}} guests',
          '• Gross Booking Total: ${{total_price}}',
          '• Estimated Net Owner Payout (after 18% fee): ${{estimated_owner_net}}',
          '',
          'Your unit’s dedicated Google Calendar has been updated and an automated checkout turnover cleaning task has been queued for {{check_out}}.',
          '',
          'Best regards,',
          'OC Rental Pro Owner Relations — Ocean City, MD',
        ].join('\n'),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl-guest-confirmation',
        name: 'Guest Booking Confirmation & Smart Check-In Guide',
        category: 'guest_booking_confirmation',
        subject: 'Booking Confirmed! Your Ocean City Stay at {{property_title}} ({{booking_id}})',
        body: [
          'Welcome to Ocean City, {{guest_name}}!',
          '',
          'Your coastal getaway is officially confirmed. Here are your reservation details and smart keyless arrival instructions:',
          '',
          '• Property: {{property_title}}',
          '• Address: {{property_address}}',
          '• Confirmation #: {{booking_id}}',
          '• Check-In: {{check_in}} at 4:00 PM',
          '• Check-Out: {{check_out}} at 10:00 AM',
          '• Guests: {{guests_count}}',
          '• Total Paid: ${{total_price}}',
          '',
          'YOUR SMART LOCK KEYLESS CODE: {{door_code}}',
          '(Activates automatically at 4:00 PM on {{check_in}} and expires at 10:00 AM on {{check_out}}.)',
          '',
          'Wi-Fi Network: OCRentalPro-Guest-5G | Password: SunAndSand2026!',
          'Quiet Hours: 10:00 PM – 8:00 AM (Town of Ocean City Ordinance).',
          '',
          'Need anything before arrival? Reply to this email or call our 24/7 Ocean City Host Desk at (410) 289-PROS.',
          '',
          'See you at the beach,',
          'OC Rental Pro Hospitality Team',
        ].join('\n'),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl-guest-prearrival',
        name: 'Guest 48-Hour Pre-Arrival Reminder',
        category: 'guest_comm',
        subject: '48 Hours Until Beach Time! Arrival Info for {{property_title}}',
        body: [
          'Hi {{guest_name}},',
          '',
          'Ocean City is waiting! Just a quick reminder that check-in at {{property_title}} begins at 4:00 PM on {{check_in}}. Your keyless entry PIN is {{door_code}}.',
          '',
          'Tip: Traffic across Route 90 and Route 50 bridges peaks Friday afternoon—check our Local OC Guide for great crab houses if you arrive early!',
        ].join('\n'),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl-owner-monthly',
        name: 'Owner Monthly Revenue & Inspection Summary',
        category: 'owner_comm',
        subject: 'Monthly Owner Performance & Care Report — {{property_title}}',
        body: [
          'Dear {{owner_name}},',
          '',
          'Your monthly revenue statement and smart home telemetry report for {{property_title}} are now available in the OC Rental Pro Owners Portal.',
          '',
          'Please reply if you would like to block upcoming family stay dates or schedule a Google Meet review.',
        ].join('\n'),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl-cleaning-checkout',
        name: 'Standard Checkout Turnover Cleaning',
        category: 'cleaning_template',
        subject: '[Cleaning Dispatch] Checkout Turnover — {{property_title}} on {{due_date}}',
        body: [
          'Hello {{assignee_name}},',
          '',
          'You have been assigned a checkout turnover clean:',
          '• Property: {{property_title}} ({{property_address}})',
          '• Checkout Date: {{due_date}} at 10:00 AM (Ready by 3:30 PM)',
          '• Booking Ref: {{booking_id}}',
          '• Special Notes: {{details}}',
          '',
          'Please complete every checklist item in your Cleaner Portal and mark the task Completed once inspected.',
        ].join('\n'),
        checklist: [
          'Strip and launder all bed linens and bath towels; remake beds with fresh coastal set',
          'Sanitize kitchen counters, microwave, fridge interior, and run/empty dishwasher',
          'Deep clean all bathrooms, mirrors, and restock starter soaps & paper goods',
          'Vacuum sand from floors, rugs, and wipe down balcony sliders & outdoor furniture',
          'Verify smart lock battery >30%, reset thermostat to 72°F, and check for forgotten guest items',
        ],
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl-maint-general',
        name: 'Coastal Maintenance & Smart Tech Work Order',
        category: 'maintenance_template',
        subject: '[Maintenance Work Order - {{priority}}] {{property_title}}: {{task_title}}',
        body: [
          'Hello {{assignee_name}},',
          '',
          'A maintenance work order has been routed to you:',
          '• Unit: {{property_title}} ({{property_address}})',
          '• Priority: {{priority}}',
          '• Scheduled Date: {{due_date}}',
          '• Issue: {{task_title}}',
          '• Details: {{details}}',
          '',
          'Update job progress and message the Property Manager directly inside your Maintenance Tech Portal.',
        ].join('\n'),
        checklist: [
          'Inspect reported issue on site and confirm unit access via vendor PIN',
          'Verify HVAC filters, balcony door contact sensors, and smart lock connectivity',
          'Complete repair or replacement and test full functionality',
          'Clean work area and log parts used / completion notes in Tech Portal',
        ],
        isDefault: true,
        updatedAt: now,
      },
    ],
    groups: [
      {
        id: 'grp-cleaners',
        name: 'Active Cleaners',
        description: 'Ocean City turnover cleaning teams eligible for automated checkout task assignment.',
        color: 'sky',
        routingCapability: 'Cleaning',
        isSystem: true,
        createdAt: now,
        members: [
          {
            id: 'mem-cln-1',
            name: 'Maria Santos (Coastal Sparkle)',
            email: 'maria.clean@ocrentalpro.com',
            phone: '(410) 555-2104',
            roleTag: 'Lead Cleaner',
            active: true,
            specialties: ['Oceanfront Condos', 'Same-Day Turnovers', 'Linen Service'],
          },
          {
            id: 'mem-cln-2',
            name: 'Devon Brooks (Boardwalk Shine)',
            email: 'devon.clean@ocrentalpro.com',
            phone: '(410) 555-3318',
            roleTag: 'Turnover Specialist',
            active: true,
            specialties: ['Single Family Homes', 'Pet-Friendly Deep Clean'],
          },
        ],
      },
      {
        id: 'grp-maintenance',
        name: 'Active Maintenance Techs',
        description: 'Licensed Ocean City HVAC, plumbing, and smart home lock/sensor technicians.',
        color: 'amber',
        routingCapability: 'Maintenance',
        isSystem: true,
        createdAt: now,
        members: [
          {
            id: 'mem-mnt-1',
            name: 'Carlos Rivera (Delmarva Tech)',
            email: 'carlos.tech@ocrentalpro.com',
            phone: '(410) 555-6490',
            roleTag: 'Smart Home & HVAC Tech',
            active: true,
            specialties: ['Schlage Smart Locks', 'Ecobee HVAC', 'Minut Sensors'],
          },
          {
            id: 'mem-mnt-2',
            name: 'Hannah Reid (Shoreline Repairs)',
            email: 'hannah.tech@ocrentalpro.com',
            phone: '(410) 555-8822',
            roleTag: 'Plumbing & General Maint',
            active: true,
            specialties: ['Moen Flo Leak Valves', 'Appliances', 'Deck & Exterior'],
          },
        ],
      },
      {
        id: 'grp-owners',
        name: 'Property Owners',
        description: 'Registered rental homeowners receiving booking notifications, statements, and contracts.',
        color: 'emerald',
        routingCapability: 'Owner',
        isSystem: true,
        createdAt: now,
        members: [
          {
            id: 'mem-own-1',
            name: 'Miller Family Trust',
            email: 'ocmdpm@gmail.com',
            phone: '(410) 555-4012',
            roleTag: 'Owner — Grand Atlantic & Ocean Pines',
            active: true,
            propertyIds: ['prop-grand-atlantic', 'prop-ocean-pines-sanctuary'],
          },
          {
            id: 'mem-own-2',
            name: 'Harrison Coastal Holdings',
            email: 'harrisons@example.com',
            phone: '(301) 555-9910',
            roleTag: 'Owner — Boardwalk Breeze',
            active: true,
            propertyIds: ['prop-boardwalk-breeze'],
          },
        ],
      },
      {
        id: 'grp-guests',
        name: 'VIP & Repeat Guests',
        description: 'Registered vacationers receiving booking confirmations and seasonal Ocean City offers.',
        color: 'indigo',
        routingCapability: 'Guest',
        isSystem: true,
        createdAt: now,
        members: [
          {
            id: 'mem-gst-1',
            name: 'Sarah Jenkins',
            email: 'sarah.j@example.com',
            phone: '(410) 555-0192',
            roleTag: 'Repeat Guest',
            active: true,
          },
          {
            id: 'mem-gst-2',
            name: 'David K. Hoffman',
            email: 'dhoffman@example.com',
            phone: '(215) 555-3390',
            roleTag: 'Direct Booking VIP',
            active: true,
          },
        ],
      },
      {
        id: 'grp-vendors',
        name: 'Coastal Vendors & Suppliers',
        description: 'Linen supply, pool service, pest control, and boat dock contractors.',
        color: 'purple',
        routingCapability: 'Vendor',
        isSystem: true,
        createdAt: now,
        members: [
          {
            id: 'mem-vnd-1',
            name: 'Eastern Shore Linen & Beach Supply',
            email: 'orders@shorelinens.example.com',
            phone: '(410) 555-7100',
            roleTag: 'Linen Vendor',
            active: true,
          },
        ],
      },
    ],
    routingRules: [
      {
        id: 'rule-checkout-clean',
        name: 'Automatic Checkout Cleaning → Manager Assignment Queue',
        requestType: 'Cleaning',
        triggerSource: 'BookingCheckout',
        priorityMatch: 'Any',
        keywordMatch: '',
        targetGroupId: 'grp-cleaners',
        assignmentMode: 'ManagerQueue',
        templateId: 'tpl-cleaning-checkout',
        enabled: true,
      },
      {
        id: 'rule-urgent-maint',
        name: 'Urgent Smart Lock / HVAC Maintenance → Auto Round-Robin Tech',
        requestType: 'Maintenance',
        triggerSource: 'ManualRequest',
        priorityMatch: 'Urgent',
        keywordMatch: 'lock,hvac,ac,leak,water',
        targetGroupId: 'grp-maintenance',
        assignmentMode: 'AutoRoundRobin',
        templateId: 'tpl-maint-general',
        enabled: true,
      },
      {
        id: 'rule-standard-maint',
        name: 'Standard Maintenance Requests → Manager Assignment Queue',
        requestType: 'Maintenance',
        triggerSource: 'ManualRequest',
        priorityMatch: 'Standard',
        keywordMatch: '',
        targetGroupId: 'grp-maintenance',
        assignmentMode: 'ManagerQueue',
        templateId: 'tpl-maint-general',
        enabled: true,
      },
    ],
    tasks: [
      {
        id: 'TSK-4101',
        type: 'Cleaning',
        propertyId: 'prop-grand-atlantic',
        propertyTitle: 'The Grand Atlantic Penthouse',
        propertyAddress: '4801 Coastal Highway, Ocean City, MD 21842',
        bookingId: 'BK-8901',
        title: 'Checkout Turnover Clean — BK-8901 (Sarah Jenkins)',
        description: 'Auto-created on booking checkout date. Awaiting Property Manager cleaner assignment.',
        scheduledDate: '2026-10-25',
        scheduledTime: '10:00',
        priority: 'Standard',
        status: 'Unassigned',
        targetGroupId: 'grp-cleaners',
        templateId: 'tpl-cleaning-checkout',
        checklist: [
          { id: 'c1', text: 'Strip and launder all bed linens and bath towels', done: false },
          { id: 'c2', text: 'Sanitize kitchen counters, fridge & dishwasher', done: false },
          { id: 'c3', text: 'Deep clean bathrooms & restock paper goods', done: false },
          { id: 'c4', text: 'Vacuum sand and wipe balcony sliding glass doors', done: false },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'MGR-4101',
        type: 'ManagerAssignment',
        propertyId: 'prop-grand-atlantic',
        propertyTitle: 'The Grand Atlantic Penthouse',
        propertyAddress: '4801 Coastal Highway, Ocean City, MD 21842',
        bookingId: 'BK-8901',
        linkedTaskId: 'TSK-4101',
        title: 'Assign Cleaner: The Grand Atlantic Penthouse (Checkout 2026-10-25)',
        description: 'Booking BK-8901 created a checkout cleaning task. Assign an active cleaner from Active Cleaners.',
        scheduledDate: '2026-10-25',
        scheduledTime: '10:00',
        priority: 'Standard',
        status: 'Unassigned',
        targetGroupId: 'grp-cleaners',
        checklist: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'TSK-4102',
        type: 'Maintenance',
        propertyId: 'prop-boardwalk-breeze',
        propertyTitle: 'Boardwalk Breeze Coastal Villa',
        propertyAddress: '14 Atlantic Avenue, Ocean City, MD 21842',
        title: 'Inspect Yale Smart Lock Battery & Exterior Porch Light',
        description: 'Routine pre-weekend smart tech health check.',
        scheduledDate: '2026-10-27',
        scheduledTime: '13:00',
        priority: 'Standard',
        status: 'Assigned',
        targetGroupId: 'grp-maintenance',
        assignedMemberId: 'mem-mnt-1',
        assignedMemberName: 'Carlos Rivera (Delmarva Tech)',
        assignedMemberEmail: 'carlos.tech@ocrentalpro.com',
        templateId: 'tpl-maint-general',
        checklist: [
          { id: 'm1', text: 'Replace 4x AA batteries in front Yale deadbolt', done: false },
          { id: 'm2', text: 'Verify exterior porch LED photocell sensor', done: false },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ],
    messages: [
      {
        id: 'MSG-901',
        taskId: 'TSK-4102',
        participantEmail: 'carlos.tech@ocrentalpro.com',
        senderName: 'OC Rental Pro Property Manager',
        senderEmail: 'ocmdpm@gmail.com',
        senderRole: 'Property Manager',
        body: 'Hi Carlos — please check the front smart lock batteries at Boardwalk Breeze before Friday arrivals.',
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: 'NTF-501',
        recipientEmail: 'MANAGER',
        recipientRole: 'Manager',
        title: 'Action Needed: Assign Cleaner for The Grand Atlantic Penthouse',
        body: 'Booking BK-8901 generated an unassigned checkout cleaning task for 2026-10-25.',
        category: 'Assignment',
        relatedTaskId: 'TSK-4101',
        read: false,
        createdAt: now,
      },
      {
        id: 'NTF-502',
        recipientEmail: 'carlos.tech@ocrentalpro.com',
        recipientRole: 'Maintenance Tech',
        title: 'New Maintenance Job Assigned: Boardwalk Breeze Coastal Villa',
        body: 'Scheduled for 2026-10-27 at 1:00 PM — Inspect Yale Smart Lock Battery & Exterior Porch Light.',
        category: 'Assignment',
        relatedTaskId: 'TSK-4102',
        read: false,
        createdAt: now,
      },
    ],
    accounts: [],
    roundRobinCursor: {},
  };
}

let cachedDb: OpsDatabase | null = null;

export function getOpsDb(): OpsDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      cachedDb = JSON.parse(raw) as OpsDatabase;
      return cachedDb;
    }
  } catch (err) {
    console.warn('Initializing fresh ops store:', err);
  }
  cachedDb = createInitialSeed();
  saveOpsDb(cachedDb);
  return cachedDb;
}

export function saveOpsDb(db: OpsDatabase): void {
  cachedDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const resolved = path.resolve(STORE_PATH);
    if (!resolved.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid store path');
    }
    fs.writeFileSync(resolved, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist ops store:', err);
  }
}

export function findMatchingRoutingRule(
  db: OpsDatabase,
  params: {
    requestType: 'Cleaning' | 'Maintenance';
    triggerSource: 'BookingCheckout' | 'ManualRequest';
    priority: 'Standard' | 'Urgent';
    text: string;
  }
): RoutingRule | undefined {
  const lower = params.text.toLowerCase();
  const candidates = db.routingRules.filter(
    (r) =>
      r.enabled &&
      r.requestType === params.requestType &&
      (r.triggerSource === params.triggerSource || r.triggerSource === 'Any') &&
      (r.priorityMatch === params.priority || r.priorityMatch === 'Any')
  );

  // Prefer keyword-matched rule first
  const keywordHit = candidates.find((r) => {
    if (!r.keywordMatch.trim()) return false;
    return r.keywordMatch
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean)
      .some((kw) => lower.includes(kw));
  });
  if (keywordHit) return keywordHit;

  // Otherwise fallback to first matching general rule
  return candidates.find((r) => !r.keywordMatch.trim()) || candidates[0];
}
