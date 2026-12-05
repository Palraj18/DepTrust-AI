import { Loader2 } from 'lucide-react';
import googleLogo from '@/assets/google-g.svg';

// Official Google branding configurator SVG; original multicolour paths preserved.
// https://developers.google.com/identity/branding-guidelines
export function GoogleSignInButton({ onClick, pending, disabled }) {
  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-busy={pending}
        style={{ fontFamily: "'Roboto', Arial, sans-serif" }}
        className="flex h-10 w-full cursor-pointer items-center gap-3 rounded border border-[#747775] bg-white px-3 text-sm font-medium tracking-[0.25px] text-[#1f1f1f] transition-shadow duration-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-wait disabled:opacity-60 dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] motion-reduce:transition-none"
      >
        <img src={googleLogo} alt="" aria-hidden="true" className="h-5 w-5 shrink-0" />
        <span className="flex-1 text-center">Continue with Google</span>
        {pending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <span className="w-4" aria-hidden="true" />}
      </button>
      {pending && <p role="status" className="mt-2 text-center text-xs text-[var(--text-secondary)]">Opening Google sign-in…</p>}
    </div>
  );
}
