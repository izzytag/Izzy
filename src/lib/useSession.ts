import { useEffect, useState } from "react";

/** True only if a Supabase auth token is already stored on this
 * device. Anonymous visitors (most public-page traffic) then never
 * download the Supabase client just to learn they are signed out. */
export function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && /^sb-.+-auth-token$/.test(key)) return true;
    }
  } catch { /* storage unavailable */ }
  return false;
}

export function useSession(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!hasStoredSession()) return;
    setSignedIn(true); // stored token: show signed-in UI now, verify below
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    import("@/integrations/supabase/client")
      .then(({ supabase }) => {
        if (cancelled) return;
        supabase.auth.getSession()
          .then(({ data }) => { if (!cancelled) setSignedIn(!!data.session); })
          .catch(() => { if (!cancelled) setSignedIn(false); });
        const { data } = supabase.auth.onAuthStateChange((_e, session) => {
          if (!cancelled) setSignedIn(!!session);
        });
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => { if (!cancelled) setSignedIn(false); });
    return () => { cancelled = true; unsubscribe?.(); };
  }, []);
  return signedIn;
}
