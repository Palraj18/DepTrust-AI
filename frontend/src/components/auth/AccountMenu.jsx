import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';

export function AccountMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  if (!user) {
    return (
      <Button asChild variant="outline" size="sm">
        <Link to="/auth/login">Sign in</Link>
      </Button>
    );
  }

  const logout = async () => {
    try {
      await signOut();
      navigate('/auth/login', { replace: true });
    } catch {
      setError('Could not complete server sign-out. This workspace has been cleared on this device.');
    }
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/80 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]/45 hover:bg-[var(--bg-surface-elevated)]"
          aria-label="My account menu"
        >
          <UserRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span className="hidden md:inline">My account</span>
          <ChevronDown className="hidden md:inline h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          avoidCollisions
          sticky="always"
          className="z-[70] w-72 max-w-[calc(100vw-1.5rem)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-2 text-[var(--text-primary)] shadow-2xl backdrop-blur-xl"
        >
          <DropdownMenu.Label className="mb-1.5 border-b border-[var(--border-subtle)] px-2.5 py-2 text-xs">
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Signed in as
            </span>
            <span className="mt-0.5 block break-all font-mono text-xs text-[var(--text-primary)]">
              {user.email}
            </span>
          </DropdownMenu.Label>

          <DropdownMenu.Item asChild>
            <Link
              to="/account"
              className="flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium outline-none transition-colors data-[highlighted]:bg-[var(--bg-surface-elevated)]"
            >
              <UserRound className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              Profile & password
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              to="/settings"
              className="flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium outline-none transition-colors data-[highlighted]:bg-[var(--bg-surface-elevated)]"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              Settings & preferences
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--border-subtle)]" />

          <DropdownMenu.Item
            onSelect={logout}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-rose-500 outline-none transition-colors data-[highlighted]:bg-[var(--status-vuln-bg)]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>

          {error && (
            <p role="alert" className="mt-2 px-2 text-xs text-rose-500">
              {error}
            </p>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
