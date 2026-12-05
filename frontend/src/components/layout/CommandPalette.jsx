import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanSearch,
  FileCheck2,
  ShieldAlert,
  Sparkles,
  History,
  FileText,
  FlaskConical,
  HelpCircle,
  Settings,
  UserCircle2,
  Sun,
  Moon,
  Search,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

const NAV_COMMANDS = [
  { id: 'nav-dashboard', label: 'Go to Overview', group: 'Navigate', path: '/dashboard', icon: LayoutDashboard, shortcut: 'G D' },
  { id: 'nav-scanner', label: 'New Dependency Scan', group: 'Navigate', path: '/scanner', icon: ScanSearch, shortcut: 'G S' },
  { id: 'nav-results', label: 'Open Latest Results', group: 'Navigate', path: '/results', icon: FileCheck2, shortcut: 'G R' },
  { id: 'nav-vulns', label: 'Vulnerabilities & CVEs', group: 'Navigate', path: '/vulnerabilities', icon: ShieldAlert, shortcut: 'G V' },
  { id: 'nav-xai', label: 'Model & SHAP Explainability', group: 'Navigate', path: '/explainability', icon: Sparkles, shortcut: 'G X' },
  { id: 'nav-history', label: 'Saved Scan History', group: 'Navigate', path: '/history', icon: History, shortcut: 'G H' },
  { id: 'nav-reports', label: 'Security Reports & Export', group: 'Navigate', path: '/reports', icon: FileText, shortcut: 'G E' },
  { id: 'nav-research', label: 'Research & Evidence Observatory', group: 'Navigate', path: '/research', icon: FlaskConical, shortcut: 'G L' },
  { id: 'nav-help', label: 'Help & Guide', group: 'Navigate', path: '/help', icon: HelpCircle, shortcut: 'G ?' },
  { id: 'nav-settings', label: 'Workspace Settings', group: 'Navigate', path: '/settings', icon: Settings, shortcut: 'G ,' },
  { id: 'nav-account', label: 'Account Profile', group: 'Navigate', path: '/account', icon: UserCircle2, shortcut: 'G A' },
];

export function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { resolvedTheme, toggleTheme, density, setDensity } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const commands = useMemo(() => {
    const actions = [
      ...NAV_COMMANDS.map((cmd) => ({
        ...cmd,
        run: () => {
          navigate(cmd.path);
          onOpenChange(false);
        },
      })),
      {
        id: 'action-theme',
        label: resolvedTheme === 'dark' ? 'Switch to Mineral Ivory (Light)' : 'Switch to Carbon Obsidian (Dark)',
        group: 'Preferences',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        shortcut: 'T',
        run: () => {
          toggleTheme();
          onOpenChange(false);
        },
      },
      {
        id: 'action-density',
        label: density === 'compact' ? 'Use Comfortable Workspace Density' : 'Use Compact Workspace Density',
        group: 'Preferences',
        icon: SlidersHorizontal,
        shortcut: 'D',
        run: () => {
          setDensity(density === 'compact' ? 'comfortable' : 'compact');
          onOpenChange(false);
        },
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
    );
  }, [query, resolvedTheme, toggleTheme, density, setDensity, navigate, onOpenChange]);

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen) {
      setQuery('');
      setActiveIdx(0);
    }
    onOpenChange(nextOpen);
  };

  const safeIdx = Math.min(activeIdx, Math.max(0, commands.length - 1));

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIdx((prev) => (commands.length ? (prev + 1) % commands.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIdx((prev) => (commands.length ? (prev - 1 + commands.length) % commands.length : 0));
    } else if (event.key === 'Enter' && commands[safeIdx]) {
      event.preventDefault();
      commands[safeIdx].run();
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-md" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onKeyDown={handleKeyDown}
          className="fixed left-1/2 top-[16vh] z-[85] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-2xl focus:outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
            <Search className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(0);
              }}
              placeholder="Jump to workspace view, toggle theme, or adjust density..."
              aria-label="Filter commands"
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <kbd className="hidden sm:inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              ESC
            </kbd>
          </div>

          <div className="max-h-[54vh] overflow-y-auto p-2">
            {commands.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-[var(--text-muted)]">
                No matching commands for “{query}”.
              </p>
            ) : (
              commands.map((cmd, idx) => {
                const Icon = cmd.icon;
                const active = idx === safeIdx;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={cmd.run}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm transition-colors cursor-pointer',
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]'
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{cmd.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        {cmd.group}
                      </span>
                      {cmd.shortcut && (
                        <kbd className="hidden sm:inline-flex rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                          {cmd.shortcut}
                        </kbd>
                      )}
                      {active && <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
