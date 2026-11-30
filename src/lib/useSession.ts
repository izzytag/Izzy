import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Whether a Supabase session exists on this device.
 *
 * Starts as false so the first render (including SSR) is the
 * signed-out state; the effect resolves the real session on the
 * client and keeps it in sync. Any failure leaves the signed-out
 * state — public pages must never break over an auth read.
 */
export function useSession(): boolean {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    try {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (!cancelled) setSignedIn(!!data.session);
        })
        .catch(() => {
          if (!cancelled) setSignedIn(false);
        });
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!cancelled) setSignedIn(!!session);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      // Auth unavailable (e.g. missing env) — stay signed-out.
      setSignedIn(false);
    }
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return signedIn;
}
