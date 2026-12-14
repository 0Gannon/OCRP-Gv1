import {
  Booking,
  BookingAutomationResult,
  ContactGroup,
  CrewDirectoryEntry,
  GroupMember,
  OpsMessage,
  OpsNotification,
  OpsSessionUser,
  OpsTask,
  OpsTemplate,
  Property,
  RoutingRule,
  TemplateCategory,
} from '../types';

async function opsFetch<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`/api/ops${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function getAuthStatus() {
  return opsFetch<{
    adminConfigured: boolean;
    envPasscodeActive: boolean;
    crewDirectory: CrewDirectoryEntry[];
  }>('/auth/status');
}

export function setupAdminPasscode(payload: { name: string; email: string; password: string }) {
  return opsFetch<{ token: string; user: OpsSessionUser }>('/auth/admin-setup', {
    method: 'POST',
    body: payload,
  });
}

export function loginAdminPasscode(password: string) {
  return opsFetch<{ token: string; user: OpsSessionUser }>('/auth/admin-login', {
    method: 'POST',
    body: { password },
  });
}

export function loginAdminWithGoogle(googleAccessToken: string) {
  return opsFetch<{ token: string; user: OpsSessionUser }>('/auth/google-admin', {
    method: 'POST',
    body: { googleAccessToken },
  });
}

export function registerCrewAccount(payload: {
  name: string;
  email: string;
  phone?: string;
  role: 'Cleaner' | 'Maintenance Tech';
  password: string;
}) {
  return opsFetch<{ token: string; user: OpsSessionUser }>('/auth/crew-register', {
    method: 'POST',
    body: payload,
  });
}

export function loginStaffAccount(payload: { email: string; password: string }) {
  return opsFetch<{ token: string; user: OpsSessionUser }>('/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export function fetchPublicContractTemplates() {
  return opsFetch<{ templates: OpsTemplate[] }>('/templates/public');
}

export interface OpsBootstrapData {
  role: OpsSessionUser['role'];
  templates: OpsTemplate[];
  groups: ContactGroup[];
  routingRules: RoutingRule[];
  tasks: OpsTask[];
  messages: OpsMessage[];
  notifications: OpsNotification[];
}

export function fetchOpsBootstrap(token: string) {
  return opsFetch<OpsBootstrapData>('/bootstrap', { token });
}

export function createTemplate(
  token: string,
  payload: {
    name: string;
    category: TemplateCategory;
    subject: string;
    body: string;
    checklist?: string[];
    isDefault?: boolean;
  }
) {
  return opsFetch<{ template: OpsTemplate }>('/templates', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateTemplate(
  token: string,
  id: string,
  payload: Partial<OpsTemplate>
) {
  return opsFetch<{ template: OpsTemplate }>(`/templates/${encodeURIComponent(id)}`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function deleteTemplate(token: string, id: string) {
  return opsFetch<{ deleted: boolean }>(`/templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function createGroup(
  token: string,
  payload: {
    name: string;
    description: string;
    color: string;
    routingCapability: ContactGroup['routingCapability'];
  }
) {
  return opsFetch<{ group: ContactGroup }>('/groups', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteGroup(token: string, id: string) {
  return opsFetch<{ deleted: boolean }>(`/groups/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function addGroupMember(
  token: string,
  groupId: string,
  payload: {
    name: string;
    email: string;
    phone: string;
    roleTag: string;
    specialties?: string[];
  }
) {
  return opsFetch<{ member: GroupMember; group: ContactGroup }>(
    `/groups/${encodeURIComponent(groupId)}/members`,
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

export function updateGroupMember(
  token: string,
  groupId: string,
  memberId: string,
  payload: Partial<Pick<GroupMember, 'active' | 'name' | 'phone' | 'roleTag'>>
) {
  return opsFetch<{ member: GroupMember; group: ContactGroup }>(
    `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'PATCH',
      token,
      body: payload,
    }
  );
}

export function deleteGroupMember(token: string, groupId: string, memberId: string) {
  return opsFetch<{ deleted: boolean; group: ContactGroup }>(
    `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function createRoutingRule(token: string, payload: Omit<RoutingRule, 'id'>) {
  return opsFetch<{ rule: RoutingRule }>('/routing-rules', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateRoutingRule(token: string, id: string, payload: Partial<RoutingRule>) {
  return opsFetch<{ rule: RoutingRule }>(`/routing-rules/${encodeURIComponent(id)}`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function deleteRoutingRule(token: string, id: string) {
  return opsFetch<{ deleted: boolean }>(`/routing-rules/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function triggerBookingAutomation(booking: Booking, property: Property) {
  return opsFetch<BookingAutomationResult>('/bookings/trigger', {
    method: 'POST',
    body: { booking, property },
  });
}

export function submitServiceRequest(payload: {
  requestType: 'Cleaning' | 'Maintenance';
  propertyId: string;
  propertyTitle: string;
  propertyAddress: string;
  title: string;
  description: string;
  scheduledDate: string;
  scheduledTime: string;
  priority: 'Standard' | 'Urgent';
}) {
  return opsFetch<{
    task: OpsTask;
    managerTask: OpsTask | null;
    matchedRule: RoutingRule | null;
    autoAssignedTo: { id: string; name: string; email: string } | null;
    renderedDispatch: { subject: string; body: string } | null;
  }>('/requests', {
    method: 'POST',
    body: payload,
  });
}

export function assignTaskToMember(token: string, taskId: string, memberId: string) {
  return opsFetch<{
    task: OpsTask;
    assignedMember: GroupMember;
    renderedDispatch: { subject: string; body: string };
  }>(`/tasks/${encodeURIComponent(taskId)}/assign`, {
    method: 'POST',
    token,
    body: { memberId },
  });
}

export function updateOpsTask(
  token: string,
  taskId: string,
  payload: Partial<Pick<OpsTask, 'status' | 'checklist' | 'completionNotes'>>
) {
  return opsFetch<{ task: OpsTask }>(`/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
}

export function sendOpsMessage(
  token: string,
  payload: { participantEmail?: string; taskId?: string; body: string }
) {
  return opsFetch<{ message: OpsMessage }>('/messages', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function markNotificationRead(token: string, notificationId: string) {
  return opsFetch<{ notification: OpsNotification }>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export function interpolateTemplatePreview(
  text: string,
  vars: Record<string, string | number>
): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : `{{${key}}}`;
  });
}
