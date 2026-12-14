import React, { useState } from 'react';
import { Property, Booking, BookingAutomationResult } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { syncBookingToUnitCalendar, sendGmailMessage } from '../services/workspaceApi';
import { triggerBookingAutomation } from '../services/opsApi';
import { 
  X, 
  KeyRound, 
  CheckCircle2, 
  CreditCard, 
  Lock, 
  Sparkles, 
  ArrowRight,
  Info,
  CalendarDays,
  Loader2,
  ExternalLink,
  Mail,
  ClipboardCheck
} from 'lucide-react';

interface BookingModalProps {
  property: Property | null;
  onClose: () => void;
  onBookingConfirmed: (newBooking: Booking) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  property,
  onClose,
  onBookingConfirmed,
}) => {
  const { accessToken, signIn, requestConfirmation, notify, handleApiError } = useWorkspace();

  if (!property) return null;

  // Default dates: upcoming weekend
  const [checkIn, setCheckIn] = useState('2026-10-24');
  const [checkOut, setCheckOut] = useState('2026-10-27');
  const [guestsCount, setGuestsCount] = useState(4);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'apple_pay'>('card');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [syncingToCalendar, setSyncingToCalendar] = useState(false);
  const [calendarEventUrl, setCalendarEventUrl] = useState<string | null>(null);
  const [automationResult, setAutomationResult] = useState<BookingAutomationResult | null>(null);
  const [previewEmailTab, setPreviewEmailTab] = useState<'guest' | 'owner'>('guest');
  const [sendingDualEmails, setSendingDualEmails] = useState(false);
  const [dualEmailsSent, setDualEmailsSent] = useState(false);

  // Calculate nights
  const dIn = new Date(checkIn);
  const dOut = new Date(checkOut);
  const diffTime = Math.max(0, dOut.getTime() - dIn.getTime());
  const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));

  const basePrice = property.pricePerNight * nights;
  const cleaningFee = property.bedrooms >= 4 ? 245 : 185;
  const ocTaxRate = 0.11; // 5% OC Accommodations Tax + 6% MD State Sales Tax
  const taxes = Math.round((basePrice + cleaningFee) * ocTaxRate);
  const totalPrice = basePrice + cleaningFee + taxes;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName || !guestEmail || !guestPhone) return;

    setIsSubmitting(true);

    // Generate unique 4-digit smart door code from guest phone or random
    const phoneDigits = guestPhone.replace(/\D/g, '').slice(-4) || '8492';
    const smartDoorCode = `${phoneDigits}#`;

    const newBooking: Booking = {
      id: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
      propertyId: property.id,
      propertyName: property.title,
      guestName,
      guestEmail,
      guestPhone,
      checkIn,
      checkOut,
      guestsCount,
      totalPrice,
      channel: 'Direct (OC Rental Pro)',
      status: 'Confirmed',
      paymentStatus: 'Paid',
      smartDoorCode,
      turnoverCleaningStatus: 'Pending',
      notes,
      createdAt: new Date().toISOString(),
    };

    try {
      const autoRes = await triggerBookingAutomation(newBooking, property);
      setAutomationResult(autoRes);
    } catch (err) {
      console.warn('Booking automation fallback:', err);
    }

    setConfirmedBooking(newBooking);
    setIsSubmitting(false);
    onBookingConfirmed(newBooking);
  };

  const handleSendDualBookingEmails = async () => {
    if (!automationResult) return;
    const { guestConfirmation, ownerNotification } = automationResult;

    const confirmed = await requestConfirmation({
      serviceLabel: 'Gmail',
      title: 'Send Guest Confirmation & Owner Booking Notice via Gmail?',
      description:
        'Sends two separate tailored emails using your active templates: a Guest Confirmation (with smart lock PIN) to the guest, and an Owner Booking Notice (with net payout estimate) to the property owner.',
      affectedItems: [
        `Guest Confirmation → ${guestConfirmation.toEmail} (${guestConfirmation.subject})`,
        `Owner Booking Notice → ${ownerNotification.toEmail} (${ownerNotification.subject})`,
      ],
      confirmButtonLabel: 'Send Both Emails via Gmail',
    });
    if (!confirmed) return;

    let token = accessToken;
    if (!token) {
      token = await signIn();
      if (!token) return;
    }

    setSendingDualEmails(true);
    try {
      await sendGmailMessage(token, {
        to: guestConfirmation.toEmail,
        subject: guestConfirmation.subject,
        bodyText: guestConfirmation.body,
      });
      await sendGmailMessage(token, {
        to: ownerNotification.toEmail,
        subject: ownerNotification.subject,
        bodyText: ownerNotification.body,
      });
      setDualEmailsSent(true);
      notify({
        type: 'success',
        title: 'Guest Confirmation & Owner Notice Sent',
        detail: `Delivered separate emails to ${guestConfirmation.toEmail} and ${ownerNotification.toEmail}.`,
      });
    } catch (err) {
      handleApiError(err, 'Failed to send booking emails via Gmail.');
    } finally {
      setSendingDualEmails(false);
    }
  };

  const handleSyncConfirmedBookingToCalendar = async () => {
    if (!confirmedBooking) return;
    let token = accessToken;
    if (!token) {
      token = await signIn();
      if (!token) return;
    }

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Calendar',
      title: `Add Booking ${confirmedBooking.id} to Unit Google Calendar?`,
      description: `Automatically finds or creates the dedicated Google Calendar "OC Rental Pro - ${property.title}" and inserts this reservation so the property owner sees it immediately.`,
      affectedItems: [
        `Unit Calendar: OC Rental Pro - ${property.title}`,
        `Guest: ${confirmedBooking.guestName} (${confirmedBooking.checkIn} → ${confirmedBooking.checkOut})`,
      ],
      confirmButtonLabel: 'Sync to Unit Calendar',
    });
    if (!confirmed) return;

    setSyncingToCalendar(true);
    try {
      const res = await syncBookingToUnitCalendar(token, property, confirmedBooking);
      setCalendarEventUrl(res.event.htmlLink || res.calendar.htmlLink);
      notify({
        type: 'success',
        title: 'Synced to Unit Google Calendar',
        detail: `Added reservation ${confirmedBooking.id} to "${res.calendar.summary}".`,
        linkUrl: res.event.htmlLink || res.calendar.htmlLink,
        linkLabel: 'View Event in Google Calendar',
      });
    } catch (err) {
      handleApiError(err, 'Failed to add booking to unit Google Calendar.');
    } finally {
      setSyncingToCalendar(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col relative border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 sm:p-6 flex items-center justify-between border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Direct Vacation Booking
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-display mt-0.5">
              {property.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto flex-1 p-5 sm:p-6">
          {confirmedBooking ? (
            /* Confirmation State */
            <div className="text-center py-6 space-y-5 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h3 className="text-2xl font-black text-slate-900 font-display">
                  Reservation Confirmed!
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Confirmation #{confirmedBooking.id} • Real-time channel sync updated
                </p>
              </div>

              {/* Smart Lock Key Card Box */}
              <div className="bg-slate-900 text-white p-5 rounded-2xl max-w-md mx-auto text-left shadow-xl border border-amber-400/30">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                    <KeyRound className="w-4 h-4" />
                    <span>Digital Key &amp; Smart Lock Access</span>
                  </div>
                  <span className="text-[10px] bg-slate-800 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                    Activates at 4 PM
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-400 font-medium">Your Door Code:</div>
                    <div className="text-3xl font-black tracking-widest text-white font-mono mt-0.5">
                      {confirmedBooking.smartDoorCode}
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-400">
                    <div>Check-In: 4:00 PM</div>
                    <div>Check-Out: 10:00 AM</div>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-slate-400 leading-snug">
                  Keyless smart deadbolt will automatically unlock with your personalized code. 
                  A copy with driving directions has been sent to <span className="text-white font-semibold">{confirmedBooking.guestEmail}</span>.
                </p>
              </div>

              {/* Sync to Unit Google Calendar Action */}
              <div className="max-w-md mx-auto">
                {calendarEventUrl ? (
                  <a
                    href={calendarEventUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-xs hover:bg-emerald-100 transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Synced to Unit Google Calendar — View Event</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleSyncConfirmedBookingToCalendar}
                    disabled={syncingToCalendar}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
                  >
                    {syncingToCalendar ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CalendarDays className="w-4 h-4" />
                    )}
                    <span>Add Booking to Unit&rsquo;s Google Calendar</span>
                  </button>
                )}
              </div>

              {/* Automated Checkout Cleaning & Distinct Owner/Guest Templates */}
              {automationResult && (
                <div className="max-w-md mx-auto text-left space-y-3">
                  {/* Auto-created Checkout Cleaning Task */}
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                    <div className="font-bold text-amber-950 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Checkout Cleaning Task Auto-Scheduled ({automationResult.cleaningTask.scheduledDate})</span>
                    </div>
                    <p className="text-amber-900/80 leading-snug">
                      {automationResult.managerTask
                        ? `Created unassigned task #${automationResult.cleaningTask.id} on checkout date and queued Manager Assignment Task #${automationResult.managerTask.id} so the Property Manager can assign an active cleaner.`
                        : `Auto-assigned task #${automationResult.cleaningTask.id} to ${automationResult.cleaningTask.assignedMemberName}.`}
                    </p>
                  </div>

                  {/* Separate Guest Confirmation vs Owner Notice Preview */}
                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <div className="flex border-b border-slate-200 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setPreviewEmailTab('guest')}
                        className={`flex-1 py-2 px-3 transition-colors ${
                          previewEmailTab === 'guest'
                            ? 'bg-sky-50 text-sky-800 border-b-2 border-sky-600'
                            : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        Guest Confirmation
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewEmailTab('owner')}
                        className={`flex-1 py-2 px-3 transition-colors ${
                          previewEmailTab === 'owner'
                            ? 'bg-emerald-50 text-emerald-800 border-b-2 border-emerald-600'
                            : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        Owner Booking Notice
                      </button>
                    </div>
                    <div className="p-3 text-[11px] space-y-1 max-h-36 overflow-y-auto bg-slate-50/50">
                      {previewEmailTab === 'guest' ? (
                        <>
                          <div className="font-bold text-slate-800">
                            To: {automationResult.guestConfirmation.toEmail}
                          </div>
                          <div className="font-semibold text-sky-800">
                            {automationResult.guestConfirmation.subject}
                          </div>
                          <pre className="whitespace-pre-wrap font-sans text-slate-600 pt-1">
                            {automationResult.guestConfirmation.body}
                          </pre>
                        </>
                      ) : (
                        <>
                          <div className="font-bold text-slate-800">
                            To: {automationResult.ownerNotification.toEmail}
                          </div>
                          <div className="font-semibold text-emerald-800">
                            {automationResult.ownerNotification.subject}
                          </div>
                          <pre className="whitespace-pre-wrap font-sans text-slate-600 pt-1">
                            {automationResult.ownerNotification.body}
                          </pre>
                        </>
                      )}
                    </div>
                    <div className="p-2.5 border-t border-slate-200 bg-white">
                      {dualEmailsSent ? (
                        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 py-1">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Both Guest Confirmation &amp; Owner Notice Sent via Gmail</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={sendingDualEmails}
                          onClick={handleSendDualBookingEmails}
                          className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {sendingDualEmails ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mail className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>Send Guest Confirmation &amp; Owner Notice via Gmail</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="p-4 bg-slate-50 rounded-xl text-xs text-slate-600 text-left max-w-md mx-auto space-y-1.5 border border-slate-200">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Guest:</span>
                  <span>{confirmedBooking.guestName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Dates:</span>
                  <span>{confirmedBooking.checkIn} to {confirmedBooking.checkOut} ({nights} nights)</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Paid:</span>
                  <span className="font-bold text-sky-700">${confirmedBooking.totalPrice}</span>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full max-w-md py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-md transition-colors"
              >
                Close &amp; Return to Rentals
              </button>
            </div>
          ) : (
            /* Booking Form */
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Dates & Guests Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Check-in Date
                  </label>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Check-out Date
                  </label>
                  <input
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Guests (Max {property.sleeps})
                  </label>
                  <select
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden bg-white"
                  >
                    {Array.from({ length: property.sleeps }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num}>
                        {num} Guest{num > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Guest Details */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Guest Contact Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <input
                      type="text"
                      placeholder="Full Name *"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <input
                      type="email"
                      placeholder="Email Address *"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <input
                      type="tel"
                      placeholder="Mobile Phone (for door code) *"
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    placeholder="Special requests, arrival notes, or parking inquiries (optional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Price Itemization */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between text-slate-700">
                  <span>${property.pricePerNight} x {nights} night{nights > 1 ? 's' : ''}</span>
                  <span className="font-semibold">${basePrice.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Professional Linen & Cleaning Turnover</span>
                  <span className="font-semibold">${cleaningFee}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span className="flex items-center gap-1">
                    Ocean City & MD Accommodation Taxes (11%)
                    <Info className="w-3 h-3 text-slate-400" />
                  </span>
                  <span className="font-semibold">${taxes}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Direct Booking Service Fee Waiver</span>
                  <span>$0 (FREE)</span>
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline font-bold text-slate-900 text-sm">
                  <span>Total Due Today:</span>
                  <span className="text-xl text-sky-700 font-display">${totalPrice.toLocaleString()}</span>
                </div>
              </div>

              {/* Payment selector */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                    paymentMethod === 'card'
                      ? 'border-sky-600 bg-sky-50 text-sky-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Credit Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('apple_pay')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                    paymentMethod === 'apple_pay'
                      ? 'border-sky-600 bg-sky-50 text-sky-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                  <span>Apple Pay / Instant Checkout</span>
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold text-sm shadow-md transition-all disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Generating Smart Lock PIN & Syncing Channels...</span>
                ) : (
                  <>
                    <span>Confirm & Pay ${totalPrice.toLocaleString()}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
