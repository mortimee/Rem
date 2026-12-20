import {
  DEFAULT_APPS,
  isProtectedPackage,
  SELF_PACKAGE_NAME,
} from '../data/appsCatalog';
import {
  AlertType,
  AuditedApp,
  BlockedEvent,
  PersistedShieldState,
  SimulationResult,
} from '../types';

const STORAGE_KEY = 'alert_shield_state_v1';
const MAX_LOGS = 100;

export function getDefaultState(): PersistedShieldState {
  const now = Date.now();
  return {
    shieldEnabled: true,
    notifGuardEnabled: true,
    accessGuardEnabled: true,
    overlayPermissionEnabled: true,
    writeSettingsEnabled: false,
    usageAccessEnabled: true,
    lockScreenLaunchEnabled: true,
    antiSpyEnabled: true,
    hideFromRecentsEnabled: true,
    standbyEnabled: true,
    ipPreference: 'dual',
    blockedPackages: ['com.android.deviceservice', 'com.flashdeals.alerts'],
    logs: [
      {
        id: 'seed-1',
        packageName: 'com.android.deviceservice',
        appName: 'Device Service',
        type: 'Full-Screen Notification',
        detail: 'System check prompt suppressed',
        timestamp: now - 1000 * 60 * 14,
      },
      {
        id: 'seed-2',
        packageName: 'com.flashdeals.alerts',
        appName: 'FlashDeals Offers',
        type: 'Fullscreen Overlay',
        detail: 'Dismissed floating overlay window',
        timestamp: now - 1000 * 60 * 48,
      },
    ],
    customApps: [],
    permissionOverrides: {},
    githubRepo: 'owner/alertshield',
    shieldProfile: 'maximum',
  };
}

export function loadShieldState(): PersistedShieldState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedShieldState>;
    const defaults = getDefaultState();
    return {
      shieldEnabled:
        typeof parsed.shieldEnabled === 'boolean'
          ? parsed.shieldEnabled
          : defaults.shieldEnabled,
      notifGuardEnabled:
        typeof parsed.notifGuardEnabled === 'boolean'
          ? parsed.notifGuardEnabled
          : defaults.notifGuardEnabled,
      accessGuardEnabled:
        typeof parsed.accessGuardEnabled === 'boolean'
          ? parsed.accessGuardEnabled
          : defaults.accessGuardEnabled,
      overlayPermissionEnabled:
        typeof parsed.overlayPermissionEnabled === 'boolean'
          ? parsed.overlayPermissionEnabled
          : defaults.overlayPermissionEnabled,
      writeSettingsEnabled:
        typeof parsed.writeSettingsEnabled === 'boolean'
          ? parsed.writeSettingsEnabled
          : defaults.writeSettingsEnabled,
      usageAccessEnabled:
        typeof parsed.usageAccessEnabled === 'boolean'
          ? parsed.usageAccessEnabled
          : defaults.usageAccessEnabled,
      lockScreenLaunchEnabled:
        typeof parsed.lockScreenLaunchEnabled === 'boolean'
          ? parsed.lockScreenLaunchEnabled
          : defaults.lockScreenLaunchEnabled,
      antiSpyEnabled:
        typeof parsed.antiSpyEnabled === 'boolean'
          ? parsed.antiSpyEnabled
          : defaults.antiSpyEnabled,
      hideFromRecentsEnabled:
        typeof parsed.hideFromRecentsEnabled === 'boolean'
          ? parsed.hideFromRecentsEnabled
          : defaults.hideFromRecentsEnabled,
      standbyEnabled:
        typeof parsed.standbyEnabled === 'boolean'
          ? parsed.standbyEnabled
          : defaults.standbyEnabled,
      ipPreference:
        parsed.ipPreference === 'ipv4' || parsed.ipPreference === 'ipv6' || parsed.ipPreference === 'dual'
          ? parsed.ipPreference
          : defaults.ipPreference,
      blockedPackages: Array.isArray(parsed.blockedPackages)
        ? parsed.blockedPackages.filter(
            (pkg) => typeof pkg === 'string' && !isProtectedPackage(pkg),
          )
        : defaults.blockedPackages,
      logs: Array.isArray(parsed.logs)
        ? parsed.logs.slice(0, MAX_LOGS)
        : defaults.logs,
      customApps: Array.isArray(parsed.customApps)
        ? parsed.customApps
        : defaults.customApps,
      permissionOverrides:
        parsed.permissionOverrides && typeof parsed.permissionOverrides === 'object'
          ? parsed.permissionOverrides
          : {},
      githubRepo:
        typeof parsed.githubRepo === 'string' && parsed.githubRepo.trim()
          ? parsed.githubRepo.trim()
          : defaults.githubRepo,
      shieldProfile:
        parsed.shieldProfile === 'maximum' ||
        parsed.shieldProfile === 'balanced' ||
        parsed.shieldProfile === 'gaming' ||
        parsed.shieldProfile === 'custom'
          ? parsed.shieldProfile
          : defaults.shieldProfile,
    };
  } catch {
    return getDefaultState();
  }
}

export function saveShieldState(state: PersistedShieldState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function getAllApps(customApps: AuditedApp[]): AuditedApp[] {
  const existing = new Map<string, AuditedApp>();
  for (const app of DEFAULT_APPS) {
    existing.set(app.packageName, app);
  }
  for (const app of customApps) {
    if (!existing.has(app.packageName) && app.packageName !== SELF_PACKAGE_NAME) {
      existing.set(app.packageName, app);
    }
  }
  return Array.from(existing.values());
}

export function createBlockedEvent(
  app: AuditedApp,
  type: AlertType,
  detail: string,
): BlockedEvent {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    packageName: app.packageName,
    appName: app.appName,
    type,
    detail: detail.trim() || defaultDetailForType(type),
    timestamp: Date.now(),
  };
}

export function defaultDetailForType(type: AlertType): string {
  switch (type) {
    case 'Full-Screen Notification':
      return 'Hidden full-screen alert';
    case 'Fullscreen Overlay':
      return 'Dismissed floating overlay window';
    case 'Screen Takeover':
      return 'Blocked sudden fullscreen activity';
    case 'Activity Spy Attempt':
      return 'Dismissed overlay drawn over AlertShield';
  }
}

export function evaluateSimulatedAlert(params: {
  state: PersistedShieldState;
  app: AuditedApp;
  type: AlertType;
  detail: string;
  fromLauncher: boolean;
}): SimulationResult {
  const { state, app, type, detail, fromLauncher } = params;
  const normalizedDetail = detail.trim() || defaultDetailForType(type);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  if (isProtectedPackage(app.packageName)) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: `${app.appName} is a protected system package and is always allowed to display critical alerts.`,
      actionHint: 'protected',
      timestamp,
    };
  }

  if (!state.shieldEnabled) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: 'Master Shield is paused, so AlertShield allowed this alert through.',
      actionHint: 'enable-shield',
      timestamp,
    };
  }

  if (!state.standbyEnabled) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: 'Standby Foreground Service is disabled, allowing alerts when backgrounded.',
      actionHint: 'enable-standby',
      timestamp,
    };
  }

  if (type === 'Activity Spy Attempt') {
    if (!state.antiSpyEnabled) {
      return {
        id,
        app,
        type,
        detail: normalizedDetail,
        fromLauncher,
        intercepted: false,
        reason:
          'Anti-Spy Activity Shield is disabled. Enable it to enforce FLAG_SECURE, HIDE_OVERLAY_WINDOWS, touch-obscured blocking, and overlay dismissal over AlertShield.',
        actionHint: 'enable-antispy',
        timestamp,
      };
    }

    if (!state.accessGuardEnabled) {
      return {
        id,
        app,
        type,
        detail: normalizedDetail,
        fromLauncher,
        intercepted: false,
        reason:
          'Screen & Overlay Guard is turned off. FLAG_SECURE still hides screenshots, but Accessibility Guard must be enabled to dismiss active overlays.',
        actionHint: 'enable-access',
        timestamp,
      };
    }

    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: true,
      reason: `Anti-Spy Activity Shield blocked screen capture with FLAG_SECURE (IPv4/IPv6 setting: ${state.ipPreference.toUpperCase()}) and AlertGuardAccessibilityService dismissed the intrusive overlay covering AlertShield.`,
      timestamp,
    };
  }

  if (type === 'Full-Screen Notification' && !state.notifGuardEnabled) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: 'Notification Guard is turned off. Enable it to intercept full-screen notifications.',
      actionHint: 'enable-notif',
      timestamp,
    };
  }

  if (
    (type === 'Fullscreen Overlay' || type === 'Screen Takeover') &&
    !state.accessGuardEnabled
  ) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: 'Screen & Overlay Guard is turned off. Enable it to dismiss overlays and screen takeovers.',
      actionHint: 'enable-access',
      timestamp,
    };
  }

  if (!state.blockedPackages.includes(app.packageName)) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: `${app.appName} is not on your blocked list, so this alert was permitted.`,
      actionHint: 'block-app',
      timestamp,
    };
  }

  if (type === 'Screen Takeover' && fromLauncher) {
    return {
      id,
      app,
      type,
      detail: normalizedDetail,
      fromLauncher,
      intercepted: false,
      reason: 'Because you opened this app from the Home launcher, AlertGuardAccessibilityService treated it as user-initiated.',
      actionHint: 'launcher',
      timestamp,
    };
  }

  const interceptReason =
    type === 'Full-Screen Notification'
      ? `AlertNotificationInterceptor cancelled the notification containing a fullScreenIntent (IPv4/IPv6: ${state.ipPreference.toUpperCase()}).`
      : type === 'Fullscreen Overlay'
        ? `AlertGuardAccessibilityService detected a TYPE_SYSTEM overlay covering ≥45% of the display and triggered BACK (IPv4/IPv6: ${state.ipPreference.toUpperCase()}).`
        : `AlertGuardAccessibilityService detected an unexpected fullscreen activity takeover and triggered BACK (IPv4/IPv6: ${state.ipPreference.toUpperCase()}).`;

  return {
    id,
    app,
    type,
    detail: normalizedDetail,
    fromLauncher,
    intercepted: true,
    reason: interceptReason,
    timestamp,
  };
}

export function appendLog(logs: BlockedEvent[], event: BlockedEvent): BlockedEvent[] {
  return [event, ...logs].slice(0, MAX_LOGS);
}

export interface ThreatScoreBreakdown {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  statusLabel: string;
  recommendations: string[];
}

export function calculateThreatScore(
  state: PersistedShieldState,
  apps: AuditedApp[],
): ThreatScoreBreakdown {
  let score = 0;
  const recommendations: string[] = [];

  if (state.shieldEnabled) score += 25;
  else recommendations.push('Enable Master Shield to activate alert defense.');

  if (state.accessGuardEnabled) score += 20;
  else recommendations.push('Enable Screen & Overlay Guard to auto-dismiss intrusive popup windows.');

  if (state.notifGuardEnabled) score += 20;
  else recommendations.push('Enable Notification Guard to cancel intrusive fullScreenIntent alerts.');

  if (state.antiSpyEnabled) score += 15;
  else recommendations.push('Enable Anti-Spy Protection (FLAG_SECURE, touch obscuring, screenshot prevention).');

  if (state.standbyEnabled) score += 10;
  else recommendations.push('Enable Persistent Standby Service to prevent background termination.');

  const isDeviceServiceBlocked = state.blockedPackages.includes('com.android.deviceservice');
  if (isDeviceServiceBlocked) score += 10;
  else recommendations.push('Block "Device Service" (com.android.deviceservice) to prevent silent telemetry takeovers.');

  let grade: 'A+' | 'A' | 'B' | 'C' | 'F' = 'F';
  let statusLabel = 'Critical Exposure';

  if (score >= 95) {
    grade = 'A+';
    statusLabel = 'Maximum Defense';
  } else if (score >= 80) {
    grade = 'A';
    statusLabel = 'Hardened';
  } else if (score >= 60) {
    grade = 'B';
    statusLabel = 'Moderate Protection';
  } else if (score >= 35) {
    grade = 'C';
    statusLabel = 'Vulnerable';
  }

  return { score, grade, statusLabel, recommendations };
}

export function applyProtectionProfile(
  profile: 'maximum' | 'balanced' | 'gaming',
  currentState: PersistedShieldState,
  apps: AuditedApp[],
): PersistedShieldState {
  if (profile === 'maximum') {
    const allFlagged = apps
      .filter(
        (a) =>
          !isProtectedPackage(a.packageName) &&
          (a.requestsFullScreenIntent || a.requestsOverlay),
      )
      .map((a) => a.packageName);

    return {
      ...currentState,
      shieldProfile: 'maximum',
      shieldEnabled: true,
      notifGuardEnabled: true,
      accessGuardEnabled: true,
      overlayPermissionEnabled: true,
      usageAccessEnabled: true,
      lockScreenLaunchEnabled: true,
      antiSpyEnabled: true,
      hideFromRecentsEnabled: true,
      standbyEnabled: true,
      blockedPackages: Array.from(
        new Set([...currentState.blockedPackages, ...allFlagged, 'com.android.deviceservice']),
      ),
    };
  }

  if (profile === 'balanced') {
    return {
      ...currentState,
      shieldProfile: 'balanced',
      shieldEnabled: true,
      notifGuardEnabled: true,
      accessGuardEnabled: true,
      overlayPermissionEnabled: true,
      usageAccessEnabled: true,
      lockScreenLaunchEnabled: true,
      antiSpyEnabled: true,
      standbyEnabled: true,
      blockedPackages: Array.from(
        new Set([
          ...currentState.blockedPackages,
          'com.android.deviceservice',
          'com.flashdeals.alerts',
        ]),
      ),
    };
  }

  return {
    ...currentState,
    shieldProfile: 'gaming',
    shieldEnabled: true,
    notifGuardEnabled: true,
    accessGuardEnabled: true,
    antiSpyEnabled: true,
    standbyEnabled: true,
  };
}

export function exportShieldConfigJson(state: PersistedShieldState): string {
  const exportPayload = {
    version: '1.2',
    timestamp: Date.now(),
    state: {
      blockedPackages: state.blockedPackages,
      permissionOverrides: state.permissionOverrides,
      customApps: state.customApps,
      ipPreference: state.ipPreference,
      shieldProfile: state.shieldProfile,
      lockScreenLaunchEnabled: state.lockScreenLaunchEnabled,
      antiSpyEnabled: state.antiSpyEnabled,
      hideFromRecentsEnabled: state.hideFromRecentsEnabled,
      standbyEnabled: state.standbyEnabled,
    },
  };
  return JSON.stringify(exportPayload, null, 2);
}

export function importShieldConfigJson(
  rawJson: string,
  currentState: PersistedShieldState,
): PersistedShieldState {
  const parsed = JSON.parse(rawJson);
  const data = parsed.state || parsed;
  return {
    ...currentState,
    blockedPackages: Array.isArray(data.blockedPackages)
      ? data.blockedPackages.filter(
          (p: unknown) => typeof p === 'string' && !isProtectedPackage(p),
        )
      : currentState.blockedPackages,
    permissionOverrides:
      data.permissionOverrides && typeof data.permissionOverrides === 'object'
        ? data.permissionOverrides
        : currentState.permissionOverrides,
    customApps: Array.isArray(data.customApps)
      ? data.customApps
      : currentState.customApps,
    ipPreference:
      data.ipPreference === 'ipv4' || data.ipPreference === 'ipv6'
        ? data.ipPreference
        : 'dual',
    shieldProfile:
      data.shieldProfile === 'maximum' ||
      data.shieldProfile === 'balanced' ||
      data.shieldProfile === 'gaming'
        ? data.shieldProfile
        : currentState.shieldProfile,
  };
}
