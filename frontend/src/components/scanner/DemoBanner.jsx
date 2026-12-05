import { Eraser, Info, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

/**
 * Shared demonstration indicator and accidental-overwrite guard across Scan Studio forms.
 */
export function DemoStatusBar({ demoActive, onClear, label = 'Demo Data Loaded' }) {
  if (!demoActive) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)]/50 px-3.5 py-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <Badge tone="uncertain">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {label}
        </Badge>
        <span className="text-[var(--text-secondary)]">
          Editable sample input — review or edit freely, then submit when ready.
        </span>
      </div>
      {onClear && (
        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
          Clear Example
        </Button>
      )}
    </div>
  );
}

export function DemoReplacePrompt({ open, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div
      role="alertdialog"
      aria-label="Confirm replacing current input"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/45 bg-[var(--status-suspicious-bg)] px-3.5 py-2.5 text-xs"
    >
      <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
        <Info className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
        Replace your existing custom input with the demonstration example?
      </span>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={onConfirm}>
          Replace with Demo
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Keep My Edits
        </Button>
      </div>
    </div>
  );
}
