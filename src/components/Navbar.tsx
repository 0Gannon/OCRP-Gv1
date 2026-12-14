import React from 'react';
import { UserRole } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import { 
  Building2, 
  Home, 
  Cpu, 
  CalendarCheck, 
  Compass, 
  UserCheck, 
  ShieldCheck, 
  PhoneCall, 
  Sparkles,
  KeyRound,
  Layers,
  Menu,
  X,
  FolderKanban,
  LogOut,
  FileText,
  Wrench
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  currentRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  onOpenGuestHub: () => void;
  confirmedBookingsCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onTabChange,
  currentRole,
  onRoleChange,
  onOpenGuestHub,
  confirmedBookingsCount,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const { user, needsAuth, isLoggingIn, signIn, signOut } = useWorkspace();

  const roles: { role: UserRole; label: string; desc: string; icon: any; color: string }[] = [
    { role: 'Guest', label: 'Guest', desc: 'Browse, book, and access digital guide', icon: Home, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { role: 'Host', label: 'Host', desc: 'Manage turnovers, messages & operations', icon: UserCheck, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { role: 'Property Owner', label: 'Property Owner', desc: 'Payouts, contracts, calendar & owner stays', icon: Building2, color: 'bg-amber-50 text-amber-800 border-amber-200' },
    { role: 'Admin', label: 'Admin', desc: 'Contract builder, groups, routing & full control', icon: ShieldCheck, color: 'bg-purple-50 text-purple-700 border-purple-200' },
    { role: 'Cleaner', label: 'Cleaner', desc: 'Turnover calendar, checklists, chat & alerts', icon: Sparkles, color: 'bg-sky-50 text-sky-800 border-sky-200' },
    { role: 'Maintenance Tech', label: 'Maintenance Tech', desc: 'Work orders, calendar, messaging & alerts', icon: Wrench, color: 'bg-orange-50 text-orange-800 border-orange-200' },
  ];

  const navLinks = [
    { id: 'listings', label: 'Rentals', icon: Home },
    { id: 'smart-tech', label: 'Smart Tech', icon: Cpu },
    { id: 'booking-management', label: 'Bookings', badge: 'Sync', icon: CalendarCheck },
    { id: 'owners-portal', label: 'Owners', icon: Building2 },
    { id: 'ops-studio', label: 'Ops Studio', badge: 'Admin', icon: FileText },
    { id: 'crew-portal', label: 'Crew Portal', icon: Wrench },
    { id: 'workspace', label: 'Workspace', badge: 'Google', icon: FolderKanban },
    { id: 'local-guide', label: 'OC Guide', icon: Compass },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      {/* Top micro bar with Ocean City contact & role indicator */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4 sm:px-8 flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold tracking-wide uppercase text-[11px]">
            <Sparkles className="w-3.5 h-3.5" /> Ocean City, MD &amp; Coastal Delmarva
          </span>
          <span className="hidden sm:inline text-slate-500">|</span>
          <span className="hidden sm:inline text-slate-300">
            24/7 Local Management &amp; Google Workspace Operations
          </span>
        </div>
        
        <div className="flex items-center gap-4 text-xs">
          <a href="tel:4102897767" className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors">
            <PhoneCall className="w-3 h-3 text-amber-400" />
            <span className="font-medium">(410) 289-PROS</span>
          </a>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Active View:</span>
            <span className="bg-slate-800 text-amber-300 font-bold px-2 py-0.5 rounded-full text-[11px] border border-slate-700">
              {currentRole}
            </span>
          </div>
        </div>
      </div>

      {/* Main navigation row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20 gap-3">
          {/* Brand Logo */}
          <button 
            onClick={() => onTabChange('listings')}
            className="flex items-center gap-2.5 text-left focus:outline-hidden group shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-600 via-sky-600 to-blue-800 text-white flex items-center justify-center shadow-md shadow-sky-600/20 group-hover:scale-105 transition-transform">
              <KeyRound className="w-5 h-5 text-amber-300 transform -rotate-45" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg tracking-tight text-slate-900 font-display">
                  OC RENTAL
                </span>
                <span className="bg-amber-400 text-slate-950 text-[11px] font-black px-1.5 py-0.5 rounded-sm tracking-wider uppercase">
                  PRO
                </span>
              </div>
              <p className="text-[10px] font-medium text-slate-500 tracking-wide uppercase">
                Ocean City, MD
              </p>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = currentTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => onTabChange(link.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'text-sky-700 bg-sky-50 shadow-xs'
                      : 'text-slate-700 hover:text-sky-700 hover:bg-slate-100/70'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-sky-600' : 'text-slate-400'}`} />
                  <span>{link.label}</span>
                  {link.badge && (
                    <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      {link.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-sky-600 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Area: Google Auth, Guest Hub & Role Switcher */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            {/* Official Sign in with Google or Connected Account Pill */}
            {needsAuth ? (
              <GoogleSignInButton onClick={signIn} isLoading={isLoggingIn} compact />
            ) : (
              <div className="flex items-center gap-2 pl-2 pr-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google Account'}
                    className="w-6 h-6 rounded-full border border-emerald-300"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-[10px]">
                    {(user?.email || 'G')[0].toUpperCase()}
                  </div>
                )}
                <div className="max-w-[110px] truncate font-semibold text-emerald-900 text-[11px]">
                  {user?.email || 'Connected'}
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100 transition-colors"
                  title="Sign out of Google Workspace"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Guest Hub button */}
            <button
              onClick={onOpenGuestHub}
              className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
              title="Access your smart door codes, welcome guide & stay info"
            >
              <KeyRound className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden 2xl:inline">Guest Hub</span>
              {confirmedBookingsCount > 0 && (
                <span className="w-4 h-4 flex items-center justify-center text-[10px] font-bold rounded-full bg-sky-600 text-white">
                  {confirmedBookingsCount}
                </span>
              )}
            </button>

            {/* Role Switcher Dropdown */}
            <div className="relative group">
              <div className="flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-sky-500 shadow-xs cursor-pointer transition-all">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <div className="text-left">
                  <div className="text-[9px] uppercase font-bold text-slate-400 leading-none">Role</div>
                  <div className="text-xs font-bold text-slate-800 leading-tight">
                    {currentRole}
                  </div>
                </div>
                <div className="w-2 h-2 rounded-full bg-emerald-500 ml-0.5" />
              </div>

              {/* Role Dropdown Menu */}
              <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-2 hidden group-hover:block z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-3 py-2 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Select User Experience
                </div>
                <div className="space-y-1 mt-1">
                  {roles.map((r) => {
                    const RoleIcon = r.icon;
                    const isSelected = currentRole === r.role;
                    return (
                      <button
                        key={r.role}
                        onClick={() => onRoleChange(r.role)}
                        className={`w-full flex items-start gap-3 p-2.5 rounded-lg text-left transition-colors ${
                          isSelected
                            ? `${r.color} font-medium border`
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className={`p-1.5 rounded-md ${isSelected ? 'bg-white shadow-xs' : 'bg-slate-100 text-slate-600'}`}>
                          <RoleIcon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold flex items-center justify-between">
                            <span>{r.label}</span>
                            {isSelected && <span className="text-[10px] font-bold text-sky-600 uppercase">Active</span>}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{r.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile / Tablet hamburger button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = currentTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => {
                    onTabChange(link.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold ${
                    isActive ? 'bg-sky-50 text-sky-700' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-sky-600" />
                    <span>{link.label}</span>
                  </div>
                  {link.badge && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      {link.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            {needsAuth ? (
              <GoogleSignInButton onClick={signIn} isLoading={isLoggingIn} />
            ) : (
              <div className="flex items-center justify-between w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-bold text-emerald-900">Google: {user?.email}</span>
                <button onClick={signOut} className="text-emerald-700 font-bold underline">
                  Sign Out
                </button>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200">
            <div className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">
              Switch Role View:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {roles.map((r) => (
                <button
                  key={r.role}
                  onClick={() => {
                    onRoleChange(r.role);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-bold text-left border ${
                    currentRole === r.role ? r.color : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={() => {
                onOpenGuestHub();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-sky-700 text-white font-bold text-xs"
            >
              <KeyRound className="w-4 h-4" />
              <span>Guest Key &amp; Welcome Guide ({confirmedBookingsCount})</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

