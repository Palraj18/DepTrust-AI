import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthContext } from '@/context/contextStore';
import { getSupabaseClient, isAuthConfigured } from '@/auth/supabase';
import { setAccessTokenProvider } from '@/api/client';

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState({ session: null, loading: true, error: null });
  const sessionRef = useRef(null);
  const generation = useRef(0);
  const client = getSupabaseClient();

  useEffect(() => {
    let mounted = true;
    const clear = () => {
      generation.current += 1;
      sessionRef.current = null;
      queryClient.cancelQueries();
      queryClient.clear();
      if (mounted) setState({ session: null, loading: false, error: null });
    };
    const accept = async (session) => {
      const requestGeneration = ++generation.current;
      if (!session) { clear(); return; }
      const { data, error } = await client.auth.getUser();
      if (!mounted || requestGeneration !== generation.current) return;
      if (error || data.user?.id !== session.user.id || !data.user?.email_confirmed_at || data.user?.is_anonymous) {
        sessionRef.current = null;
        queryClient.clear();
        setState({ session: null, loading: false, error: 'Your session could not be verified. Please sign in again.' });
        return;
      }
      if (sessionRef.current?.user.id !== data.user.id) queryClient.clear();
      sessionRef.current = { ...session, user: data.user };
      setState({ session: sessionRef.current, loading: false, error: null });
    };
    setAccessTokenProvider(async () => {
      if (!sessionRef.current || !client) return null;
      const { data } = await client.auth.getSession();
      return data.session?.user.id === sessionRef.current?.user.id ? data.session.access_token : null;
    });
    if (!client) {
      queueMicrotask(clear);
      return () => { mounted = false; setAccessTokenProvider(null); };
    }
    const restoreGeneration = generation.current;
    client.auth.getSession().then(({ data, error }) => {
      if (!mounted || generation.current !== restoreGeneration) return;
      if (error) clear();
      else void accept(data.session);
    });
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { clear(); return; }
      if (event === 'INITIAL_SESSION') return; // getSession above handles initial restore.
      generation.current += 1;
      if (session?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = null;
        queryClient.cancelQueries(); queryClient.clear();
        setState({ session: null, loading: true, error: null });
      }
      // Never await Auth SDK methods from inside the Auth lock callback.
      const eventGeneration = generation.current;
      queueMicrotask(() => { if (mounted && generation.current === eventGeneration) void accept(session); });
    });
    const unauthorized = () => {
      clear();
      void client.auth.signOut({ scope: 'local' });
    };
    window.addEventListener('deptrust:unauthorized', unauthorized);
    return () => {
      mounted = false;
      generation.current += 1;
      listener.subscription.unsubscribe();
      window.removeEventListener('deptrust:unauthorized', unauthorized);
      setAccessTokenProvider(null);
    };
  }, [client, queryClient]);

  const value = useMemo(() => ({
    ...state, user: state.session?.user ?? null, configured: Boolean(isAuthConfigured()), client,
    async signOut() {
      sessionRef.current = null;
      generation.current += 1;
      await queryClient.cancelQueries();
      queryClient.clear();
      setState({ session: null, loading: false, error: null });
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
  }), [state, client, queryClient]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
