import { useMemo, useState, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Shield,
  ShieldOff,
  Play,
  ArrowRight,
  BellOff,
  Layers,
  EyeOff,
  Zap,
  FolderArchive,
  Sparkles,
  Download,
  Upload,
  Check,
  ShieldCheck,
  Flame,
  Radio,
  FileCode,
} from 'lucide-react';
import { AlertType, AuditedApp, BlockedEvent, GuardSetupId, PersistedShieldState } from '../types';
import { formatTime } from '../data/appsCatalog';
import { downloadAlertShieldZip } from '../utils/zipDownloader';
import {
  calculateThreatScore,
  exportShieldConfigJson,
} from '../store/ruleRepository';
import { ToggleSwitch } from './ToggleSwitch';

interface ShieldViewProps {
  shieldEnabled: boolean;
  notifGuardEnabled: boolean;
  accessGuardEnabled: boolean;
  overlayPermissionEnabled: boolean;
  writeSettingsEnabled: boolean;
  usageAccessEnabled: boolean;
  lockScreenLaunchEnabled: boolean;
  antiSpyEnabled: boolean;
  hideFromRecentsEnabled: boolean;
  standbyEnabled: boolean;
  ipPreference: 'dual' | 'ipv4' | 'ipv6';
  blockedPackages: string[];
  logs: BlockedEvent[];
  apps: AuditedApp[];
  shieldProfile?: 'maximum' | 'balanced' | 'gaming' | 'custom';
  onToggleShield: (enabled: boolean) => void;
  onOpenGuardSetup: (guard: GuardSetupId) => void;
  onToggleGuard: (guard: GuardSetupId, enabled: boolean) => void;
  onTogglePolicy: (
    policy: 'lockScreen' | 'antiSpy' | 'hideRecents' | 'standby',
    enabled: boolean,
  ) => void;
  onSelectIpPreference: (pref: 'dual' | 'ipv4' | 'ipv6') => void;
  onSimulateAlert: (params: {
    packageName: string;
    type: AlertType;
    detail: string;
    fromLauncher: boolean;
  }) => void;
  onNavigateTab: (tab: 'apps' | 'logs') => void;
  onApplyProfile?: (profile: 'maximum' | 'balanced' | 'gaming') => void;
  onOptimizeAll?: () => void;
  onImportConfig?: (json: string) => void;
  currentState?: PersistedShieldState;
}

const ALERT_TYPES: AlertType[] = [
  'Full-Screen Notification',
  'Fullscreen Overlay',
  'Screen Takeover',
  'Activity Spy Attempt',
];

interface AttackPreset {
  id: string;
  name: string;
  targetPackage: string;
  type: AlertType;
  detail: string;
  badge: string;
}

const ATTACK_PRESETS: AttackPreset[] = [
  {
    id: 'device-service',
    name: 'Device Service Silent Hijack',
    targetPackage: 'com.android.deviceservice',
    type: 'Full-Screen Notification',
    detail: 'System health check prompt suppressed',
    badge: 'Critical Telemetry',
  },
  {
    id: 'adware-overlay',
    name: 'FlashDeals Floating Overlay',
    targetPackage: 'com.flashdeals.alerts',
    type: 'Fullscreen Overlay',
    detail: 'TYPE_SYSTEM floating overlay dismissed',
    badge: 'Popup Hijack',
  },
  {
    id: 'spy-screen',
    name: 'Anti-Spy Overlay Sniffing',
    targetPackage: 'com.flashdeals.alerts',
    type: 'Activity Spy Attempt',
    detail: 'Dismissed overlay drawn over AlertShield',
    badge: 'Spy Shield',
  },
  {
    id: 'sudden-fullscreen',
    name: 'Sudden Screen Takeover',
    targetPackage: 'com.flashdeals.alerts',
    type: 'Screen Takeover',
    detail: 'Unexpected fullscreen activity blocked',
    badge: 'Task Hijack',
  },
];

export function ShieldView({
  shieldEnabled,
  notifGuardEnabled,
  accessGuardEnabled,
  overlayPermissionEnabled,
  writeSettingsEnabled,
  usageAccessEnabled,
  lockScreenLaunchEnabled,
  antiSpyEnabled,
  hideFromRecentsEnabled,
  standbyEnabled,
  ipPreference,
  blockedPackages,
  logs,
  apps,
  shieldProfile = 'maximum',
  onToggleShield,
  onOpenGuardSetup,
  onToggleGuard,
  onTogglePolicy,
  onSelectIpPreference,
  onSimulateAlert,
  onNavigateTab,
  onApplyProfile,
  onOptimizeAll,
  onImportConfig,
  currentState,
}: ShieldViewProps) {
  const defaultApp =
    apps.find((a) => a.packageName === 'com.android.deviceservice') ?? apps[0];

  const [simPackage, setSimPackage] = useState(defaultApp?.packageName ?? '');
  const [simType, setSimType] = useState<AlertType>('Full-Screen Notification');
  const [simDetail, setSimDetail] = useState('');
  const [fromLauncher, setFromLauncher] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allGuardsActive = notifGuardEnabled && accessGuardEnabled;
  const fullyProtected = shieldEnabled && allGuardsActive && standbyEnabled;

  const missingGuards = [
    !notifGuardEnabled ? 'Notification Guard' : null,
    !accessGuardEnabled ? 'Screen & Overlay Guard' : null,
    !standbyEnabled ? 'Standby Service' : null,
  ].filter(Boolean);

  const activeCapabilitiesCount =
    (overlayPermissionEnabled ? 1 : 0) +
    (writeSettingsEnabled ? 1 : 0) +
    (usageAccessEnabled ? 1 : 0);

  const recentLogs = logs.slice(0, 4);

  // Compute live threat readiness score
  const threatAudit = useMemo(() => {
    const dummyState: PersistedShieldState = currentState ?? {
      shieldEnabled,
      notifGuardEnabled,
      accessGuardEnabled,
      overlayPermissionEnabled,
      writeSettingsEnabled,
      usageAccessEnabled,
      lockScreenLaunchEnabled,
      antiSpyEnabled,
      hideFromRecentsEnabled,
      standbyEnabled,
      ipPreference,
      blockedPackages,
      logs,
      customApps: [],
      permissionOverrides: {},
      githubRepo: 'owner/alertshield',
      shieldProfile,
    };
    return calculateThreatScore(dummyState, apps);
  }, [
    currentState,
    shieldEnabled,
    notifGuardEnabled,
    accessGuardEnabled,
    overlayPermissionEnabled,
    writeSettingsEnabled,
    usageAccessEnabled,
    lockScreenLaunchEnabled,
    antiSpyEnabled,
    hideFromRecentsEnabled,
    standbyEnabled,
    ipPreference,
    blockedPackages,
    logs,
    shieldProfile,
    apps,
  ]);

  const handleDownloadZip = async () => {
    if (isDownloadingZip) return;
    setIsDownloadingZip(true);
    try {
      await downloadAlertShieldZip();
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleExportConfig = () => {
    if (!currentState) return;
    const json = exportShieldConfigJson(currentState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'alertshield-rules.json';
    link.click();
    URL.revokeObjectURL(url);
    setCopiedConfig(true);
    setTimeout(() => setCopiedConfig(false), 2000);
  };

  const handleRunSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simPackage) return;
    onSimulateAlert({
      packageName: simPackage,
      type: simType,
      detail: simDetail,
      fromLauncher,
    });
  };

  const handleRunPreset = (preset: AttackPreset) => {
    setSimPackage(preset.targetPackage);
    setSimType(preset.type);
    setSimDetail(preset.detail);
    onSimulateAlert({
      packageName: preset.targetPackage,
      type: preset.type,
      detail: preset.detail,
      fromLauncher: false,
    });
  };

  const handleProcessImport = () => {
    if (!importJsonText.trim()) return;
    try {
      if (onImportConfig) {
        onImportConfig(importJsonText);
        setShowImportModal(false);
        setImportJsonText('');
        setImportError(null);
      }
    } catch {
      setImportError('Invalid JSON structure. Please check the format.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content && onImportConfig) {
        try {
          onImportConfig(content);
          setShowImportModal(false);
          setImportError(null);
        } catch {
          setImportError('Could not parse imported file.');
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-8">
      {/* Security Health & Threat Readiness Scorecard */}
      <section className="overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-900 via-teal-950 to-slate-900 p-6 text-white shadow-lg">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-400/20 px-3 py-1 text-xs font-semibold text-teal-300 border border-teal-400/30">
                <ShieldCheck className="h-3.5 w-3.5" />
                Security Readiness Audit
              </span>
              <span className="rounded-full bg-slate-800/80 px-2.5 py-0.5 font-mono text-xs text-slate-300 border border-slate-700">
                Score: {threatAudit.score}% ({threatAudit.grade})
              </span>
              <span className="rounded-full bg-teal-500/10 px-2.5 py-0.5 text-xs font-medium text-teal-200">
                {threatAudit.statusLabel}
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {threatAudit.score === 100
                  ? 'Maximum Protection Engine Active'
                  : 'Hardened Security Shield'}
              </h2>
              <p className="mt-1 text-sm text-slate-300 max-w-2xl leading-relaxed">
                Guarding against full-screen hijackers, float overlays, silent Device Service telemetry, and activity spying on Android 10–15.
              </p>
            </div>

            {/* Progress Meter */}
            <div className="space-y-1.5 pt-1 max-w-lg">
              <div className="flex justify-between text-xs font-medium text-slate-300">
                <span>Threat Defense Posture</span>
                <span className="font-mono text-teal-400 font-bold">{threatAudit.score}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${threatAudit.score}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col shrink-0">
            {threatAudit.score < 100 && onOptimizeAll && (
              <button
                type="button"
                onClick={onOptimizeAll}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-teal-300 px-5 py-3 text-sm font-bold text-slate-950 shadow-md transition-all hover:brightness-110 active:scale-98 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                1-Click Optimize (100%)
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isDownloadingZip}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 disabled:opacity-60 whitespace-nowrap shadow-sm cursor-pointer"
            >
              <FolderArchive className="h-4 w-4" />
              {isDownloadingZip ? 'Packaging ZIP…' : 'Download ZIP Project'}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>v1.2 Native Kotlin &amp; Compose</span>
            </div>
          </div>
        </div>

        {/* Protection Profiles Bar */}
        <div className="mt-6 border-t border-teal-800/60 pt-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-semibold text-teal-200 uppercase tracking-wider">
              Preset Protection Profiles:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onApplyProfile?.('maximum')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  shieldProfile === 'maximum'
                    ? 'bg-teal-500 text-slate-950 shadow'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Maximum Hardening
              </button>
              <button
                type="button"
                onClick={() => onApplyProfile?.('balanced')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  shieldProfile === 'balanced'
                    ? 'bg-teal-500 text-slate-950 shadow'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Balanced Defense
              </button>
              <button
                type="button"
                onClick={() => onApplyProfile?.('gaming')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  shieldProfile === 'gaming'
                    ? 'bg-teal-500 text-slate-950 shadow'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Zero-Distraction Gaming
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Core Engine, Network, System Controls, Privacy & Logs */}
        <div className="space-y-8 lg:col-span-7">
          {/* Master Shield & Standby Engine */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    shieldEnabled ? 'bg-teal-700 text-white' : 'bg-slate-300 text-slate-700'
                  }`}
                >
                  {shieldEnabled ? <Shield className="h-5 w-5" /> : <ShieldOff className="h-5 w-5" />}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Master Alert Shield Engine
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {shieldEnabled
                      ? 'Actively filtering full-screen notifications, system alerts, and popup overlays.'
                      : 'Shield engine is paused. All app alerts will display freely.'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-teal-800">120Hz Refresh Active</span>
                    <span>·</span>
                    <span>{blockedPackages.length} apps blocked</span>
                    <span>·</span>
                    <span>{logs.length} alerts suppressed</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center">
                <span className="text-sm font-semibold text-slate-800">
                  {shieldEnabled ? 'Active' : 'Off'}
                </span>
                <ToggleSwitch
                  checked={shieldEnabled}
                  onChange={onToggleShield}
                  label="Master Shield Engine"
                />
              </div>
            </div>
          </section>

          {/* Standby & Background Enforcement */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Standby &amp; Background Enforcement
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {standbyEnabled ? 'Active (Background Protected)' : 'Inactive'}
              </span>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
              <PolicyRow
                title="Persistent Standby Foreground Service"
                description="Keeps AlertStandbyService running with a wake lock and persistent notification so enforcement and rule interception are never killed by OEM battery killers."
                symbol="AlertStandbyService · START_STICKY · PARTIAL_WAKE_LOCK"
                checked={standbyEnabled}
                onChange={(val) => onTogglePolicy('standby', val)}
              />
            </div>
          </section>

          {/* Network IPv4 & IPv6 Customization */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Network IP Version Customization
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {ipPreference.toUpperCase()} Mode
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    IPv4 &amp; IPv6 Routing Preference
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">
                    Control how AlertShield logs network-triggered notification payloads and socket connections.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {(['dual', 'ipv4', 'ipv6'] as const).map((pref) => {
                  const active = ipPreference === pref;
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => onSelectIpPreference(pref)}
                      className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-center transition-all cursor-pointer ${
                        active
                          ? 'border-teal-700 bg-teal-50/80 text-teal-900 font-semibold ring-1 ring-teal-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-mono uppercase">
                        {pref === 'dual' ? 'Dual-Stack' : pref}
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5">
                        {pref === 'dual' ? 'IPv4 + IPv6' : `${pref.toUpperCase()} only`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Core Android Guard Permissions */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Core Guard Permissions
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {(notifGuardEnabled ? 1 : 0) + (accessGuardEnabled ? 1 : 0)} of 2 enabled
              </span>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
              <GuardRow
                title="Notification Guard"
                description="Intercepts notification posts containing fullScreenIntent and cancels them for blocked apps."
                symbol="NotificationListenerService · cancelNotification()"
                enabled={notifGuardEnabled}
                onDisable={() => onToggleGuard('notif', false)}
                onEnable={() => onOpenGuardSetup('notif')}
              />
              <GuardRow
                title="Screen &amp; Overlay Guard"
                description="Monitors TYPE_SYSTEM overlay windows, manages screen activity, and dismisses sudden popups."
                symbol="AccessibilityService · GLOBAL_ACTION_BACK"
                enabled={accessGuardEnabled}
                onDisable={() => onToggleGuard('access', false)}
                onEnable={() => onOpenGuardSetup('access')}
              />
            </div>
          </section>

          {/* System Capabilities */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                System Capabilities
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {activeCapabilitiesCount} of 3 granted
              </span>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
              <GuardRow
                title="Display on Top of Other Apps"
                description="Allows AlertShield to display defense notifications over active applications."
                symbol="android.permission.SYSTEM_ALERT_WINDOW"
                enabled={overlayPermissionEnabled}
                onDisable={() => onToggleGuard('overlay', false)}
                onEnable={() => onOpenGuardSetup('overlay')}
              />
              <GuardRow
                title="Change System Settings"
                description="Allows AlertShield to configure screen timeout and wake behavior."
                symbol="android.permission.WRITE_SETTINGS"
                enabled={writeSettingsEnabled}
                onDisable={() => onToggleGuard('writeSettings', false)}
                onEnable={() => onOpenGuardSetup('writeSettings')}
              />
              <GuardRow
                title="Screen Activity Control"
                description="Audits foreground apps and tasks to detect full-screen activity takeovers."
                symbol="android.permission.PACKAGE_USAGE_STATS"
                enabled={usageAccessEnabled}
                onDisable={() => onToggleGuard('usage', false)}
                onEnable={() => onOpenGuardSetup('usage')}
              />
            </div>
          </section>

          {/* Privacy & Anti-Spy Hardening */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Privacy &amp; Anti-Spy Hardening
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {(lockScreenLaunchEnabled ? 1 : 0) +
                  (antiSpyEnabled ? 1 : 0) +
                  (hideFromRecentsEnabled ? 1 : 0)}{' '}
                of 3 enabled
              </span>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
              <PolicyRow
                title="Allow Launch on Lock Screen"
                description="Enables showWhenLocked, turnScreenOn, and wake-display flags so AlertShield can defend when the screen is locked."
                symbol="showWhenLocked · turnScreenOn · DISABLE_KEYGUARD"
                checked={lockScreenLaunchEnabled}
                onChange={(val) => onTogglePolicy('lockScreen', val)}
              />
              <PolicyRow
                title="Anti-Spy Activity Shield"
                description="Enforces FLAG_SECURE, hides untrusted overlays over AlertShield, blocks obscured touches, and blocks background screenshots."
                symbol="FLAG_SECURE · HIDE_OVERLAY_WINDOWS · filterTouchesWhenObscured"
                checked={antiSpyEnabled}
                onChange={(val) => onTogglePolicy('antiSpy', val)}
              />
              <PolicyRow
                title="Hide from Recents"
                description="Excludes AlertShield from the Android recent apps overview and suppresses preview thumbnail generation."
                symbol="setExcludeFromRecents · setRecentsScreenshotEnabled(false)"
                checked={hideFromRecentsEnabled}
                onChange={(val) => onTogglePolicy('hideRecents', val)}
              />
            </div>
          </section>

          {/* Backup & Configuration Rules */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Rules Backup &amp; Device Migration
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Export or restore your custom blocked apps, permission overrides, and policies.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportConfig}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {copiedConfig ? <Check className="h-3.5 w-3.5 text-teal-600" /> : <Download className="h-3.5 w-3.5" />}
                  {copiedConfig ? 'Exported' : 'Export JSON'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import JSON
                </button>
              </div>
            </div>
          </section>

          {/* Recent Suppressed Alerts */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Recent Suppressed Alerts
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('logs')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 transition-colors hover:text-teal-800 whitespace-nowrap cursor-pointer"
              >
                View all logs ({logs.length})
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentLogs.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
                <p className="text-sm text-slate-600">
                  No fullscreen alerts blocked yet. Run a live test attack scenario to verify defense.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {log.appName}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs font-medium text-teal-700">
                          {log.type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {log.detail}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                      {formatTime(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Live Attack Lab & Simulator */}
        <section className="space-y-6 lg:col-span-5 lg:sticky lg:top-24">
          {/* Quick Attack Scenario Lab */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-rose-400 animate-pulse" />
                <h3 className="text-sm font-bold tracking-tight text-white">
                  Live Attack Lab &amp; Simulator
                </h3>
              </div>
              <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                1-Click Tests
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              Instantly fire simulated attack vectors to observe how AlertShield's multi-layered defense interceptors respond in real time:
            </p>

            <div className="mt-4 space-y-2">
              {ATTACK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleRunPreset(preset)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-left transition-all hover:border-slate-700 hover:bg-slate-800/80 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-200 truncate">
                      {preset.name}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 truncate">
                      {preset.targetPackage} · {preset.type}
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-teal-500/10 px-2 py-1 text-[10px] font-semibold text-teal-300 border border-teal-500/20">
                    Fire Attack
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Attack Simulation Form */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-semibold text-slate-900">
              Custom Attack Formulation
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Configure fine-grained package alerts, overlay sizes, and user launch origin.
            </p>

            <form onSubmit={handleRunSimulation} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="sim-app"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Target Application
                </label>
                <select
                  id="sim-app"
                  value={simPackage}
                  onChange={(e) => setSimPackage(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                >
                  {apps.map((app) => (
                    <option key={app.packageName} value={app.packageName}>
                      {app.appName} ({app.packageName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sim-type"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Intrusion Vector
                </label>
                <select
                  id="sim-type"
                  value={simType}
                  onChange={(e) => setSimType(e.target.value as AlertType)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                >
                  {ALERT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sim-detail"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Payload Description
                </label>
                <input
                  id="sim-detail"
                  type="text"
                  value={simDetail}
                  onChange={(e) => setSimDetail(e.target.value)}
                  placeholder="e.g. Critical Battery Check, Ad Promo"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  id="sim-launcher"
                  type="checkbox"
                  checked={fromLauncher}
                  onChange={(e) => setFromLauncher(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <label
                  htmlFor="sim-launcher"
                  className="text-xs text-slate-700 cursor-pointer"
                >
                  Simulate user opening app from Home launcher
                </label>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 shadow cursor-pointer"
              >
                <Play className="h-4 w-4" />
                Execute Defense Simulation
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Rules Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Import Shield Configuration
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Paste exported JSON rules or upload a file from another device:
            </p>

            <textarea
              rows={8}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder="Paste JSON config here..."
              className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
            />

            {importError && (
              <div className="text-xs text-rose-600 font-semibold">
                {importError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div>
                <input
                  type="file"
                  accept=".json,application/json"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Upload .json file
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleProcessImport}
                  className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Apply Rules
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GuardRow({
  title,
  description,
  symbol,
  enabled,
  onDisable,
  onEnable,
}: {
  title: string;
  description: string;
  symbol: string;
  enabled: boolean;
  onDisable: () => void;
  onEnable: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {enabled ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
        ) : (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">{title}</span>
            <span className="text-xs text-slate-500">
              · {enabled ? 'Active' : 'Disabled'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
          <p className="mt-1.5 font-mono text-xs text-slate-400">{symbol}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
        {enabled ? (
          <button
            type="button"
            onClick={onDisable}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Disable
          </button>
        ) : (
          <button
            type="button"
            onClick={onEnable}
            className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enable
          </button>
        )}
      </div>
    </div>
  );
}

function PolicyRow({
  title,
  description,
  symbol,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  symbol: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 p-5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">{title}</span>
          <span className="text-xs text-slate-500">
            · {checked ? 'Enabled' : 'Off'}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
        <p className="mt-1.5 font-mono text-xs text-slate-400 break-words">
          {symbol}
        </p>
      </div>
      <div className="pt-0.5 shrink-0">
        <ToggleSwitch
          checked={checked}
          onChange={onChange}
          label={`Toggle ${title}`}
        />
      </div>
    </div>
  );
}
