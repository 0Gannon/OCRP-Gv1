import React, { useState } from 'react';
import { UserRole, Property, Booking, ChannelStatus } from './types';
import { INITIAL_PROPERTIES, INITIAL_BOOKINGS, INITIAL_CHANNELS } from './data/mockData';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { OpsAuthProvider } from './context/OpsAuthContext';
import { Navbar } from './components/Navbar';
import { HeroSearch } from './components/HeroSearch';
import { PropertyList } from './components/PropertyList';
import { PropertyDetailModal } from './components/PropertyDetailModal';
import { BookingModal } from './components/BookingModal';
import { AskHostModal } from './components/AskHostModal';
import { SmartTechPage } from './components/SmartTechPage';
import { ChannelSyncDashboard } from './components/ChannelSyncDashboard';
import { OwnersPortal } from './components/OwnersPortal';
import { LocalGuidePage } from './components/LocalGuidePage';
import { GuestHubModal } from './components/GuestHubModal';
import { WorkspaceHub } from './components/WorkspaceHub';
import { OperationsStudio } from './components/OperationsStudio';
import { CrewPortal } from './components/CrewPortal';
import { Footer } from './components/Footer';
import { 
  Building2, 
  UserCheck, 
  ShieldCheck, 
  Home, 
  KeyRound, 
  CalendarCheck,
  Sparkles,
  Wrench
} from 'lucide-react';

function AppShell() {
  const [currentRole, setCurrentRole] = useState<UserRole>('Guest');
  const [currentTab, setCurrentTab] = useState<string>('listings');
  
  // Data state
  const [properties, setProperties] = useState<Property[]>(INITIAL_PROPERTIES);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [channels, setChannels] = useState<ChannelStatus[]>(INITIAL_CHANNELS);

  // Active Modals
  const [detailProperty, setDetailProperty] = useState<Property | null>(null);
  const [bookingProperty, setBookingProperty] = useState<Property | null>(null);
  const [askHostProperty, setAskHostProperty] = useState<Property | null>(null);
  const [isGuestHubOpen, setIsGuestHubOpen] = useState(false);

  // Search filter criteria passed from AI Search Router
  const [appliedFilters, setAppliedFilters] = useState<any>(null);

  // Sync Channels via API
  const handleSyncChannels = async () => {
    try {
      const res = await fetch('/api/sync/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'ALL' }),
      });
      if (res.ok) {
        await res.json();
        setChannels((prev) =>
          prev.map((c) => ({
            ...c,
            lastSync: 'Just now',
            latencyMs: Math.floor(100 + Math.random() * 150),
          }))
        );
      }
    } catch (err) {
      console.warn('Channel sync fallback', err);
      setChannels((prev) =>
        prev.map((c) => ({
          ...c,
          lastSync: 'Just now',
        }))
      );
    }
  };

  // Add booking
  const handleBookingConfirmed = (newBooking: Booking) => {
    setBookings((prev) => [newBooking, ...prev]);
    setProperties((prev) =>
      prev.map((p) => {
        if (p.id === newBooking.propertyId) {
          return {
            ...p,
            calendarBlockedDates: [...p.calendarBlockedDates, newBooking.checkIn, newBooking.checkOut],
          };
        }
        return p;
      })
    );
  };

  // Add manual block
  const handleAddManualBlock = (block: { propertyId: string; checkIn: string; checkOut: string; reason: string }) => {
    const prop = properties.find((p) => p.id === block.propertyId);
    const newBooking: Booking = {
      id: `BLK-${Math.floor(1000 + Math.random() * 9000)}`,
      propertyId: block.propertyId,
      propertyName: prop?.title || 'Selected Property',
      guestName: `[BLOCKED] ${block.reason}`,
      guestEmail: 'operations@ocrentalpro.com',
      guestPhone: '(410) 289-PROS',
      checkIn: block.checkIn,
      checkOut: block.checkOut,
      guestsCount: 0,
      totalPrice: 0,
      channel: 'Direct (OC Rental Pro)',
      status: 'Confirmed',
      paymentStatus: 'Paid',
      turnoverCleaningStatus: 'In Progress',
      createdAt: new Date().toISOString(),
    };

    setBookings((prev) => [newBooking, ...prev]);
    setProperties((prev) =>
      prev.map((p) => {
        if (p.id === block.propertyId) {
          return {
            ...p,
            calendarBlockedDates: [...p.calendarBlockedDates, block.checkIn, block.checkOut],
          };
        }
        return p;
      })
    );
  };

  const handleUpdateCleaningStatus = (bookingId: string, status: Booking['turnoverCleaningStatus']) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, turnoverCleaningStatus: status } : b))
    );
  };

  const handleNavigateTab = (tab: string, filter?: any) => {
    setCurrentTab(tab);
    if (filter) {
      setAppliedFilters(filter);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans">
      {/* Navigation Bar */}
      <Navbar
        currentTab={currentTab}
        onTabChange={(tab) => {
          setCurrentTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        currentRole={currentRole}
        onRoleChange={(role) => {
          setCurrentRole(role);
          if (role === 'Cleaner' || role === 'Maintenance Tech') {
            setCurrentTab('crew-portal');
          } else if (role === 'Admin') {
            setCurrentTab('ops-studio');
          }
        }}
        onOpenGuestHub={() => setIsGuestHubOpen(true)}
        confirmedBookingsCount={bookings.length}
      />

      {/* Role Banner Ribbon */}
      <div className="bg-slate-800 text-slate-300 text-xs py-2 px-4 sm:px-8 border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-white flex items-center gap-1.5">
            {currentRole === 'Guest' && <Home className="w-3.5 h-3.5 text-emerald-400" />}
            {currentRole === 'Host' && <UserCheck className="w-3.5 h-3.5 text-indigo-400" />}
            {currentRole === 'Property Owner' && <Building2 className="w-3.5 h-3.5 text-amber-400" />}
            {currentRole === 'Admin' && <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />}
            {currentRole === 'Cleaner' && <Sparkles className="w-3.5 h-3.5 text-sky-400" />}
            {currentRole === 'Maintenance Tech' && <Wrench className="w-3.5 h-3.5 text-orange-400" />}
            Viewing as {currentRole}:
          </span>
          <span className="text-slate-400 text-[11px]">
            {currentRole === 'Guest' && 'Browse vacation homes, smart lock PINs, and local Ocean City dining guide.'}
            {currentRole === 'Host' && 'Operations mode: Dispatch Google Tasks & Gmail work orders, manage turnovers & unit calendars.'}
            {currentRole === 'Property Owner' && 'Owner portal: View your Google Docs contract, unit Google Calendar, revenue statements & owner stays.'}
            {currentRole === 'Admin' && 'Master control: Contract & template builder, custom groups, automated routing, crew dispatch & Google Workspace.'}
            {currentRole === 'Cleaner' && 'Cleaner Portal: Dedicated login, turnover schedule calendar, checklists, messaging & notifications.'}
            {currentRole === 'Maintenance Tech' && 'Maintenance Tech Portal: Dedicated login, work order calendar, checklists, messaging & notifications.'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {currentRole !== 'Guest' && (
            <button
              onClick={() => setCurrentRole('Guest')}
              className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 underline"
            >
              Switch back to Guest
            </button>
          )}
        </div>
      </div>

      {/* Main Tab Routing */}
      <main className="flex-1">
        {currentTab === 'listings' && (
          <div>
            {/* AI Smart Search Hero with Search Memory */}
            <HeroSearch
              currentRole={currentRole}
              onNavigateTab={handleNavigateTab}
              onApplyPropertyFilter={(filters) => {
                setAppliedFilters(filters);
                const el = document.getElementById('vacation-rentals');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            {/* Featured Properties Grid */}
            <PropertyList
              properties={properties}
              onBookNow={(p) => setBookingProperty(p)}
              onMoreInfo={(p) => setDetailProperty(p)}
              onAskHost={(p) => setAskHostProperty(p)}
              appliedFilterCriteria={appliedFilters}
              onClearFilters={() => setAppliedFilters(null)}
            />

            {/* Value Proposition Callout Banner */}
            <section className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white py-14 px-4 sm:px-8 border-y border-slate-800">
              <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center sm:text-left">
                <div className="space-y-2 p-4 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-xs">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold">
                    <KeyRound className="w-5 h-5 text-sky-400" />
                  </div>
                  <h3 className="text-base font-bold font-display text-white">Smart Keyless Arrival</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Personalized door codes automatically generated and sent to guests for seamless 4:00 PM arrival with zero key handoffs.
                  </p>
                </div>

                <div className="space-y-2 p-4 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-xs">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
                    <CalendarCheck className="w-5 h-5 text-teal-400" />
                  </div>
                  <h3 className="text-base font-bold font-display text-white">Real-Time Multi-Channel Sync</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Simultaneous calendar lock across Direct, Airbnb, VRBO, Booking.com, and dedicated per-unit Google Calendars.
                  </p>
                </div>

                <div className="space-y-2 p-4 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-xs">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                    <Building2 className="w-5 h-5 text-amber-400" />
                  </div>
                  <h3 className="text-base font-bold font-display text-white">Google Workspace Powered</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Per-unit Drive folders, Google Docs owner contracts, Sheets exports, Google Tasks + Gmail crew dispatch, and Meet walkthroughs.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {currentTab === 'smart-tech' && (
          <SmartTechPage />
        )}

        {currentTab === 'booking-management' && (
          <ChannelSyncDashboard
            bookings={bookings}
            channels={channels}
            properties={properties}
            onSyncChannels={handleSyncChannels}
            onAddManualBlock={handleAddManualBlock}
            onUpdateCleaningStatus={handleUpdateCleaningStatus}
            isHostOrAdmin={currentRole === 'Host' || currentRole === 'Admin'}
          />
        )}

        {currentTab === 'owners-portal' && (
          <OwnersPortal
            properties={properties}
            bookings={bookings}
            onNavigateToSmartTech={() => handleNavigateTab('smart-tech')}
            onBlockDates={(propId, start, end, reason) => {
              handleAddManualBlock({ propertyId: propId, checkIn: start, checkOut: end, reason });
            }}
          />
        )}

        {currentTab === 'ops-studio' && (
          <OperationsStudio
            properties={properties}
            onSwitchToCrewPortal={() => handleNavigateTab('crew-portal')}
          />
        )}

        {currentTab === 'crew-portal' && (
          <CrewPortal
            preferredRole={
              currentRole === 'Maintenance Tech' ? 'Maintenance Tech' : 'Cleaner'
            }
          />
        )}

        {currentTab === 'workspace' && (
          <WorkspaceHub
            properties={properties}
            bookings={bookings}
            currentRole={currentRole}
          />
        )}

        {currentTab === 'local-guide' && (
          <LocalGuidePage />
        )}
      </main>

      {/* Footer */}
      <Footer onTabChange={(tab) => handleNavigateTab(tab)} />

      {/* Modals */}
      <PropertyDetailModal
        property={detailProperty}
        onClose={() => setDetailProperty(null)}
        onBookNow={(p) => setBookingProperty(p)}
        onAskHost={(p) => setAskHostProperty(p)}
      />

      <BookingModal
        property={bookingProperty}
        onClose={() => setBookingProperty(null)}
        onBookingConfirmed={handleBookingConfirmed}
      />

      <AskHostModal
        property={askHostProperty}
        onClose={() => setAskHostProperty(null)}
      />

      <GuestHubModal
        isOpen={isGuestHubOpen}
        onClose={() => setIsGuestHubOpen(false)}
        bookings={bookings}
        properties={properties}
      />
    </div>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <OpsAuthProvider>
        <AppShell />
      </OpsAuthProvider>
    </WorkspaceProvider>
  );
}

