import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';

export function AccountMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  if (!user) return <Button asChild variant="outline" size="sm"><Link to="/auth/login">Sign in</Link></Button>;
  const logout = async () => {
    try { await signOut(); navigate('/auth/login', { replace: true }); }
    catch { setError('Could not complete server sign-out. This workspace has been cleared on this device.'); }
  };
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild><button type="button" className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs" aria-label="My account menu"><UserRound className="h-4 w-4" /><span className="hidden md:inline">My account</span></button></DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={8} collisionPadding={12} avoidCollisions sticky="always" className="z-[70] w-72 max-w-[calc(100vw-1.5rem)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)] shadow-xl">
      <DropdownMenu.Label className="mb-2 break-all px-2 py-1 text-xs leading-relaxed text-[var(--text-secondary)]">{user.email}</DropdownMenu.Label>
      <DropdownMenu.Item asChild><Link to="/account" className="flex min-h-11 items-center rounded-lg px-2 py-2 text-sm outline-none data-[highlighted]:bg-[var(--bg-surface-elevated)]">Profile & password</Link></DropdownMenu.Item>
      <DropdownMenu.Item onSelect={logout} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-sm outline-none data-[highlighted]:bg-[var(--bg-surface-elevated)]"><LogOut className="h-4 w-4" />Sign out</DropdownMenu.Item>
      {error && <p role="alert" className="mt-2 text-xs text-rose-500">{error}</p>}
    </DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
