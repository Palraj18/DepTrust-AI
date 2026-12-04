import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/utils/cn';

const VARIANT_CONFIG = {
  info: {
    icon: Info,
    style: {
      backgroundColor: 'var(--status-uncertain-bg)',
      borderColor: 'var(--status-uncertain-border)',
      color: 'var(--text-primary)',
    },
    iconColor: 'var(--status-uncertain-fg)',
  },
  warning: {
    icon: AlertTriangle,
    style: {
      backgroundColor: 'var(--status-suspicious-bg)',
      borderColor: 'var(--status-suspicious-border)',
      color: 'var(--text-primary)',
    },
    iconColor: 'var(--status-suspicious-fg)',
  },
  error: {
    icon: AlertCircle,
    style: {
      backgroundColor: 'var(--status-vuln-bg)',
      borderColor: 'var(--status-vuln-border)',
      color: 'var(--text-primary)',
    },
    iconColor: 'var(--status-vuln-fg)',
  },
  success: {
    icon: CheckCircle2,
    style: {
      backgroundColor: 'var(--status-exists-bg)',
      borderColor: 'var(--status-exists-border)',
      color: 'var(--text-primary)',
    },
    iconColor: 'var(--status-exists-fg)',
  },
};

export function Alert({ variant = 'info', title, children, action, className }) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const Icon = cfg.icon;
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      style={cfg.style}
      className={cn('flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-xl border p-4 text-sm', className)}
    >
      <div className="flex items-start gap-3">
        <Icon className="h-4 w-4 shrink-0 mt-0.5" style={{ color: cfg.iconColor }} aria-hidden="true" />
        <div className="space-y-1">
          {title && <p className="font-semibold text-[var(--text-primary)]">{title}</p>}
          <div className="text-xs leading-relaxed text-[var(--text-secondary)]">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50 px-6 py-12 text-center',
        className
      )}
    >
      {Icon && (
        <div className="mb-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 text-[var(--text-secondary)]">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
