import { cn } from '@/utils/cn';

export function DepTrustLogo({ size = 32, showText = true, showTagline = false, className }) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="deptrustFacetGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="55%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <path
          d="M20 2.75L33.5 8.2V18.7C33.5 27.6 27.6 34.8 20 37.25C12.4 34.8 6.5 27.6 6.5 18.7V8.2L20 2.75Z"
          fill="url(#deptrustFacetGrad)"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.75"
          className="text-violet-700 dark:text-violet-400"
        />
        <path
          d="M20 7.5L29 11.2V18.5C29 24.5 25 29.6 20 31.6C15 29.6 11 24.5 11 18.5V11.2L20 7.5Z"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1"
          className="text-violet-500 dark:text-violet-300"
        />
        <path
          d="M20 13L14 22.5M20 13L26 22.5M14 22.5H26"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          className="text-violet-700 dark:text-violet-300"
        />
        <circle cx="20" cy="12.5" r="2.6" fill="currentColor" className="text-violet-700 dark:text-violet-300" />
        <circle cx="14" cy="22.5" r="2.3" fill="currentColor" className="text-emerald-600 dark:text-emerald-400" />
        <circle cx="26" cy="22.5" r="2.3" fill="currentColor" className="text-sky-600 dark:text-sky-400" />
        <path
          d="M17.2 27.2L19.4 29.3L23.6 25.3"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-emerald-600 dark:text-emerald-400"
        />
      </svg>
      {showText && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className="font-editorial font-bold tracking-tight text-[var(--text-primary)] text-base">
              DepTrust
            </span>
            <span className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase bg-violet-500/14 text-violet-800 dark:text-violet-300 border border-violet-500/30">
              AI
            </span>
          </div>
          {showTagline && (
            <span className="mt-1 text-[11px] text-[var(--text-muted)]">
              Supply-Chain Intelligence Workbench
            </span>
          )}
        </div>
      )}
    </div>
  );
}
