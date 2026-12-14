import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText,
  Users,
  GitBranch,
  Bell,
  MessageSquare,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Clock,
  Sparkles,
  Wrench,
  Shield,
  Lock,
  Send,
  UserPlus,
  Check,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  Copy,
  LogOut,
  Sliders,
} from 'lucide-react';
import {
  ContactGroup,
  OpsMessage,
  OpsNotification,
  OpsTask,
  OpsTemplate,
  Property,
  RoutingRule,
  TemplateCategory,
} from '../types';
import { useOpsAuth } from '../context/OpsAuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  addGroupMember,
  assignTaskToMember,
  createGroup,
  createRoutingRule,
  createTemplate,
  deleteGroup,
  deleteGroupMember,
  deleteRoutingRule,
  deleteTemplate,
  fetchOpsBootstrap,
  interpolateTemplatePreview,
  markNotificationRead,
  sendOpsMessage,
  submitServiceRequest,
  updateGroupMember,
  updateRoutingRule,
  updateTemplate,
} from '../services/opsApi';
import {
  createContractFromTemplateDoc,
  createServiceRequestTaskAndEmail,
} from '../services/workspaceApi';

interface OperationsStudioProps {
  properties: Property[];
  onSwitchToCrewPortal: () => void;
}

type StudioSubTab = 'templates' | 'groups' | 'routing' | 'comms';

const CATEGORY_META: Record<
  TemplateCategory,
  { label: string; shortLabel: string; badgeClass: string; tokens: string[] }
> = {
  contract: {
    label: 'Rental Contracts',
    shortLabel: 'Contracts',
    badgeClass: 'bg-slate-900 text-amber-300',
    tokens: [
      'owner_name',
      'owner_email',
      'property_title',
      'property_address',
      'commission_rate',
      'term_months',
      'effective_date',
    ],
  },
  owner_booking_notification: {
    label: 'Owner Booking Notice',
    shortLabel: 'Owner Notice',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    tokens: [
      'owner_name',
      'property_title',
      'booking_id',
      'channel',
      'check_in',
      'check_out',
      'nights',
      'guests_count',
      'total_price',
      'estimated_owner_net',
    ],
  },
  guest_booking_confirmation: {
    label: 'Guest Booking Confirmation',
    shortLabel: 'Guest Confirm',
    badgeClass: 'bg-sky-100 text-sky-800',
    tokens: [
      'guest_name',
      'property_title',
      'property_address',
      'booking_id',
      'check_in',
      'check_out',
      'guests_count',
      'total_price',
      'door_code',
    ],
  },
  owner_comm: {
    label: 'Owner Communications',
    shortLabel: 'Owner Comms',
    badgeClass: 'bg-teal-100 text-teal-800',
    tokens: ['owner_name', 'property_title', 'property_address', 'effective_date'],
  },
  guest_comm: {
    label: 'Guest Communications',
    shortLabel: 'Guest Comms',
    badgeClass: 'bg-indigo-100 text-indigo-800',
    tokens: ['guest_name', 'property_title', 'check_in', 'check_out', 'door_code'],
  },
  cleaning_template: {
    label: 'Cleaning Templates',
    shortLabel: 'Cleaning',
    badgeClass: 'bg-cyan-100 text-cyan-800',
    tokens: [
      'assignee_name',
      'property_title',
      'property_address',
      'due_date',
      'booking_id',
      'details',
    ],
  },
  maintenance_template: {
    label: 'Maintenance Templates',
    shortLabel: 'Maintenance',
    badgeClass: 'bg-amber-100 text-amber-800',
    tokens: [
      'assignee_name',
      'property_title',
      'property_address',
      'priority',
      'due_date',
      'task_title',
      'details',
    ],
  },
};

export const OperationsStudio: React.FC<OperationsStudioProps> = ({
  properties,
  onSwitchToCrewPortal,
}) => {
  const {
    user: opsUser,
    token: opsToken,
    adminConfigured,
    envPasscodeActive,
    authLoading,
    setupAdmin,
    signInAdmin,
    signInAdminViaGoogle,
    signOutOps,
  } = useOpsAuth();

  const {
    user: googleUser,
    accessToken: googleToken,
    signIn: signInGoogle,
    ensureToken,
    requestConfirmation,
    notify,
    handleApiError,
  } = useWorkspace();

  const isAdminAuthenticated = opsUser?.role === 'Admin' && Boolean(opsToken);

  // Admin Auth Gate form state
  const [setupName, setSetupName] = useState('OC Rental Pro Manager');
  const [setupEmail, setSetupEmail] = useState('ocmdpm@gmail.com');
  const [passcode, setPasscode] = useState('');
  const [authFormError, setAuthFormError] = useState<string | null>(null);

  // Studio data
  const [subTab, setSubTab] = useState<StudioSubTab>('templates');
  const [loadingData, setLoadingData] = useState(false);
  const [templates, setTemplates] = useState<OpsTemplate[]>([]);
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([]);
  const [tasks, setTasks] = useState<OpsTask[]>([]);
  const [messages, setMessages] = useState<OpsMessage[]>([]);
  const [notifications, setNotifications] = useState<OpsNotification[]>([]);

  // Template Builder state
  const [categoryFilter, setCategoryFilter] = useState<TemplateCategory | 'all'>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<TemplateCategory>('contract');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [tplIsDefault, setTplIsDefault] = useState(false);
  const [tplChecklist, setTplChecklist] = useState<string[]>([]);
  const [newChecklistStep, setNewChecklistStep] = useState('');
  const [previewPropertyId, setPreviewPropertyId] = useState(properties[0]?.id || '');
  const [previewOwnerName, setPreviewOwnerName] = useState('Miller Family Trust');
  const [previewOwnerEmail, setPreviewOwnerEmail] = useState('ocmdpm@gmail.com');
  const [previewCommission, setPreviewCommission] = useState(18);
  const [previewTermMonths, setPreviewTermMonths] = useState(12);
  const [savingTpl, setSavingTpl] = useState(false);
  const [publishingDoc, setPublishingDoc] = useState(false);

  // Groups state
  const [selectedGroupId, setSelectedGroupId] = useState<string>('grp-cleaners');
  const [showNewGroupForm, setShowNewGroupForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupCap, setNewGroupCap] = useState<ContactGroup['routingCapability']>('None');
  const [newGroupColor, setNewGroupColor] = useState('sky');
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [newMemberRoleTag, setNewMemberRoleTag] = useState('');

  // Routing & Assignment state
  const [assignPicker, setAssignPicker] = useState<Record<string, string>>({});
  const [assigningTaskId, setAssigningTaskId] = useState<string | null>(null);
  const [lastDispatchedInfo, setLastDispatchedInfo] = useState<{
    task: OpsTask;
    assigneeName: string;
    assigneeEmail: string;
    subject: string;
    body: string;
  } | null>(null);

  // New Service Request form
  const [reqType, setReqType] = useState<'Cleaning' | 'Maintenance'>('Maintenance');
  const [reqPropId, setReqPropId] = useState(properties[0]?.id || '');
  const [reqPriority, setReqPriority] = useState<'Standard' | 'Urgent'>('Urgent');
  const [reqDate, setReqDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  // New Routing Rule form
  const [showNewRuleForm, setShowNewRuleForm] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState<'Cleaning' | 'Maintenance'>('Cleaning');
  const [ruleTrigger, setRuleTrigger] = useState<'BookingCheckout' | 'ManualRequest' | 'Any'>('ManualRequest');
  const [rulePriority, setRulePriority] = useState<'Any' | 'Standard' | 'Urgent'>('Any');
  const [ruleKeywords, setRuleKeywords] = useState('');
  const [ruleTargetGroup, setRuleTargetGroup] = useState('grp-cleaners');
  const [ruleMode, setRuleMode] = useState<'ManagerQueue' | 'AutoRoundRobin' | 'SpecificMember'>('ManagerQueue');
  const [ruleTemplateId, setRuleTemplateId] = useState('');

  // Comms / Chat state
  const [selectedCrewEmail, setSelectedCrewEmail] = useState<string>('');
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const loadBootstrap = useCallback(async () => {
    if (!opsToken || opsUser?.role !== 'Admin') return;
    setLoadingData(true);
    try {
      const data = await fetchOpsBootstrap(opsToken);
      setTemplates(data.templates);
      setGroups(data.groups);
      setRoutingRules(data.routingRules);
      setTasks(data.tasks);
      setMessages(data.messages);
      setNotifications(data.notifications);

      if (!selectedTemplateId && data.templates.length > 0) {
        const first = data.templates[0];
        setSelectedTemplateId(first.id);
        setTplName(first.name);
        setTplCategory(first.category);
        setTplSubject(first.subject);
        setTplBody(first.body);
        setTplIsDefault(first.isDefault);
        setTplChecklist(first.checklist || []);
      }

      if (!selectedCrewEmail) {
        const crewGroups = data.groups.filter(
          (g) => g.routingCapability === 'Cleaning' || g.routingCapability === 'Maintenance'
        );
        const firstCrew = crewGroups.flatMap((g) => g.members)[0];
        if (firstCrew) setSelectedCrewEmail(firstCrew.email);
      }
    } catch (err: any) {
      notify({
        type: 'error',
        title: 'Could not load Operations Studio',
        detail: err?.message || 'Please sign in again.',
      });
    } finally {
      setLoadingData(false);
    }
  }, [opsToken, opsUser?.role, notify, selectedTemplateId, selectedCrewEmail]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      loadBootstrap();
    }
  }, [isAdminAuthenticated, loadBootstrap]);

  const handleSelectTemplate = (tpl: OpsTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplSubject(tpl.subject);
    setTplBody(tpl.body);
    setTplIsDefault(tpl.isDefault);
    setTplChecklist(tpl.checklist || []);
  };

  const handleStartNewTemplate = (cat?: TemplateCategory) => {
    const nextCat = cat || (categoryFilter !== 'all' ? categoryFilter : 'contract');
    setSelectedTemplateId('NEW');
    setTplName('');
    setTplCategory(nextCat);
    setTplSubject('');
    setTplBody('');
    setTplIsDefault(false);
    setTplChecklist(
      nextCat === 'cleaning_template' || nextCat === 'maintenance_template'
        ? ['Inspect property & confirm keyless lock access']
        : []
    );
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opsToken) return;
    setSavingTpl(true);
    try {
      const checklistPayload =
        tplCategory === 'cleaning_template' || tplCategory === 'maintenance_template'
          ? tplChecklist.filter((c) => c.trim().length > 0)
          : undefined;

      if (selectedTemplateId && selectedTemplateId !== 'NEW') {
        const res = await updateTemplate(opsToken, selectedTemplateId, {
          name: tplName,
          category: tplCategory,
          subject: tplSubject,
          body: tplBody,
          checklist: checklistPayload,
          isDefault: tplIsDefault,
        });
        notify({ type: 'success', title: 'Template Saved', detail: res.template.name });
      } else {
        const res = await createTemplate(opsToken, {
          name: tplName,
          category: tplCategory,
          subject: tplSubject,
          body: tplBody,
          checklist: checklistPayload,
          isDefault: tplIsDefault,
        });
        setSelectedTemplateId(res.template.id);
        notify({ type: 'success', title: 'New Template Created', detail: res.template.name });
      }
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Template Save Failed', detail: err?.message });
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!opsToken) return;
    try {
      await deleteTemplate(opsToken, id);
      notify({ type: 'info', title: 'Template Removed' });
      setSelectedTemplateId(null);
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not delete template', detail: err?.message });
    }
  };

  const previewProperty =
    properties.find((p) => p.id === previewPropertyId) || properties[0];

  const previewVariables = useMemo(() => {
    const today = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return {
      owner_name: previewOwnerName,
      owner_email: previewOwnerEmail,
      property_title: previewProperty?.title || 'The Grand Atlantic Penthouse',
      property_address: previewProperty?.address || '4801 Coastal Highway, Ocean City, MD 21842',
      commission_rate: previewCommission,
      term_months: previewTermMonths,
      effective_date: today,
      guest_name: 'Sarah Jenkins',
      booking_id: 'BK-9042',
      channel: 'Direct (OC Rental Pro)',
      check_in: '2026-11-06',
      check_out: '2026-11-10',
      nights: 4,
      guests_count: 6,
      total_price: '2,650',
      estimated_owner_net: '2,173',
      door_code: '4829#',
      assignee_name: 'Maria Santos (Coastal Sparkle)',
      due_date: '2026-11-10',
      priority: 'Standard',
      task_title: 'Checkout Turnover Clean',
      details: 'Same-day turnaround before 4:00 PM check-in.',
    };
  }, [
    previewOwnerName,
    previewOwnerEmail,
    previewProperty,
    previewCommission,
    previewTermMonths,
  ]);

  const renderedPreviewSubject = interpolateTemplatePreview(tplSubject, previewVariables);
  const renderedPreviewBody = interpolateTemplatePreview(tplBody, previewVariables);

  const handlePublishContractToGoogleDocs = async () => {
    if (!previewProperty) return;
    const confirmed = await requestConfirmation({
      title: 'Publish Custom Contract to Google Docs',
      serviceLabel: 'Google Docs & Drive',
      description: `Create a live Google Doc from "${tplName || 'Custom Contract'}" inside "/Rental Units/${previewProperty.title}" and share commenter access with ${previewOwnerEmail}.`,
      affectedItems: [
        `Document Title: ${renderedPreviewSubject}`,
        `Target Folder: /Rental Units/${previewProperty.title}`,
        `Shared With: ${previewOwnerName} (${previewOwnerEmail})`,
      ],
      confirmButtonLabel: 'Publish to Google Docs',
    });
    if (!confirmed) return;

    setPublishingDoc(true);
    try {
      let token = await ensureToken();
      if (!token) token = await signInGoogle();
      if (!token) return;

      const doc = await createContractFromTemplateDoc(token, {
        title: renderedPreviewSubject || `${tplName} - ${previewProperty.title}`,
        bodyText: renderedPreviewBody,
        unitName: previewProperty.title,
        ownerEmail: previewOwnerEmail,
      });

      notify({
        type: 'success',
        title: 'Contract Published to Google Docs',
        detail: `Saved inside /Rental Units/${previewProperty.title}`,
        linkUrl: doc.webViewLink,
        linkLabel: 'Open Contract in Google Docs →',
      });
    } catch (err) {
      handleApiError(err, 'Could not publish contract to Google Docs.');
    } finally {
      setPublishingDoc(false);
    }
  };

  // Group handlers
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opsToken || !newGroupName.trim()) return;
    try {
      const res = await createGroup(opsToken, {
        name: newGroupName.trim(),
        description: newGroupDesc.trim(),
        color: newGroupColor,
        routingCapability: newGroupCap,
      });
      setNewGroupName('');
      setNewGroupDesc('');
      setShowNewGroupForm(false);
      setSelectedGroupId(res.group.id);
      notify({ type: 'success', title: 'Group Created', detail: res.group.name });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not create group', detail: err?.message });
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opsToken || !selectedGroupId || !newMemberName.trim() || !newMemberEmail.trim()) return;
    try {
      await addGroupMember(opsToken, selectedGroupId, {
        name: newMemberName.trim(),
        email: newMemberEmail.trim(),
        phone: newMemberPhone.trim(),
        roleTag: newMemberRoleTag.trim() || 'Member',
      });
      setNewMemberName('');
      setNewMemberEmail('');
      setNewMemberPhone('');
      setNewMemberRoleTag('');
      notify({ type: 'success', title: 'Member Added to Group' });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not add member', detail: err?.message });
    }
  };

  const handleToggleMemberActive = async (groupId: string, memberId: string, active: boolean) => {
    if (!opsToken) return;
    try {
      await updateGroupMember(opsToken, groupId, memberId, { active });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Update failed', detail: err?.message });
    }
  };

  const handleDeleteMember = async (groupId: string, memberId: string) => {
    if (!opsToken) return;
    try {
      await deleteGroupMember(opsToken, groupId, memberId);
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Remove failed', detail: err?.message });
    }
  };

  const handleDeleteCustomGroup = async (groupId: string) => {
    if (!opsToken) return;
    try {
      await deleteGroup(opsToken, groupId);
      setSelectedGroupId('grp-cleaners');
      notify({ type: 'info', title: 'Custom Group Deleted' });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Delete failed', detail: err?.message });
    }
  };

  // Assignment & Routing handlers
  const handleAssignTask = async (task: OpsTask) => {
    if (!opsToken) return;
    const chosenId = assignPicker[task.id];
    if (!chosenId) {
      notify({
        type: 'error',
        title: 'Select an Active Crew Member',
        detail: 'Pick an active cleaner or maintenance tech from the dropdown first.',
      });
      return;
    }

    setAssigningTaskId(task.id);
    try {
      const res = await assignTaskToMember(opsToken, task.id, chosenId);
      setLastDispatchedInfo({
        task: res.task,
        assigneeName: res.assignedMember.name,
        assigneeEmail: res.assignedMember.email,
        subject: res.renderedDispatch.subject,
        body: res.renderedDispatch.body,
      });
      notify({
        type: 'success',
        title: `Assigned to ${res.assignedMember.name}`,
        detail: `Task added to their Crew Portal calendar, notifications, and messaging thread.`,
      });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Assignment Failed', detail: err?.message });
    } finally {
      setAssigningTaskId(null);
    }
  };

  const handleDispatchToGoogleTasksAndGmail = async () => {
    if (!lastDispatchedInfo) return;
    const { task, assigneeName, assigneeEmail } = lastDispatchedInfo;
    const category = task.type === 'Maintenance' ? 'Maintenance' : 'Cleaning';

    const confirmed = await requestConfirmation({
      title: `Push ${category} Work Order to Google Tasks & Gmail`,
      serviceLabel: 'Google Tasks & Gmail',
      description: `Create a Google Task under "OC Rental Pro - ${category}" and send the rendered dispatch email to ${assigneeName} (${assigneeEmail}).`,
      affectedItems: [
        `Unit: ${task.propertyTitle}`,
        `Due Date: ${task.scheduledDate}`,
        `Assignee: ${assigneeName} <${assigneeEmail}>`,
      ],
      confirmButtonLabel: 'Create Google Task & Send Email',
    });
    if (!confirmed) return;

    try {
      let token = await ensureToken();
      if (!token) token = await signInGoogle();
      if (!token) return;

      await createServiceRequestTaskAndEmail(token, {
        category,
        propertyTitle: task.propertyTitle,
        propertyAddress: task.propertyAddress,
        title: task.title,
        details: task.description,
        priority: task.priority,
        dueDate: task.scheduledDate,
        assigneeName,
        assigneeEmail,
      });

      notify({
        type: 'success',
        title: 'Synced to Google Tasks & Gmail',
        detail: `Work order logged and dispatched to ${assigneeEmail}.`,
      });
    } catch (err) {
      handleApiError(err, 'Google Tasks & Gmail dispatch failed.');
    }
  };

  const handleSubmitServiceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const prop = properties.find((p) => p.id === reqPropId) || properties[0];
    if (!prop || !reqTitle.trim()) return;

    setSubmittingReq(true);
    try {
      const res = await submitServiceRequest({
        requestType: reqType,
        propertyId: prop.id,
        propertyTitle: prop.title,
        propertyAddress: prop.address,
        title: reqTitle.trim(),
        description: reqDesc.trim() || `${reqType} request logged via Operations Studio.`,
        scheduledDate: reqDate,
        scheduledTime: reqType === 'Cleaning' ? '10:00' : '13:00',
        priority: reqPriority,
      });

      setReqTitle('');
      setReqDesc('');
      notify({
        type: 'success',
        title: res.autoAssignedTo
          ? `Auto-Routed to ${res.autoAssignedTo.name}`
          : 'Routed to Manager Assignment Queue',
        detail: res.matchedRule
          ? `Matched rule: "${res.matchedRule.name}"`
          : 'Added to Manager Assignment Queue.',
      });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Request Routing Failed', detail: err?.message });
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleCreateRoutingRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opsToken || !ruleName.trim()) return;
    try {
      await createRoutingRule(opsToken, {
        name: ruleName.trim(),
        requestType: ruleType,
        triggerSource: ruleTrigger,
        priorityMatch: rulePriority,
        keywordMatch: ruleKeywords.trim(),
        targetGroupId: ruleTargetGroup,
        assignmentMode: ruleMode,
        templateId: ruleTemplateId,
        enabled: true,
      });
      setRuleName('');
      setRuleKeywords('');
      setShowNewRuleForm(false);
      notify({ type: 'success', title: 'Routing Rule Saved' });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not save rule', detail: err?.message });
    }
  };

  const handleToggleRule = async (rule: RoutingRule) => {
    if (!opsToken) return;
    try {
      await updateRoutingRule(opsToken, rule.id, { enabled: !rule.enabled });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not update rule', detail: err?.message });
    }
  };

  const handleChangeRuleMode = async (
    rule: RoutingRule,
    assignmentMode: RoutingRule['assignmentMode']
  ) => {
    if (!opsToken) return;
    try {
      await updateRoutingRule(opsToken, rule.id, { assignmentMode });
      notify({
        type: 'success',
        title: 'Routing Mode Updated',
        detail: `${rule.name} now uses ${assignmentMode}.`,
      });
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Could not update rule', detail: err?.message });
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (!opsToken) return;
    try {
      await deleteRoutingRule(opsToken, id);
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Delete failed', detail: err?.message });
    }
  };

  const handleSendManagerChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opsToken || !selectedCrewEmail || !chatDraft.trim()) return;
    setSendingChat(true);
    try {
      await sendOpsMessage(opsToken, {
        participantEmail: selectedCrewEmail,
        body: chatDraft.trim(),
      });
      setChatDraft('');
      await loadBootstrap();
    } catch (err: any) {
      notify({ type: 'error', title: 'Message failed', detail: err?.message });
    } finally {
      setSendingChat(false);
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    if (!opsToken) return;
    try {
      await markNotificationRead(opsToken, id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      // ignore
    }
  };

  // =========================================================================
  // ADMIN AUTH GATE (FIRST-RUN SETUP OR SIGN-IN)
  // =========================================================================

  if (!isAdminAuthenticated) {
    const handleAdminAuthSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthFormError(null);
      try {
        if (!adminConfigured && !envPasscodeActive) {
          await setupAdmin(setupName, setupEmail, passcode);
          notify({
            type: 'success',
            title: 'Admin Passcode Configured',
            detail: 'Your Operations Studio is now secured and unlocked.',
          });
        } else {
          await signInAdmin(passcode);
          notify({ type: 'success', title: 'Operations Studio Unlocked' });
        }
        setPasscode('');
      } catch (err: any) {
        setAuthFormError(err?.message || 'Authentication failed.');
      }
    };

    const handleGoogleAdminUnlock = async () => {
      setAuthFormError(null);
      try {
        let gToken = googleToken || (await ensureToken());
        if (!gToken) gToken = await signInGoogle();
        if (!gToken) return;
        await signInAdminViaGoogle(gToken);
        notify({
          type: 'success',
          title: 'Admin Session Verified via Google',
          detail: 'Welcome back to the OC Rental Pro Operations Studio.',
        });
      } catch (err: any) {
        setAuthFormError(err?.message || 'Google Admin verification failed.');
      }
    };

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="bg-slate-900 text-white p-8">
            <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest mb-3">
              <Shield className="w-4 h-4" />
              Property Manager & Admin Operations Studio
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              Contracts, Templates, Groups & Auto-Routing
            </h1>
            <p className="text-slate-300 mt-2 text-sm leading-relaxed">
              Manage owner/guest communication templates, build Google Docs rental contracts,
              organize custom groups, configure automated cleaning & maintenance routing rules, and
              assign active Ocean City crews.
            </p>
          </div>

          <div className="p-8 space-y-6">
            {opsUser && opsUser.role !== 'Admin' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between gap-4">
                <div>
                  Currently signed in as <strong>{opsUser.name}</strong> ({opsUser.role}). Sign in
                  as Property Manager / Admin below or switch to your Crew Portal.
                </div>
                <button
                  type="button"
                  onClick={onSwitchToCrewPortal}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
                >
                  Open Crew Portal
                </button>
              </div>
            )}

            {/* Quick Google Admin Verification */}
            <div className="p-5 rounded-2xl bg-sky-50/70 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Property Manager Google Verification
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {googleUser
                    ? `Connected as ${googleUser.email}. Verify your Google session to unlock immediately.`
                    : 'Sign in with your authorized OC Rental Pro Google Workspace account.'}
                </p>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleAdminUnlock}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <Shield className="w-4 h-4 text-amber-400" />
                {googleUser ? 'Unlock via Google Account' : 'Sign In with Google'}
              </button>
            </div>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-xs font-bold text-slate-400 uppercase tracking-wider">
                or passcode
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
              {!adminConfigured && !envPasscodeActive ? (
                <>
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <strong>First-Run Admin Setup:</strong> Create your Property Manager passcode
                    once to lock administrative access. Your passcode is hashed server-side with
                    salted scrypt.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Manager Name
                      </label>
                      <input
                        type="text"
                        required
                        value={setupName}
                        onChange={(e) => setSetupName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Manager Email
                      </label>
                      <input
                        type="email"
                        required
                        value={setupEmail}
                        onChange={(e) => setSetupEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-sm font-bold text-slate-900">
                  Enter Property Manager Admin Passcode
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {!adminConfigured && !envPasscodeActive
                    ? 'Choose Admin Passcode (min 8 characters)'
                    : 'Admin Passcode'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter at least 8 characters"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {authFormError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {authFormError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm transition-colors disabled:opacity-50"
              >
                {authLoading
                  ? 'Verifying...'
                  : !adminConfigured && !envPasscodeActive
                  ? 'Set Admin Passcode & Open Studio'
                  : 'Sign In to Operations Studio'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Derived data for authenticated Admin
  const filteredTemplates =
    categoryFilter === 'all'
      ? templates
      : templates.filter((t) => t.category === categoryFilter);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];

  const unassignedWorkOrders = tasks.filter(
    (t) => t.type !== 'ManagerAssignment' && t.status === 'Unassigned'
  );
  const openManagerAssignments = tasks.filter(
    (t) => t.type === 'ManagerAssignment' && t.status !== 'Completed'
  );
  const activeCrewTasks = tasks.filter(
    (t) => t.type !== 'ManagerAssignment' && t.status !== 'Unassigned'
  );

  const crewMembersAll = groups
    .filter((g) => g.routingCapability === 'Cleaning' || g.routingCapability === 'Maintenance')
    .flatMap((g) =>
      g.members.map((m) => ({
        ...m,
        groupName: g.name,
        capability: g.routingCapability,
      }))
    );

  const unreadManagerNotifs = notifications.filter((n) => !n.read).length;
  const activeThreadMessages = messages.filter(
    (m) => m.participantEmail.toLowerCase() === selectedCrewEmail.toLowerCase()
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Studio Header */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-widest mb-2">
            <Sliders className="w-3.5 h-3.5" />
            Admin & Property Manager Operations Studio
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Contracts, Templates, Groups & Automated Routing
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            Signed in as <span className="text-white font-semibold">{opsUser?.name}</span> (
            {opsUser?.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadBootstrap}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onSwitchToCrewPortal}
            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            Crew Login Portal
          </button>
          <button
            type="button"
            onClick={signOutOps}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-red-900/60 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock Studio
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          {
            id: 'templates' as StudioSubTab,
            label: 'Contract & Template Builder',
            icon: FileText,
            badge: templates.length,
          },
          {
            id: 'groups' as StudioSubTab,
            label: 'Groups & Directory',
            icon: Users,
            badge: groups.length,
          },
          {
            id: 'routing' as StudioSubTab,
            label: 'Assignment Queue & Auto-Routing',
            icon: GitBranch,
            badge: unassignedWorkOrders.length,
            alert: unassignedWorkOrders.length > 0,
          },
          {
            id: 'comms' as StudioSubTab,
            label: 'Manager Alerts & Crew Chat',
            icon: Bell,
            badge: unreadManagerNotifs,
            alert: unreadManagerNotifs > 0,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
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
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: CONTRACT & TEMPLATE BUILDER                                    */}
      {/* ===================================================================== */}
      {subTab === 'templates' && (
        <div className="space-y-5">
          {/* Category Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  categoryFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                All ({templates.length})
              </button>
              {(Object.keys(CATEGORY_META) as TemplateCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    categoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {CATEGORY_META[cat].shortLabel}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleStartNewTemplate()}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New Contract / Template
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Template List */}
            <div className="lg:col-span-3 space-y-2.5 max-h-[760px] overflow-y-auto pr-1">
              {filteredTemplates.map((tpl) => {
                const selected = selectedTemplateId === tpl.id;
                const meta = CATEGORY_META[tpl.category];
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                          selected ? 'bg-amber-400 text-slate-950' : meta.badgeClass
                        }`}
                      >
                        {meta.shortLabel}
                      </span>
                      {tpl.isDefault && (
                        <span
                          className={`text-[10px] font-bold ${
                            selected ? 'text-emerald-300' : 'text-emerald-700'
                          }`}
                        >
                          DEFAULT
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-sm leading-snug">{tpl.name}</div>
                    <div
                      className={`text-xs mt-1 truncate ${
                        selected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {tpl.subject}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Editor */}
            <form
              onSubmit={handleSaveTemplate}
              className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-base">
                  {selectedTemplateId === 'NEW' ? 'Create New Template' : 'Edit Template'}
                </h2>
                {selectedTemplateId && selectedTemplateId !== 'NEW' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTemplate(selectedTemplateId)}
                    className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Template Name
                  </label>
                  <input
                    type="text"
                    required
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="e.g., Peak Summer Management Contract"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value as TemplateCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {(Object.keys(CATEGORY_META) as TemplateCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {tplCategory === 'contract' ? 'Google Doc Title' : 'Email / Message Subject'}
                </label>
                <input
                  type="text"
                  required
                  value={tplSubject}
                  onChange={(e) => setTplSubject(e.target.value)}
                  placeholder="Subject with {{variables}}"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {/* Variable Token Chips */}
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Click to insert dynamic fields
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_META[tplCategory].tokens.map((tok) => (
                    <button
                      key={tok}
                      type="button"
                      onClick={() => setTplBody((prev) => `${prev}{{${tok}}}`)}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-sky-900 text-xs font-mono transition-colors"
                    >
                      {`{{${tok}}}`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Template Content
                </label>
                <textarea
                  required
                  rows={11}
                  value={tplBody}
                  onChange={(e) => setTplBody(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed"
                />
              </div>

              {/* Checklist Builder for Cleaning & Maintenance Templates */}
              {(tplCategory === 'cleaning_template' ||
                tplCategory === 'maintenance_template') && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    Crew Portal Checklist Steps (attached automatically to routed tasks)
                  </div>
                  <div className="space-y-1.5">
                    {tplChecklist.map((step, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs">
                        <span className="w-5 h-5 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={step}
                          onChange={(e) =>
                            setTplChecklist((prev) =>
                              prev.map((item, i) => (i === idx ? e.target.value : item))
                            )
                          }
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setTplChecklist((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newChecklistStep}
                      onChange={(e) => setNewChecklistStep(e.target.value)}
                      placeholder="Add checklist step..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newChecklistStep.trim()) return;
                        setTplChecklist((prev) => [...prev, newChecklistStep.trim()]);
                        setNewChecklistStep('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      Add Step
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tplIsDefault}
                    onChange={(e) => setTplIsDefault(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Set as active default for {CATEGORY_META[tplCategory].shortLabel}
                </label>

                <button
                  type="submit"
                  disabled={savingTpl}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingTpl ? 'Saving...' : 'Save Template'}
                </button>
              </div>
            </form>

            {/* Live Preview & Google Docs Publish */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-slate-900">Live Rendered Preview</div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      `${renderedPreviewSubject}\n\n${renderedPreviewBody}`
                    );
                    notify({ type: 'info', title: 'Rendered text copied to clipboard' });
                  }}
                  className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Preview Property</label>
                  <select
                    value={previewPropertyId}
                    onChange={(e) => setPreviewPropertyId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                {tplCategory === 'contract' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Owner Name</label>
                      <input
                        type="text"
                        value={previewOwnerName}
                        onChange={(e) => setPreviewOwnerName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Owner Email</label>
                      <input
                        type="email"
                        value={previewOwnerEmail}
                        onChange={(e) => setPreviewOwnerEmail(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Commission %</label>
                      <input
                        type="number"
                        min={5}
                        max={35}
                        value={previewCommission}
                        onChange={(e) => setPreviewCommission(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Term (Months)</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={previewTermMonths}
                        onChange={(e) => setPreviewTermMonths(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-4 overflow-y-auto max-h-[420px]">
                <div className="text-xs font-bold text-slate-900 pb-2 mb-2 border-b border-slate-200">
                  {renderedPreviewSubject || '(No subject yet)'}
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
                  {renderedPreviewBody || 'Start typing your template to see the live preview.'}
                </pre>
              </div>

              {tplCategory === 'contract' && (
                <button
                  type="button"
                  disabled={publishingDoc || !tplBody.trim()}
                  onClick={handlePublishContractToGoogleDocs}
                  className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <ExternalLink className="w-4 h-4" />
                  {publishingDoc
                    ? 'Publishing to Google Docs...'
                    : 'Publish Contract to Google Docs'}
                </button>
              )}

              {(tplCategory === 'owner_booking_notification' ||
                tplCategory === 'guest_booking_confirmation') && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <strong>Automatic Booking Trigger:</strong> Both the default{' '}
                  <em>Owner Booking Notice</em> and <em>Guest Booking Confirmation</em> are rendered
                  separately whenever a reservation is confirmed.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: GROUPS & DIRECTORY (OWNERS, GUESTS, VENDORS, CREW, CUSTOM)     */}
      {/* ===================================================================== */}
      {subTab === 'groups' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Group Sidebar */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base">Contact & Crew Groups</h2>
              <button
                type="button"
                onClick={() => setShowNewGroupForm((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                New Group
              </button>
            </div>

            {showNewGroupForm && (
              <form
                onSubmit={handleCreateGroup}
                className="p-4 rounded-2xl bg-slate-900 text-white space-y-3"
              >
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Create New Group
                </div>
                <input
                  type="text"
                  required
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Group Name (e.g., Fenwick Island Cleaners)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white"
                />
                <input
                  type="text"
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newGroupCap}
                    onChange={(e) =>
                      setNewGroupCap(e.target.value as ContactGroup['routingCapability'])
                    }
                    className="px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white"
                  >
                    <option value="None">General Group</option>
                    <option value="Cleaning">Cleaning Routing</option>
                    <option value="Maintenance">Maintenance Routing</option>
                    <option value="Owner">Owners Group</option>
                    <option value="Guest">Guests Group</option>
                    <option value="Vendor">Vendors Group</option>
                  </select>
                  <select
                    value={newGroupColor}
                    onChange={(e) => setNewGroupColor(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white"
                  >
                    <option value="sky">Ocean Sky</option>
                    <option value="amber">Coastal Amber</option>
                    <option value="emerald">Emerald</option>
                    <option value="indigo">Indigo</option>
                    <option value="purple">Purple</option>
                    <option value="rose">Coral Rose</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewGroupForm(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                  >
                    Create Group
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {groups.map((grp) => {
                const activeCount = grp.members.filter((m) => m.active).length;
                const isSelected = selectedGroup?.id === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setSelectedGroupId(grp.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{grp.name}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {activeCount}/{grp.members.length} active
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-1 line-clamp-2 ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {grp.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Group Members */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-sm">
            {selectedGroup && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-bold text-slate-900">{selectedGroup.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-bold">
                        {selectedGroup.routingCapability}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{selectedGroup.description}</p>
                  </div>
                  {!selectedGroup.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomGroup(selectedGroup.id)}
                      className="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Custom Group
                    </button>
                  )}
                </div>

                {/* Add Member Form */}
                <form
                  onSubmit={handleAddMember}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-sky-600" />
                    Add Member to {selectedGroup.name}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      placeholder="Full Name / Company"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={newMemberEmail}
                      onChange={(e) => setNewMemberEmail(e.target.value)}
                      placeholder="Email address"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={newMemberPhone}
                      onChange={(e) => setNewMemberPhone(e.target.value)}
                      placeholder="Phone (410) 555-..."
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={newMemberRoleTag}
                      onChange={(e) => setNewMemberRoleTag(e.target.value)}
                      placeholder="Role / Tag"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      Add to Group
                    </button>
                  </div>
                </form>

                {/* Member Rows */}
                <div className="divide-y divide-slate-100">
                  {selectedGroup.members.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                      No members in this group yet. Add one above.
                    </div>
                  ) : (
                    selectedGroup.members.map((m) => (
                      <div
                        key={m.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">{m.name}</span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                              {m.roleTag}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {m.email} • {m.phone}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMemberActive(selectedGroup.id, m.id, !m.active)
                            }
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                              m.active
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                          >
                            {m.active ? 'Active' : 'Paused'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(selectedGroup.id, m.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            aria-label={`Remove ${m.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MANAGER ASSIGNMENT QUEUE & AUTO-ROUTING RULES                  */}
      {/* ===================================================================== */}
      {subTab === 'routing' && (
        <div className="space-y-6">
          {/* Last Dispatched Banner with Confirmed Google Tasks & Gmail Dispatch */}
          {lastDispatchedInfo && (
            <div className="p-5 rounded-2xl bg-emerald-950 text-white border border-emerald-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  Crew Assigned — Ready for Optional Google Tasks & Gmail Sync
                </div>
                <div className="font-bold text-base mt-0.5">
                  {lastDispatchedInfo.task.title} → {lastDispatchedInfo.assigneeName}
                </div>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Already visible in {lastDispatchedInfo.assigneeName}&apos;s Crew Portal calendar,
                  tasks, and messaging. Optionally sync to Google Tasks & send via Gmail:
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDispatchToGoogleTasksAndGmail}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Sync to Google Tasks & Gmail
                </button>
                <button
                  type="button"
                  onClick={() => setLastDispatchedInfo(null)}
                  className="px-3 py-2.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-xs font-bold text-emerald-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Manager Assignment Queue */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                    Manager Assignment Queue
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unassigned checkout cleanings & queued maintenance tasks waiting for crew
                    assignment ({openManagerAssignments.length} manager tasks open)
                  </p>
                </div>
              </div>

              {unassignedWorkOrders.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  <div className="font-bold text-slate-800 text-sm">All tasks are assigned!</div>
                  <p className="text-xs text-slate-500 mt-1">
                    Confirming a new booking or submitting a request will queue tasks here
                    automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {unassignedWorkOrders.map((task) => {
                    const matchedGroup =
                      groups.find((g) => g.id === task.targetGroupId) ||
                      groups.find(
                        (g) =>
                          g.routingCapability ===
                          (task.type === 'Maintenance' ? 'Maintenance' : 'Cleaning')
                      );
                    const activeCandidates = (matchedGroup?.members || []).filter((m) => m.active);
                    const linkedMgrTask = openManagerAssignments.find(
                      (m) => m.linkedTaskId === task.id
                    );

                    return (
                      <div
                        key={task.id}
                        className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                  task.type === 'Cleaning'
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-amber-200 text-amber-900'
                                }`}
                              >
                                {task.type}
                              </span>
                              <span className="text-xs font-bold text-slate-500">
                                {task.scheduledDate} at {task.scheduledTime}
                              </span>
                              {task.priority === 'Urgent' && (
                                <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold uppercase">
                                  Urgent
                                </span>
                              )}
                            </div>
                            <div className="font-bold text-slate-900 text-sm mt-1">
                              {task.title}
                            </div>
                            <div className="text-xs text-slate-600">
                              {task.propertyTitle} • {task.description}
                            </div>
                            {linkedMgrTask && (
                              <div className="text-[11px] text-amber-800 font-semibold mt-1">
                                Manager Task #{linkedMgrTask.id}: {linkedMgrTask.title}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-amber-200/70">
                          <select
                            value={assignPicker[task.id] || ''}
                            onChange={(e) =>
                              setAssignPicker((prev) => ({ ...prev, [task.id]: e.target.value }))
                            }
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
                          >
                            <option value="">
                              Select active member from {matchedGroup?.name || 'Crew Group'}...
                            </option>
                            {activeCandidates.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.roleTag})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={assigningTaskId === task.id}
                            onClick={() => handleAssignTask(task)}
                            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0 disabled:opacity-50"
                          >
                            {assigningTaskId === task.id ? 'Assigning...' : 'Assign Crew Member'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Active Assigned / In-Progress / Completed Tasks */}
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Active & Completed Crew Jobs ({activeCrewTasks.length})
                </h3>
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {activeCrewTasks.map((t) => {
                    const doneCount = t.checklist.filter((c) => c.done).length;
                    return (
                      <div
                        key={t.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900">{t.title}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                t.status === 'Completed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : t.status === 'In Progress'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {t.propertyTitle} • {t.scheduledDate} • Assigned to{' '}
                            <strong>{t.assignedMemberName}</strong>
                          </div>
                          {t.completionNotes && (
                            <div className="text-[11px] text-emerald-800 mt-1">
                              Crew note: &ldquo;{t.completionNotes}&rdquo;
                            </div>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-500 shrink-0">
                          Checklist: {doneCount}/{t.checklist.length}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Submit Cleaning / Maintenance Request + Test Auto-Routing */}
            <div className="lg:col-span-5 space-y-6">
              <form
                onSubmit={handleSubmitServiceRequest}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-sky-600" />
                    Submit Cleaning / Maintenance Request
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Automatically evaluated against your active routing rules below.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Type</label>
                    <select
                      value={reqType}
                      onChange={(e) => setReqType(e.target.value as 'Cleaning' | 'Maintenance')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="Cleaning">Cleaning</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                    <select
                      value={reqPriority}
                      onChange={(e) => setReqPriority(e.target.value as 'Standard' | 'Urgent')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="Standard">Standard</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Unit</label>
                    <select
                      value={reqPropId}
                      onChange={(e) => setReqPropId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Service Date
                    </label>
                    <input
                      type="date"
                      value={reqDate}
                      onChange={(e) => setReqDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Request Summary
                  </label>
                  <input
                    type="text"
                    required
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    placeholder="e.g., Urgent smart lock keypad low battery or AC leak"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Details</label>
                  <textarea
                    rows={2}
                    value={reqDesc}
                    onChange={(e) => setReqDesc(e.target.value)}
                    placeholder="Access notes or guest report..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingReq}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingReq ? 'Routing Request...' : 'Route Cleaning / Maintenance Request'}
                </button>
              </form>

              {/* Routing Rules Engine */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Automated Routing Rules
                    </h2>
                    <p className="text-xs text-slate-500">
                      Configure how checkout cleanings & requests route automatically
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewRuleForm((v) => !v)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Rule
                  </button>
                </div>

                {showNewRuleForm && (
                  <form
                    onSubmit={handleCreateRoutingRule}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs"
                  >
                    <input
                      type="text"
                      required
                      value={ruleName}
                      onChange={(e) => setRuleName(e.target.value)}
                      placeholder="Rule Name (e.g., Mid-Stay Linen Refresh)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={ruleType}
                        onChange={(e) =>
                          setRuleType(e.target.value as 'Cleaning' | 'Maintenance')
                        }
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="Cleaning">Cleaning</option>
                        <option value="Maintenance">Maintenance</option>
                      </select>
                      <select
                        value={ruleTrigger}
                        onChange={(e) => setRuleTrigger(e.target.value as any)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="BookingCheckout">Booking Checkout</option>
                        <option value="ManualRequest">Manual Request</option>
                        <option value="Any">Any Trigger</option>
                      </select>
                      <select
                        value={rulePriority}
                        onChange={(e) => setRulePriority(e.target.value as any)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="Any">Any Priority</option>
                        <option value="Standard">Standard Only</option>
                        <option value="Urgent">Urgent Only</option>
                      </select>
                      <select
                        value={ruleMode}
                        onChange={(e) => setRuleMode(e.target.value as any)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="ManagerQueue">Manager Assignment Queue</option>
                        <option value="AutoRoundRobin">Auto Round-Robin (Active Crew)</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={ruleTargetGroup}
                        onChange={(e) => setRuleTargetGroup(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            Group: {g.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={ruleTemplateId}
                        onChange={(e) => setRuleTemplateId(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="">Default Template</option>
                        {templates
                          .filter(
                            (t) =>
                              t.category === 'cleaning_template' ||
                              t.category === 'maintenance_template'
                          )
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={ruleKeywords}
                      onChange={(e) => setRuleKeywords(e.target.value)}
                      placeholder="Optional keywords (comma-separated, e.g., lock,hvac,leak)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewRuleForm(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold"
                      >
                        Save Rule
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5">
                  {routingRules.map((rule) => {
                    const grp = groups.find((g) => g.id === rule.targetGroupId);
                    return (
                      <div
                        key={rule.id}
                        className={`p-3.5 rounded-xl border ${
                          rule.enabled
                            ? 'border-slate-200 bg-white'
                            : 'border-slate-200 bg-slate-50 opacity-60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-xs text-slate-900">{rule.name}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {rule.requestType} • Trigger: {rule.triggerSource} • Group:{' '}
                              <strong>{grp?.name || rule.targetGroupId}</strong>
                              {rule.keywordMatch ? ` • Keywords: ${rule.keywordMatch}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleRule(rule)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                rule.enabled
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {rule.enabled ? 'ON' : 'OFF'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRule(rule.id)}
                              className="text-slate-400 hover:text-red-600 p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-600">Action:</span>
                          <select
                            value={rule.assignmentMode}
                            onChange={(e) =>
                              handleChangeRuleMode(
                                rule,
                                e.target.value as RoutingRule['assignmentMode']
                              )
                            }
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] bg-slate-50 font-medium"
                          >
                            <option value="ManagerQueue">Send Assignment Task to Manager</option>
                            <option value="AutoRoundRobin">Auto-Assign Active Crew (Round-Robin)</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: MANAGER NOTIFICATIONS & 2-WAY CREW MESSAGING                   */}
      {/* ===================================================================== */}
      {subTab === 'comms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Manager Notifications */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                Property Manager Notifications
              </h2>
              <span className="text-xs font-bold text-slate-500">
                {unreadManagerNotifs} unread
              </span>
            </div>

            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {notifications.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  No manager notifications yet.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border ${
                      n.read
                        ? 'bg-slate-50 border-slate-200 text-slate-600'
                        : 'bg-amber-50/70 border-amber-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-xs">{n.title}</div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkNotifRead(n.id)}
                          className="text-[11px] font-bold text-sky-700 hover:text-sky-900 shrink-0 flex items-center gap-0.5"
                        >
                          <Check className="w-3 h-3" />
                          Read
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
          </div>

          {/* 2-Way Crew Dispatch Chat */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-sky-600" />
                Crew Dispatch Messaging
              </h2>
              <select
                value={selectedCrewEmail}
                onChange={(e) => setSelectedCrewEmail(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                {crewMembersAll.map((c) => (
                  <option key={c.id} value={c.email}>
                    {c.name} ({c.capability})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 py-4 space-y-3 overflow-y-auto max-h-[420px] min-h-[260px]">
              {activeThreadMessages.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-12">
                  No messages with this crew member yet. Send a dispatch update below.
                </div>
              ) : (
                activeThreadMessages.map((msg) => {
                  const isManager =
                    msg.senderRole === 'Property Manager' || msg.senderRole === 'Admin';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isManager ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs ${
                          isManager
                            ? 'bg-slate-900 text-white'
                            : 'bg-sky-50 text-slate-900 border border-sky-200'
                        }`}
                      >
                        <div
                          className={`text-[10px] font-bold mb-1 ${
                            isManager ? 'text-amber-300' : 'text-sky-700'
                          }`}
                        >
                          {msg.senderName} • {msg.senderRole}
                        </div>
                        <div className="whitespace-pre-wrap leading-relaxed">{msg.body}</div>
                        <div
                          className={`text-[10px] mt-1.5 ${
                            isManager ? 'text-slate-400' : 'text-slate-500'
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

            <form
              onSubmit={handleSendManagerChat}
              className="pt-3 border-t border-slate-100 flex gap-2"
            >
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder="Send message to selected cleaner or maintenance tech..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatDraft.trim() || !selectedCrewEmail}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
