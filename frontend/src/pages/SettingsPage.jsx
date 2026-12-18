import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CheckCircle2, RefreshCw, Shield, Sliders, UserCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Button } from '@/components/ui/Button';
import { Input, NativeSelect } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import {
  getApiBaseUrl,
  getDisplayBackendTarget,
  setRuntimeApiBaseUrl,
} from '@/api/client';
import { BACKEND_LIMITS } from '@/utils/validation';
import { formatBytes } from '@/utils/formatters';

export function SettingsPage() {
  const production = import.meta.env.PROD;
  const { theme, resolvedTheme, setTheme, density, setDensity, reducedMotion, setReducedMotion } =
    useTheme();
  const health = useBackendHealth();
  const [endpointInput, setEndpointInput] = useState(getApiBaseUrl());
  const [endpointMsg, setEndpointMsg] = useState(null);
  const [endpointErr, setEndpointErr] = useState(null);

  const handleApplyEndpoint = (e) => {
    e.preventDefault();
    setEndpointMsg(null);
    setEndpointErr(null);
    try {
      setRuntimeApiBaseUrl(endpointInput);
      setEndpointMsg(
        endpointInput.trim()
          ? `Scanner URL set to ${endpointInput.trim()} for this tab.`
          : 'Scanner URL reset to default local proxy.'
      );
      health.refetch();
    } catch (err) {
      setEndpointErr(err.message);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Customize display preferences, inspect scanner connection health, and review privacy boundaries.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-[var(--accent-primary)]">
              <Sliders className="h-4 w-4" aria-hidden="true" />
              <CardTitle>Display & Accessibility</CardTitle>
            </div>
            <CardDescription>
              Display preferences stay on this browser. Save or restore them from My Account to use your account preferences.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-theme" className="block text-xs font-semibold">
                Theme (Active: {resolvedTheme})
              </label>
              <div className="grid grid-cols-3 gap-2 pb-1">
                {[
                  ['dark', 'Obsidian Dark'],
                  ['light', 'Ivory Light'],
                  ['system', 'System Auto'],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={theme === val}
                    onClick={() => setTheme(val)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                      theme === val
                        ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <NativeSelect
                id="pref-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
              >
                <option value="dark">Dark (Obsidian Observatory)</option>
                <option value="light">Light (Mineral Ivory)</option>
                <option value="system">Follow System Preference</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-density" className="block text-xs font-semibold">
                Layout Density
              </label>
              <NativeSelect
                id="pref-density"
                value={density}
                onChange={(e) => setDensity(e.target.value)}
              >
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-motion" className="block text-xs font-semibold">
                Animation & 3D Preference
              </label>
              <NativeSelect
                id="pref-motion"
                value={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.value)}
              >
                <option value="system">Follow OS Reduced-Motion Setting</option>
                <option value="always">Minimize Motion & Disable 3D Scene</option>
              </NativeSelect>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{production ? 'Scanner Connection' : 'Local Scanner Connection'}</CardTitle>
              {health.isSuccess ? (
                <Badge tone="exists">Connected</Badge>
              ) : health.isLoading ? (
                <Badge tone="uncertain">Checking...</Badge>
              ) : (
                <Badge tone="vuln">Offline</Badge>
              )}
            </div>
            <CardDescription>
              Target: <code className="font-mono">{getDisplayBackendTarget()}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {health.isSuccess ? (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5">
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Scanner Version</p>
                  <p className="font-mono font-semibold">{health.data.version}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Response Time</p>
                  <p className="font-mono font-semibold">{health.data.latencyMs} ms</p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Mode</p>
                  <p className="font-mono">{health.data.mode}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Accounts</p>
                  <p className="font-mono">
                    {health.data.authentication === 'supabase' ? 'Connected' : 'Setup required'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 text-[var(--text-secondary)]">
                <p className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <Activity className="h-4 w-4 text-rose-500" aria-hidden="true" />
                  Scanner backend unreachable
                </p>
                <p className="mt-1">
                  {production
                    ? 'The hosted scanner may be waking up. Wait briefly, then retry.'
                    : <>Verify the FastAPI server is running at <code className="font-mono">http://127.0.0.1:8000</code>.</>}
                </p>
              </div>
            )}

            {!production && <form onSubmit={handleApplyEndpoint} className="space-y-2">
              <label htmlFor="api-base-override" className="block text-xs font-semibold">
                Local Server Address Override (leave blank for default)
              </label>
              <div className="flex gap-2">
                <Input
                  id="api-base-override"
                  value={endpointInput}
                  onChange={(e) => setEndpointInput(e.target.value)}
                  placeholder="http://127.0.0.1:8000 or blank"
                  className="font-mono text-xs"
                />
                <Button type="submit" variant="outline" size="sm">
                  Apply
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => health.refetch()}
                  aria-label="Refresh health"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
              {endpointMsg && (
                <p className="flex items-center gap-1 text-[11px] text-emerald-500">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {endpointMsg}
                </p>
              )}
              {endpointErr && <p className="text-[11px] text-rose-500">{endpointErr}</p>}
            </form>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SpotlightCard className="p-5 space-y-4">
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-semibold">Scanner Limits</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Built-in safeguards to keep scans fast and reliable.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
              <p className="text-[var(--text-muted)]">Max File / Text Size</p>
              <p className="font-mono font-semibold">{formatBytes(BACKEND_LIMITS.maxManifestBytes)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
              <p className="text-[var(--text-muted)]">Max Packages per Scan</p>
              <p className="font-mono font-semibold">{BACKEND_LIMITS.maxDependencies}</p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
              <p className="text-[var(--text-muted)]">Rate Limit</p>
              <p className="font-mono font-semibold">{BACKEND_LIMITS.scansPerMinute} scans / min</p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
              <p className="text-[var(--text-muted)]">Unsaved Report Recovery</p>
              <p className="font-mono font-semibold">30 minutes</p>
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-[var(--accent-primary)]">
            <Shield className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-sm sm:text-[15px] font-semibold text-[var(--text-primary)]">
              Privacy & Account Status
            </h2>
          </div>
          <div className="text-xs leading-relaxed text-[var(--text-secondary)] space-y-3">
            <p>
              Package names and exact versions are sent to public npm, PyPI, and OSV endpoints. Uploaded
              files are never executed, installed, or written to disk.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Profile, password & saved preferences</span>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/account">My Account</Link>
              </Button>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
