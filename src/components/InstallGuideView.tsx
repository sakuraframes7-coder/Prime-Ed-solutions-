import React from 'react';
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { DevicePlatform, usePWAInstall } from '../hooks/usePWAInstall';
import { SeasonThemePreference, ThemePreference } from '../types';
import { AccessManagerCard } from './AccessManagerCard';
import { PWAInstallButton } from './PWAInstallButton';

interface InstallGuideViewProps {
  user: User | null;
  isPrimaryOwner: boolean;
  canEdit: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  theme: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  seasonTheme: SeasonThemePreference;
  onChangeSeasonTheme: (season: SeasonThemePreference) => void;
  materialCount: number;
}

function formatPlatformName(platform: DevicePlatform) {
  switch (platform) {
    case 'android':
      return 'Android';
    case 'ios':
      return 'iOS (iPhone / iPad)';
    case 'windows':
      return 'Windows';
    case 'macos':
      return 'macOS';
    default:
      return 'Desktop / Web';
  }
}

export const InstallGuideView: React.FC<InstallGuideViewProps> = ({
  user,
  isPrimaryOwner,
  canEdit,
  onSignIn,
  onSignOut,
  theme,
  onChangeTheme,
  seasonTheme,
  onChangeSeasonTheme,
  materialCount,
}) => {
  const { isInstalled, platform } = usePWAInstall();
  const isOnline = useOnlineStatus();

  return (
    <div className="space-y-6">
      {/* Account & Role Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Account &amp; Upload Access
            </h2>
            {user ? (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Signed in as <strong className="text-slate-900 dark:text-white">{user.email}</strong>
                {isPrimaryOwner ? (
                  <span className="ml-2 inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                    Owner Access
                  </span>
                ) : canEdit ? (
                  <span className="ml-2 inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400">
                    <ShieldCheck className="h-4 w-4" />
                    Authorized Editor
                  </span>
                ) : (
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    · Student Account (View &amp; Download)
                  </span>
                )}
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Sign in with Google to sync bookmarks across devices, or sign in with an authorized account to upload and manage files.
              </p>
            )}
          </div>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534]"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </section>

      {/* Owner-only Collaborator / Editor Access Management */}
      <AccessManagerCard isPrimaryOwner={isPrimaryOwner} />

      {/* Install & Offline Status */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Install Prime Ed Solutions App
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Works across Android, iOS, and Windows with offline catalog caching and full-screen launch.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="mt-5 grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800">
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Current device</div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              {formatPlatformName(platform)}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">App status</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              {isInstalled ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Installed App</span>
                </>
              ) : (
                <span>Browser Mode</span>
              )}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Cached catalog</div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              <span className="font-mono tabular-nums">{materialCount}</span> items ·{' '}
              {isOnline ? 'Online' : 'Offline'}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
              <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Android</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Open in Chrome, tap <strong>Install App</strong> above or tap the menu button and select <strong>Install app</strong>.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
              <Share className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>iOS &amp; iPadOS</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Open in Safari, tap the <strong>Share</strong> icon in the toolbar, then choose <strong>Add to Home Screen</strong>.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
              <Monitor className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Windows 10 / 11</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Open in Microsoft Edge or Chrome, click <strong>Install App</strong> or the install icon in the address bar to pin to your taskbar.
            </p>
          </div>
        </div>
      </section>

      {/* Appearance & Seasonal Theme */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
        <div className="space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Season Theme
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Celebrate December with the festive Christmas look, or switch back to Classic anytime.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-md">
              <button
                type="button"
                onClick={() => onChangeSeasonTheme('christmas')}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                  seasonTheme === 'christmas'
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-amber-500 dark:bg-emerald-950/60 dark:text-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Christmas (Dec)</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSeasonTheme('classic')}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                  seasonTheme === 'classic'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <span>Classic</span>
              </button>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Color Mode
            </h3>
            <div className="mt-2.5 grid grid-cols-3 gap-2 sm:max-w-md">
              {(
                [
                  { id: 'system', label: 'System', icon: Monitor },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                    theme === id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
