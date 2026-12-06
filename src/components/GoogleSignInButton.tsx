import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateNonce, getGoogleClientId, gisButtonDisplayState, googleSignInMethod, hashNonce } from "@/lib/google-signin";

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
  const method = googleSignInMethod(clientId);
  const useGis = method === "gis";
  const containerRef = useRef<HTMLDivElement>(null);
  const rawNonceRef = useRef<string>("");
  const [gisFailed, setGisFailed] = useState(false);
  const [gisRendered, setGisRendered] = useState(false);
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
          // The container itself is hidden behind the placeholder
          // until render, so measure the (always visible) parent.
          width: Math.min(containerRef.current.parentElement?.clientWidth || containerRef.current.clientWidth || 320, 400),
        });
        setGisRendered(true);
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

  const display = gisButtonDisplayState({ method, gisFailed, gisRendered });
  if (display === "fallback") return <>{fallback}</>;

  return (
    <div className="mt-5">
      {/* Instant placeholder while the GIS script loads (2026-12-06
          polish fix): same 52px height and full width as the
          rendered button area, so the page never shows a blank
          gap and nothing shifts when Google's button appears. */}
      {display === "placeholder" && (
        <div
          aria-hidden="true"
          data-testid="google-signin-placeholder"
          className="flex min-h-[52px] w-full animate-pulse items-center justify-center gap-3 rounded-full border bg-card text-base font-semibold text-muted-foreground shadow-sm"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 opacity-60">
            <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.2-2.1 3.7-5.1 3.7-8.8z" />
            <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1L1.3 17.2C3.3 21.2 7.3 24 12 24z" />
            <path fill="#FBBC05" d="M5.1 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L1.3 6.8C.5 8.4 0 10.1 0 12s.5 3.6 1.3 5.2l3.8-2.9z" />
            <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.8 1.3 6.8l3.8 2.9c1-2.9 3.7-5 6.9-5z" />
          </svg>
          Continue with Google
        </div>
      )}
      <div
        ref={containerRef}
        aria-busy={display === "placeholder"}
        className={display === "placeholder" ? "hidden" : "flex min-h-[52px] w-full items-center justify-center"}
      />
      {busy && <p className="mt-2 text-center text-sm text-muted-foreground">Signing in with Google…</p>}
    </div>
  );
}
