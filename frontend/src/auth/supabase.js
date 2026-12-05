import { createClient } from '@supabase/supabase-js';

const PROJECT_URL = 'https://kwkyzvpiuqieoyxiinxe.supabase.co';
export const AUTH_STORAGE_KEY = 'deptrust.auth.v1';
let singleton;

function publicConfig() {
  return window.__DEPTRUST_PUBLIC_CONFIG__ || { url: import.meta.env.VITE_SUPABASE_URL, publishable_key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY };
}
export function isAuthConfigured() {
  return publicConfig().url?.replace(/\/$/, '') === PROJECT_URL &&
    publicConfig().publishable_key?.startsWith('sb_publishable_');
}

export function getSupabaseClient() {
  if (!isAuthConfigured()) return null;
  singleton ??= createClient(PROJECT_URL, publicConfig().publishable_key, {
    auth: { storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true,
      detectSessionInUrl: false, flowType: 'pkce' },
  });
  return singleton;
}

export function authErrorMessage(error) {
  switch (error?.code) {
    case 'invalid_credentials': return 'Email or password is incorrect.';
    case 'email_not_confirmed': return 'Please verify your email before signing in. You can resend the verification email below.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many attempts. Please wait a few minutes and try again.';
    case 'weak_password': return 'Choose a stronger password with at least 12 characters.';
    case 'same_password': return 'Choose a different password from your current one.';
    case 'otp_expired': return 'This email link has expired. Request a new link.';
    case 'reauthentication_needed': return 'Sign in again before changing your password.';
    default: return 'The account request could not be completed. Check your connection and try again.';
  }
}

export function authRedirect(next = '') {
  const callback = new URL('/auth/callback', window.location.origin);
  if (next) callback.searchParams.set('next', next);
  return callback.toString();
}

export function safeNext(value) {
  if (typeof value !== 'string' || !value.startsWith('/') ||
    Array.from(value).some(char => char === '\\' || char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)) return '/dashboard';
  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin || target.pathname.startsWith('//') ||
      target.pathname.startsWith('/auth') || /%2f|%5c/i.test(target.pathname)) return '/dashboard';
    return target.pathname + target.search + target.hash;
  } catch {
    return '/dashboard';
  }
}

let codeExchange;
export function exchangeAuthCode(code) {
  // React StrictMode must not exchange a one-use code twice.
  if (!codeExchange || codeExchange.code !== code) {
    codeExchange = { code, promise: getSupabaseClient().auth.exchangeCodeForSession(code) };
  }
  return codeExchange.promise;
}
