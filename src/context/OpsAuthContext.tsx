import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CrewDirectoryEntry, OpsSessionUser } from '../types';
import {
  getAuthStatus,
  setupAdminPasscode,
  loginAdminPasscode,
  loginAdminWithGoogle,
  registerCrewAccount,
  loginStaffAccount,
} from '../services/opsApi';

interface OpsAuthContextValue {
  user: OpsSessionUser | null;
  token: string | null;
  adminConfigured: boolean;
  envPasscodeActive: boolean;
  crewDirectory: CrewDirectoryEntry[];
  authLoading: boolean;
  refreshAuthStatus: () => Promise<void>;
  setupAdmin: (name: string, email: string, password: string) => Promise<void>;
  signInAdmin: (password: string) => Promise<void>;
  signInAdminViaGoogle: (googleAccessToken: string) => Promise<void>;
  registerCrew: (payload: {
    name: string;
    email: string;
    phone?: string;
    role: 'Cleaner' | 'Maintenance Tech';
    password: string;
  }) => Promise<void>;
  signInStaff: (email: string, password: string) => Promise<void>;
  signOutOps: () => void;
}

const OpsAuthContext = createContext<OpsAuthContextValue | null>(null);

export const OpsAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Strictly in-memory session state (never stored in localStorage or sessionStorage)
  const [user, setUser] = useState<OpsSessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(false);
  const [envPasscodeActive, setEnvPasscodeActive] = useState<boolean>(false);
  const [crewDirectory, setCrewDirectory] = useState<CrewDirectoryEntry[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await getAuthStatus();
      setAdminConfigured(status.adminConfigured);
      setEnvPasscodeActive(status.envPasscodeActive);
      setCrewDirectory(status.crewDirectory);
    } catch {
      // Backend might be restarting briefly; keep current state
    }
  }, []);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  const setupAdmin = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthLoading(true);
      try {
        const res = await setupAdminPasscode({ name, email, password });
        setToken(res.token);
        setUser(res.user);
        setAdminConfigured(true);
      } finally {
        setAuthLoading(false);
      }
    },
    []
  );

  const signInAdmin = useCallback(async (password: string) => {
    setAuthLoading(true);
    try {
      const res = await loginAdminPasscode(password);
      setToken(res.token);
      setUser(res.user);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signInAdminViaGoogle = useCallback(async (googleAccessToken: string) => {
    setAuthLoading(true);
    try {
      const res = await loginAdminWithGoogle(googleAccessToken);
      setToken(res.token);
      setUser(res.user);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const registerCrew = useCallback(
    async (payload: {
      name: string;
      email: string;
      phone?: string;
      role: 'Cleaner' | 'Maintenance Tech';
      password: string;
    }) => {
      setAuthLoading(true);
      try {
        const res = await registerCrewAccount(payload);
        setToken(res.token);
        setUser(res.user);
        await refreshAuthStatus();
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshAuthStatus]
  );

  const signInStaff = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    try {
      const res = await loginStaffAccount({ email, password });
      setToken(res.token);
      setUser(res.user);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutOps = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <OpsAuthContext.Provider
      value={{
        user,
        token,
        adminConfigured,
        envPasscodeActive,
        crewDirectory,
        authLoading,
        refreshAuthStatus,
        setupAdmin,
        signInAdmin,
        signInAdminViaGoogle,
        registerCrew,
        signInStaff,
        signOutOps,
      }}
    >
      {children}
    </OpsAuthContext.Provider>
  );
};

export function useOpsAuth(): OpsAuthContextValue {
  const ctx = useContext(OpsAuthContext);
  if (!ctx) {
    throw new Error('useOpsAuth must be used inside OpsAuthProvider');
  }
  return ctx;
}
