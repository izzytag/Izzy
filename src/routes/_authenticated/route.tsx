import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { rememberPartnerIntent, signedOutRedirectForPath } from "@/lib/auth-redirect";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      // Signed-out visit to the partner dashboard keeps partner
      // context (2026-12-06 polish fix): bounce to
      // /auth?redirect=partner and remember the intent, so after
      // sign-in the user lands on /dashboard/partner instead of
      // losing the thread at a bare /auth. Other routes unchanged.
      const target = signedOutRedirectForPath(location.pathname);
      if (target.search.redirect === "partner") rememberPartnerIntent();
      throw redirect(target);
    }
  },
  component: () => <Outlet />,
});
