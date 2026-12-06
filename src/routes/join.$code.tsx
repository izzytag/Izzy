import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { capturePartner, parsePartnerCode } from "@/lib/partners";

/**
 * Partner personal link: izzytag.shop/join/<code>.
 *
 * Landing here stores a first-touch partner capture in localStorage
 * and routes to signup. The capture is claimed server-side during
 * onboarding (claimPartnerAttribution), which resolves the code to
 * a pending or approved partner (codes are generated at
 * application; a rejected partner's code attributes nothing). An
 * invalid or unknown code behaves exactly like a normal visit —
 * no error is ever shown.
 */
export const Route = createFileRoute("/join/$code")({
  head: () => ({ meta: [{ title: "Create your free shop — izzy" }, { name: "robots", content: "noindex" }] }),
  component: JoinPartnerPage,
});

function JoinPartnerPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      capturePartner(window.localStorage, parsePartnerCode(code), Date.now());
    } catch {
      // Storage unavailable — the visit continues as a normal signup.
    }
    navigate({ to: "/auth", replace: true });
  }, [code, navigate]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-5">
      <p className="text-muted-foreground">Taking you to signup…</p>
    </div>
  );
}
