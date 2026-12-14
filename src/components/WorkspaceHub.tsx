import React, { useState, useEffect, useCallback } from 'react';
import { Booking, Property, UserRole } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  DriveItem,
  UnitCalendarInfo,
  CalendarBookingEvent,
  WorkspaceTaskItem,
  DispatchEmailRecord,
  SheetExportResult,
  findExistingRentalUnitFolders,
  ensureUnitDriveFolder,
  listFilesInDriveFolder,
  exportOperationsToGoogleSheet,
  listExportedSpreadsheets,
  listUnitCalendars,
  ensureUnitCalendar,
  shareCalendarWithOwner,
  syncBookingToUnitCalendar,
  listUnitCalendarEvents,
  scheduleGoogleMeetSession,
  listUpcomingGoogleMeets,
  listMeetArtifactsInDrive,
  listServiceTasks,
  createServiceRequestTaskAndEmail,
  toggleGoogleTaskCompletion,
  deleteGoogleTask,
  listRecentDispatchEmails,
  getUnitCalendarSummary,
} from '../services/workspaceApi';
import {
  FolderKanban,
  FileSpreadsheet,
  CalendarDays,
  CheckSquare,
  Mail,
  Video,
  ExternalLink,
  RefreshCw,
  FolderPlus,
  Send,
  Trash2,
  CheckCircle2,
  Circle,
  Loader2,
  Share2,
  Sparkles,
  FileText,
  Clock,
  Wrench,
  Brush,
  Plus,
  Building2,
} from 'lucide-react';

interface WorkspaceHubProps {
  properties: Property[];
  bookings: Booking[];
  currentRole: UserRole;
  initialSubTab?: 'drive' | 'tasks' | 'sheets' | 'calendar';
}

const DEFAULT_STAFF = [
  { name: 'Coastal Sparkle Cleaning Crew', email: 'ocmdpm@gmail.com', role: 'Cleaning' as const },
  { name: 'Delmarva HVAC & Smart Tech Maintenance', email: 'ocmdpm@gmail.com', role: 'Maintenance' as const },
];

export const WorkspaceHub: React.FC<WorkspaceHubProps> = ({
  properties,
  bookings,
  currentRole,
  initialSubTab = 'drive',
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

  const [activeSubTab, setActiveSubTab] = useState<'drive' | 'tasks' | 'sheets' | 'calendar'>(
    initialSubTab
  );

  // Drive state
  const [rootFolder, setRootFolder] = useState<DriveItem | null>(null);
  const [unitFolders, setUnitFolders] = useState<DriveItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedFolderFiles, setSelectedFolderFiles] = useState<DriveItem[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);

  // Sheets state
  const [exportedSheets, setExportedSheets] = useState<DriveItem[]>([]);
  const [lastSheetExport, setLastSheetExport] = useState<SheetExportResult | null>(null);
  const [exportingSheet, setExportingSheet] = useState(false);

  // Tasks & Gmail state
  const [tasks, setTasks] = useState<WorkspaceTaskItem[]>([]);
  const [recentEmails, setRecentEmails] = useState<DispatchEmailRecord[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [submittingTask, setSubmittingTask] = useState(false);
  const [reqCategory, setReqCategory] = useState<'Cleaning' | 'Maintenance'>('Cleaning');
  const [reqPropertyId, setReqPropertyId] = useState<string>(properties[0]?.id || '');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqPriority, setReqPriority] = useState<'Standard' | 'Urgent'>('Standard');
  const [reqDueDate, setReqDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [reqAssigneeName, setReqAssigneeName] = useState(DEFAULT_STAFF[0].name);
  const [reqAssigneeEmail, setReqAssigneeEmail] = useState(user?.email || DEFAULT_STAFF[0].email);

  // Calendar & Meet state
  const [unitCalendars, setUnitCalendars] = useState<UnitCalendarInfo[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarBookingEvent[]>([]);
  const [upcomingMeets, setUpcomingMeets] = useState<CalendarBookingEvent[]>([]);
  const [meetDriveFiles, setMeetDriveFiles] = useState<DriveItem[]>([]);
  const [loadingCalendars, setLoadingCalendars] = useState(false);
  const [shareEmailMap, setShareEmailMap] = useState<{ [calId: string]: string }>({});

  // Schedule Meet form
  const [meetSummary, setMeetSummary] = useState('OC Rental Pro Owner Walkthrough & Onboarding');
  const [meetDate, setMeetDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [meetTime, setMeetTime] = useState('10:00');
  const [meetDuration, setMeetDuration] = useState(30);
  const [meetAttendee, setMeetAttendee] = useState('');
  const [schedulingMeet, setSchedulingMeet] = useState(false);

  useEffect(() => {
    if (user?.email && !reqAssigneeEmail) {
      setReqAssigneeEmail(user.email);
    }
  }, [user?.email, reqAssigneeEmail]);

  const loadDriveData = useCallback(async () => {
    if (!accessToken) return;
    setLoadingDrive(true);
    try {
      const { rootFolder: root, unitFolders: folders } = await findExistingRentalUnitFolders(accessToken);
      setRootFolder(root);
      setUnitFolders(folders);
    } catch (err) {
      handleApiError(err, 'Failed to read Google Drive folders.');
    } finally {
      setLoadingDrive(false);
    }
  }, [accessToken, handleApiError]);

  const loadSheetsData = useCallback(async () => {
    if (!accessToken) return;
    try {
      const files = await listExportedSpreadsheets(accessToken);
      setExportedSheets(files);
    } catch (err) {
      handleApiError(err, 'Failed to load exported Google Sheets.');
    }
  }, [accessToken, handleApiError]);

  const loadTasksAndEmails = useCallback(async () => {
    if (!accessToken) return;
    setLoadingTasks(true);
    try {
      const [taskItems, emails] = await Promise.all([
        listServiceTasks(accessToken),
        listRecentDispatchEmails(accessToken),
      ]);
      setTasks(taskItems);
      setRecentEmails(emails);
    } catch (err) {
      handleApiError(err, 'Failed to load Google Tasks and Gmail dispatch logs.');
    } finally {
      setLoadingTasks(false);
    }
  }, [accessToken, handleApiError]);

  const loadCalendarAndMeetData = useCallback(async () => {
    if (!accessToken) return;
    setLoadingCalendars(true);
    try {
      const [cals, meets, meetFiles] = await Promise.all([
        listUnitCalendars(accessToken),
        listUpcomingGoogleMeets(accessToken),
        listMeetArtifactsInDrive(accessToken),
      ]);
      setUnitCalendars(cals);
      setUpcomingMeets(meets);
      setMeetDriveFiles(meetFiles);
      if (cals.length > 0 && !selectedCalendarId) {
        setSelectedCalendarId(cals[0].id);
        const evs = await listUnitCalendarEvents(accessToken, cals[0].id);
        setCalendarEvents(evs);
      }
    } catch (err) {
      handleApiError(err, 'Failed to load Google Calendars & Meet sessions.');
    } finally {
      setLoadingCalendars(false);
    }
  }, [accessToken, handleApiError, selectedCalendarId]);

  useEffect(() => {
    if (!accessToken) return;
    if (activeSubTab === 'drive') loadDriveData();
    if (activeSubTab === 'sheets') loadSheetsData();
    if (activeSubTab === 'tasks') loadTasksAndEmails();
    if (activeSubTab === 'calendar') loadCalendarAndMeetData();
  }, [activeSubTab, accessToken, loadDriveData, loadSheetsData, loadTasksAndEmails, loadCalendarAndMeetData]);

  // DRIVE HANDLERS
  const handleProvisionAllFolders = async () => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Drive',
      title: 'Create /Rental Units Folder Tree in Google Drive?',
      description:
        'This will create a root "Rental Units" folder in your Google Drive (if not already present) and create an individual subfolder for each rental unit.',
      affectedItems: properties.map((p) => `/Rental Units/${p.title}`),
      confirmButtonLabel: 'Create Unit Folders',
    });
    if (!confirmed) return;

    setLoadingDrive(true);
    try {
      let createdCount = 0;
      for (const prop of properties) {
        const res = await ensureUnitDriveFolder(accessToken, prop.title);
        if (res.created) createdCount += 1;
      }
      await loadDriveData();
      notify({
        type: 'success',
        title: 'Google Drive Unit Folders Ready',
        detail: `Verified all ${properties.length} rental unit folders under /Rental Units (${createdCount} newly created).`,
      });
    } catch (err) {
      handleApiError(err, 'Could not provision Google Drive folders.');
    } finally {
      setLoadingDrive(false);
    }
  };

  const handleProvisionSingleFolder = async (property: Property) => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Drive',
      title: `Create Drive Folder for "${property.title}"?`,
      description: `Creates "/Rental Units/${property.title}" inside your Google Drive.`,
      affectedItems: [`/Rental Units/${property.title}`],
      confirmButtonLabel: 'Create Folder',
    });
    if (!confirmed) return;

    setLoadingDrive(true);
    try {
      const res = await ensureUnitDriveFolder(accessToken, property.title);
      await loadDriveData();
      notify({
        type: 'success',
        title: 'Unit Folder Created',
        detail: `Folder "/Rental Units/${property.title}" is ready in Google Drive.`,
        linkUrl: res.unitFolderUrl,
        linkLabel: 'Open Folder in Google Drive',
      });
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingDrive(false);
    }
  };

  const handleInspectFolder = async (folderId: string) => {
    if (!accessToken) return;
    setSelectedFolderId(folderId);
    try {
      const files = await listFilesInDriveFolder(accessToken, folderId);
      setSelectedFolderFiles(files);
    } catch (err) {
      handleApiError(err, 'Failed to read folder contents.');
    }
  };

  // SHEETS HANDLER
  const handleExportToSheets = async () => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Sheets & Drive',
      title: 'Export Operations & Metrics to Google Sheets?',
      description:
        'Creates a new multi-tab Google Spreadsheet containing all check-ins, check-outs, guest contact records, and portfolio KPIs, and stores it inside your "/Rental Units" Drive folder.',
      affectedItems: [
        `Tab 1: Check-Ins & Check-Outs (${bookings.length} reservations)`,
        'Tab 2: Guest Information directory (names, emails, phones, spend)',
        `Tab 3: Metrics & KPIs (${properties.length} rental units, channel breakdown, ADR)`,
      ],
      confirmButtonLabel: 'Export to Google Sheets',
    });
    if (!confirmed) return;

    setExportingSheet(true);
    try {
      const result = await exportOperationsToGoogleSheet(accessToken, bookings, properties);
      setLastSheetExport(result);
      await loadSheetsData();
      notify({
        type: 'success',
        title: 'Exported to Google Sheets',
        detail: `Created "${result.title}" with ${result.tabsCreated.length} tabs (${result.rowsExported} rows).`,
        linkUrl: result.spreadsheetUrl,
        linkLabel: 'Open Spreadsheet in Google Sheets',
      });
    } catch (err) {
      handleApiError(err, 'Failed to export to Google Sheets.');
    } finally {
      setExportingSheet(false);
    }
  };

  // TASKS + GMAIL HANDLERS
  const handleCreateTaskAndEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !reqTitle.trim() || !reqAssigneeEmail.trim()) return;

    const property = properties.find((p) => p.id === reqPropertyId) || properties[0];
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Tasks & Gmail',
      title: `Create ${reqCategory} Task & Send Dispatch Email?`,
      description: `This will create a live Google Task under "OC Rental Pro - ${reqCategory}" and send an email via your Gmail account to the assigned team member.`,
      affectedItems: [
        `Google Task: [${reqPriority}] ${property.title}: ${reqTitle}`,
        `Due Date: ${reqDueDate}`,
        `Gmail Recipient: ${reqAssigneeName} <${reqAssigneeEmail}>`,
      ],
      confirmButtonLabel: 'Create Task & Send Email',
    });
    if (!confirmed) return;

    setSubmittingTask(true);
    try {
      await createServiceRequestTaskAndEmail(accessToken, {
        category: reqCategory,
        propertyTitle: property.title,
        propertyAddress: property.address,
        title: reqTitle.trim(),
        details: reqDetails.trim(),
        priority: reqPriority,
        dueDate: reqDueDate,
        assigneeName: reqAssigneeName.trim() || 'Assigned Crew',
        assigneeEmail: reqAssigneeEmail.trim(),
      });
      setReqTitle('');
      setReqDetails('');
      await loadTasksAndEmails();
      notify({
        type: 'success',
        title: `${reqCategory} Request Dispatched`,
        detail: `Added to Google Tasks and emailed to ${reqAssigneeEmail} via Gmail.`,
      });
    } catch (err) {
      handleApiError(err, 'Failed to create task or send dispatch email.');
    } finally {
      setSubmittingTask(false);
    }
  };

  const handleToggleTask = async (task: WorkspaceTaskItem) => {
    if (!accessToken) return;
    const markComplete = task.status !== 'completed';
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Tasks',
      title: markComplete ? 'Mark Task as Completed?' : 'Reopen Google Task?',
      description: `Update status of "${task.title}" in Google Tasks list "${task.taskListTitle}".`,
      confirmButtonLabel: markComplete ? 'Mark Complete' : 'Reopen Task',
    });
    if (!confirmed) return;

    try {
      await toggleGoogleTaskCompletion(accessToken, task.taskListId, task.id, markComplete);
      await loadTasksAndEmails();
      notify({
        type: 'success',
        title: markComplete ? 'Task Marked Complete' : 'Task Reopened',
        detail: task.title,
      });
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteTask = async (task: WorkspaceTaskItem) => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Tasks',
      title: 'Delete Task from Google Tasks?',
      description: `Permanently delete "${task.title}" from "${task.taskListTitle}"? This cannot be undone.`,
      affectedItems: [task.title],
      confirmButtonLabel: 'Delete Task',
      isDestructive: true,
    });
    if (!confirmed) return;

    try {
      await deleteGoogleTask(accessToken, task.taskListId, task.id);
      await loadTasksAndEmails();
      notify({
        type: 'info',
        title: 'Task Deleted',
        detail: `Removed "${task.title}" from Google Tasks.`,
      });
    } catch (err) {
      handleApiError(err);
    }
  };

  // CALENDAR & MEET HANDLERS
  const handleSyncAllUnitCalendars = async () => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Calendar',
      title: 'Provision Unit Calendars & Sync All Bookings?',
      description:
        'Creates a dedicated Google Calendar for each rental unit (if missing) and inserts all current reservations into their corresponding unit calendar (skipping any already-synced bookings).',
      affectedItems: [
        ...properties.map((p) => `Calendar: ${getUnitCalendarSummary(p.title)}`),
        `Total Reservations to Sync: ${bookings.length}`,
      ],
      confirmButtonLabel: 'Sync Unit Calendars',
    });
    if (!confirmed) return;

    setLoadingCalendars(true);
    try {
      let syncedEvents = 0;
      let skippedDuplicates = 0;
      for (const prop of properties) {
        await ensureUnitCalendar(accessToken, prop);
      }
      for (const bk of bookings) {
        const prop = properties.find((p) => p.id === bk.propertyId);
        if (!prop) continue;
        const res = await syncBookingToUnitCalendar(accessToken, prop, bk);
        if (res.skippedDuplicate) skippedDuplicates += 1;
        else syncedEvents += 1;
      }
      await loadCalendarAndMeetData();
      notify({
        type: 'success',
        title: 'Unit Google Calendars Synced',
        detail: `Synced ${syncedEvents} new booking event(s) across ${properties.length} unit calendars (${skippedDuplicates} already up to date).`,
      });
    } catch (err) {
      handleApiError(err, 'Failed to sync unit Google Calendars.');
    } finally {
      setLoadingCalendars(false);
    }
  };

  const handleSelectUnitCalendar = async (calId: string) => {
    if (!accessToken) return;
    setSelectedCalendarId(calId);
    try {
      const evs = await listUnitCalendarEvents(accessToken, calId);
      setCalendarEvents(evs);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleShareUnitCalendar = async (cal: UnitCalendarInfo) => {
    if (!accessToken) return;
    const email = (shareEmailMap[cal.id] || '').trim();
    if (!email || !email.includes('@')) {
      notify({
        type: 'error',
        title: 'Enter Owner Email',
        detail: 'Please enter a valid owner email address to share this unit calendar.',
      });
      return;
    }

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Calendar Sharing',
      title: `Share "${cal.summary}" with Property Owner?`,
      description: `Grants read-only calendar access to ${email} so the owner can view all bookings for their rental unit directly in Google Calendar.`,
      affectedItems: [`Calendar: ${cal.summary}`, `Grant Reader Access To: ${email}`],
      confirmButtonLabel: 'Share Calendar',
    });
    if (!confirmed) return;

    try {
      await shareCalendarWithOwner(accessToken, cal.id, email);
      setShareEmailMap((prev) => ({ ...prev, [cal.id]: '' }));
      notify({
        type: 'success',
        title: 'Owner Calendar Access Granted',
        detail: `${email} now has access to "${cal.summary}".`,
      });
    } catch (err) {
      handleApiError(err, 'Failed to share unit calendar with owner.');
    }
  };

  const handleScheduleMeet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !meetSummary.trim()) return;

    const confirmed = await requestConfirmation({
      serviceLabel: 'Google Meet & Calendar',
      title: 'Schedule Google Meet Video Session?',
      description:
        'Creates a Google Calendar event with an auto-generated Google Meet video conferencing link.',
      affectedItems: [
        `Session: ${meetSummary}`,
        `Date & Time: ${meetDate} at ${meetTime} ET (${meetDuration} mins)`,
        ...(meetAttendee ? [`Invite Attendee: ${meetAttendee}`] : []),
      ],
      confirmButtonLabel: 'Create Google Meet',
    });
    if (!confirmed) return;

    setSchedulingMeet(true);
    try {
      const created = await scheduleGoogleMeetSession(accessToken, {
        summary: meetSummary.trim(),
        description: `OC Rental Pro video meeting scheduled by ${currentRole}.`,
        date: meetDate,
        startTime: meetTime,
        durationMinutes: meetDuration,
        attendeeEmail: meetAttendee.trim() || undefined,
      });
      setMeetAttendee('');
      await loadCalendarAndMeetData();
      notify({
        type: 'success',
        title: 'Google Meet Scheduled',
        detail: created.hangoutLink
          ? `Meet link created: ${created.hangoutLink}`
          : 'Calendar event with Google Meet created.',
        linkUrl: created.hangoutLink || created.htmlLink,
        linkLabel: 'Join Google Meet',
      });
    } catch (err) {
      handleApiError(err, 'Failed to schedule Google Meet.');
    } finally {
      setSchedulingMeet(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Hero Banner */}
        <div className="bg-slate-900 rounded-3xl p-6 sm:p-10 text-white shadow-xl border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Google Workspace Operations Command</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black font-display">
              Connected Drive, Docs, Sheets, Calendar, Tasks, Gmail & Meet
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Manage per-unit Google Drive folders under <span className="font-mono text-amber-300">/Rental Units/&lt;unit name&gt;</span>,
              export check-ins &amp; metrics to Google Sheets, sync per-unit owner Google Calendars, dispatch cleaning &amp; maintenance via Google Tasks + Gmail, and host Google Meet walkthroughs.
            </p>
          </div>

          <div className="shrink-0">
            {needsAuth ? (
              <div className="bg-slate-800/90 border border-slate-700 p-4 rounded-2xl text-center space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Connect your Google account to activate live Workspace APIs
                </div>
                <GoogleSignInButton onClick={signIn} isLoading={isLoggingIn} />
              </div>
            ) : (
              <div className="bg-emerald-950/60 border border-emerald-500/40 px-4 py-3 rounded-2xl text-xs space-y-1">
                <div className="flex items-center gap-2 text-emerald-300 font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Google Workspace Connected</span>
                </div>
                <div className="text-slate-300 font-medium">{user?.email}</div>
              </div>
            )}
          </div>
        </div>

        {/* If not signed in yet, show clear capability cards + Sign In CTA */}
        {needsAuth ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 text-center space-y-6 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <FolderKanban className="w-5 h-5 text-sky-600" />
                <div className="font-bold text-sm text-slate-900">Drive Unit Folders</div>
                <p className="text-xs text-slate-500">Auto-create /Rental Units/&lt;unit name&gt; folders and store contracts &amp; reports.</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <div className="font-bold text-sm text-slate-900">Google Sheets Export</div>
                <p className="text-xs text-slate-500">Export check-ins, check-outs, guest directory &amp; revenue metrics in one spreadsheet.</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <CalendarDays className="w-5 h-5 text-indigo-600" />
                <div className="font-bold text-sm text-slate-900">Unit Calendars &amp; Meet</div>
                <p className="text-xs text-slate-500">Dedicated Google Calendar per unit shared with owners, plus instant Google Meet calls.</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <CheckSquare className="w-5 h-5 text-amber-600" />
                <div className="font-bold text-sm text-slate-900">Tasks + Gmail Dispatch</div>
                <p className="text-xs text-slate-500">Log cleaning &amp; maintenance in Google Tasks and email assigned cleaners/techs via Gmail.</p>
              </div>
            </div>
            <div className="pt-2 flex justify-center">
              <GoogleSignInButton onClick={signIn} isLoading={isLoggingIn} label="Sign in with Google to Launch Workspace Ops" />
            </div>
          </div>
        ) : (
          <>
            {/* Sub-Navigation Pills */}
            <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
              {[
                { id: 'drive', label: 'Google Drive Folders', icon: FolderKanban },
                { id: 'tasks', label: 'Cleaning & Maintenance (Tasks + Gmail)', icon: CheckSquare },
                { id: 'sheets', label: 'Sheets Reports & Export', icon: FileSpreadsheet },
                { id: 'calendar', label: 'Unit Calendars & Google Meet', icon: CalendarDays },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveSubTab(tab.id as any)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* SUB-TAB 1: GOOGLE DRIVE FOLDERS */}
            {activeSubTab === 'drive' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                        <FolderKanban className="w-5 h-5 text-sky-600" />
                        <span>/Rental Units Directory</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Each rental unit receives its own dedicated subfolder under <span className="font-mono font-semibold">/Rental Units/&lt;unit name&gt;</span>.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={loadDriveData}
                        disabled={loadingDrive}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                        title="Refresh Drive folders"
                      >
                        <RefreshCw className={`w-4 h-4 ${loadingDrive ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        onClick={handleProvisionAllFolders}
                        disabled={loadingDrive}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-sm"
                      >
                        <FolderPlus className="w-4 h-4" />
                        <span>Provision All {properties.length} Unit Folders</span>
                      </button>
                    </div>
                  </div>

                  {rootFolder && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                      <div className="font-bold text-sky-900">
                        Root Folder Active: /Rental Units
                      </div>
                      <a
                        href={rootFolder.webViewLink || `https://drive.google.com/drive/folders/${rootFolder.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-sky-700 hover:underline"
                      >
                        <span>Open in Google Drive</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {properties.map((prop) => {
                      const matched = unitFolders.find((f) => f.name === prop.title);
                      const isSelected = matched && selectedFolderId === matched.id;
                      return (
                        <div
                          key={prop.id}
                          className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 transition-all ${
                            isSelected
                              ? 'bg-sky-50/70 border-sky-400'
                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-sky-600 shrink-0" />
                              <span className="truncate">/Rental Units/{prop.title}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {matched ? (
                                <span className="text-emerald-700 font-semibold">Provisioned in Google Drive</span>
                              ) : (
                                <span>Not created yet</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {matched ? (
                              <>
                                <button
                                  onClick={() => handleInspectFolder(matched.id)}
                                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700"
                                >
                                  View Files
                                </button>
                                <a
                                  href={matched.webViewLink || `https://drive.google.com/drive/folders/${matched.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                                >
                                  <span>Open</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </>
                            ) : (
                              <button
                                onClick={() => handleProvisionSingleFolder(prop)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                              >
                                <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
                                <span>Create Folder</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Folder Inspector */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <h3 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
                    <FileText className="w-4 h-4 text-sky-600" />
                    <span>Unit Folder Contents</span>
                  </h3>
                  {!selectedFolderId ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      Select &ldquo;View Files&rdquo; on any provisioned unit folder to browse owner contracts, inspection docs, and spreadsheets stored inside it.
                    </p>
                  ) : selectedFolderFiles.length === 0 ? (
                    <div className="text-center py-8 space-y-2">
                      <p className="text-xs text-slate-500">
                        This unit folder is currently empty. Owner Google Docs contracts generated from the Owners Portal will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedFolderFiles.map((file) => (
                        <a
                          key={file.id}
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 text-xs transition-colors"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-bold text-slate-900 truncate">{file.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {file.modifiedTime ? `Updated ${new Date(file.modifiedTime).toLocaleDateString()}` : file.mimeType}
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 2: GOOGLE TASKS + GMAIL DISPATCH */}
            {activeSubTab === 'tasks' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Create Request Form */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
                  <div className="pb-3 border-b border-slate-100">
                    <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                      <Send className="w-5 h-5 text-sky-600" />
                      <span>New Cleaning or Maintenance Request</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Logs directly into Google Tasks and dispatches an email via Gmail to the assigned cleaner or technician.
                    </p>
                  </div>

                  <form onSubmit={handleCreateTaskAndEmail} className="space-y-3.5 text-xs">
                    {/* Category toggle */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReqCategory('Cleaning');
                          setReqAssigneeName(DEFAULT_STAFF[0].name);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold border transition-all ${
                          reqCategory === 'Cleaning'
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <Brush className="w-3.5 h-3.5" />
                        <span>Cleaning Request</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReqCategory('Maintenance');
                          setReqAssigneeName(DEFAULT_STAFF[1].name);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold border transition-all ${
                          reqCategory === 'Maintenance'
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Maintenance Request</span>
                      </button>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Rental Unit
                      </label>
                      <select
                        value={reqPropertyId}
                        onChange={(e) => setReqPropertyId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
                      >
                        {properties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Request Summary *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={
                          reqCategory === 'Cleaning'
                            ? 'e.g., Full turnover clean + fresh king linens before 4 PM check-in'
                            : 'e.g., Replace Schlage deadbolt batteries & inspect balcony slider'
                        }
                        value={reqTitle}
                        onChange={(e) => setReqTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Scheduled Date
                        </label>
                        <input
                          type="date"
                          required
                          value={reqDueDate}
                          onChange={(e) => setReqDueDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Priority
                        </label>
                        <select
                          value={reqPriority}
                          onChange={(e) => setReqPriority(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
                        >
                          <option value="Standard">Standard</option>
                          <option value="Urgent">Urgent (Same-Day)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Assigned {reqCategory === 'Cleaning' ? 'Cleaner' : 'Technician'} *
                        </label>
                        <input
                          type="text"
                          required
                          value={reqAssigneeName}
                          onChange={(e) => setReqAssigneeName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Dispatch Email (Gmail) *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="crew@example.com"
                          value={reqAssigneeEmail}
                          onChange={(e) => setReqAssigneeEmail(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Instructions &amp; Access Notes
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Include smart lock vendor code, gate instructions, or linen count..."
                        value={reqDetails}
                        onChange={(e) => setReqDetails(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingTask}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold shadow-md disabled:opacity-50"
                    >
                      {submittingTask ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Create Google Task &amp; Email Assigned Crew</span>
                    </button>
                  </form>
                </div>

                {/* Live Google Tasks & Gmail Receipts */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
                          <CheckSquare className="w-4 h-4 text-sky-600" />
                          <span>Active Google Tasks (Cleaning &amp; Maintenance)</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Synced live with &ldquo;OC Rental Pro - Cleaning&rdquo; and &ldquo;OC Rental Pro - Maintenance&rdquo; task lists.
                        </p>
                      </div>
                      <button
                        onClick={loadTasksAndEmails}
                        disabled={loadingTasks}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                        title="Refresh tasks"
                      >
                        <RefreshCw className={`w-4 h-4 ${loadingTasks ? 'animate-spin' : ''}`} />
                      </button>
                    </div>

                    {tasks.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No cleaning or maintenance tasks found yet. Submit a request on the left to create one in Google Tasks and notify staff via Gmail.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {tasks.map((task) => {
                          const done = task.status === 'completed';
                          return (
                            <div
                              key={task.id}
                              className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${
                                done
                                  ? 'bg-emerald-50/50 border-emerald-200/80'
                                  : 'bg-slate-50/80 border-slate-200'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <button
                                  onClick={() => handleToggleTask(task)}
                                  className="mt-0.5 text-sky-600 hover:text-sky-700 shrink-0"
                                  title={done ? 'Reopen task' : 'Complete task'}
                                >
                                  {done ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  ) : (
                                    <Circle className="w-4 h-4 text-slate-400" />
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        task.category === 'Cleaning'
                                          ? 'bg-sky-100 text-sky-800'
                                          : 'bg-amber-100 text-amber-800'
                                      }`}
                                    >
                                      {task.category}
                                    </span>
                                    {task.due && (
                                      <span className="text-[10px] text-slate-500 flex items-center gap-0.5">
                                        <Clock className="w-3 h-3" />
                                        {task.due.slice(0, 10)}
                                      </span>
                                    )}
                                  </div>
                                  <div
                                    className={`text-xs font-bold mt-1 ${
                                      done ? 'line-through text-slate-400' : 'text-slate-900'
                                    }`}
                                  >
                                    {task.title}
                                  </div>
                                  {task.notes && (
                                    <p className="text-[11px] text-slate-500 mt-1 whitespace-pre-line line-clamp-3">
                                      {task.notes}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => handleDeleteTask(task)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                                title="Delete Google Task"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Gmail Dispatch History */}
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                      <Mail className="w-4 h-4 text-rose-600" />
                      <span>Recent Gmail Dispatch Receipts</span>
                    </h3>
                    {recentEmails.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Dispatched work order emails sent via Gmail will appear here.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {recentEmails.map((em) => (
                          <div key={em.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                            <div className="flex justify-between gap-2">
                              <span className="font-bold text-slate-900 truncate">{em.subject}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">{em.date.slice(0, 16)}</span>
                            </div>
                            <div className="text-[11px] text-sky-700 font-medium mt-0.5">To: {em.to}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 3: GOOGLE SHEETS EXPORTS */}
            {activeSubTab === 'sheets' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Multi-Tab Google Sheets Exporter</span>
                    </div>
                    <h2 className="text-xl font-black text-slate-900 font-display">
                      Export Check-Ins, Check-Outs, Guests &amp; Metrics
                    </h2>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Generates a formatted live Google Spreadsheet stored inside your <span className="font-mono">/Rental Units</span> Drive folder with three organized tabs ready for accounting, front-desk turnovers, and owner reporting.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="font-bold text-slate-900">Tab 1: Check-Ins &amp; Outs</div>
                      <div className="text-slate-500 mt-1">{bookings.length} reservations, channels, door codes &amp; cleaning states</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="font-bold text-slate-900">Tab 2: Guest Information</div>
                      <div className="text-slate-500 mt-1">Deduplicated guest directory, phones, emails &amp; lifetime spend</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="font-bold text-slate-900">Tab 3: Metrics &amp; KPIs</div>
                      <div className="text-slate-500 mt-1">Gross revenue, ADR, channel shares &amp; per-unit performance</div>
                    </div>
                  </div>

                  <button
                    onClick={handleExportToSheets}
                    disabled={exportingSheet}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md disabled:opacity-50"
                  >
                    {exportingSheet ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4" />
                    )}
                    <span>{exportingSheet ? 'Creating Google Sheet...' : 'Export Live Report to Google Sheets'}</span>
                  </button>

                  {lastSheetExport && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-emerald-950">{lastSheetExport.title}</div>
                        <div className="text-emerald-700 mt-0.5">
                          Tabs: {lastSheetExport.tabsCreated.join(' • ')} ({lastSheetExport.rowsExported} rows written)
                        </div>
                      </div>
                      <a
                        href={lastSheetExport.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                      >
                        <span>Open Google Sheet</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900 font-display">
                      Previous Google Sheet Exports
                    </h3>
                    <button
                      onClick={loadSheetsData}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {exportedSheets.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      No OC Rental Pro spreadsheets found in your Drive yet. Click Export to create your first live report.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {exportedSheets.map((s) => (
                        <a
                          key={s.id}
                          href={s.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-xs transition-colors"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-bold text-slate-900 truncate">{s.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {s.modifiedTime ? new Date(s.modifiedTime).toLocaleString() : 'Google Sheet'}
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 4: UNIT GOOGLE CALENDARS & GOOGLE MEET */}
            {activeSubTab === 'calendar' && (
              <div className="space-y-6">
                {/* Per-Unit Calendars */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                          <CalendarDays className="w-5 h-5 text-indigo-600" />
                          <span>Per-Unit Google Calendars (Owner Accessible)</span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Each rental unit gets its own Google Calendar populated with bookings and shareable with the unit&rsquo;s owner.
                        </p>
                      </div>
                      <button
                        onClick={handleSyncAllUnitCalendars}
                        disabled={loadingCalendars}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingCalendars ? 'animate-spin' : ''}`} />
                        <span>Sync All Unit Calendars</span>
                      </button>
                    </div>

                    {unitCalendars.length === 0 ? (
                      <div className="text-center py-8 space-y-2 text-xs text-slate-500">
                        <p>No OC Rental Pro unit calendars found in your Google Calendar yet.</p>
                        <p>Click &ldquo;Sync All Unit Calendars&rdquo; to automatically create a dedicated calendar per rental unit and push current bookings.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {unitCalendars.map((cal) => (
                          <div
                            key={cal.id}
                            className={`p-4 rounded-2xl border space-y-3 ${
                              selectedCalendarId === cal.id
                                ? 'bg-indigo-50/60 border-indigo-400'
                                : 'bg-slate-50/70 border-slate-200'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-slate-900">{cal.summary}</div>
                                <div className="text-[11px] text-slate-500">Timezone: {cal.timeZone}</div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleSelectUnitCalendar(cal.id)}
                                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700"
                                >
                                  View Bookings
                                </button>
                                <a
                                  href={cal.htmlLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                                >
                                  <span>Open Calendar</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            </div>

                            {/* Share with Owner ACL input */}
                            <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                              <input
                                type="email"
                                placeholder="Owner email to grant calendar access..."
                                value={shareEmailMap[cal.id] || ''}
                                onChange={(e) =>
                                  setShareEmailMap((prev) => ({ ...prev, [cal.id]: e.target.value }))
                                }
                                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                              />
                              <button
                                onClick={() => handleShareUnitCalendar(cal)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                              >
                                <Share2 className="w-3 h-3 text-amber-400" />
                                <span>Share w/ Owner</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Selected Unit Calendar Events */}
                  <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                    <h3 className="text-base font-bold text-slate-900 font-display">
                      Live Bookings on Selected Unit Calendar
                    </h3>
                    {calendarEvents.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        Select a unit calendar on the left or sync bookings to preview scheduled events.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                        {calendarEvents.map((ev) => (
                          <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                            <div className="font-bold text-slate-900">{ev.summary}</div>
                            <div className="text-[11px] text-indigo-700 font-semibold">
                              {ev.start.slice(0, 10)} → {ev.end.slice(0, 10)}
                            </div>
                            {ev.htmlLink && (
                              <a
                                href={ev.htmlLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:underline"
                              >
                                <span>View in Google Calendar</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Google Meet Scheduler & Recordings */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                    <div className="pb-3 border-b border-slate-100">
                      <h3 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
                        <Video className="w-5 h-5 text-emerald-600" />
                        <span>Schedule Google Meet Walkthrough or Owner Call</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Instantly provisions a Google Meet link on Google Calendar for virtual property inspections, smart tech demos, or owner consultations.
                      </p>
                    </div>

                    <form onSubmit={handleScheduleMeet} className="space-y-3 text-xs">
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Meeting Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={meetSummary}
                          onChange={(e) => setMeetSummary(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Date</label>
                          <input
                            type="date"
                            required
                            value={meetDate}
                            onChange={(e) => setMeetDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Start (ET)</label>
                          <input
                            type="time"
                            required
                            value={meetTime}
                            onChange={(e) => setMeetTime(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Duration</label>
                          <select
                            value={meetDuration}
                            onChange={(e) => setMeetDuration(parseInt(e.target.value, 10))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
                          >
                            <option value={15}>15 mins</option>
                            <option value={30}>30 mins</option>
                            <option value={45}>45 mins</option>
                            <option value={60}>60 mins</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Attendee Email (Owner / Tech / Guest)
                        </label>
                        <input
                          type="email"
                          placeholder="owner@example.com (optional)"
                          value={meetAttendee}
                          onChange={(e) => setMeetAttendee(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={schedulingMeet}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md disabled:opacity-50"
                      >
                        {schedulingMeet ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                        <span>Create Google Meet Link &amp; Calendar Invite</span>
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
                    <h3 className="text-base font-bold text-slate-900 font-display">
                      Upcoming Google Meet Sessions &amp; Drive Notes
                    </h3>
                    {upcomingMeets.length === 0 && meetDriveFiles.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No upcoming Google Meet video sessions found. Schedule one on the left to generate a live Meet room.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-72 overflow-y-auto">
                        {upcomingMeets.map((m) => (
                          <div key={m.id} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">{m.summary}</div>
                              <div className="text-[11px] text-slate-500">{m.start.replace('T', ' ').slice(0, 16)}</div>
                            </div>
                            {m.hangoutLink && (
                              <a
                                href={m.hangoutLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shrink-0"
                              >
                                <Video className="w-3.5 h-3.5" />
                                <span>Join Meet</span>
                              </a>
                            )}
                          </div>
                        ))}
                        {meetDriveFiles.map((f) => (
                          <a
                            key={f.id}
                            href={f.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs hover:bg-slate-100"
                          >
                            <span className="font-semibold text-slate-800 truncate">{f.name}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
