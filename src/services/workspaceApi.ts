import { Booking, Property } from '../types';

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  parents?: string[];
}

export interface UnitDriveFolderResult {
  unitName: string;
  rootFolderId: string;
  rootFolderUrl: string;
  unitFolderId: string;
  unitFolderUrl: string;
  created: boolean;
}

export interface UnitCalendarInfo {
  id: string;
  summary: string;
  description?: string;
  timeZone?: string;
  embedUrl: string;
  htmlLink: string;
}

export interface CalendarBookingEvent {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  htmlLink?: string;
  hangoutLink?: string;
  bookingId?: string;
}

export interface WorkspaceTaskItem {
  id: string;
  taskListId: string;
  taskListTitle: string;
  category: 'Cleaning' | 'Maintenance';
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
  updated?: string;
}

export interface DispatchEmailRecord {
  id: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
}

export interface ContractDocDetail {
  documentId: string;
  title: string;
  webViewLink: string;
  paragraphs: string[];
  revisionId?: string;
}

export interface SheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  tabsCreated: string[];
  rowsExported: number;
}

class WorkspaceApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
  }
}

async function googleFetch<T>(url: string, accessToken: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) {
    return {} as T;
  }

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const errMsg =
      data?.error?.message ||
      (res.status === 401
        ? 'Your Google session expired. Please sign in with Google again.'
        : `Google API request failed (${res.status}).`);
    throw new WorkspaceApiError(errMsg, res.status);
  }

  return data as T;
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ============================================================================
// GOOGLE DRIVE: /Rental Units/<unit name> folder structure & file listing
// ============================================================================

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<{ id: string; name: string; webViewLink: string; created: boolean }> {
  const parentQuery = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = `mimeType='application/vnd.google-apps.folder' and name='${escapeDriveQuery(folderName)}' and trashed=false${parentQuery}`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink)`;

  const existing = await googleFetch<{ files?: DriveItem[] }>(searchUrl, accessToken);
  if (existing.files && existing.files.length > 0) {
    const folder = existing.files[0];
    return {
      id: folder.id,
      name: folder.name,
      webViewLink: folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`,
      created: false,
    };
  }

  const created = await googleFetch<DriveItem>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    }
  );

  return {
    id: created.id,
    name: created.name,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
    created: true,
  };
}

export async function ensureUnitDriveFolder(
  accessToken: string,
  unitName: string
): Promise<UnitDriveFolderResult> {
  const rootFolder = await findOrCreateDriveFolder(accessToken, 'Rental Units');
  const unitFolder = await findOrCreateDriveFolder(accessToken, unitName, rootFolder.id);

  return {
    unitName,
    rootFolderId: rootFolder.id,
    rootFolderUrl: rootFolder.webViewLink,
    unitFolderId: unitFolder.id,
    unitFolderUrl: unitFolder.webViewLink,
    created: unitFolder.created,
  };
}

export async function findExistingRentalUnitFolders(
  accessToken: string
): Promise<{ rootFolder: DriveItem | null; unitFolders: DriveItem[] }> {
  const qRoot = `mimeType='application/vnd.google-apps.folder' and name='Rental Units' and trashed=false`;
  const rootRes = await googleFetch<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qRoot)}&fields=files(id,name,webViewLink,modifiedTime)`,
    accessToken
  );

  const rootFolder = rootRes.files?.[0] || null;
  if (!rootFolder) {
    return { rootFolder: null, unitFolders: [] };
  }

  const qChildren = `'${rootFolder.id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const childrenRes = await googleFetch<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qChildren)}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=name`,
    accessToken
  );

  return {
    rootFolder,
    unitFolders: childrenRes.files || [],
  };
}

export async function listFilesInDriveFolder(
  accessToken: string,
  folderId: string
): Promise<DriveItem[]> {
  const q = `'${folderId}' in parents and trashed=false`;
  const res = await googleFetch<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc`,
    accessToken
  );
  return res.files || [];
}

export async function moveFileToDriveFolder(
  accessToken: string,
  fileId: string,
  targetFolderId: string
): Promise<void> {
  const meta = await googleFetch<{ parents?: string[] }>(
    `https://www.googleapis.com/drive/v3/files/${fileId}?fields=parents`,
    accessToken
  );
  const previousParents = (meta.parents || []).join(',');
  const removeParam = previousParents ? `&removeParents=${encodeURIComponent(previousParents)}` : '';
  await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?addParents=${encodeURIComponent(targetFolderId)}${removeParam}&fields=id,parents`,
    accessToken,
    { method: 'PATCH' }
  );
}

export async function shareDriveFileWithEmail(
  accessToken: string,
  fileId: string,
  emailAddress: string,
  role: 'reader' | 'commenter' | 'writer' = 'commenter'
): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        role,
        type: 'user',
        emailAddress,
      }),
    }
  );
}

export async function listMeetArtifactsInDrive(accessToken: string): Promise<DriveItem[]> {
  const q = `trashed=false and (name contains 'OC Rental Pro' and (mimeType='video/mp4' or name contains 'Meet' or name contains 'Notes'))`;
  const res = await googleFetch<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=12&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc`,
    accessToken
  );
  return res.files || [];
}

// ============================================================================
// GOOGLE SHEETS: Export check-ins, check-outs, guest info & metrics
// ============================================================================

export async function exportOperationsToGoogleSheet(
  accessToken: string,
  bookings: Booking[],
  properties: Property[]
): Promise<SheetExportResult> {
  const dateTag = new Date().toISOString().slice(0, 10);
  const title = `OC Rental Pro - Operations & Metrics (${dateTag})`;

  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets: Array<{ properties: { title: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'Check-Ins & Check-Outs' } },
        { properties: { title: 'Guest Information' } },
        { properties: { title: 'Metrics & KPIs' } },
      ],
    }),
  });

  // Read actual created sheet names from API metadata (never hardcode "Sheet1")
  const [checkInsTab, guestsTab, metricsTab] = created.sheets.map((s) => s.properties.title);

  const checkInRows: (string | number)[][] = [
    [
      'Booking ID',
      'Rental Unit',
      'Guest Name',
      'Check-In Date',
      'Check-Out Date',
      'Nights',
      'Guests',
      'Booking Channel',
      'Smart Door Code',
      'Cleaning Status',
      'Booking Status',
      'Total Payout ($)',
    ],
    ...bookings.map((b) => {
      const nights = Math.max(
        1,
        Math.round(
          (new Date(b.checkOut).getTime() - new Date(b.checkIn).getTime()) / (1000 * 60 * 60 * 24)
        )
      );
      return [
        b.id,
        b.propertyName,
        b.guestName,
        b.checkIn,
        b.checkOut,
        nights,
        b.guestsCount,
        b.channel,
        b.smartDoorCode || 'Pending',
        b.turnoverCleaningStatus,
        b.status,
        b.totalPrice,
      ];
    }),
  ];

  // Build Guest Information directory
  const guestMap = new Map<
    string,
    { name: string; email: string; phone: string; stays: number; totalSpend: number; lastUnit: string; notes: string }
  >();
  for (const b of bookings) {
    if (b.guestName.startsWith('[BLOCKED]')) continue;
    const key = b.guestEmail.toLowerCase();
    const existing = guestMap.get(key);
    if (existing) {
      existing.stays += 1;
      existing.totalSpend += b.totalPrice;
      existing.lastUnit = b.propertyName;
    } else {
      guestMap.set(key, {
        name: b.guestName,
        email: b.guestEmail,
        phone: b.guestPhone,
        stays: 1,
        totalSpend: b.totalPrice,
        lastUnit: b.propertyName,
        notes: b.notes || '',
      });
    }
  }

  const guestRows: (string | number)[][] = [
    ['Guest Name', 'Email Address', 'Phone Number', 'Total Stays', 'Lifetime Spend ($)', 'Recent Unit', 'Guest Notes'],
    ...Array.from(guestMap.values()).map((g) => [
      g.name,
      g.email,
      g.phone,
      g.stays,
      g.totalSpend,
      g.lastUnit,
      g.notes,
    ]),
  ];

  // Build Portfolio Metrics & KPIs
  const paidBookings = bookings.filter((b) => !b.guestName.startsWith('[BLOCKED]'));
  const totalRevenue = paidBookings.reduce((sum, b) => sum + b.totalPrice, 0);
  const totalNights = paidBookings.reduce((sum, b) => {
    const n = Math.max(
      1,
      Math.round((new Date(b.checkOut).getTime() - new Date(b.checkIn).getTime()) / (1000 * 60 * 60 * 24))
    );
    return sum + n;
  }, 0);
  const avgDailyRate = totalNights > 0 ? Math.round(totalRevenue / totalNights) : 0;

  const channelCounts = new Map<string, { count: number; rev: number }>();
  for (const b of paidBookings) {
    const cur = channelCounts.get(b.channel) || { count: 0, rev: 0 };
    cur.count += 1;
    cur.rev += b.totalPrice;
    channelCounts.set(b.channel, cur);
  }

  const metricsRows: (string | number)[][] = [
    ['OC Rental Pro — Portfolio Performance Metrics', `Exported ${new Date().toLocaleString()}`],
    [''],
    ['Metric', 'Value'],
    ['Active Rental Units', properties.length],
    ['Total Confirmed Bookings', paidBookings.length],
    ['Total Booked Nights', totalNights],
    ['Gross Booking Revenue ($)', totalRevenue],
    ['Portfolio Average Daily Rate ($)', avgDailyRate],
    ['Estimated Management Fee (18%) ($)', Math.round(totalRevenue * 0.18)],
    [''],
    ['Channel Breakdown', 'Bookings', 'Revenue ($)'],
    ...Array.from(channelCounts.entries()).map(([chan, stats]) => [chan, stats.count, stats.rev]),
    [''],
    ['Per-Unit Summary', 'Neighborhood', 'Nightly Rate ($)', 'Bookings', 'Unit Revenue ($)'],
    ...properties.map((p) => {
      const unitBookings = paidBookings.filter((b) => b.propertyId === p.id);
      const unitRev = unitBookings.reduce((s, b) => s + b.totalPrice, 0);
      return [p.title, p.neighborhood, p.pricePerNight, unitBookings.length, unitRev];
    }),
  ];

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'${checkInsTab}'!A1`, values: checkInRows },
          { range: `'${guestsTab}'!A1`, values: guestRows },
          { range: `'${metricsTab}'!A1`, values: metricsRows },
        ],
      }),
    }
  );

  // Place spreadsheet inside /Rental Units folder if possible
  try {
    const rootFolder = await findOrCreateDriveFolder(accessToken, 'Rental Units');
    await moveFileToDriveFolder(accessToken, created.spreadsheetId, rootFolder.id);
  } catch (err) {
    console.warn('Could not move spreadsheet to /Rental Units folder:', err);
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title,
    tabsCreated: [checkInsTab, guestsTab, metricsTab],
    rowsExported: checkInRows.length + guestRows.length + metricsRows.length,
  };
}

export async function listExportedSpreadsheets(accessToken: string): Promise<DriveItem[]> {
  const q = `mimeType='application/vnd.google-apps.spreadsheet' and name contains 'OC Rental Pro' and trashed=false`;
  const res = await googleFetch<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=10&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc`,
    accessToken
  );
  return res.files || [];
}

// ============================================================================
// GOOGLE CALENDAR & MEET: Per-unit calendars, owner sharing, booking sync, Meet
// ============================================================================

export function getUnitCalendarSummary(unitName: string): string {
  return `OC Rental Pro - ${unitName}`;
}

export async function listUnitCalendars(accessToken: string): Promise<UnitCalendarInfo[]> {
  const res = await googleFetch<{
    items?: Array<{ id: string; summary: string; description?: string; timeZone?: string }>;
  }>('https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250', accessToken);

  return (res.items || [])
    .filter((c) => c.summary?.startsWith('OC Rental Pro - '))
    .map((c) => ({
      id: c.id,
      summary: c.summary,
      description: c.description,
      timeZone: c.timeZone || 'America/New_York',
      embedUrl: `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(c.id)}&ctz=America%2FNew_York`,
      htmlLink: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(c.id)}`,
    }));
}

export async function ensureUnitCalendar(
  accessToken: string,
  property: Property
): Promise<UnitCalendarInfo> {
  const targetSummary = getUnitCalendarSummary(property.title);
  const existing = await listUnitCalendars(accessToken);
  const found = existing.find((c) => c.summary === targetSummary);
  if (found) return found;

  const created = await googleFetch<{ id: string; summary: string; description?: string; timeZone?: string }>(
    'https://www.googleapis.com/calendar/v3/calendars',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: targetSummary,
        description: `Dedicated Ocean City vacation rental booking calendar for ${property.title} (${property.address}). Managed by OC Rental Pro.`,
        timeZone: 'America/New_York',
      }),
    }
  );

  return {
    id: created.id,
    summary: created.summary,
    description: created.description,
    timeZone: created.timeZone || 'America/New_York',
    embedUrl: `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(created.id)}&ctz=America%2FNew_York`,
    htmlLink: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(created.id)}`,
  };
}

export async function shareCalendarWithOwner(
  accessToken: string,
  calendarId: string,
  ownerEmail: string
): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/acl`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        role: 'reader',
        scope: {
          type: 'user',
          value: ownerEmail,
        },
      }),
    }
  );
}

export async function listUnitCalendarEvents(
  accessToken: string,
  calendarId: string
): Promise<CalendarBookingEvent[]> {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events?singleEvents=true&orderBy=startTime&maxResults=50`;
  const res = await googleFetch<{ items?: any[] }>(url, accessToken);

  return (res.items || []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || '(Untitled Event)',
    description: ev.description,
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    htmlLink: ev.htmlLink,
    hangoutLink: ev.hangoutLink || ev.conferenceData?.entryPoints?.[0]?.uri,
    bookingId: ev.extendedProperties?.private?.bookingId,
  }));
}

export async function syncBookingToUnitCalendar(
  accessToken: string,
  property: Property,
  booking: Booking
): Promise<{ calendar: UnitCalendarInfo; event: CalendarBookingEvent; skippedDuplicate: boolean }> {
  const calendar = await ensureUnitCalendar(accessToken, property);
  const existingEvents = await listUnitCalendarEvents(accessToken, calendar.id);
  const duplicate = existingEvents.find((ev) => ev.bookingId === booking.id);
  if (duplicate) {
    return { calendar, event: duplicate, skippedDuplicate: true };
  }

  const isBlock = booking.guestName.startsWith('[BLOCKED]');
  const summary = isBlock
    ? `${booking.guestName} — ${property.title}`
    : `Booking ${booking.id}: ${booking.guestName} (${booking.channel})`;

  const descriptionLines = [
    `Reservation ID: ${booking.id}`,
    `Rental Unit: ${property.title}`,
    `Guest: ${booking.guestName}`,
    `Phone: ${booking.guestPhone}`,
    `Email: ${booking.guestEmail}`,
    `Guests: ${booking.guestsCount}`,
    `Channel: ${booking.channel}`,
    `Smart Lock PIN: ${booking.smartDoorCode || 'Pending'}`,
    `Turnover Cleaning: ${booking.turnoverCleaningStatus}`,
    `Total Payout: $${booking.totalPrice}`,
    booking.notes ? `Notes: ${booking.notes}` : '',
  ].filter(Boolean);

  const created = await googleFetch<any>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        summary,
        location: property.address,
        description: descriptionLines.join('\n'),
        start: {
          dateTime: `${booking.checkIn}T16:00:00`,
          timeZone: 'America/New_York',
        },
        end: {
          dateTime: `${booking.checkOut}T10:00:00`,
          timeZone: 'America/New_York',
        },
        extendedProperties: {
          private: {
            bookingId: booking.id,
            propertyId: property.id,
          },
        },
      }),
    }
  );

  return {
    calendar,
    event: {
      id: created.id,
      summary: created.summary,
      description: created.description,
      start: created.start?.dateTime || created.start?.date,
      end: created.end?.dateTime || created.end?.date,
      htmlLink: created.htmlLink,
      bookingId: booking.id,
    },
    skippedDuplicate: false,
  };
}

export async function scheduleGoogleMeetSession(
  accessToken: string,
  params: {
    summary: string;
    description: string;
    date: string; // YYYY-MM-DD
    startTime: string; // HH:MM
    durationMinutes: number;
    attendeeEmail?: string;
    calendarId?: string;
  }
): Promise<CalendarBookingEvent> {
  const startDt = new Date(`${params.date}T${params.startTime}:00`);
  const endDt = new Date(startDt.getTime() + params.durationMinutes * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatLocalIso = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

  const targetCalId = params.calendarId || 'primary';
  const created = await googleFetch<any>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      targetCalId
    )}/events?conferenceDataVersion=1`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: params.summary,
        description: params.description,
        start: {
          dateTime: formatLocalIso(startDt),
          timeZone: 'America/New_York',
        },
        end: {
          dateTime: formatLocalIso(endDt),
          timeZone: 'America/New_York',
        },
        ...(params.attendeeEmail ? { attendees: [{ email: params.attendeeEmail }] } : {}),
        conferenceData: {
          createRequest: {
            requestId: `oc-rental-meet-${Date.now()}`,
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        },
      }),
    }
  );

  return {
    id: created.id,
    summary: created.summary,
    description: created.description,
    start: created.start?.dateTime || created.start?.date,
    end: created.end?.dateTime || created.end?.date,
    htmlLink: created.htmlLink,
    hangoutLink: created.hangoutLink || created.conferenceData?.entryPoints?.[0]?.uri,
  };
}

export async function listUpcomingGoogleMeets(accessToken: string): Promise<CalendarBookingEvent[]> {
  const timeMin = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(
    timeMin
  )}&maxResults=25`;
  const res = await googleFetch<{ items?: any[] }>(url, accessToken);
  return (res.items || [])
    .filter((ev) => ev.hangoutLink || ev.conferenceData?.entryPoints?.length > 0)
    .map((ev) => ({
      id: ev.id,
      summary: ev.summary || 'Google Meet Session',
      description: ev.description,
      start: ev.start?.dateTime || ev.start?.date || '',
      end: ev.end?.dateTime || ev.end?.date || '',
      htmlLink: ev.htmlLink,
      hangoutLink: ev.hangoutLink || ev.conferenceData?.entryPoints?.[0]?.uri,
    }));
}

// ============================================================================
// GOOGLE TASKS & GMAIL: Cleaning & Maintenance requests + email dispatch
// ============================================================================

const CLEANING_LIST_TITLE = 'OC Rental Pro - Cleaning';
const MAINTENANCE_LIST_TITLE = 'OC Rental Pro - Maintenance';

export async function ensureTaskList(accessToken: string, title: string): Promise<{ id: string; title: string }> {
  const listsRes = await googleFetch<{ items?: Array<{ id: string; title: string }> }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken
  );
  const existing = listsRes.items?.find((l) => l.title === title);
  if (existing) return existing;

  return await googleFetch<{ id: string; title: string }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );
}

export async function listServiceTasks(accessToken: string): Promise<WorkspaceTaskItem[]> {
  const listsRes = await googleFetch<{ items?: Array<{ id: string; title: string }> }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken
  );
  const targetLists = (listsRes.items || []).filter(
    (l) => l.title === CLEANING_LIST_TITLE || l.title === MAINTENANCE_LIST_TITLE
  );

  const allTasks: WorkspaceTaskItem[] = [];
  for (const list of targetLists) {
    const category: 'Cleaning' | 'Maintenance' =
      list.title === CLEANING_LIST_TITLE ? 'Cleaning' : 'Maintenance';
    const tasksRes = await googleFetch<{ items?: any[] }>(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
        list.id
      )}/tasks?showCompleted=true&showHidden=true&maxResults=50`,
      accessToken
    );

    for (const t of tasksRes.items || []) {
      allTasks.push({
        id: t.id,
        taskListId: list.id,
        taskListTitle: list.title,
        category,
        title: t.title,
        notes: t.notes,
        due: t.due,
        status: t.status === 'completed' ? 'completed' : 'needsAction',
        updated: t.updated,
      });
    }
  }

  return allTasks.sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
}

export async function createServiceRequestTaskAndEmail(
  accessToken: string,
  params: {
    category: 'Cleaning' | 'Maintenance';
    propertyTitle: string;
    propertyAddress: string;
    title: string;
    details: string;
    priority: 'Standard' | 'Urgent';
    dueDate: string; // YYYY-MM-DD
    assigneeName: string;
    assigneeEmail: string;
  }
): Promise<{ task: WorkspaceTaskItem; emailMessageId: string }> {
  const listTitle = params.category === 'Cleaning' ? CLEANING_LIST_TITLE : MAINTENANCE_LIST_TITLE;
  const list = await ensureTaskList(accessToken, listTitle);

  const taskTitle = `[${params.priority}] ${params.propertyTitle}: ${params.title}`;
  const taskNotes = [
    `Category: ${params.category}`,
    `Property: ${params.propertyTitle}`,
    `Address: ${params.propertyAddress}`,
    `Assigned To: ${params.assigneeName} (${params.assigneeEmail})`,
    `Details: ${params.details}`,
  ].join('\n');

  const createdTask = await googleFetch<any>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(list.id)}/tasks`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        title: taskTitle,
        notes: taskNotes,
        due: `${params.dueDate}T00:00:00.000Z`,
      }),
    }
  );

  // Also dispatch email to the assigned cleaner or maintenance technician via Gmail API
  const subject = `[OC Rental Pro ${params.category} Request] ${params.propertyTitle} — ${params.title}`;
  const bodyText = [
    `Hello ${params.assigneeName},`,
    '',
    `A new ${params.category.toLowerCase()} work order has been assigned to you via OC Rental Pro:`,
    '',
    `• Rental Unit: ${params.propertyTitle}`,
    `• Property Address: ${params.propertyAddress}`,
    `• Priority: ${params.priority}`,
    `• Scheduled Date: ${params.dueDate}`,
    `• Request Summary: ${params.title}`,
    `• Instructions: ${params.details || 'Standard Ocean City turnover/inspection checklist applies.'}`,
    '',
    'This work order has also been logged in Google Tasks under "' + listTitle + '".',
    '',
    'Thank you,',
    'OC Rental Pro Operations — Ocean City, MD',
  ].join('\n');

  const emailRes = await sendGmailMessage(accessToken, {
    to: params.assigneeEmail,
    subject,
    bodyText,
  });

  return {
    task: {
      id: createdTask.id,
      taskListId: list.id,
      taskListTitle: list.title,
      category: params.category,
      title: createdTask.title,
      notes: createdTask.notes,
      due: createdTask.due,
      status: 'needsAction',
      updated: createdTask.updated,
    },
    emailMessageId: emailRes.id,
  };
}

export async function toggleGoogleTaskCompletion(
  accessToken: string,
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
        completed: completed ? new Date().toISOString() : null,
      }),
    }
  );
}

export async function deleteGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; bodyText: string }
): Promise<{ id: string }> {
  const mime = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.bodyText,
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(mime);
  return await googleFetch<{ id: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    }
  );
}

export async function listRecentDispatchEmails(accessToken: string): Promise<DispatchEmailRecord[]> {
  const q = 'subject:"OC Rental Pro"';
  const listRes = await googleFetch<{ messages?: Array<{ id: string }> }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(q)}&maxResults=8`,
    accessToken
  );

  const ids = (listRes.messages || []).slice(0, 6);
  const details = await Promise.all(
    ids.map(async (m) => {
      const msg = await googleFetch<any>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        accessToken
      );
      const headers: Array<{ name: string; value: string }> = msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
      return {
        id: msg.id,
        to: getHeader('To'),
        subject: getHeader('Subject'),
        date: getHeader('Date'),
        snippet: msg.snippet || '',
      };
    })
  );

  return details;
}

// ============================================================================
// GOOGLE DOCS: Owner-Property Management Contracts inside /Rental Units/<unit>
// ============================================================================

export async function createOwnerManagementContractDoc(
  accessToken: string,
  params: {
    property: Property;
    ownerName: string;
    ownerEmail?: string;
    commissionRate: number;
    termMonths: number;
  }
): Promise<ContractDocDetail> {
  const title = `Management Agreement - ${params.property.title} (${params.ownerName})`;

  const created = await googleFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );

  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const contractText = [
    'VACATION RENTAL PROPERTY MANAGEMENT AGREEMENT',
    'OC RENTAL PRO, LLC — OCEAN CITY, MARYLAND',
    '====================================================================',
    '',
    `Effective Date: ${today}`,
    `Property Owner ("Owner"): ${params.ownerName}${params.ownerEmail ? ` (${params.ownerEmail})` : ''}`,
    `Management Company ("Manager"): OC Rental Pro, LLC, 4800 Coastal Highway, Suite 200, Ocean City, MD 21842`,
    '',
    '1. MANAGED RENTAL UNIT',
    `Property Title: ${params.property.title}`,
    `Street Address: ${params.property.address}`,
    `Specifications: ${params.property.bedrooms} Bedrooms, ${params.property.bathrooms} Bathrooms, Sleeps ${params.property.sleeps}, ${params.property.sqft.toLocaleString()} Sq Ft.`,
    '',
    '2. MANAGEMENT COMMISSION & OWNER PAYOUTS',
    `Owner authorizes Manager to market, price, and book the Unit across Direct Bookings, Airbnb, VRBO, Booking.com, and Expedia. Manager shall retain a transparent management commission of ${params.commissionRate}% of gross rental receipts (excluding cleaning fees and Maryland/Ocean City accommodations taxes). Net owner disbursements are issued via ACH on the 1st business day of each calendar month along with itemized Google Sheets/PDF statements.`,
    '',
    '3. TERM & OWNER PERSONAL STAYS',
    `This Agreement runs for an initial term of ${params.termMonths} months and renews automatically unless terminated with 60 days written notice. Owner retains unlimited personal stay privileges at 0% commission, synced immediately to the Unit's dedicated Google Calendar to prevent third-party conflicts.`,
    '',
    '4. SMART HOME AUTOMATION & OCEAN CITY COMPLIANCE',
    `Unit is equipped with coastal-grade smart keyless locks and privacy-safe decibel monitoring to ensure full compliance with the Town of Ocean City Rental Housing Ordinance (10:00 PM – 8:00 AM quiet hours) and Worcester County Accommodations Tax reporting.`,
    '',
    '5. TURNOVER CLEANING & MAINTENANCE DISPATCH',
    `Manager coordinates all turnover cleaning and preventative maintenance using automated Google Tasks work orders and direct Gmail dispatch to local Ocean City crews. Routine maintenance exceeding $350 requires prior Owner approval unless deemed an emergency water/HVAC hazard.`,
    '',
    '6. SIGNATURES & ELECTRONIC ACKNOWLEDGMENT',
    `Manager Representative: OC Rental Pro, LLC — Authorized Agent`,
    `Property Owner: ${params.ownerName}`,
    `Status: Ready for Owner Review & Electronic Acknowledgment in Owners Portal`,
    '',
  ].join('\n');

  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${created.documentId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: contractText,
            },
          },
        ],
      }),
    }
  );

  // Move contract into /Rental Units/<unit name> in Google Drive
  try {
    const unitFolder = await ensureUnitDriveFolder(accessToken, params.property.title);
    await moveFileToDriveFolder(accessToken, created.documentId, unitFolder.unitFolderId);
  } catch (err) {
    console.warn('Could not move contract doc into unit Drive folder:', err);
  }

  // Share with owner email if provided
  if (params.ownerEmail && params.ownerEmail.includes('@')) {
    try {
      await shareDriveFileWithEmail(accessToken, created.documentId, params.ownerEmail, 'commenter');
    } catch (err) {
      console.warn('Could not share contract doc with owner:', err);
    }
  }

  return await readGoogleDocContract(accessToken, created.documentId);
}

export async function listOwnerContractDocs(
  accessToken: string,
  unitName?: string
): Promise<DriveItem[]> {
  const unitClause = unitName
    ? ` and (name contains '${escapeDriveQuery(unitName)}' or name contains 'Management Agreement')`
    : ` and name contains 'Management Agreement'`;
  const q = `mimeType='application/vnd.google-apps.document' and trashed=false${unitClause}`;
  const res = await googleFetch<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=20&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc`,
    accessToken
  );
  return res.files || [];
}

export async function readGoogleDocContract(
  accessToken: string,
  documentId: string
): Promise<ContractDocDetail> {
  const doc = await googleFetch<any>(
    `https://docs.googleapis.com/v1/documents/${documentId}`,
    accessToken
  );

  const paragraphs: string[] = [];
  const content = doc.body?.content || [];
  for (const element of content) {
    if (element.paragraph?.elements) {
      const line = element.paragraph.elements
        .map((e: any) => e.textRun?.content || '')
        .join('')
        .replace(/\n$/, '');
      if (line.trim().length > 0) {
        paragraphs.push(line);
      }
    }
  }

  return {
    documentId: doc.documentId,
    title: doc.title || 'Owner Management Contract',
    webViewLink: `https://docs.google.com/document/d/${doc.documentId}/edit`,
    paragraphs,
    revisionId: doc.revisionId,
  };
}

export async function appendContractSignatureToDoc(
  accessToken: string,
  documentId: string,
  signerName: string,
  signerEmail: string
): Promise<ContractDocDetail> {
  const doc = await googleFetch<any>(
    `https://docs.googleapis.com/v1/documents/${documentId}`,
    accessToken
  );
  const content = doc.body?.content || [];
  const lastEl = content[content.length - 1];
  const endIndex = Math.max(1, (lastEl?.endIndex || 2) - 1);

  const signatureBlock = `\n--- ELECTRONIC SIGNATURE ACKNOWLEDGMENT ---\nSigned By: ${signerName} (${signerEmail})\nTimestamp: ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET\nVerified via OC Rental Pro Owners Portal\n`;

  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: endIndex },
              text: signatureBlock,
            },
          },
        ],
      }),
    }
  );

  return await readGoogleDocContract(accessToken, documentId);
}

export async function createContractFromTemplateDoc(
  accessToken: string,
  params: {
    title: string;
    bodyText: string;
    unitName: string;
    ownerEmail?: string;
  }
): Promise<ContractDocDetail> {
  const created = await googleFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: params.title }),
    }
  );

  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${created.documentId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: params.bodyText + '\n',
            },
          },
        ],
      }),
    }
  );

  try {
    const unitFolder = await ensureUnitDriveFolder(accessToken, params.unitName);
    await moveFileToDriveFolder(accessToken, created.documentId, unitFolder.unitFolderId);
  } catch (err) {
    console.warn('Could not move custom contract doc into unit Drive folder:', err);
  }

  if (params.ownerEmail && params.ownerEmail.includes('@')) {
    try {
      await shareDriveFileWithEmail(accessToken, created.documentId, params.ownerEmail, 'commenter');
    } catch (err) {
      console.warn('Could not share custom contract doc with owner:', err);
    }
  }

  return await readGoogleDocContract(accessToken, created.documentId);
}
