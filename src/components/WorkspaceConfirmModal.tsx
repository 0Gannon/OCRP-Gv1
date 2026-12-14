import React from 'react';
import { ShieldAlert, CheckCircle2, X, AlertTriangle } from 'lucide-react';

export interface WorkspaceConfirmRequest {
  title: string;
  description: string;
  serviceLabel: string;
  affectedItems?: string[];
  confirmButtonLabel?: string;
  isDestructive?: boolean;
}

interface WorkspaceConfirmModalProps {
  request: WorkspaceConfirmRequest | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  request,
  onConfirm,
  onCancel,
}) => {
  if (!request) return null;

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div
          className={`px-6 py-4 flex items-center justify-between border-b ${
            request.isDestructive
              ? 'bg-red-50 border-red-200'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {request.isDestructive ? (
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <div>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider block ${
                  request.isDestructive ? 'text-red-700' : 'text-amber-300'
                }`}
              >
                {request.serviceLabel} — Confirm Action
              </span>
              <h3
                className={`text-base font-bold font-display ${
                  request.isDestructive ? 'text-red-950' : 'text-white'
                }`}
              >
                {request.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              request.isDestructive
                ? 'hover:bg-red-100 text-red-700'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            aria-label="Cancel action"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">{request.description}</p>

          {request.affectedItems && request.affectedItems.length > 0 && (
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Changes to be executed ({request.affectedItems.length})
              </div>
              <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                {request.affectedItems.map((item, index) => (
                  <li key={index} className="text-xs text-slate-700 flex items-start gap-2">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        request.isDestructive ? 'text-red-500' : 'text-sky-600'
                      }`}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`px-5 py-2 rounded-xl font-bold text-xs text-white shadow-sm transition-colors ${
                request.isDestructive
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-sky-600 hover:bg-sky-500'
              }`}
            >
              {request.confirmButtonLabel || 'Confirm & Proceed'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
