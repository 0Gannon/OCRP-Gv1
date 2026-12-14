import React, { useState, useEffect, useCallback } from 'react';
import { Property, Booking } from '../types';
import { MOCK_OWNER_STATEMENTS } from '../data/mockData';
import { useWorkspace } from '../context/WorkspaceContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  ContractDocDetail,
  DriveItem,
  UnitCalendarInfo,
  CalendarBookingEvent,
  createOwnerManagementContractDoc,
  listOwnerContractDocs,
  readGoogleDocContract,
  appendContractSignatureToDoc,
  listUnitCalendars,
  ensureUnitCalendar,
  listUnitCalendarEvents,
  scheduleGoogleMeetSession,
  exportOperationsToGoogleSheet,
  getUnitCalendarSummary,
} from '../services/workspaceApi';
import { 
  Building2, 
  TrendingUp, 
  DollarSign, 
  Calendar, 
  ShieldCheck, 
  Wrench, 
  Sparkles, 
  CheckCircle2, 
  FileSpreadsheet, 
  Calculator,
  Lock,
  BatteryCharging,
  PieChart,
  FileText,
  ExternalLink,
  PenTool,
  RefreshCw,
  Video,
  Loader2,
  FolderOpen,
} from 'lucide-react';

interface OwnersPortalProps {
  properties: Property[];
  bookings: Booking[];
  onNavigateToSmartTech: () => void;
  onBlockDates: (propertyId: string, start: string, end: string, reason: string) => void;
}

export const OwnersPortal: React.FC<OwnersPortalProps> = ({
  properties,
  bookings,
  onNavigateToSmartTech,
  onBlockDates,
}) => {
  const {
    user,
    accessToken,
    needsAuth,
    isLoggingIn,
    signIn,
    requestConfirmation,
    notify,
    handleApiError,
  } = useWorkspace();

  const [selectedPropertyId, setSelectedPropertyId] = useState(properties[0]?.id || '');
  const activeProperty = properties.find((p) => p.id === selectedPropertyId) || properties[0];

  const [selectedMonth, setSelectedMonth] = useState('September 2026');
  const [ownerStayStart, setOwnerStayStart] = useState('2026-11-20');
  const [ownerStayEnd, setOwnerStayEnd] = useState('2026-11-25');
  const [ownerStayConfirmed, setOwnerStayConfirmed] = useState(false);

  // Google Docs Contract state
  const [availableContracts, setAvailableContracts] = useState<DriveItem[]>([]);
  const [activeContract, setActiveContract] = useState<ContractDocDetail | null>(null);
  const [loadingContract, setLoadingContract] = useState(false);
  const [ownerSignerName, setOwnerSignerName] = useState('Miller Family Trust');
  const [ownerEmailInput, setOwnerEmailInput] = useState('');

  // Owner Unit Google Calendar state
  const [unitCalendar, setUnitCalendar] = useState<UnitCalendarInfo | null>(null);
  const [unitCalendarEvents, setUnitCalendarEvents] = useState<CalendarBookingEvent[]>([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);

  // Revenue Estimator for prospective owners
  const [estBedrooms, setEstBedrooms] = useState(3);
  const [estLocation, setEstLocation] = useState<'Oceanfront' | 'Ocean Block' | 'Bayside Canal' | 'Ocean Pines'>('Oceanfront');
  const [estHasPool, setEstHasPool] = useState(true);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [walkthroughSubmitted, setWalkthroughSubmitted] = useState(false);

  const statement = MOCK_OWNER_STATEMENTS.find((s) => s.month === selectedMonth) || MOCK_OWNER_STATEMENTS[0];

  const loadOwnerWorkspaceData = useCallback(async () => {
    if (!accessToken || !activeProperty) return;
    setLoadingContract(true);
    setLoadingCalendar(true);
    try {
      const [docs, cals] = await Promise.all([
        listOwnerContractDocs(accessToken, activeProperty.title),
        listUnitCalendars(accessToken),
      ]);
      setAvailableContracts(docs);

      // Prefer a doc matching this unit name, otherwise first Management Agreement
      const bestDoc =
        docs.find((d) => d.name.toLowerCase().includes(activeProperty.title.toLowerCase())) || docs[0];
      if (bestDoc) {
        const detail = await readGoogleDocContract(accessToken, bestDoc.id);
        setActiveContract(detail);
      } else {
        setActiveContract(null);
      }

      const targetSummary = getUnitCalendarSummary(activeProperty.title);
      const matchedCal = cals.find((c) => c.summary === targetSummary) || null;
      setUnitCalendar(matchedCal);
      if (matchedCal) {
        const evs = await listUnitCalendarEvents(accessToken, matchedCal.id);
        setUnitCalendarEvents(evs);
      } else {
        setUnitCalendarEvents([]);
      }
    } catch (err) {
      handleApiError(err, 'Failed to load owner Google Docs contract or Calendar.');
    } finally {
      setLoadingContract(false);
      setLoadingCalendar(false);
    }
  }, [accessToken, activeProperty, handleApiError]);

  useEffect(() => {
    if (accessToken) {
      loadOwnerWorkspaceData();
    }
  }, [accessToken, selectedPropertyId, loadOwnerWorkspaceData]);

  const handleGenerateContractDoc = async () => {
    if (!accessToken || !activeProperty) return;
    const ownerName = ownerSignerName.trim() || 'Property Owner';
    const email = ownerEmailInput.trim() || user?.email || '';

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Docs & Google Drive',
      title: `Create Management Contract for "${activeProperty.title}"?`,
      description:
        'Generates a formatted OC Rental Pro Management Agreement in Google Docs, files it inside "/Rental Units/' +
        activeProperty.title +
        '" in Google Drive, and opens it for review right here in the Owners Portal.',
      affectedItems: [
        `Google Doc: Management Agreement - ${activeProperty.title} (${ownerName})`,
        `Drive Destination: /Rental Units/${activeProperty.title}`,
        ...(email ? [`Share Commenter Access: ${email}`] : []),
      ],
      confirmButtonLabel: 'Generate Google Doc Contract',
    });
    if (!confirmed) return;

    setLoadingContract(true);
    try {
      const created = await createOwnerManagementContractDoc(accessToken, {
        property: activeProperty,
        ownerName,
        ownerEmail: email || undefined,
        commissionRate: 18,
        termMonths: 12,
      });
      setActiveContract(created);
      await loadOwnerWorkspaceData();
      notify({
        type: 'success',
        title: 'Owner Contract Created in Google Docs',
        detail: `Filed in /Rental Units/${activeProperty.title} and loaded into the Owners Portal.`,
        linkUrl: created.webViewLink,
        linkLabel: 'Open in Google Docs',
      });
    } catch (err) {
      handleApiError(err, 'Failed to create Google Docs contract.');
    } finally {
      setLoadingContract(false);
    }
  };

  const handleSelectExistingContract = async (docId: string) => {
    if (!accessToken) return;
    setLoadingContract(true);
    try {
      const detail = await readGoogleDocContract(accessToken, docId);
      setActiveContract(detail);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingContract(false);
    }
  };

  const handleSignContract = async () => {
    if (!accessToken || !activeContract) return;
    const signer = ownerSignerName.trim() || user?.displayName || 'Property Owner';
    const email = ownerEmailInput.trim() || user?.email || 'owner@ocrentalpro.com';

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Docs',
      title: 'Append Electronic Signature to Contract?',
      description: `This will update the Google Doc "${activeContract.title}" by appending a timestamped electronic signature acknowledgment for ${signer}.`,
      affectedItems: [
        `Document: ${activeContract.title}`,
        `Signer: ${signer} (${email})`,
      ],
      confirmButtonLabel: 'Sign Google Doc Contract',
    });
    if (!confirmed) return;

    setLoadingContract(true);
    try {
      const updated = await appendContractSignatureToDoc(
        accessToken,
        activeContract.documentId,
        signer,
        email
      );
      setActiveContract(updated);
      notify({
        type: 'success',
        title: 'Contract Signed in Google Docs',
        detail: `Appended timestamped signature acknowledgment to "${updated.title}".`,
        linkUrl: updated.webViewLink,
        linkLabel: 'View Signed Doc',
      });
    } catch (err) {
      handleApiError(err, 'Failed to append signature to Google Doc.');
    } finally {
      setLoadingContract(false);
    }
  };

  const handleProvisionOwnerCalendar = async () => {
    if (!accessToken || !activeProperty) return;
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Calendar',
      title: `Create Dedicated Google Calendar for "${activeProperty.title}"?`,
      description:
        'Provisions a dedicated Google Calendar for this rental unit so you and OC Rental Pro can view every confirmed booking and owner block.',
      affectedItems: [`Calendar: ${getUnitCalendarSummary(activeProperty.title)}`],
      confirmButtonLabel: 'Create Unit Calendar',
    });
    if (!confirmed) return;

    setLoadingCalendar(true);
    try {
      const cal = await ensureUnitCalendar(accessToken, activeProperty);
      setUnitCalendar(cal);
      const evs = await listUnitCalendarEvents(accessToken, cal.id);
      setUnitCalendarEvents(evs);
      notify({
        type: 'success',
        title: 'Unit Calendar Ready',
        detail: `Calendar "${cal.summary}" is now live.`,
        linkUrl: cal.htmlLink,
        linkLabel: 'Open in Google Calendar',
      });
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingCalendar(false);
    }
  };

  const handleQuickOwnerMeet = async () => {
    if (!accessToken || !activeProperty) return;
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Meet & Calendar',
      title: 'Schedule Owner Strategy Call via Google Meet?',
      description: `Creates a 30-minute Google Meet video call tomorrow (${tomorrow} at 11:00 AM ET) regarding ${activeProperty.title}.`,
      affectedItems: [
        `Meeting: Owner Review — ${activeProperty.title}`,
        `Date/Time: ${tomorrow} at 11:00 AM ET`,
        'Includes live Google Meet video link',
      ],
      confirmButtonLabel: 'Schedule Google Meet',
    });
    if (!confirmed) return;

    try {
      const ev = await scheduleGoogleMeetSession(accessToken, {
        summary: `OC Rental Pro Owner Review — ${activeProperty.title}`,
        description: `Property management & revenue review for ${activeProperty.title} (${activeProperty.address}).`,
        date: tomorrow,
        startTime: '11:00',
        durationMinutes: 30,
        attendeeEmail: ownerEmailInput.trim() || undefined,
      });
      notify({
        type: 'success',
        title: 'Owner Google Meet Scheduled',
        detail: ev.hangoutLink ? `Link ready: ${ev.hangoutLink}` : 'Added to your Google Calendar.',
        linkUrl: ev.hangoutLink || ev.htmlLink,
        linkLabel: 'Open Google Meet',
      });
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleExportOwnerSheet = async () => {
    if (!accessToken) {
      notify({
        type: 'info',
        title: 'Sign in with Google Required',
        detail: 'Connect Google Workspace above to export your owner metrics & bookings to Google Sheets.',
      });
      return;
    }
    const unitBookings = bookings.filter((b) => b.propertyId === activeProperty.id);
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Sheets',
      title: `Export "${activeProperty.title}" Metrics to Google Sheets?`,
      description:
        'Creates a live Google Spreadsheet containing this property’s check-ins, check-outs, guest records, and revenue KPIs.',
      affectedItems: [
        `Unit: ${activeProperty.title}`,
        `Reservations included: ${unitBookings.length}`,
      ],
      confirmButtonLabel: 'Export to Google Sheets',
    });
    if (!confirmed) return;

    try {
      const res = await exportOperationsToGoogleSheet(accessToken, unitBookings.length > 0 ? unitBookings : bookings, [activeProperty]);
      notify({
        type: 'success',
        title: 'Owner Statement Exported to Google Sheets',
        detail: `Saved "${res.title}" inside /Rental Units in Google Drive.`,
        linkUrl: res.spreadsheetUrl,
        linkLabel: 'Open Google Sheet',
      });
    } catch (err) {
      handleApiError(err);
    }
  };

  // Calculate annual estimated gross revenue
  const calculateProjection = () => {
    let base = estBedrooms * 16500;
    if (estLocation === 'Oceanfront') base *= 1.45;
    else if (estLocation === 'Ocean Block') base *= 1.25;
    else if (estLocation === 'Bayside Canal') base *= 1.15;
    if (estHasPool) base += 5500;
    return Math.round(base);
  };

  const handleBookOwnerStay = (e: React.FormEvent) => {
    e.preventDefault();
    onBlockDates(activeProperty?.id, ownerStayStart, ownerStayEnd, 'Owner Personal Stay');
    setOwnerStayConfirmed(true);
  };

  return (
    <div className="bg-slate-50 min-h-screen py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top Welcome Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-sky-950 rounded-3xl p-6 sm:p-10 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 border border-slate-700">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5" />
              <span>Owner Financial, Contract &amp; Calendar Portal</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black font-display mt-1">
              Welcome Back, {ownerSignerName.split(' ')[0]} Family
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300">
              <span>Managed Property:</span>
              <select
                value={selectedPropertyId}
                onChange={(e) => setSelectedPropertyId(e.target.value)}
                className="bg-slate-800 border border-slate-600 text-white font-bold text-xs px-3 py-1.5 rounded-xl focus:outline-hidden"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!needsAuth && (
              <button
                onClick={handleQuickOwnerMeet}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors"
              >
                <Video className="w-4 h-4" />
                <span>Schedule Manager Google Meet</span>
              </button>
            )}
            <button
              onClick={onNavigateToSmartTech}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Upgrade Smart Rental Tech</span>
            </button>
          </div>
        </div>

        {/* Financial KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>YTD Gross Revenue</span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 font-display mt-2">
              $50,650
            </div>
            <div className="text-[11px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              <span>+18.4% vs 2025 Ocean City Average</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>Net Owner Payout</span>
              <TrendingUp className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-sky-700 font-display mt-2">
              $40,823
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Direct deposit via ACH on 1st of month
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>Summer Occupancy</span>
              <PieChart className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 font-display mt-2">
              95.2%
            </div>
            <div className="text-[11px] text-indigo-600 font-bold mt-1">
              87 booked nights (July – Sept)
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>Average Daily Rate (ADR)</span>
              <TrendingUp className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 font-display mt-2">
              $578
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Dynamic pricing engine active
            </div>
          </div>
        </div>

        {/* OWNER RENTAL CONTRACT (GOOGLE DOCS) + UNIT BOOKING CALENDAR (GOOGLE CALENDAR) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Google Docs Rental Contract Viewer */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-700 uppercase tracking-wider">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Property Management Contract — Google Docs</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 font-display mt-0.5">
                  Owner Management Agreement
                </h2>
              </div>

              {!needsAuth && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadOwnerWorkspaceData}
                    disabled={loadingContract}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                    title="Reload Google Doc contract"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingContract ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={handleGenerateContractDoc}
                    disabled={loadingContract}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>New Contract Doc</span>
                  </button>
                </div>
              )}
            </div>

            {needsAuth ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
                <FileText className="w-8 h-8 text-sky-600 mx-auto" />
                <div className="text-sm font-bold text-slate-900">
                  Connect Google Workspace to View &amp; Sign Your Google Docs Contract
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  All contracts between property owners and OC Rental Pro are managed in Google Docs and filed under <span className="font-mono">/Rental Units/{activeProperty?.title}</span>.
                </p>
                <div className="pt-1 flex justify-center">
                  <GoogleSignInButton onClick={signIn} isLoading={isLoggingIn} compact />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Contract selector & owner identity inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    type="text"
                    value={ownerSignerName}
                    onChange={(e) => setOwnerSignerName(e.target.value)}
                    placeholder="Owner / Entity Legal Name"
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                  />
                  <input
                    type="email"
                    value={ownerEmailInput}
                    onChange={(e) => setOwnerEmailInput(e.target.value)}
                    placeholder={user?.email || 'Owner Email (for Doc sharing)'}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                  />
                </div>

                {availableContracts.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-500 shrink-0">Saved Contracts:</span>
                    <select
                      value={activeContract?.documentId || ''}
                      onChange={(e) => handleSelectExistingContract(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      {availableContracts.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {loadingContract ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                    <span>Loading contract from Google Docs...</span>
                  </div>
                ) : activeContract ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                      <div className="font-bold text-sky-950 truncate">{activeContract.title}</div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={handleSignContract}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"
                        >
                          <PenTool className="w-3 h-3" />
                          <span>E-Sign Addendum</span>
                        </button>
                        <a
                          href={activeContract.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                        >
                          <span>Edit in Google Docs</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    {/* Live Google Docs Contract Preview */}
                    <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 max-h-80 overflow-y-auto space-y-2 text-xs text-slate-700 leading-relaxed font-serif">
                      {activeContract.paragraphs.map((line, i) => (
                        <p
                          key={i}
                          className={
                            line.startsWith('VACATION RENTAL') ||
                            /^\d\.\s/.test(line) ||
                            line.startsWith('--- ELECTRONIC')
                              ? 'font-sans font-black text-slate-900 pt-1'
                              : ''
                          }
                        >
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                    <FolderOpen className="w-7 h-7 text-slate-400 mx-auto" />
                    <p className="text-xs text-slate-600">
                      No Google Docs Management Agreement found yet for <span className="font-bold">{activeProperty?.title}</span>.
                    </p>
                    <button
                      onClick={handleGenerateContractDoc}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Generate Management Contract in Google Docs</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Owner Unit Google Calendar Bookings Viewer */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 uppercase tracking-wider">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Unit Booking Calendar — Google Calendar</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 font-display mt-0.5">
                  Owner Live Booking Feed
                </h2>
              </div>
              {unitCalendar && (
                <a
                  href={unitCalendar.htmlLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline shrink-0"
                >
                  <span>Open Full</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {needsAuth ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
                <Calendar className="w-8 h-8 text-indigo-600 mx-auto" />
                <p className="text-xs text-slate-600">
                  Sign in with Google to view live reservations from your unit&rsquo;s dedicated Google Calendar.
                </p>
                <div className="flex justify-center">
                  <GoogleSignInButton onClick={signIn} isLoading={isLoggingIn} compact />
                </div>
              </div>
            ) : loadingCalendar ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>Checking unit Google Calendar...</span>
              </div>
            ) : !unitCalendar ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                <p className="text-xs text-slate-600">
                  No Google Calendar created yet for <span className="font-bold">{activeProperty?.title}</span>.
                </p>
                <button
                  onClick={handleProvisionOwnerCalendar}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Create Unit Google Calendar</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                  Synced Calendar: {unitCalendar.summary}
                </div>
                {unitCalendarEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Calendar is active with 0 synced bookings yet. Sync bookings from Channel &amp; Bookings or Workspace Ops to populate.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {unitCalendarEvents.map((ev) => (
                      <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5">
                        <div className="font-bold text-slate-900">{ev.summary}</div>
                        <div className="text-[11px] text-indigo-700 font-semibold">
                          {ev.start.slice(0, 10)} → {ev.end.slice(0, 10)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Monthly Statement Breakdown & Owner Stay Booking */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Monthly Statement */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-display">
                  Monthly Owner Statement &amp; Accounting
                </h3>
                <p className="text-xs text-slate-500">
                  Itemized revenue, transparent 18% full-service fee, and cleaning reimbursements.
                </p>
              </div>

              {/* Month selector */}
              <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                {['September 2026', 'August 2026', 'July 2026'].map((m) => (
                  <button
                    key={m}
                    onClick={() => setSelectedMonth(m)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      selectedMonth === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {m.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Itemized list */}
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100 font-semibold text-slate-700">
                <span>Gross Rental Income ({statement.bookedNights} Nights Booked)</span>
                <span className="font-bold text-slate-900">${statement.grossRent.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 text-slate-600">
                <span>Full-Service Management Fee (18%)</span>
                <span className="text-red-600 font-semibold">-${statement.managementCommission.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 text-slate-600">
                <span>Guest Cleaning &amp; Turnover Fee Reimbursement</span>
                <span className="text-emerald-700 font-semibold">+${statement.cleaningFeesEarned.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 text-slate-600">
                <span>Maintenance &amp; HVAC Filter Service</span>
                <span className="text-slate-600 font-semibold">-${statement.maintenanceCosts}</span>
              </div>

              <div className="pt-3 flex justify-between items-baseline font-bold text-slate-900 text-base bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
                <div>
                  <span className="text-sm font-bold text-emerald-950">Net Disbursed to Owner:</span>
                  <div className="text-[11px] font-normal text-emerald-800">Direct deposited via ACH</div>
                </div>
                <span className="text-2xl text-emerald-800 font-display font-black">
                  ${statement.netPayout.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-400">Statement Reference #OC-2026-SEP-889</span>
              <button 
                onClick={handleExportOwnerSheet}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export to Google Sheets</span>
              </button>
            </div>
          </div>

          {/* Right: Reserve Owner Personal Stay */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Calendar className="w-5 h-5 text-sky-600" />
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-display">
                  Reserve Owner & Family Dates
                </h3>
                <p className="text-xs text-slate-500">
                  Zero commission or fees. Automatically blocks all channels.
                </p>
              </div>
            </div>

            {ownerStayConfirmed ? (
              <div className="text-center py-6 space-y-3 animate-in zoom-in-95 duration-200">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-slate-900 font-display">
                  Owner Stay Confirmed!
                </h4>
                <p className="text-xs text-slate-500">
                  Dates {ownerStayStart} to {ownerStayEnd} are locked for your family. All channels (Airbnb, VRBO) have been instantly blocked.
                </p>
                <button
                  onClick={() => setOwnerStayConfirmed(false)}
                  className="py-2 px-4 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs"
                >
                  Book Another Date
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookOwnerStay} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Check-in Date
                  </label>
                  <input
                    type="date"
                    required
                    value={ownerStayStart}
                    onChange={(e) => setOwnerStayStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Check-out Date
                  </label>
                  <input
                    type="date"
                    required
                    value={ownerStayEnd}
                    onChange={(e) => setOwnerStayEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div className="p-3 bg-sky-50 rounded-xl text-[11px] text-sky-800 border border-sky-200 space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                    <span>Owner Privilege Guarantee</span>
                  </div>
                  <p>
                    Smart lock door code will be generated for your family. Turnover cleaning before arrival is complimentary.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold shadow-md transition-colors"
                >
                  Confirm Owner Vacation Block
                </button>
              </form>
            )}

            {/* Smart Hardware Health Status */}
            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
              <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                In-Unit Smart Hardware Telemetry
              </span>
              <div className="flex items-center justify-between text-slate-600 p-2 bg-slate-50 rounded-xl">
                <span className="flex items-center gap-1.5 font-medium">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" /> Schlage Encode Front Door
                </span>
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <BatteryCharging className="w-3.5 h-3.5" /> 92% Battery
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 p-2 bg-slate-50 rounded-xl">
                <span className="flex items-center gap-1.5 font-medium">
                  <Wrench className="w-3.5 h-3.5 text-sky-600" /> Minut Noise Sentry
                </span>
                <span className="font-bold text-emerald-700">Online (Normal dB)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Prospective Owner Onboarding & Rental Revenue Estimator */}
        <div className="bg-slate-900 rounded-3xl p-6 sm:p-10 text-white shadow-xl border border-slate-800">
          <div className="max-w-3xl mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
              <Calculator className="w-3.5 h-3.5 text-amber-400" />
              <span>Thinking of Renting Your Ocean City Property?</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-display text-white">
              Instant Rental Revenue Projection Calculator
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Find out how much your condo, townhome, or single-family coastal home could generate under OC Rental Pro management.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Input Form */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Bedrooms
                  </label>
                  <select
                    value={estBedrooms}
                    onChange={(e) => setEstBedrooms(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-800 border border-slate-700 text-white"
                  >
                    <option value={1}>1 Bedroom</option>
                    <option value={2}>2 Bedrooms</option>
                    <option value={3}>3 Bedrooms</option>
                    <option value={4}>4 Bedrooms</option>
                    <option value={5}>5+ Bedrooms</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Location
                  </label>
                  <select
                    value={estLocation}
                    onChange={(e) => setEstLocation(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-800 border border-slate-700 text-white"
                  >
                    <option value="Oceanfront">Direct Oceanfront</option>
                    <option value="Ocean Block">Ocean Block (Under 200 ft)</option>
                    <option value="Bayside Canal">Bayside Canal / Dock</option>
                    <option value="Ocean Pines">Ocean Pines Waterfront</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Pool Access
                  </label>
                  <select
                    value={estHasPool ? 'yes' : 'no'}
                    onChange={(e) => setEstHasPool(e.target.value === 'yes')}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-800 border border-slate-700 text-white"
                  >
                    <option value="yes">Community / Private Pool</option>
                    <option value="no">No Pool</option>
                  </select>
                </div>
              </div>

              {walkthroughSubmitted ? (
                <div className="p-4 bg-emerald-900/60 border border-emerald-500/50 rounded-2xl text-xs text-emerald-200 flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-bold text-white">Walkthrough Request Received!</span>
                    <p className="mt-0.5">We will call {contactPhone} to schedule an on-site property walkthrough in Ocean City.</p>
                  </div>
                </div>
              ) : (
                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Your Name *"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 flex-1"
                  />
                  <input
                    type="tel"
                    placeholder="Mobile Phone *"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 flex-1"
                  />
                  <button
                    onClick={() => {
                      if (contactName && contactPhone) setWalkthroughSubmitted(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition-colors shrink-0"
                  >
                    Request Free On-Site Analysis
                  </button>
                </div>
              )}
            </div>

            {/* Projection Result Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-2xl border border-slate-700 text-center space-y-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Projected Annual Gross Rental Income
              </span>
              <div className="text-4xl sm:text-5xl font-black text-amber-300 font-display">
                ${calculateProjection().toLocaleString()}
              </div>
              <p className="text-xs text-slate-400">
                Estimated net owner payout: <span className="font-bold text-white">${Math.round(calculateProjection() * 0.82).toLocaleString()}</span> (after 18% fee)
              </p>
              <div className="pt-3 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Includes Smart Locks & 24/7 Turnover Crews</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
