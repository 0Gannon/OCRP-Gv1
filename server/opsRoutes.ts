import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import {
  getOpsDb,
  saveOpsDb,
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  renderTemplateString,
  findMatchingRoutingRule,
  SessionPayload,
  TemplateCategory,
  OpsTemplate,
  ContactGroup,
  GroupMember,
  RoutingRule,
  OpsTask,
  OpsMessage,
  OpsNotification,
} from './opsStore.js';

interface AuthedRequest extends Request {
  opsUser?: SessionPayload;
}

const VALID_TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'contract',
  'owner_booking_notification',
  'guest_booking_confirmation',
  'owner_comm',
  'guest_comm',
  'cleaning_template',
  'maintenance_template',
];

const INITIAL_ADMIN_EMAIL = 'ocmdpm@gmail.com';

function timingSafeCompareText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function extractBearerUser(req: Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifySessionToken(token);
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = extractBearerUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.opsUser = user;
  return next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = extractBearerUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  if (user.role !== 'Admin') {
    return res.status(403).json({ error: 'Property Manager / Admin access required.' });
  }
  req.opsUser = user;
  return next();
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function sanitizeString(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function createOpsRouter(): express.Router {
  const router = express.Router();

  // =========================================================================
  // AUTH & ACCOUNT MANAGEMENT
  // =========================================================================

  router.get('/auth/status', (_req, res) => {
    const db = getOpsDb();
    const envPasscodeActive = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const claimedAdmin = db.accounts.find((a) => a.role === 'Admin');
    const cleanerGroup = db.groups.find((g) => g.routingCapability === 'Cleaning');
    const maintGroup = db.groups.find((g) => g.routingCapability === 'Maintenance');

    const registeredEmails = new Set(db.accounts.map((a) => a.email.toLowerCase()));

    const crewDirectory = [
      ...(cleanerGroup?.members || [])
        .filter((m) => m.active)
        .map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          role: 'Cleaner' as const,
          hasAccount: registeredEmails.has(m.email.toLowerCase()),
        })),
      ...(maintGroup?.members || [])
        .filter((m) => m.active)
        .map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          role: 'Maintenance Tech' as const,
          hasAccount: registeredEmails.has(m.email.toLowerCase()),
        })),
    ];

    return res.json({
      adminConfigured: envPasscodeActive || Boolean(claimedAdmin),
      envPasscodeActive,
      crewDirectory,
    });
  });

  // First-run one-time Admin Passcode setup (disabled once claimed or env ADMIN_PASSCODE is set)
  router.post('/auth/admin-setup', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      return res.status(403).json({
        error: 'Admin passcode is managed via environment secrets. Please sign in using your Admin Passcode.',
      });
    }

    const db = getOpsDb();
    const existingAdmin = db.accounts.find((a) => a.role === 'Admin');
    if (existingAdmin) {
      return res.status(409).json({
        error: 'Admin passcode has already been set up. Please sign in.',
      });
    }

    const name = sanitizeString(req.body?.name, 120) || 'OC Rental Pro Manager';
    const email = (sanitizeString(req.body?.email, 160) || INITIAL_ADMIN_EMAIL).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (password.length < 8) {
      return res.status(400).json({ error: 'Passcode must be at least 8 characters.' });
    }

    const { hash, salt } = hashPassword(password);
    const adminAccount = {
      id: makeId('ADM'),
      name,
      email,
      role: 'Admin' as const,
      passwordHash: hash,
      salt,
      createdAt: new Date().toISOString(),
    };

    db.accounts.push(adminAccount);
    saveOpsDb(db);

    const user: Omit<SessionPayload, 'exp'> = {
      accountId: adminAccount.id,
      name: adminAccount.name,
      email: adminAccount.email,
      role: 'Admin',
    };
    const token = createSessionToken(user);
    return res.status(201).json({ token, user });
  });

  // Admin Passcode Sign-in
  router.post('/auth/admin-login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      return res.status(400).json({ error: 'Passcode is required.' });
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const db = getOpsDb();
    const claimedAdmin = db.accounts.find((a) => a.role === 'Admin');

    if (envPasscode) {
      if (!timingSafeCompareText(password, envPasscode)) {
        return res.status(401).json({ error: 'Invalid Admin passcode.' });
      }
      const user: Omit<SessionPayload, 'exp'> = {
        accountId: claimedAdmin?.id || 'ADM-ENV',
        name: claimedAdmin?.name || 'OC Rental Pro Manager',
        email: claimedAdmin?.email || INITIAL_ADMIN_EMAIL,
        role: 'Admin',
      };
      return res.json({ token: createSessionToken(user), user });
    }

    if (!claimedAdmin) {
      return res.status(400).json({
        error: 'Admin passcode has not been configured yet. Complete first-run setup first.',
      });
    }

    if (!verifyPassword(password, claimedAdmin.passwordHash, claimedAdmin.salt)) {
      return res.status(401).json({ error: 'Invalid Admin passcode.' });
    }

    const user: Omit<SessionPayload, 'exp'> = {
      accountId: claimedAdmin.id,
      name: claimedAdmin.name,
      email: claimedAdmin.email,
      role: 'Admin',
    };
    return res.json({ token: createSessionToken(user), user });
  });

  // Verify Google OAuth access token server-side for the authorized Admin email
  router.post('/auth/google-admin', async (req, res) => {
    const googleAccessToken = sanitizeString(req.body?.googleAccessToken, 2048);
    if (!googleAccessToken) {
      return res.status(400).json({ error: 'Google access token is required.' });
    }

    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${googleAccessToken}` },
      });
      if (!response.ok) {
        return res.status(401).json({ error: 'Google session verification failed.' });
      }
      const info = (await response.json()) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      const verifiedEmail = (info.email || '').toLowerCase();
      if (!info.email_verified || !verifiedEmail) {
        return res.status(401).json({ error: 'Verified Google email is required.' });
      }

      const db = getOpsDb();
      const adminEmails = new Set<string>([
        INITIAL_ADMIN_EMAIL.toLowerCase(),
        ...db.accounts.filter((a) => a.role === 'Admin').map((a) => a.email.toLowerCase()),
      ]);

      if (!adminEmails.has(verifiedEmail)) {
        return res.status(403).json({
          error: `Google account ${verifiedEmail} is not authorized as an Admin. Use Admin Passcode instead.`,
        });
      }

      const user: Omit<SessionPayload, 'exp'> = {
        accountId: `ADM-GOOGLE-${verifiedEmail}`,
        name: info.name || 'OC Rental Pro Manager',
        email: verifiedEmail,
        role: 'Admin',
      };
      return res.json({ token: createSessionToken(user), user });
    } catch {
      return res.status(502).json({ error: 'Unable to verify Google identity right now.' });
    }
  });

  // Cleaner / Maintenance Tech registration or account claim
  router.post('/auth/crew-register', (req, res) => {
    const role: 'Cleaner' | 'Maintenance Tech' | null =
      req.body?.role === 'Maintenance Tech'
        ? 'Maintenance Tech'
        : req.body?.role === 'Cleaner'
        ? 'Cleaner'
        : null;
    if (!role) {
      return res.status(400).json({ error: 'Role must be Cleaner or Maintenance Tech.' });
    }

    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const name = sanitizeString(req.body?.name, 120);
    const phone = sanitizeString(req.body?.phone, 40) || '(410) 555-0100';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    if (!name) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const db = getOpsDb();
    const existing = db.accounts.find((a) => a.email.toLowerCase() === email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const targetCapability = role === 'Cleaner' ? 'Cleaning' : 'Maintenance';
    let targetGroup = db.groups.find((g) => g.routingCapability === targetCapability);
    if (!targetGroup) {
      targetGroup = {
        id: role === 'Cleaner' ? 'grp-cleaners' : 'grp-maintenance',
        name: role === 'Cleaner' ? 'Active Cleaners' : 'Active Maintenance Techs',
        description: `Active ${role} team`,
        color: role === 'Cleaner' ? 'sky' : 'amber',
        routingCapability: targetCapability,
        isSystem: true,
        members: [],
        createdAt: new Date().toISOString(),
      };
      db.groups.push(targetGroup);
    }

    let member = targetGroup.members.find((m) => m.email.toLowerCase() === email);
    if (!member) {
      member = {
        id: makeId(role === 'Cleaner' ? 'MEM-CLN' : 'MEM-MNT'),
        name,
        email,
        phone,
        roleTag: role,
        active: true,
      };
      targetGroup.members.push(member);
    }

    const { hash, salt } = hashPassword(password);
    const account = {
      id: makeId(role === 'Cleaner' ? 'CLN' : 'MNT'),
      name: member.name,
      email,
      role,
      groupId: targetGroup.id,
      memberId: member.id,
      passwordHash: hash,
      salt,
      createdAt: new Date().toISOString(),
    };
    db.accounts.push(account);
    saveOpsDb(db);

    const user: Omit<SessionPayload, 'exp'> = {
      accountId: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      memberId: member.id,
    };
    return res.status(201).json({ token: createSessionToken(user), user });
  });

  // Crew & Staff Login
  router.post('/auth/login', (req, res) => {
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const db = getOpsDb();
    const account = db.accounts.find((a) => a.email.toLowerCase() === email);
    if (!account || !verifyPassword(password, account.passwordHash, account.salt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user: Omit<SessionPayload, 'exp'> = {
      accountId: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      memberId: account.memberId,
    };
    return res.json({ token: createSessionToken(user), user });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    return res.json({ user: req.opsUser });
  });

  // =========================================================================
  // SCOPED BOOTSTRAP
  // =========================================================================

  // Public summary of contract templates for Owners Portal selector (no PII)
  router.get('/templates/public', (_req, res) => {
    const db = getOpsDb();
    const contracts = db.templates.filter((t) => t.category === 'contract');
    return res.json({ templates: contracts });
  });

  router.get('/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    const db = getOpsDb();
    const user = req.opsUser!;

    if (user.role === 'Admin') {
      return res.json({
        role: user.role,
        templates: db.templates,
        groups: db.groups,
        routingRules: db.routingRules,
        tasks: db.tasks,
        messages: db.messages,
        notifications: db.notifications.filter((n) => n.recipientEmail === 'MANAGER'),
      });
    }

    // Cleaner or Maintenance Tech: strictly scoped to their own assigned jobs, messages, and notifications
    const userEmail = user.email.toLowerCase();
    const myTasks = db.tasks.filter(
      (t) =>
        t.type !== 'ManagerAssignment' &&
        (t.assignedMemberEmail?.toLowerCase() === userEmail ||
          (user.memberId && t.assignedMemberId === user.memberId))
    );
    const myMessages = db.messages.filter(
      (m) => m.participantEmail.toLowerCase() === userEmail
    );
    const myNotifications = db.notifications.filter(
      (n) => n.recipientEmail.toLowerCase() === userEmail
    );
    const relevantTemplates = db.templates.filter((t) =>
      user.role === 'Cleaner'
        ? t.category === 'cleaning_template'
        : t.category === 'maintenance_template'
    );

    return res.json({
      role: user.role,
      templates: relevantTemplates,
      groups: [],
      routingRules: [],
      tasks: myTasks,
      messages: myMessages,
      notifications: myNotifications,
    });
  });

  // =========================================================================
  // CONTRACT & COMMUNICATION TEMPLATES (ADMIN ONLY)
  // =========================================================================

  router.post('/templates', requireAdmin, (req, res) => {
    const name = sanitizeString(req.body?.name, 160);
    const category = req.body?.category as TemplateCategory;
    const subject = sanitizeString(req.body?.subject, 240);
    const body = sanitizeString(req.body?.body, 15000);
    const isDefault = Boolean(req.body?.isDefault);
    const checklist = Array.isArray(req.body?.checklist)
      ? req.body.checklist.map((c: unknown) => sanitizeString(c, 240)).filter(Boolean).slice(0, 30)
      : undefined;

    if (!name || !subject || !body || !VALID_TEMPLATE_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Valid name, category, subject, and body are required.' });
    }

    const db = getOpsDb();
    if (isDefault) {
      db.templates.forEach((t) => {
        if (t.category === category) t.isDefault = false;
      });
    }

    const newTemplate: OpsTemplate = {
      id: makeId('TPL'),
      name,
      category,
      subject,
      body,
      checklist,
      isDefault,
      updatedAt: new Date().toISOString(),
    };
    db.templates.unshift(newTemplate);
    saveOpsDb(db);
    return res.status(201).json({ template: newTemplate });
  });

  router.put('/templates/:id', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const tpl = db.templates.find((t) => t.id === req.params.id);
    if (!tpl) {
      return res.status(404).json({ error: 'Template not found.' });
    }

    const name = sanitizeString(req.body?.name, 160);
    const category = (req.body?.category as TemplateCategory) || tpl.category;
    const subject = sanitizeString(req.body?.subject, 240);
    const body = sanitizeString(req.body?.body, 15000);
    const isDefault = req.body?.isDefault !== undefined ? Boolean(req.body.isDefault) : tpl.isDefault;

    if (!name || !subject || !body || !VALID_TEMPLATE_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Valid name, category, subject, and body are required.' });
    }

    if (isDefault) {
      db.templates.forEach((t) => {
        if (t.category === category && t.id !== tpl.id) t.isDefault = false;
      });
    }

    tpl.name = name;
    tpl.category = category;
    tpl.subject = subject;
    tpl.body = body;
    tpl.isDefault = isDefault;
    if (Array.isArray(req.body?.checklist)) {
      tpl.checklist = req.body.checklist
        .map((c: unknown) => sanitizeString(c, 240))
        .filter(Boolean)
        .slice(0, 30);
    }
    tpl.updatedAt = new Date().toISOString();

    saveOpsDb(db);
    return res.json({ template: tpl });
  });

  router.delete('/templates/:id', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const idx = db.templates.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Template not found.' });
    }
    db.templates.splice(idx, 1);
    saveOpsDb(db);
    return res.json({ deleted: true });
  });

  // =========================================================================
  // GROUPS & MEMBERS MANAGEMENT (ADMIN ONLY)
  // =========================================================================

  router.post('/groups', requireAdmin, (req, res) => {
    const name = sanitizeString(req.body?.name, 120);
    const description = sanitizeString(req.body?.description, 400);
    const allowedColors = ['sky', 'amber', 'emerald', 'indigo', 'purple', 'rose', 'slate'];
    const color = allowedColors.includes(req.body?.color) ? req.body.color : 'sky';
    const allowedCaps = ['None', 'Cleaning', 'Maintenance', 'Owner', 'Guest', 'Vendor'];
    const routingCapability = allowedCaps.includes(req.body?.routingCapability)
      ? req.body.routingCapability
      : 'None';

    if (!name) {
      return res.status(400).json({ error: 'Group name is required.' });
    }

    const db = getOpsDb();
    const newGroup: ContactGroup = {
      id: makeId('GRP'),
      name,
      description: description || 'Custom operational group',
      color,
      routingCapability,
      isSystem: false,
      members: [],
      createdAt: new Date().toISOString(),
    };
    db.groups.push(newGroup);
    saveOpsDb(db);
    return res.status(201).json({ group: newGroup });
  });

  router.delete('/groups/:id', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const group = db.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found.' });
    if (group.isSystem) {
      return res.status(400).json({ error: 'Core system groups cannot be deleted.' });
    }
    db.groups = db.groups.filter((g) => g.id !== req.params.id);
    saveOpsDb(db);
    return res.json({ deleted: true });
  });

  router.post('/groups/:groupId/members', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const group = db.groups.find((g) => g.id === req.params.groupId);
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    const name = sanitizeString(req.body?.name, 120);
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const phone = sanitizeString(req.body?.phone, 40);
    const roleTag = sanitizeString(req.body?.roleTag, 80) || group.routingCapability;
    const specialties = Array.isArray(req.body?.specialties)
      ? req.body.specialties.map((s: unknown) => sanitizeString(s, 80)).filter(Boolean).slice(0, 10)
      : undefined;

    if (!name || !email || !email.includes('@')) {
      return res.status(400).json({ error: 'Member name and valid email are required.' });
    }

    const member: GroupMember = {
      id: makeId('MEM'),
      name,
      email,
      phone: phone || '(410) 555-0199',
      roleTag,
      active: true,
      specialties,
    };
    group.members.push(member);
    saveOpsDb(db);
    return res.status(201).json({ member, group });
  });

  router.patch('/groups/:groupId/members/:memberId', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const group = db.groups.find((g) => g.id === req.params.groupId);
    if (!group) return res.status(404).json({ error: 'Group not found.' });
    const member = group.members.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    if (typeof req.body?.active === 'boolean') member.active = req.body.active;
    if (typeof req.body?.name === 'string' && req.body.name.trim()) member.name = sanitizeString(req.body.name, 120);
    if (typeof req.body?.phone === 'string') member.phone = sanitizeString(req.body.phone, 40);
    if (typeof req.body?.roleTag === 'string') member.roleTag = sanitizeString(req.body.roleTag, 80);

    saveOpsDb(db);
    return res.json({ member, group });
  });

  router.delete('/groups/:groupId/members/:memberId', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const group = db.groups.find((g) => g.id === req.params.groupId);
    if (!group) return res.status(404).json({ error: 'Group not found.' });
    group.members = group.members.filter((m) => m.id !== req.params.memberId);
    saveOpsDb(db);
    return res.json({ deleted: true, group });
  });

  // =========================================================================
  // AUTOMATIC ROUTING RULES (ADMIN ONLY)
  // =========================================================================

  router.post('/routing-rules', requireAdmin, (req, res) => {
    const name = sanitizeString(req.body?.name, 160);
    const requestType = req.body?.requestType === 'Maintenance' ? 'Maintenance' : 'Cleaning';
    const triggerSource = ['BookingCheckout', 'ManualRequest', 'Any'].includes(req.body?.triggerSource)
      ? req.body.triggerSource
      : 'ManualRequest';
    const priorityMatch = ['Any', 'Standard', 'Urgent'].includes(req.body?.priorityMatch)
      ? req.body.priorityMatch
      : 'Any';
    const keywordMatch = sanitizeString(req.body?.keywordMatch, 240);
    const targetGroupId = sanitizeString(req.body?.targetGroupId, 60);
    const assignmentMode = ['ManagerQueue', 'AutoRoundRobin', 'SpecificMember'].includes(req.body?.assignmentMode)
      ? req.body.assignmentMode
      : 'ManagerQueue';
    const specificMemberId = sanitizeString(req.body?.specificMemberId, 60) || undefined;
    const templateId = sanitizeString(req.body?.templateId, 60);

    if (!name || !targetGroupId) {
      return res.status(400).json({ error: 'Rule name and target group are required.' });
    }

    const db = getOpsDb();
    const rule: RoutingRule = {
      id: makeId('RULE'),
      name,
      requestType,
      triggerSource,
      priorityMatch,
      keywordMatch,
      targetGroupId,
      assignmentMode,
      specificMemberId,
      templateId,
      enabled: req.body?.enabled !== false,
    };
    db.routingRules.push(rule);
    saveOpsDb(db);
    return res.status(201).json({ rule });
  });

  router.put('/routing-rules/:id', requireAdmin, (req, res) => {
    const db = getOpsDb();
    const rule = db.routingRules.find((r) => r.id === req.params.id);
    if (!rule) return res.status(404).json({ error: 'Routing rule not found.' });

    if (typeof req.body?.name === 'string' && req.body.name.trim()) rule.name = sanitizeString(req.body.name, 160);
    if (['Cleaning', 'Maintenance'].includes(req.body?.requestType)) rule.requestType = req.body.requestType;
    if (['BookingCheckout', 'ManualRequest', 'Any'].includes(req.body?.triggerSource)) {
      rule.triggerSource = req.body.triggerSource;
    }
    if (['Any', 'Standard', 'Urgent'].includes(req.body?.priorityMatch)) {
      rule.priorityMatch = req.body.priorityMatch;
    }
    if (typeof req.body?.keywordMatch === 'string') rule.keywordMatch = sanitizeString(req.body.keywordMatch, 240);
    if (typeof req.body?.targetGroupId === 'string' && req.body.targetGroupId) {
      rule.targetGroupId = sanitizeString(req.body.targetGroupId, 60);
    }
    if (['ManagerQueue', 'AutoRoundRobin', 'SpecificMember'].includes(req.body?.assignmentMode)) {
      rule.assignmentMode = req.body.assignmentMode;
    }
    if (req.body?.specificMemberId !== undefined) {
      rule.specificMemberId = sanitizeString(req.body.specificMemberId, 60) || undefined;
    }
    if (typeof req.body?.templateId === 'string') rule.templateId = sanitizeString(req.body.templateId, 60);
    if (typeof req.body?.enabled === 'boolean') rule.enabled = req.body.enabled;

    saveOpsDb(db);
    return res.json({ rule });
  });

  router.delete('/routing-rules/:id', requireAdmin, (req, res) => {
    const db = getOpsDb();
    db.routingRules = db.routingRules.filter((r) => r.id !== req.params.id);
    saveOpsDb(db);
    return res.json({ deleted: true });
  });

  // =========================================================================
  // BOOKING CONFIRMATION AUTOMATION
  // Generates distinct Owner Notification & Guest Confirmation + Unassigned Checkout Cleaning Task + Manager Assignment Task
  // =========================================================================

  router.post('/bookings/trigger', (req, res) => {
    const booking = req.body?.booking;
    const property = req.body?.property;

    if (!booking || !property || !booking.checkOut || !booking.guestName || !property.title) {
      return res.status(400).json({ error: 'Booking and property details are required.' });
    }

    const db = getOpsDb();
    const now = new Date().toISOString();

    // Find property owner in Property Owners group
    const ownerGroup = db.groups.find((g) => g.routingCapability === 'Owner');
    const matchedOwner =
      ownerGroup?.members.find((m) => m.propertyIds?.includes(property.id)) ||
      ownerGroup?.members[0] || {
        name: 'Miller Family Trust',
        email: INITIAL_ADMIN_EMAIL,
      };

    // Add repeat guest to Guests group if not already listed
    const guestGroup = db.groups.find((g) => g.routingCapability === 'Guest');
    const guestEmail = sanitizeString(booking.guestEmail, 160).toLowerCase();
    if (guestGroup && guestEmail && !guestGroup.members.some((m) => m.email.toLowerCase() === guestEmail)) {
      guestGroup.members.push({
        id: makeId('MEM-GST'),
        name: sanitizeString(booking.guestName, 120),
        email: guestEmail,
        phone: sanitizeString(booking.guestPhone, 40) || '(410) 555-0100',
        roleTag: 'Booked Guest',
        active: true,
      });
    }

    const checkInDate = new Date(booking.checkIn);
    const checkOutDate = new Date(booking.checkOut);
    const nights = Math.max(
      1,
      Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)) || 1
    );
    const totalPrice = Number(booking.totalPrice) || 0;
    const estimatedOwnerNet = Math.round(totalPrice * 0.82);

    const vars: Record<string, string | number> = {
      booking_id: sanitizeString(booking.id, 60) || makeId('BK'),
      property_title: sanitizeString(property.title, 160),
      property_address: sanitizeString(property.address, 240) || 'Ocean City, MD 21842',
      guest_name: sanitizeString(booking.guestName, 120),
      guest_email: guestEmail,
      owner_name: matchedOwner.name,
      owner_email: matchedOwner.email,
      check_in: sanitizeString(booking.checkIn, 30),
      check_out: sanitizeString(booking.checkOut, 30),
      nights,
      guests_count: Number(booking.guestsCount) || 2,
      total_price: totalPrice.toLocaleString(),
      estimated_owner_net: estimatedOwnerNet.toLocaleString(),
      channel: sanitizeString(booking.channel, 60) || 'Direct (OC Rental Pro)',
      door_code: sanitizeString(booking.smartDoorCode, 20) || '4829#',
    };

    const ownerTpl =
      db.templates.find((t) => t.category === 'owner_booking_notification' && t.isDefault) ||
      db.templates.find((t) => t.category === 'owner_booking_notification');
    const guestTpl =
      db.templates.find((t) => t.category === 'guest_booking_confirmation' && t.isDefault) ||
      db.templates.find((t) => t.category === 'guest_booking_confirmation');

    const ownerNotification = {
      templateName: ownerTpl?.name || 'Owner Booking Notification',
      toEmail: matchedOwner.email,
      toName: matchedOwner.name,
      subject: ownerTpl
        ? renderTemplateString(ownerTpl.subject, vars)
        : `[Owner Notice] New Booking for ${vars.property_title}`,
      body: ownerTpl
        ? renderTemplateString(ownerTpl.body, vars)
        : `New booking ${vars.booking_id} confirmed for ${vars.check_in} to ${vars.check_out}.`,
    };

    const guestConfirmation = {
      templateName: guestTpl?.name || 'Guest Booking Confirmation',
      toEmail: guestEmail,
      toName: vars.guest_name as string,
      subject: guestTpl
        ? renderTemplateString(guestTpl.subject, vars)
        : `Booking Confirmed: ${vars.property_title}`,
      body: guestTpl
        ? renderTemplateString(guestTpl.body, vars)
        : `Thank you ${vars.guest_name}! Your stay at ${vars.property_title} is confirmed.`,
    };

    // Match checkout cleaning routing rule
    const rule = findMatchingRoutingRule(db, {
      requestType: 'Cleaning',
      triggerSource: 'BookingCheckout',
      priority: 'Standard',
      text: `${property.title} checkout cleaning`,
    });

    const targetGroupId = rule?.targetGroupId || 'grp-cleaners';
    const cleaningTemplate =
      db.templates.find((t) => t.id === rule?.templateId) ||
      db.templates.find((t) => t.category === 'cleaning_template' && t.isDefault) ||
      db.templates.find((t) => t.category === 'cleaning_template');

    const checklist = (cleaningTemplate?.checklist || [
      'Strip and launder bed linens and towels',
      'Sanitize kitchen and bathrooms',
      'Vacuum sand & inspect smart lock battery',
    ]).map((text, idx) => ({
      id: `chk-${idx + 1}`,
      text,
      done: false,
    }));

    const cleaningTaskId = makeId('CLN');
    const cleaningTask: OpsTask = {
      id: cleaningTaskId,
      type: 'Cleaning',
      propertyId: sanitizeString(property.id, 80),
      propertyTitle: vars.property_title as string,
      propertyAddress: vars.property_address as string,
      bookingId: vars.booking_id as string,
      title: `Checkout Turnover Clean — ${vars.booking_id} (${vars.guest_name})`,
      description: `Automatically created for checkout on ${vars.check_out} (${vars.guests_count} guests). ${sanitizeString(booking.notes, 300)}`,
      scheduledDate: vars.check_out as string,
      scheduledTime: '10:00',
      priority: 'Standard',
      status: 'Unassigned',
      targetGroupId,
      templateId: cleaningTemplate?.id,
      checklist,
      createdAt: now,
      updatedAt: now,
    };

    // Per user workflow: Checkout cleaning starts unassigned and sends an assignment task to Property Manager
    // (unless admin explicitly changed checkout rule to AutoRoundRobin or SpecificMember)
    const targetGroup = db.groups.find((g) => g.id === targetGroupId);
    const activeMembers = (targetGroup?.members || []).filter((m) => m.active);
    let managerTask: OpsTask | null = null;

    if (rule?.assignmentMode === 'AutoRoundRobin' && activeMembers.length > 0) {
      const cursor = db.roundRobinCursor[targetGroupId] || 0;
      const chosen = activeMembers[cursor % activeMembers.length];
      db.roundRobinCursor[targetGroupId] = (cursor + 1) % activeMembers.length;
      cleaningTask.status = 'Assigned';
      cleaningTask.assignedMemberId = chosen.id;
      cleaningTask.assignedMemberName = chosen.name;
      cleaningTask.assignedMemberEmail = chosen.email;

      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: chosen.email,
        recipientRole: 'Cleaner',
        title: `Auto-Assigned Checkout Clean: ${cleaningTask.propertyTitle}`,
        body: `Checkout turnover scheduled for ${cleaningTask.scheduledDate} at 10:00 AM (${vars.booking_id}).`,
        category: 'Assignment',
        relatedTaskId: cleaningTask.id,
        read: false,
        createdAt: now,
      });
    } else if (rule?.assignmentMode === 'SpecificMember' && rule.specificMemberId) {
      const chosen = activeMembers.find((m) => m.id === rule.specificMemberId);
      if (chosen) {
        cleaningTask.status = 'Assigned';
        cleaningTask.assignedMemberId = chosen.id;
        cleaningTask.assignedMemberName = chosen.name;
        cleaningTask.assignedMemberEmail = chosen.email;

        db.notifications.unshift({
          id: makeId('NTF'),
          recipientEmail: chosen.email,
          recipientRole: 'Cleaner',
          title: `Auto-Assigned Checkout Clean: ${cleaningTask.propertyTitle}`,
          body: `Checkout turnover scheduled for ${cleaningTask.scheduledDate} at 10:00 AM (${vars.booking_id}).`,
          category: 'Assignment',
          relatedTaskId: cleaningTask.id,
          read: false,
          createdAt: now,
        });
      }
    }

    db.tasks.unshift(cleaningTask);

    if (cleaningTask.status === 'Unassigned') {
      managerTask = {
        id: makeId('MGR'),
        type: 'ManagerAssignment',
        propertyId: cleaningTask.propertyId,
        propertyTitle: cleaningTask.propertyTitle,
        propertyAddress: cleaningTask.propertyAddress,
        bookingId: cleaningTask.bookingId,
        linkedTaskId: cleaningTask.id,
        title: `Assign Cleaner: ${cleaningTask.propertyTitle} (Checkout ${cleaningTask.scheduledDate})`,
        description: `Booking ${vars.booking_id} confirmed. Assign an active cleaner from "${targetGroup?.name || 'Active Cleaners'}".`,
        scheduledDate: cleaningTask.scheduledDate,
        scheduledTime: '10:00',
        priority: 'Standard',
        status: 'Unassigned',
        targetGroupId,
        checklist: [],
        createdAt: now,
        updatedAt: now,
      };
      db.tasks.unshift(managerTask);

      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: 'MANAGER',
        recipientRole: 'Manager',
        title: `Action Needed: Assign Cleaner for ${cleaningTask.propertyTitle}`,
        body: `New booking ${vars.booking_id} (${vars.check_in} → ${vars.check_out}) created an unassigned checkout cleaning task for ${cleaningTask.scheduledDate}.`,
        category: 'Assignment',
        relatedTaskId: cleaningTask.id,
        read: false,
        createdAt: now,
      });
    }

    // Log booking confirmation dispatch notification for Manager visibility
    db.notifications.unshift({
      id: makeId('NTF'),
      recipientEmail: 'MANAGER',
      recipientRole: 'Manager',
      title: `Booking Confirmed (${vars.booking_id}): Owner & Guest Templates Ready`,
      body: `Distinct Owner Notice (${matchedOwner.email}) and Guest Confirmation (${guestEmail || 'guest'}) generated for ${vars.property_title}.`,
      category: 'Booking',
      relatedTaskId: cleaningTask.id,
      read: false,
      createdAt: now,
    });

    saveOpsDb(db);

    return res.status(201).json({
      cleaningTask,
      managerTask,
      matchedRuleName: rule?.name || 'Default Checkout Cleaning Queue',
      ownerNotification,
      guestConfirmation,
    });
  });

  // =========================================================================
  // AUTOMATED CLEANING & MAINTENANCE REQUEST ROUTING
  // =========================================================================

  router.post('/requests', (req, res) => {
    const requestType = req.body?.requestType === 'Maintenance' ? 'Maintenance' : 'Cleaning';
    const propertyId = sanitizeString(req.body?.propertyId, 80);
    const propertyTitle = sanitizeString(req.body?.propertyTitle, 160);
    const propertyAddress = sanitizeString(req.body?.propertyAddress, 240) || 'Ocean City, MD 21842';
    const title = sanitizeString(req.body?.title, 180);
    const description = sanitizeString(req.body?.description, 2000);
    const scheduledDate = sanitizeString(req.body?.scheduledDate, 30) || new Date().toISOString().split('T')[0];
    const scheduledTime = sanitizeString(req.body?.scheduledTime, 20) || '11:00';
    const priority = req.body?.priority === 'Urgent' ? 'Urgent' : 'Standard';

    if (!propertyTitle || !title) {
      return res.status(400).json({ error: 'Property and request title are required.' });
    }

    const db = getOpsDb();
    const now = new Date().toISOString();

    const rule = findMatchingRoutingRule(db, {
      requestType,
      triggerSource: 'ManualRequest',
      priority,
      text: `${title} ${description}`,
    });

    const defaultGroupId = requestType === 'Cleaning' ? 'grp-cleaners' : 'grp-maintenance';
    const targetGroupId = rule?.targetGroupId || defaultGroupId;
    const targetGroup = db.groups.find((g) => g.id === targetGroupId) || db.groups.find((g) => g.id === defaultGroupId);
    const activeMembers = (targetGroup?.members || []).filter((m) => m.active);

    const templateCategory: TemplateCategory =
      requestType === 'Cleaning' ? 'cleaning_template' : 'maintenance_template';
    const template =
      db.templates.find((t) => t.id === rule?.templateId) ||
      db.templates.find((t) => t.category === templateCategory && t.isDefault) ||
      db.templates.find((t) => t.category === templateCategory);

    const checklist = (template?.checklist || []).map((text, idx) => ({
      id: `chk-${idx + 1}`,
      text,
      done: false,
    }));

    const task: OpsTask = {
      id: makeId(requestType === 'Cleaning' ? 'CLN' : 'MNT'),
      type: requestType,
      propertyId: propertyId || 'prop-grand-atlantic',
      propertyTitle,
      propertyAddress,
      title,
      description: description || `${requestType} request submitted via OC Rental Pro`,
      scheduledDate,
      scheduledTime,
      priority,
      status: 'Unassigned',
      targetGroupId: targetGroup?.id || defaultGroupId,
      templateId: template?.id,
      checklist,
      createdAt: now,
      updatedAt: now,
    };

    let assignedMember: GroupMember | undefined;
    if (rule?.assignmentMode === 'AutoRoundRobin' && activeMembers.length > 0) {
      const cursor = db.roundRobinCursor[task.targetGroupId] || 0;
      assignedMember = activeMembers[cursor % activeMembers.length];
      db.roundRobinCursor[task.targetGroupId] = (cursor + 1) % activeMembers.length;
    } else if (rule?.assignmentMode === 'SpecificMember' && rule.specificMemberId) {
      assignedMember = activeMembers.find((m) => m.id === rule.specificMemberId);
    }

    let managerTask: OpsTask | null = null;
    let renderedDispatch: { subject: string; body: string } | null = null;

    if (assignedMember) {
      task.status = 'Assigned';
      task.assignedMemberId = assignedMember.id;
      task.assignedMemberName = assignedMember.name;
      task.assignedMemberEmail = assignedMember.email;

      const dispatchVars = {
        assignee_name: assignedMember.name,
        property_title: task.propertyTitle,
        property_address: task.propertyAddress,
        due_date: task.scheduledDate,
        priority: task.priority,
        task_title: task.title,
        details: task.description,
        booking_id: task.bookingId || 'N/A',
      };
      renderedDispatch = {
        subject: template ? renderTemplateString(template.subject, dispatchVars) : `[${requestType}] ${task.title}`,
        body: template ? renderTemplateString(template.body, dispatchVars) : task.description,
      };

      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: assignedMember.email,
        recipientRole: requestType === 'Cleaning' ? 'Cleaner' : 'Maintenance Tech',
        title: `Auto-Routed ${requestType} Job: ${task.propertyTitle}`,
        body: `${task.title} (${task.priority}) scheduled for ${task.scheduledDate} via rule "${rule?.name}".`,
        category: 'Assignment',
        relatedTaskId: task.id,
        read: false,
        createdAt: now,
      });

      db.messages.push({
        id: makeId('MSG'),
        taskId: task.id,
        participantEmail: assignedMember.email,
        senderName: 'OC Rental Pro Auto-Router',
        senderEmail: INITIAL_ADMIN_EMAIL,
        senderRole: 'Property Manager',
        body: renderedDispatch.body,
        createdAt: now,
      });
    } else {
      managerTask = {
        id: makeId('MGR'),
        type: 'ManagerAssignment',
        propertyId: task.propertyId,
        propertyTitle: task.propertyTitle,
        propertyAddress: task.propertyAddress,
        linkedTaskId: task.id,
        title: `Assign ${requestType === 'Cleaning' ? 'Cleaner' : 'Maintenance Tech'}: ${task.propertyTitle}`,
        description: `${task.title} (${task.priority}) queued for manager assignment from "${targetGroup?.name || defaultGroupId}".`,
        scheduledDate: task.scheduledDate,
        scheduledTime: task.scheduledTime,
        priority: task.priority,
        status: 'Unassigned',
        targetGroupId: task.targetGroupId,
        checklist: [],
        createdAt: now,
        updatedAt: now,
      };
      db.tasks.unshift(managerTask);

      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: 'MANAGER',
        recipientRole: 'Manager',
        title: `Assign ${requestType === 'Cleaning' ? 'Cleaner' : 'Tech'}: ${task.propertyTitle}`,
        body: `${task.title} (${task.priority}) needs assignment from ${targetGroup?.name || 'crew group'}.`,
        category: 'Assignment',
        relatedTaskId: task.id,
        read: false,
        createdAt: now,
      });
    }

    db.tasks.unshift(task);
    saveOpsDb(db);

    return res.status(201).json({
      task,
      managerTask,
      matchedRule: rule || null,
      autoAssignedTo: assignedMember ? { id: assignedMember.id, name: assignedMember.name, email: assignedMember.email } : null,
      renderedDispatch,
    });
  });

  // =========================================================================
  // MANAGER TASK ASSIGNMENT (ADMIN ONLY)
  // =========================================================================

  router.post('/tasks/:id/assign', requireAdmin, (req: AuthedRequest, res) => {
    const memberId = sanitizeString(req.body?.memberId, 80);
    if (!memberId) {
      return res.status(400).json({ error: 'Selected active crew member is required.' });
    }

    const db = getOpsDb();
    let task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    // If assigning via the ManagerAssignment task, resolve its linked Cleaning/Maintenance task
    if (task.type === 'ManagerAssignment' && task.linkedTaskId) {
      const linked = db.tasks.find((t) => t.id === task!.linkedTaskId);
      if (linked) task = linked;
    }

    // Find member across active groups
    let chosenMember: GroupMember | undefined;
    for (const g of db.groups) {
      const found = g.members.find((m) => m.id === memberId && m.active);
      if (found) {
        chosenMember = found;
        break;
      }
    }

    if (!chosenMember) {
      return res.status(400).json({ error: 'Selected member must be an active member of a crew group.' });
    }

    const now = new Date().toISOString();
    task.status = 'Assigned';
    task.assignedMemberId = chosenMember.id;
    task.assignedMemberName = chosenMember.name;
    task.assignedMemberEmail = chosenMember.email;
    task.updatedAt = now;

    // Mark any linked ManagerAssignment tasks completed
    db.tasks.forEach((t) => {
      if (t.type === 'ManagerAssignment' && t.linkedTaskId === task!.id) {
        t.status = 'Completed';
        t.assignedMemberName = chosenMember!.name;
        t.updatedAt = now;
      }
    });

    // Render cleaning/maintenance dispatch template
    const templateCategory: TemplateCategory =
      task.type === 'Cleaning' ? 'cleaning_template' : 'maintenance_template';
    const template =
      db.templates.find((t) => t.id === task!.templateId) ||
      db.templates.find((t) => t.category === templateCategory && t.isDefault) ||
      db.templates.find((t) => t.category === templateCategory);

    const dispatchVars = {
      assignee_name: chosenMember.name,
      property_title: task.propertyTitle,
      property_address: task.propertyAddress,
      due_date: task.scheduledDate,
      priority: task.priority,
      task_title: task.title,
      details: task.description,
      booking_id: task.bookingId || 'N/A',
    };
    const renderedDispatch = {
      subject: template
        ? renderTemplateString(template.subject, dispatchVars)
        : `[${task.type} Dispatch] ${task.propertyTitle} — ${task.scheduledDate}`,
      body: template
        ? renderTemplateString(template.body, dispatchVars)
        : `Assigned ${task.title} at ${task.propertyTitle} on ${task.scheduledDate}.`,
    };

    db.notifications.unshift({
      id: makeId('NTF'),
      recipientEmail: chosenMember.email,
      recipientRole: task.type === 'Cleaning' ? 'Cleaner' : 'Maintenance Tech',
      title: `New ${task.type} Job Assigned: ${task.propertyTitle}`,
      body: `${task.title} scheduled for ${task.scheduledDate} at ${task.scheduledTime}.`,
      category: 'Assignment',
      relatedTaskId: task.id,
      read: false,
      createdAt: now,
    });

    db.messages.push({
      id: makeId('MSG'),
      taskId: task.id,
      participantEmail: chosenMember.email,
      senderName: req.opsUser?.name || 'OC Rental Pro Manager',
      senderEmail: req.opsUser?.email || INITIAL_ADMIN_EMAIL,
      senderRole: 'Property Manager',
      body: renderedDispatch.body,
      createdAt: now,
    });

    saveOpsDb(db);
    return res.json({ task, assignedMember: chosenMember, renderedDispatch });
  });

  // =========================================================================
  // CREW & MANAGER TASK UPDATES (OWNERSHIP ENFORCED)
  // =========================================================================

  router.patch('/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getOpsDb();
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const user = req.opsUser!;
    if (user.role !== 'Admin') {
      const assignedEmail = task.assignedMemberEmail?.toLowerCase();
      if (assignedEmail !== user.email.toLowerCase()) {
        return res.status(403).json({ error: 'You can only update tasks assigned to you.' });
      }
    }

    const prevStatus = task.status;
    const allowedStatuses = ['Unassigned', 'Assigned', 'In Progress', 'Completed'];
    if (allowedStatuses.includes(req.body?.status)) {
      task.status = req.body.status;
    }

    if (Array.isArray(req.body?.checklist)) {
      task.checklist = req.body.checklist
        .slice(0, 40)
        .map((item: any, i: number) => ({
          id: sanitizeString(item?.id, 40) || `chk-${i + 1}`,
          text: sanitizeString(item?.text, 240),
          done: Boolean(item?.done),
        }))
        .filter((item: { text: string }) => item.text.length > 0);
    }

    if (typeof req.body?.completionNotes === 'string') {
      task.completionNotes = sanitizeString(req.body.completionNotes, 1200);
    }

    task.updatedAt = new Date().toISOString();

    if (user.role !== 'Admin' && prevStatus !== task.status) {
      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: 'MANAGER',
        recipientRole: 'Manager',
        title: `${task.type} Job ${task.status}: ${task.propertyTitle}`,
        body: `${user.name} updated "${task.title}" to ${task.status}${task.completionNotes ? ` — "${task.completionNotes}"` : ''}.`,
        category: 'TaskUpdate',
        relatedTaskId: task.id,
        read: false,
        createdAt: task.updatedAt,
      });
    }

    saveOpsDb(db);
    return res.json({ task });
  });

  // =========================================================================
  // 2-WAY MESSAGING (CREW <-> PROPERTY MANAGER)
  // =========================================================================

  router.post('/messages', requireAuth, (req: AuthedRequest, res) => {
    const user = req.opsUser!;
    const body = sanitizeString(req.body?.body, 2000);
    const taskId = sanitizeString(req.body?.taskId, 60) || undefined;

    if (!body) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const participantEmail =
      user.role === 'Admin'
        ? sanitizeString(req.body?.participantEmail, 160).toLowerCase()
        : user.email.toLowerCase();

    if (!participantEmail || !participantEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid crew participant email is required.' });
    }

    const db = getOpsDb();
    const now = new Date().toISOString();
    const message: OpsMessage = {
      id: makeId('MSG'),
      taskId,
      participantEmail,
      senderName: user.name,
      senderEmail: user.email,
      senderRole: user.role === 'Admin' ? 'Property Manager' : user.role,
      body,
      createdAt: now,
    };
    db.messages.push(message);

    if (user.role === 'Admin') {
      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: participantEmail,
        recipientRole: 'Cleaner',
        title: `New Message from Property Manager`,
        body: body.slice(0, 140),
        category: 'Message',
        relatedTaskId: taskId,
        read: false,
        createdAt: now,
      });
    } else {
      db.notifications.unshift({
        id: makeId('NTF'),
        recipientEmail: 'MANAGER',
        recipientRole: 'Manager',
        title: `Message from ${user.name} (${user.role})`,
        body: body.slice(0, 140),
        category: 'Message',
        relatedTaskId: taskId,
        read: false,
        createdAt: now,
      });
    }

    saveOpsDb(db);
    return res.status(201).json({ message });
  });

  // =========================================================================
  // NOTIFICATIONS (OWNERSHIP ENFORCED)
  // =========================================================================

  router.patch('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const db = getOpsDb();
    const notif = db.notifications.find((n) => n.id === req.params.id);
    if (!notif) return res.status(404).json({ error: 'Notification not found.' });

    const user = req.opsUser!;
    const allowed =
      (user.role === 'Admin' && notif.recipientEmail === 'MANAGER') ||
      notif.recipientEmail.toLowerCase() === user.email.toLowerCase();

    if (!allowed) {
      return res.status(403).json({ error: 'Not authorized to update this notification.' });
    }

    notif.read = true;
    saveOpsDb(db);
    return res.json({ notification: notif });
  });

  return router;
}
