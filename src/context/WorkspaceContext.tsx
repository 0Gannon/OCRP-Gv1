import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout, getAccessToken, clearCachedToken } from '../services/googleAuth';
import {
  WorkspaceConfirmModal,
  WorkspaceConfirmRequest,
} from '../components/WorkspaceConfirmModal';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
  linkUrl?: string;
  linkLabel?: string;
}

interface WorkspaceContextValue {
  user: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  authError: string | null;
  signIn: () => Promise<string | null>;
  signOut: () => Promise<void>;
  ensureToken: () => Promise<string | null>;
  requestConfirmation: (request: WorkspaceConfirmRequest) => Promise<boolean>;
  notify: (toast: Omit<ToastMessage, 'id'>) => void;
  handleApiError: (error: unknown, fallbackMessage?: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [confirmRequest, setConfirmRequest] = useState<WorkspaceConfirmRequest | null>(null);
  const confirmResolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 7000);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setAuthError(null);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const signIn = useCallback(async (): Promise<string | null> => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setAccessToken(res.accessToken);
        setNeedsAuth(false);
        notify({
          type: 'success',
          title: 'Connected to Google Workspace',
          detail: `Signed in as ${res.user.email || res.user.displayName}. Drive, Calendar, Sheets, Docs, Tasks, Gmail & Meet are ready.`,
        });
        return res.accessToken;
      }
      return null;
    } catch (err: any) {
      const msg = err?.message || 'Google sign-in was cancelled or failed.';
      setAuthError(msg);
      notify({
        type: 'error',
        title: 'Google Sign-In Failed',
        detail: msg,
      });
      return null;
    } finally {
      setIsLoggingIn(false);
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    notify({
      type: 'info',
      title: 'Disconnected from Google Workspace',
      detail: 'Your session token has been cleared from memory.',
    });
  }, [notify]);

  const ensureToken = useCallback(async (): Promise<string | null> => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return null;
    }
    return token;
  }, []);

  const handleApiError = useCallback(
    (error: unknown, fallbackMessage = 'Google Workspace request failed.') => {
      const err: any = error;
      if (err?.status === 401) {
        clearCachedToken();
        setAccessToken(null);
        setNeedsAuth(true);
      }
      notify({
        type: 'error',
        title: 'Google Workspace Error',
        detail: err?.message || fallbackMessage,
      });
    },
    [notify]
  );

  const requestConfirmation = useCallback(
    (request: WorkspaceConfirmRequest): Promise<boolean> => {
      return new Promise((resolve) => {
        confirmResolverRef.current = resolve;
        setConfirmRequest(request);
      });
    },
    []
  );

  const handleConfirm = () => {
    setConfirmRequest(null);
    if (confirmResolverRef.current) {
      confirmResolverRef.current(true);
      confirmResolverRef.current = null;
    }
  };

  const handleCancel = () => {
    setConfirmRequest(null);
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
      confirmResolverRef.current = null;
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        accessToken,
        needsAuth,
        isLoggingIn,
        authError,
        signIn,
        signOut,
        ensureToken,
        requestConfirmation,
        notify,
        handleApiError,
      }}
    >
      {children}

      {/* Mandatory Confirmation Modal for all mutating/destructive Workspace operations */}
      <WorkspaceConfirmModal
        request={confirmRequest}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />

      {/* Non-blocking Workspace Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[65] space-y-2 max-w-sm w-[calc(100vw-2rem)]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-2xl p-4 shadow-2xl border backdrop-blur-md flex items-start gap-3 animate-in slide-in-from-bottom-3 duration-200 ${
                t.type === 'error'
                  ? 'bg-red-950/95 text-white border-red-700'
                  : t.type === 'success'
                  ? 'bg-slate-900/95 text-white border-emerald-500/40'
                  : 'bg-slate-900/95 text-white border-slate-700'
              }`}
            >
              {t.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-bold text-white">{t.title}</div>
                {t.detail && <p className="text-slate-300 mt-0.5 leading-snug">{t.detail}</p>}
                {t.linkUrl && (
                  <a
                    href={t.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-1.5 font-bold text-amber-300 hover:text-amber-200 underline"
                  >
                    {t.linkLabel || 'Open in Google Workspace →'}
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="text-slate-400 hover:text-white p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = (): WorkspaceContextValue => {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
};
