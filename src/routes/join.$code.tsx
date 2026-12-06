import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { capturePartner, joinLandingAction, parsePartnerCode, type JoinCodeCheck } from "@/lib/partners";
import { checkPartnerCode } from "@/lib/partners.functions";
import { Logo } from "@/components/Logo";

/**
 * Partner personal link: izzytag.shop/join/<code>.
 *
 * Landing here checks the code with the server first
 * (2026-12-06 polish fix):
 * - Valid (pending or approved partner): stores a first-touch
 *   capture in localStorage and routes to signup, exactly as
 *   before. The capture is claimed server-side during onboarding
 *   (claimPartnerAttribution).
 * - Invalid / rejected / unknown: shows a clear message with a
 *   continue-to-signup button, and stores NO capture — a bad link
 *   must not take the 30-day first-touch slot ahead of a later
 *   valid link.
 * - Check unavailable: proceeds to signup as before; a broken
 *   check never blocks anyone.
 */
export const Route = createFileRoute("/join/$code")({
  head: () => ({ meta: [{ title: "Create your free shop — izzy" }, { name: "robots", content: "noindex" }] }),
  component: JoinPartnerPage,
});

function JoinPartnerPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const parsed = parsePartnerCode(code);
      let check: JoinCodeCheck | null = null;
      if (parsed) {
        try {
          const result = await checkPartnerCode({ data: { code: parsed } });
          check = result.status;
        } catch {
          check = "unavailable";
        }
      }
      if (cancelled) return;
      if (joinLandingAction({ parsedCode: parsed, check }) === "invalid-message") {
        setInvalid(true);
        return;
      }
      try {
        capturePartner(window.localStorage, parsed, Date.now());
      } catch {
        // Storage unavailable — the visit continues as a normal signup.
      }
      navigate({ to: "/auth", replace: true });
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [code, navigate]);

  if (invalid) {
    return (
      <div className="flex min-h-dvh flex-col bg-background px-4 py-6">
        <Logo />
        <div className="mx-auto mt-8 w-full max-w-md rounded-[2rem] border bg-card p-6 text-center shadow-pin sm:mt-12 sm:p-8">
          <h1 className="text-2xl font-bold">This invite link is not valid.</h1>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            The link may be wrong, expired, or no longer active. You can still create your free page.
          </p>
          <button
            type="button"
            onClick={() => navigate({ to: "/auth", replace: true })}
            className="mt-6 flex min-h-[52px] w-full items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground"
          >
            Create your free page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-5">
      <p className="text-muted-foreground">Taking you to signup…</p>
    </div>
  );
}
