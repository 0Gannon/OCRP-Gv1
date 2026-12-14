import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  MessageSquare,
  Bell,
  Sparkles,
  Wrench,
  LogOut,
  Send,
  Check,
  Clock,
  MapPin,
  Lock,
  UserPlus,
  LogIn,
  RefreshCw,
  FileText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { OpsMessage, OpsNotification, OpsTask, OpsTemplate } from '../types';
import { useOpsAuth } from '../context/OpsAuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  fetchOpsBootstrap,
  markNotificationRead,
  sendOpsMessage,
  updateOpsTask,
} from '../services/opsApi';

interface CrewPortalProps {
  preferredRole?: 'Cleaner' | 'Maintenance Tech';
}

type CrewTab = 'tasks' | 'calendar' | 'messages' | 'notifications';

export const CrewPortal: React.FC<CrewPortalProps> = ({ preferredRole }) => {
  const {
    user: opsUser,
    token: opsToken,
    crewDirectory,
    authLoading,
    registerCrew,
    signInStaff,
    signOutOps,
    refreshAuthStatus,
  } = useOpsAuth();
  const { notify } = useWorkspace();

  const isCrewAuthenticated =
    Boolean(opsToken) &&
    (opsUser?.role === 'Cleaner' || opsUser?.role === 'Maintenance Tech');

  // Login / Register state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [roleChoice, setRoleChoice] = useState<'Cleaner' | 'Maintenance Tech'>(
    preferredRole || 'Cleaner'
  );
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Portal state
  const [activeTab, setActiveTab] = useState<CrewTab>('tasks');
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState<OpsTask[]>([]);
  const [messages, setMessages] = useState<OpsMessage[]>([]);
  const [notifications, setNotifications] = useState<OpsNotification[]>([]);
  const [templates, setTemplates] = useState<OpsTemplate[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingTaskId, setSavingTaskId] = useState<string | null>(null);
  const [chatBody, setChatBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Calendar month navigation
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date(2026, 9, 1); // Default Oct 2026 to showcase seeded OC schedule, user can jump to today
    return d;
  });

  useEffect(() => {
    if (preferredRole) setRoleChoice(preferredRole);
  }, [preferredRole]);

  const loadCrewData = useCallback(async () => {
    if (!opsToken || !isCrewAuthenticated) return;
    setLoading(true);
    try {
      const data = await fetchOpsBootstrap(opsToken);
      setTasks(data.tasks);
      setMessages(data.messages);
      setNotifications(data.notifications);
      setTemplates(data.templates);

      // Focus calendar on the month of the first upcoming task if available
      if (data.tasks.length > 0 && data.tasks[0].scheduledDate) {
        const parts = data.tasks[0].scheduledDate.split('-').map(Number);
        if (parts.length === 3 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
          setCalMonth(new Date(parts[0], parts[1] - 1, 1));
        }
      }
    } catch (err: any) {
      notify({
        type: 'error',
        title: 'Could not load Crew Portal',
        detail: err?.message,
      });
    } finally {
      setLoading(false);
    }
  }, [opsToken, isCrewAuthenticated, notify]);

  useEffect(() => {
    if (isCrewAuthenticated) {
      loadCrewData();
    } else {
      refreshAuthStatus();
    }
  }, [isCrewAuthenticated, loadCrewData, refreshAuthStatus]);

  const handleCrewAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      if (authMode === 'register') {
        await registerCrew({
          name: nameInput.trim(),
          email: emailInput.trim(),
          phone: phoneInput.trim(),
          role: roleChoice,
          password: passwordInput,
        });
        notify({
          type: 'success',
          title: `Welcome to the ${roleChoice} Portal`,
          detail: 'Your crew account is active and linked to Ocean City dispatch.',
        });
      } else {
        await signInStaff(emailInput.trim(), passwordInput);
        notify({
          type: 'success',
          title: 'Signed In to Crew Portal',
        });
      }
      setPasswordInput('');
    } catch (err: any) {
      setAuthError(err?.message || 'Authentication failed.');
    }
  };

  const handleToggleChecklistItem = async (task: OpsTask, itemId: string) => {
    if (!opsToken) return;
    const updatedChecklist = task.checklist.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, checklist: updatedChecklist } : t))
    );
    try {
      await updateOpsTask(opsToken, task.id, { checklist: updatedChecklist });
    } catch (err: any) {
      notify({ type: 'error', title: 'Checklist save failed', detail: err?.message });
      loadCrewData();
    }
  };

  const handleUpdateTaskStatus = async (
    task: OpsTask,
    status: 'Assigned' | 'In Progress' | 'Completed'
  ) => {
    if (!opsToken) return;
    setSavingTaskId(task.id);
    try {
      const notes = noteDrafts[task.id] ?? task.completionNotes ?? '';
      const res = await updateOpsTask(opsToken, task.id, {
        status,
        completionNotes: notes,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? res.task : t)));
      notify({
        type: 'success',
        title: `Job Marked ${status}`,
        detail: 'Property Manager has been notified automatically.',
      });
    } catch (err: any) {
      notify({ type: 'error', title: 'Status update failed', detail: err?.message });
    } finally {
      setSavingTaskId(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opsToken || !chatBody.trim()) return;
    setSendingMsg(true);
    try {
      const res = await sendOpsMessage(opsToken, { body: chatBody.trim() });
      setMessages((prev) => [...prev, res.message]);
      setChatBody('');
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not send message', detail: err?.message });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleReadNotif = async (id: string) => {
    if (!opsToken) return;
    try {
      await markNotificationRead(opsToken, id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      // ignore
    }
  };

  // Calendar grid helper
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calMonth]);

  // =========================================================================
  // CREW LOGIN / ACCOUNT CLAIM SCREEN
  // =========================================================================

  if (!isCrewAuthenticated) {
    const filteredDirectory = crewDirectory.filter((c) => c.role === roleChoice);

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Branding & Active Crew Directory */}
          <div className="lg:col-span-5 bg-slate-900 text-white p-7 flex flex-col justify-between space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-widest mb-3">
                {roleChoice === 'Cleaner' ? (
                  <Sparkles className="w-4 h-4" />
                ) : (
                  <Wrench className="w-4 h-4" />
                )}
                Ocean City Field Crew Portal
              </div>
              <h1 className="text-2xl font-bold tracking-tight">
                Cleaner & Maintenance Tech Workspace
              </h1>
              <p className="text-slate-300 text-xs mt-2 leading-relaxed">
                Dedicated login for assigned Ocean City turnover cleaners and maintenance
                technicians. View your job calendar, check off turnover checklists, receive dispatch
                alerts, and message the Property Manager directly.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Active {roleChoice} Roster (click to pre-fill)
              </div>
              {filteredDirectory.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setNameInput(member.name);
                    setEmailInput(member.email);
                    setRoleChoice(member.role);
                    setAuthMode(member.hasAccount ? 'login' : 'register');
                    setAuthError(null);
                  }}
                  className="w-full text-left p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-white">{member.name}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        member.hasAccount
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      {member.hasAccount ? 'Sign In' : 'Claim Login'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{member.email}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Auth Form */}
          <div className="lg:col-span-7 p-7 sm:p-8 space-y-5">
            {/* Role Selector */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100">
              {(['Cleaner', 'Maintenance Tech'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRoleChoice(r);
                    setAuthError(null);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    roleChoice === r
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r === 'Cleaner' ? (
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  {r}
                </button>
              ))}
            </div>

            {/* Mode Switch */}
            <div className="flex gap-4 border-b border-slate-200 pb-2.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`flex items-center gap-1.5 pb-1 border-b-2 transition-colors ${
                  authMode === 'register'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Create / Claim Crew Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`flex items-center gap-1.5 pb-1 border-b-2 transition-colors ${
                  authMode === 'login'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Password
              </button>
            </div>

            <form onSubmit={handleCrewAuthSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g., Maria Santos"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="(410) 555-2104"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Crew Email</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={
                    roleChoice === 'Cleaner'
                      ? 'maria.clean@ocrentalpro.com'
                      : 'carlos.tech@ocrentalpro.com'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {authMode === 'register' ? 'Create Password (min 8 chars)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-50"
              >
                {authLoading
                  ? 'Signing in...'
                  : authMode === 'register'
                  ? `Activate ${roleChoice} Login`
                  : `Sign In to ${roleChoice} Portal`}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const openTasksCount = tasks.filter((t) => t.status !== 'Completed').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Crew Portal Header */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-widest mb-2">
            {opsUser?.role === 'Cleaner' ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <Wrench className="w-3.5 h-3.5" />
            )}
            OC Rental Pro {opsUser?.role} Portal
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome, {opsUser?.name}
          </h1>
          <p className="text-slate-300 text-xs sm:text-sm mt-1">
            {opsUser?.email} • {openTasksCount} active job{openTasksCount === 1 ? '' : 's'} assigned
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadCrewData}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync Jobs
          </button>
          <button
            type="button"
            onClick={signOutOps}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-red-900/70 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'tasks' as CrewTab, label: 'My Tasks & Checklists', icon: CheckSquare, count: openTasksCount },
          { id: 'calendar' as CrewTab, label: 'My Schedule Calendar', icon: CalendarIcon, count: tasks.length },
          { id: 'messages' as CrewTab, label: 'Manager Messaging', icon: MessageSquare, count: messages.length },
          { id: 'notifications' as CrewTab, label: 'Notifications', icon: Bell, count: unreadCount, alert: unreadCount > 0 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  tab.alert
                    ? 'bg-amber-500 text-slate-950'
                    : active
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MY TASKS */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {tasks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                <CheckSquare className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                <div className="font-bold text-slate-800">No jobs assigned to you yet</div>
                <p className="text-xs text-slate-500 mt-1">
                  When the Property Manager assigns a checkout turnover or maintenance work order to{' '}
                  <strong>{opsUser?.email}</strong>, it will appear here immediately.
                </p>
              </div>
            ) : (
              tasks.map((task) => {
                const doneCount = task.checklist.filter((c) => c.done).length;
                return (
                  <div
                    key={task.id}
                    className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                              task.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : task.status === 'In Progress'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {task.status}
                          </span>
                          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                            <CalendarIcon className="w-3.5 h-3.5" />
                            {task.scheduledDate} at {task.scheduledTime}
                          </span>
                          {task.priority === 'Urgent' && (
                            <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold uppercase">
                              Urgent
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-1.5">{task.title}</h3>
                        <div className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-sky-600" />
                          {task.propertyTitle} — {task.propertyAddress}
                        </div>
                        <p className="text-xs text-slate-600 mt-2">{task.description}</p>
                      </div>
                    </div>

                    {/* Interactive Template Checklist */}
                    {task.checklist.length > 0 && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                          <span>Standard Operating Checklist</span>
                          <span className="text-sky-700">
                            {doneCount}/{task.checklist.length} completed
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {task.checklist.map((item) => (
                            <label
                              key={item.id}
                              className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer hover:text-slate-950"
                            >
                              <input
                                type="checkbox"
                                checked={item.done}
                                onChange={() => handleToggleChecklistItem(task, item.id)}
                                className="mt-0.5 rounded border-slate-300"
                              />
                              <span className={item.done ? 'line-through text-slate-400' : ''}>
                                {item.text}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Notes & Status Controls */}
                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={noteDrafts[task.id] ?? task.completionNotes ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                        }
                        placeholder="Add field notes (e.g., lock battery replaced, unit photo verified)..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <div className="flex gap-2 shrink-0">
                        {task.status === 'Assigned' && (
                          <button
                            type="button"
                            disabled={savingTaskId === task.id}
                            onClick={() => handleUpdateTaskStatus(task, 'In Progress')}
                            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                          >
                            Start Job
                          </button>
                        )}
                        {task.status !== 'Completed' && (
                          <button
                            type="button"
                            disabled={savingTaskId === task.id}
                            onClick={() => handleUpdateTaskStatus(task, 'Completed')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Column: Role Standard Templates Reference */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                {opsUser?.role} Standard Templates
              </div>
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="font-bold text-xs text-slate-900">{tpl.name}</div>
                  {tpl.checklist && tpl.checklist.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-slate-600 list-disc pl-4">
                      {tpl.checklist.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY SCHEDULE CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              {calMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                }
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCalMonth(new Date())}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                }
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell, idx) => {
              const dayTasks = cell.dateStr
                ? tasks.filter((t) => t.scheduledDate === cell.dateStr)
                : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[92px] rounded-xl border p-2 flex flex-col gap-1 ${
                    cell.dayNum ? 'bg-white border-slate-200' : 'bg-slate-50/50 border-transparent'
                  }`}
                >
                  {cell.dayNum && (
                    <div className="text-xs font-bold text-slate-700">{cell.dayNum}</div>
                  )}
                  {dayTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab('tasks')}
                      className={`text-left px-1.5 py-1 rounded-md text-[10px] font-bold truncate ${
                        t.status === 'Completed'
                          ? 'bg-emerald-100 text-emerald-900'
                          : t.type === 'Cleaning'
                          ? 'bg-sky-100 text-sky-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {t.scheduledTime} {t.propertyTitle}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: MESSAGING WITH PROPERTY MANAGER */}
      {activeTab === 'messages' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-3xl">
          <h2 className="text-base font-bold text-slate-900 pb-4 border-b border-slate-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-600" />
            Direct Messaging with Property Manager
          </h2>

          <div className="py-4 space-y-3 max-h-[420px] min-h-[260px] overflow-y-auto">
            {messages.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-12">
                No messages yet. Send a note to the OC Rental Pro Property Manager below.
              </div>
            ) : (
              messages.map((msg) => {
                const isMine =
                  msg.senderEmail.toLowerCase() === (opsUser?.email || '').toLowerCase();
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs ${
                        isMine
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 text-slate-900 border border-slate-200'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-bold mb-1 ${
                          isMine ? 'text-sky-100' : 'text-slate-500'
                        }`}
                      >
                        {msg.senderName} • {msg.senderRole}
                      </div>
                      <div className="whitespace-pre-wrap leading-relaxed">{msg.body}</div>
                      <div
                        className={`text-[10px] mt-1.5 ${
                          isMine ? 'text-sky-100/80' : 'text-slate-400'
                        }`}
                      >
                        {new Date(msg.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-100 flex gap-2">
            <input
              type="text"
              value={chatBody}
              onChange={(e) => setChatBody(e.target.value)}
              placeholder="Message Property Manager about access, supplies, or completion..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={sendingMsg || !chatBody.trim()}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-3xl space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            Dispatch & Schedule Notifications
          </h2>
          {notifications.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border ${
                  n.read
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-sky-50/70 border-sky-200 text-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-xs">{n.title}</div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleReadNotif(n.id)}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 flex items-center gap-0.5 shrink-0"
                    >
                      <Check className="w-3 h-3" />
                      Mark Read
                    </button>
                  )}
                </div>
                <p className="text-xs mt-1 leading-relaxed">{n.body}</p>
                <div className="text-[10px] text-slate-400 mt-1.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
