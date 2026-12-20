import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderArchive, Github, ExternalLink, Terminal } from 'lucide-react';
import {
  ANDROID_PROJECT_FILES,
  buildGeneratorScript,
} from '../data/androidProject';
import { downloadAlertShieldZip } from '../utils/zipDownloader';

interface AndroidProjectViewProps {
  githubRepo: string;
  onUpdateGithubRepo: (repo: string) => void;
}

export function AndroidProjectView({
  githubRepo,
  onUpdateGithubRepo,
}: AndroidProjectViewProps) {
  const [selectedPath, setSelectedPath] = useState('README.md');
  const [copiedState, setCopiedState] = useState<'none' | 'file' | 'script' | 'git'>('none');
  const [isZipping, setIsZipping] = useState(false);
  const [repoInput, setRepoInput] = useState(githubRepo || 'owner/alertshield');
  const [isEditingRepo, setIsEditingRepo] = useState(false);

  const selectedFile = useMemo(
    () =>
      ANDROID_PROJECT_FILES.find((file) => file.path === selectedPath) ??
      ANDROID_PROJECT_FILES[0],
    [selectedPath],
  );

  const triggerCopied = (state: 'file' | 'script' | 'git') => {
    setCopiedState(state);
    window.setTimeout(() => setCopiedState('none'), 1800);
  };

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      triggerCopied('file');
    } catch {
      // Clipboard may be unavailable in some iframe contexts
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(buildGeneratorScript());
      triggerCopied('script');
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleCopyGitCommands = async () => {
    const cleanRepo = repoInput.trim() || 'owner/alertshield';
    const commands = `# 1. Initialize and commit AlertShield project
git init
git add .
git commit -m "Initial AlertShield Android v1.1 project with GitHub workflow"
git branch -M main
git remote add origin https://github.com/${cleanRepo}.git
git push -u origin main

# 2. Once pushed, GitHub Actions automatically builds the debug APK in the Actions tab.`;
    try {
      await navigator.clipboard.writeText(commands);
      triggerCopied('git');
    } catch {
      // Ignore
    }
  };

  const handleSaveRepo = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = repoInput.trim() || 'owner/alertshield';
    onUpdateGithubRepo(clean);
    setIsEditingRepo(false);
  };

  const handleDownloadZip = async () => {
    if (isZipping) return;
    setIsZipping(true);
    try {
      await downloadAlertShieldZip();
    } finally {
      setIsZipping(false);
    }
  };

  const handleDownloadScript = () => {
    const script = buildGeneratorScript();
    const blob = new Blob([script], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'generate_alertshield.sh';
    link.click();
    URL.revokeObjectURL(url);
  };

  const normalizedRepo = githubRepo.trim() || 'owner/alertshield';

  return (
    <div className="space-y-6">
      {/* GitHub App Debug APK Builder Banner */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-lg">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-400 border border-teal-500/20">
              <Github className="h-3.5 w-3.5" />
              GitHub Actions CI / CD Debug APK Builder
            </div>
            <h3 className="text-xl font-bold tracking-tight text-white">
              Automated GitHub Debug APK
            </h3>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              AlertShield includes <span className="font-mono text-xs text-teal-300">.github/workflows/build-apk.yml</span> which automatically sets up JDK 17, Android SDK 35, and Gradle 8.9 to compile <span className="font-mono text-xs text-teal-300">app-debug.apk</span> on every push.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isZipping}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-teal-400 disabled:opacity-60 whitespace-nowrap shadow-sm cursor-pointer"
            >
              <FolderArchive className="h-4 w-4" />
              {isZipping ? 'Generating ZIP…' : 'Download Project (.zip)'}
            </button>
            <a
              href={`https://github.com/${normalizedRepo}/actions/workflows/build-apk.yml`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-600 whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" />
              Open GitHub Actions Run
            </a>
            <a
              href={`https://github.com/${normalizedRepo}/actions`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
            >
              <Github className="h-4 w-4" />
              View Repository Actions
            </a>
          </div>
        </div>

        {/* GitHub Repository Config Bar */}
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Target GitHub Repository:</span>
              <span className="font-mono font-semibold text-teal-400">{normalizedRepo}</span>
            </div>
            {!isEditingRepo ? (
              <button
                type="button"
                onClick={() => {
                  setRepoInput(normalizedRepo);
                  setIsEditingRepo(true);
                }}
                className="text-xs font-medium text-teal-400 hover:underline"
              >
                Change Repository
              </button>
            ) : (
              <form onSubmit={handleSaveRepo} className="flex items-center gap-2">
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="username/repository"
                  className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-white placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingRepo(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Workflow Status: <code className="text-slate-300">build-apk.yml</code>
            </div>
            <a
              href={`https://github.com/${normalizedRepo}/actions/workflows/build-apk.yml/badge.svg`}
              target="_blank"
              rel="noreferrer"
              className="text-teal-400 hover:underline inline-flex items-center gap-1 font-mono text-[11px]"
            >
              Badge URL <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Quick Git Push snippet */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-teal-400" />
              Push project to GitHub to build Debug APK
            </div>
            <button
              type="button"
              onClick={handleCopyGitCommands}
              className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 transition-colors"
            >
              {copiedState === 'git' ? <Check className="h-3 w-3 text-teal-400" /> : <Copy className="h-3 w-3" />}
              {copiedState === 'git' ? 'Copied' : 'Copy Commands'}
            </button>
          </div>
          <pre className="font-mono text-[11px] text-slate-300 overflow-x-auto leading-relaxed">
{`git init
git add .
git commit -m "Initial AlertShield Android v1.1 project"
git branch -M main
git remote add origin https://github.com/${normalizedRepo}.git
git push -u origin main`}
          </pre>
        </div>
      </div>

      {/* Complete Android Studio Project Download Card */}
      <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Complete Android Studio Project (.zip)
            </h3>
            <p className="mt-1 text-sm text-slate-700 max-w-2xl">
              Download the rebuilt v1.1 native Kotlin &amp; Compose project with screen activity control,{' '}
              <span className="font-mono text-xs text-slate-900">SYSTEM_ALERT_WINDOW</span>,{' '}
              <span className="font-mono text-xs text-slate-900">WRITE_SETTINGS</span>, lock-screen launch, and Anti-Spy hardening ({' '}
              <span className="font-mono text-xs text-slate-900">FLAG_SECURE</span>,{' '}
              <span className="font-mono text-xs text-slate-900">HIDE_OVERLAY_WINDOWS</span>, and backup exclusion).
            </p>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              {ANDROID_PROJECT_FILES.length} files · v1.1 · Min SDK 26 · Target SDK 35 · Gradle 8.9
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isZipping}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FolderArchive className="h-4 w-4" />
              {isZipping ? 'Preparing ZIP…' : 'Download Project (.zip)'}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-teal-200/70 pt-4 text-xs text-slate-700">
          <button
            type="button"
            onClick={handleDownloadScript}
            className="inline-flex items-center gap-1.5 font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download bash script (.sh)
          </button>
          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex items-center gap-1.5 font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
          >
            {copiedState === 'script' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedState === 'script' ? 'Script copied' : 'Copy full bash script'}
          </button>
        </div>
      </div>

      {/* Build steps */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-sm font-semibold text-slate-900">
            01. Build with Android Studio
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            Extract <span className="font-mono text-xs text-slate-800">AlertShield-Android.zip</span>, open the folder in Android Studio, let Gradle sync finish, then select <span className="font-medium text-slate-800">Build → Build APK(s)</span>.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-sm font-semibold text-slate-900">
            02. Build APK on GitHub Actions
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            Push the project to GitHub. The included <span className="font-mono text-xs text-slate-800">.github/workflows/build-apk.yml</span> compiles <span className="font-mono text-xs text-slate-800">app-debug.apk</span> automatically in the Actions tab.
          </p>
        </div>
      </div>

      {/* File Browser & Viewer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-2 lg:col-span-4 max-h-[600px] overflow-y-auto">
          <div className="px-3 py-2 text-xs font-medium text-slate-500">
            Project Files ({ANDROID_PROJECT_FILES.length})
          </div>
          <div className="space-y-0.5">
            {ANDROID_PROJECT_FILES.map((file) => {
              const active = file.path === selectedFile.path;
              const shortName = file.path.split('/').pop() ?? file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                    active
                      ? 'bg-teal-50 text-teal-900'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <FileCode2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{shortName}</div>
                    <div className="font-mono text-[11px] text-slate-400 truncate">
                      {file.path}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#0F172A] lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-3">
            <span className="font-mono text-xs text-slate-300 truncate">
              {selectedFile.path}
            </span>
            <button
              type="button"
              onClick={handleCopyFile}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {copiedState === 'file' ? (
                <Check className="h-3.5 w-3.5 text-teal-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedState === 'file' ? 'Copied' : 'Copy File'}
            </button>
          </div>
          <pre className="max-h-[550px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
