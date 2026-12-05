import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/utils/cn';

export function Switch({ className, ...props }) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] transition-colors data-[state=checked]:bg-violet-600 dark:data-[state=checked]:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm transition-transform translate-x-0.5 data-[state=checked]:translate-x-4" />
    </SwitchPrimitive.Root>
  );
}
