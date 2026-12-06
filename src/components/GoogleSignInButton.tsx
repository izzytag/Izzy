import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateNonce, getGoogleClientId, googleSignInMethod, hashNonce } from "@/lib/google-signin";

// Google Identity Services sign-in button (2026-12-06).
//
// When VITE_GOOGLE_CLIENT_ID is set, this loads Google's GIS
// script, renders Google's own button (compliant styling, pill
// shape to match the page), and exchanges the returned ID token
// for a Supabase session with signInWithIdToken. The auth page's
// existing onAuthStateChange effect then routes to the dashboard
// exactly as it does for the OAuth redirect flow.
//
// When the env var is unset — or the GIS script fails to load —
// the `fallback` node (the existing signInWithOAuth button) is
// rendered instead, so Google sign-in never breaks.

type GisCredentialResponse = { credential?: string };

type GisApi = {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: GisCredentialResponse) => void;
        nonce?: string;
        use_fedcm_for_prompt?: boolean;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: { theme?: string; size?: string; shape?: string; text?: string; width?: number },
      ) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GisApi;
  }
}

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let gisScriptPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  gisScriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error("GIS script failed to load"));
    };
    document.head.appendChild(script);
  });
  return gisScriptPromise;
}

export function GoogleSignInButton({
  fallback,
  onError,
}: {
  /** Rendered when GIS is unavailable (no client ID, or script failed). */
  fallback: ReactNode;
  /** Called with a user-facing message when token exchange fails. */
  onError: (message: string) => void;
}) {
  const clientId = getGoogleClientId();
  const useGis = googleSignInMethod(clientId) === "gis";
  const containerRef = useRef<HTMLDivElement>(null);
  const rawNonceRef = useRef<string>("");
  const [gisFailed, setGisFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (!useGis || gisFailed) return;
    let cancelled = false;

    async function setup() {
      try {
        await loadGisScript();
        if (cancelled || !window.google?.accounts?.id || !containerRef.current) return;
        const rawNonce = generateNonce();
        rawNonceRef.current = rawNonce;
        const hashedNonce = await hashNonce(rawNonce);
        if (cancelled || !containerRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce: hashedNonce,
          callback: (response) => {
            void exchangeToken(response.credential);
          },
        });
        containerRef.current.replaceChildren();
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          // GIS caps button width at 400px; the card is ~400px wide.
          width: Math.min(containerRef.current.clientWidth || 320, 400),
        });
      } catch {
        if (!cancelled) setGisFailed(true);
      }
    }

    async function exchangeToken(credential: string | undefined) {
      if (!credential) {
        onErrorRef.current("Google sign-in did not complete. Please try again, or use email below.");
        return;
      }
      setBusy(true);
      const { error } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token: credential,
        nonce: rawNonceRef.current,
      });
      setBusy(false);
      if (error) {
        onErrorRef.current("Google sign-in could not complete. Please try again, or use email below.");
      }
      // On success the auth page's onAuthStateChange effect routes
      // to the dashboard, same as the OAuth redirect flow.
    }

    void setup();
    return () => {
      cancelled = true;
    };
  }, [useGis, gisFailed, clientId]);

  if (!useGis || gisFailed) return <>{fallback}</>;

  return (
    <div className="mt-5">
      <div ref={containerRef} className="flex min-h-[52px] w-full items-center justify-center" />
      {busy && <p className="mt-2 text-center text-sm text-muted-foreground">Signing in with Google…</p>}
    </div>
  );
}
