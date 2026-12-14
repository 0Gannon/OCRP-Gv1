import React, { useState } from 'react';
import { Booking, ChannelStatus, Property } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  exportOperationsToGoogleSheet,
  syncBookingToUnitCalendar,
  createServiceRequestTaskAndEmail,
} from '../services/workspaceApi';
import { 
  RefreshCw, 
  Globe, 
  KeyRound, 
  Plus, 
  Search, 
  Link,
  ShieldAlert,
  Check,
  FileSpreadsheet,
  CalendarDays,
  Send,
  Loader2
} from 'lucide-react';

interface ChannelSyncDashboardProps {
  bookings: Booking[];
  channels: ChannelStatus[];
  properties: Property[];
  onSyncChannels: () => Promise<void>;
  onAddManualBlock: (block: { propertyId: string; checkIn: string; checkOut: string; reason: string }) => void;
  onUpdateCleaningStatus: (bookingId: string, status: Booking['turnoverCleaningStatus']) => void;
  isHostOrAdmin: boolean;
}

export const ChannelSyncDashboard: React.FC<ChannelSyncDashboardProps> = ({
  bookings,
  channels,
  properties,
  onSyncChannels,
  onAddManualBlock,
  onUpdateCleaningStatus,
  isHostOrAdmin,
}) => {
  const {
    user,
    accessToken,
    signIn,
    requestConfirmation,
    notify,
    handleApiError,
  } = useWorkspace();

  const [isSyncing, setIsSyncing] = useState(false);
  const [exportingSheet, setExportingSheet] = useState(false);
  const [syncingGoogleCal, setSyncingGoogleCal] = useState(false);
  const [selectedChannelFilter, setSelectedChannelFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [blockPropertyId, setBlockPropertyId] = useState(properties[0]?.id || '');
  const [blockCheckIn, setBlockCheckIn] = useState('2026-11-08');
  const [blockCheckOut, setBlockCheckOut] = useState('2026-11-11');
  const [blockReason, setBlockReason] = useState('Owner Maintenance & HVAC Inspection');
  const [copiedFeed, setCopiedFeed] = useState<string | null>(null);

  const handleSyncClick = async () => {
    setIsSyncing(true);
    await onSyncChannels();
    setTimeout(() => {
      setIsSyncing(false);
    }, 800);
  };

  const handleExportGoogleSheets = async () => {
    let token = accessToken;
    if (!token) {
      token = await signIn();
      if (!token) return;
    }

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Sheets & Drive',
      title: 'Export Check-Ins, Check-Outs, Guests & Metrics to Google Sheets?',
      description:
        'Creates a live 3-tab Google Spreadsheet with all reservation check-ins/check-outs, guest contact details, and portfolio metrics inside your /Rental Units Drive folder.',
      affectedItems: [
        `Reservations exported: ${bookings.length}`,
        `Units summarized: ${properties.length}`,
      ],
      confirmButtonLabel: 'Export to Google Sheets',
    });
    if (!confirmed) return;

    setExportingSheet(true);
    try {
      const res = await exportOperationsToGoogleSheet(token, bookings, properties);
      notify({
        type: 'success',
        title: 'Exported to Google Sheets',
        detail: `Created "${res.title}" (${res.rowsExported} rows).`,
        linkUrl: res.spreadsheetUrl,
        linkLabel: 'Open Google Sheet',
      });
    } catch (err) {
      handleApiError(err, 'Google Sheets export failed.');
    } finally {
      setExportingSheet(false);
    }
  };

  const handlePushToUnitCalendars = async () => {
    let token = accessToken;
    if (!token) {
      token = await signIn();
      if (!token) return;
    }

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Calendar',
      title: 'Push All Bookings to Per-Unit Google Calendars?',
      description:
        'Ensures each rental unit has its own dedicated Google Calendar ("OC Rental Pro - <Unit>") and inserts every booking so unit owners can see their schedule.',
      affectedItems: bookings.map((b) => `${b.id}: ${b.propertyName} (${b.checkIn} → ${b.checkOut})`),
      confirmButtonLabel: 'Sync to Unit Calendars',
    });
    if (!confirmed) return;

    setSyncingGoogleCal(true);
    try {
      let created = 0;
      let skipped = 0;
      for (const bk of bookings) {
        const prop = properties.find((p) => p.id === bk.propertyId);
        if (!prop) continue;
        const res = await syncBookingToUnitCalendar(token, prop, bk);
        if (res.skippedDuplicate) skipped += 1;
        else created += 1;
      }
      notify({
        type: 'success',
        title: 'Google Calendars Updated',
        detail: `Synced ${created} new booking event(s) into per-unit Google Calendars (${skipped} already present).`,
      });
    } catch (err) {
      handleApiError(err, 'Failed to sync bookings to Google Calendar.');
    } finally {
      setSyncingGoogleCal(false);
    }
  };

  const handleDispatchCleaningForBooking = async (bk: Booking) => {
    let token = accessToken;
    if (!token) {
      token = await signIn();
      if (!token) return;
    }
    const prop = properties.find((p) => p.id === bk.propertyId);
    const recipientEmail = user?.email || 'ocmdpm@gmail.com';

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Tasks & Gmail',
      title: `Dispatch Turnover Cleaning for ${bk.propertyName}?`,
      description:
        'Creates a turnover cleaning task in Google Tasks ("OC Rental Pro - Cleaning") and emails the assigned cleaning crew via Gmail.',
      affectedItems: [
        `Google Task: Turnover Clean after ${bk.guestName} (${bk.checkOut} at 10:00 AM)`,
        `Gmail Notification To: ${recipientEmail}`,
      ],
      confirmButtonLabel: 'Create Task & Send Email',
    });
    if (!confirmed) return;

    try {
      await createServiceRequestTaskAndEmail(token, {
        category: 'Cleaning',
        propertyTitle: bk.propertyName,
        propertyAddress: prop?.address || 'Ocean City, MD',
        title: `Turnover Clean after ${bk.guestName} (${bk.id})`,
        details: `Check-out on ${bk.checkOut} at 10:00 AM. Smart door code: ${bk.smartDoorCode || 'N/A'}. Guests: ${bk.guestsCount}.`,
        priority: 'Standard',
        dueDate: bk.checkOut,
        assigneeName: 'Coastal Sparkle Cleaning Crew',
        assigneeEmail: recipientEmail,
      });
      onUpdateCleaningStatus(bk.id, 'In Progress');
      notify({
        type: 'success',
        title: 'Cleaning Task & Gmail Dispatched',
        detail: `Logged in Google Tasks and emailed ${recipientEmail}.`,
      });
    } catch (err) {
      handleApiError(err, 'Failed to dispatch cleaning task.');
    }
  };

  const copyFeedUrl = (url: string, name: string) => {
    navigator.clipboard.writeText(url);
    setCopiedFeed(name);
    setTimeout(() => setCopiedFeed(null), 2000);
  };

  const handleBlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddManualBlock({
      propertyId: blockPropertyId,
      checkIn: blockCheckIn,
      checkOut: blockCheckOut,
      reason: blockReason,
    });
    setShowBlockModal(false);
  };

  const getChannelColor = (channel: string) => {
    switch (channel) {
      case 'Airbnb':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'VRBO':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Booking.com':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Expedia':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
  };

  const filteredBookings = bookings.filter((b) => {
    const matchesChannel = selectedChannelFilter === 'All' || b.channel.includes(selectedChannelFilter);
    const matchesSearch = 
      b.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.propertyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesChannel && matchesSearch;
  });

  return (
    <div className="bg-slate-50 min-h-screen py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Header with Sync Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-sky-600 uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5" />
              <span>Multi-Channel Distribution &amp; Google Workspace Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-display mt-1">
              Booking Management &amp; 2-Way Channel Sync
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Synchronizes bookings with Airbnb, VRBO, Booking.com, per-unit Google Calendars, Google Sheets exports, and Google Tasks turnovers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleExportGoogleSheets}
              disabled={exportingSheet}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              {exportingSheet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
              <span>Export to Google Sheets</span>
            </button>

            <button
              onClick={handlePushToUnitCalendars}
              disabled={syncingGoogleCal}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              {syncingGoogleCal ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarDays className="w-3.5 h-3.5" />}
              <span>Sync Unit Google Calendars</span>
            </button>

            {isHostOrAdmin && (
              <button
                onClick={() => setShowBlockModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-200 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-sky-600" />
                <span>Block Dates</span>
              </button>
            )}

            <button
              onClick={handleSyncClick}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync OTA Feeds'}</span>
            </button>
          </div>
        </div>

        {/* Live Channel Status Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {channels.map((chan) => (
            <div
              key={chan.name}
              className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-900 font-display truncate">
                    {chan.name}
                  </span>
                  <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Live</span>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-slate-500">
                  <div className="flex justify-between">
                    <span>Active Listings:</span>
                    <span className="font-semibold text-slate-800">{chan.activeListingsCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Latency:</span>
                    <span className="font-semibold text-slate-800">{chan.latencyMs}ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Sync:</span>
                    <span className="font-semibold text-slate-800">{chan.lastSync}</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100">
                <button
                  onClick={() => copyFeedUrl(chan.syncFeedUrl, chan.name)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-600 border border-slate-200 transition-colors"
                >
                  {copiedFeed === chan.name ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">iCal URL Copied</span>
                    </>
                  ) : (
                    <>
                      <Link className="w-3 h-3 text-sky-600" />
                      <span>Copy 2-Way iCal URL</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Unified Reservations Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Table Header Filter Controls */}
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display">
                Unified Reservation Calendar & Turnover Dispatch
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Consolidated live bookings across direct and connected third-party portals.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search guest or property..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:ring-2 focus:ring-sky-500 focus:outline-hidden w-48"
                />
              </div>

              {/* Channel Filter Pills */}
              <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                {['All', 'Direct', 'Airbnb', 'VRBO', 'Booking.com'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setSelectedChannelFilter(c)}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      selectedChannelFilter === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table List */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Guest Info</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Smart Lock PIN</th>
                  <th className="py-3 px-4">Turnover & Cleaning</th>
                  <th className="py-3 px-4 text-right">Total Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No reservations match your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                        {bk.id}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${getChannelColor(bk.channel)}`}>
                          {bk.channel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-900 max-w-[200px] truncate">
                        {bk.propertyName}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{bk.guestName}</div>
                        <div className="text-[10px] text-slate-400">{bk.guestPhone}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">
                          {bk.checkIn} to {bk.checkOut}
                        </div>
                        <div className="text-[10px] text-slate-400">{bk.guestsCount} guests</div>
                      </td>

                      <td className="py-3.5 px-4">
                        {bk.smartDoorCode ? (
                          <div className="flex items-center gap-1 font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md w-fit">
                            <KeyRound className="w-3 h-3 text-sky-600" />
                            <span>{bk.smartDoorCode}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Keypad synced</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          {isHostOrAdmin ? (
                            <select
                              value={bk.turnoverCleaningStatus}
                              onChange={(e) => onUpdateCleaningStatus(bk.id, e.target.value as any)}
                              className={`text-[11px] font-bold px-2 py-1 rounded-lg border focus:outline-hidden ${
                                bk.turnoverCleaningStatus === 'Cleaned & Inspected'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : bk.turnoverCleaningStatus === 'In Progress'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              <option value="Pending">Pending Cleaning</option>
                              <option value="In Progress">Turnover In Progress</option>
                              <option value="Cleaned & Inspected">Cleaned & Inspected</option>
                            </select>
                          ) : (
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              bk.turnoverCleaningStatus === 'Cleaned & Inspected'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}>
                              {bk.turnoverCleaningStatus}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDispatchCleaningForBooking(bk)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[10px] font-bold transition-colors shrink-0"
                            title="Create Google Task & email assigned cleaner via Gmail"
                          >
                            <Send className="w-3 h-3" />
                            <span>Task + Gmail</span>
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-black text-slate-900 font-display">
                        ${bk.totalPrice}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Block Dates Across All Channels */}
        {showBlockModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-600" />
                  <h3 className="font-bold text-slate-900 font-display">
                    Block Dates (Multi-Channel)
                  </h3>
                </div>
                <button
                  onClick={() => setShowBlockModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleBlockSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Select Property
                  </label>
                  <select
                    value={blockPropertyId}
                    onChange={(e) => setBlockPropertyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={blockCheckIn}
                      onChange={(e) => setBlockCheckIn(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={blockCheckOut}
                      onChange={(e) => setBlockCheckOut(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Block Reason (Owner Stay, Deep Clean, Inspection)
                  </label>
                  <input
                    type="text"
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <p className="text-[11px] text-slate-500">
                  This will simultaneously push blackouts to Airbnb, VRBO, Booking.com, and Expedia iCal calendars.
                </p>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-md transition-colors"
                >
                  Broadcast Calendar Block
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
