import { useCallback, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ToastContext } from '@/context/contextStore';
import { cn } from '@/utils/cn';

const TONE_ICONS = {
  success: { Icon: CheckCircle2, color: 'text-emerald-400' },
  error: { Icon: AlertCircle, color: 'text-rose-400' },
  info: { Icon: Info, color: 'text-[var(--accent-primary)]' },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const dismiss = useCallback((id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((title, { description = '', tone = 'info', durationMs = 3600 } = {}) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev.slice(-2), { id, title, description, tone }]);
    if (durationMs > 0) {
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
    }
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      >
        {items.map((item) => {
          const { Icon, color } = TONE_ICONS[item.tone] || TONE_ICONS.info;
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                'pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-3.5 shadow-2xl backdrop-blur-xl'
              )}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Icon className={cn('h-4 w-4 shrink-0 mt-0.5', color)} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{item.description}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
