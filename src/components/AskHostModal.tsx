import React, { useState } from 'react';
import { Property } from '../types';
import { 
  X, 
  MessageCircleQuestion, 
  Send, 
  CheckCircle2, 
  Sparkles, 
  UserCheck,
  Clock,
  PhoneCall
} from 'lucide-react';

interface AskHostModalProps {
  property: Property | null;
  onClose: () => void;
}

export const AskHostModal: React.FC<AskHostModalProps> = ({ property, onClose }) => {
  const [message, setMessage] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [isSent, setIsSent] = useState(false);

  if (!property) return null;

  const quickQuestions = [
    'Can we request early check-in at 2:00 PM?',
    'Are beach chairs and umbrella provided?',
    'Is parking suitable for two large SUVs?',
    'What kind of coffee maker is in the kitchen?',
  ];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setIsSent(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col relative border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-600/30 text-sky-400 flex items-center justify-center border border-sky-500/30">
              <MessageCircleQuestion className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Direct Host Inquiry
              </div>
              <h3 className="text-base font-bold font-display text-white line-clamp-1">
                {property.title}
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
        <div className="p-5 sm:p-6">
          {isSent ? (
            <div className="text-center py-6 space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h4 className="text-xl font-bold text-slate-900 font-display">
                  Inquiry Dispatched to Host!
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Our local Ocean City host operations team typically responds within 12 minutes via SMS and email.
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 text-left border border-slate-200">
                <span className="font-bold text-slate-800">Your message:</span>
                <p className="italic mt-1 text-slate-600">"{message}"</p>
              </div>

              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md transition-colors"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSend} className="space-y-4">
              {/* Host Badge Info */}
              <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="w-9 h-9 rounded-full bg-sky-700 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div className="text-xs">
                  <div className="font-bold text-slate-900">OC Rental Pro Host Concierge</div>
                  <div className="text-slate-500 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <span>Average reply time: 10 mins</span>
                  </div>
                </div>
              </div>

              {/* Quick suggestions */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Frequently Asked Host Questions:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {quickQuestions.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setMessage(q)}
                      className="text-[11px] bg-slate-100 hover:bg-sky-50 hover:text-sky-700 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Your Question or Request *
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask about dates, pet rules, boat slip dimensions, early check-in, or parking..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                />
              </div>

              {/* Name & Contact */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <input
                    type="text"
                    required
                    placeholder="Your Name *"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    required
                    placeholder="Phone or Email *"
                    value={guestContact}
                    onChange={(e) => setGuestContact(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send to Host Team</span>
              </button>

              <div className="text-center text-[11px] text-slate-400">
                Or call our Ocean City host office directly at <a href="tel:4102897767" className="text-sky-600 font-semibold">(410) 289-PROS</a>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
