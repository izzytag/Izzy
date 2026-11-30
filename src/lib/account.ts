import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const accountQuery = queryOptions({
  queryKey: ["account"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw new Error("Not signed in");
    const [{ data: profile, error }, { data: sub }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.user.id).single(),
      supabase.from("subscriptions").select("*").eq("user_id", u.user.id).maybeSingle(),
    ]);
    if (error) throw error;
    const isPro = !!sub && sub.plan === "pro" && sub.status === "active" &&
      (!sub.current_period_end || new Date(sub.current_period_end) > new Date());
    // `sub` is the caller's own subscriptions row (RLS: own read only).
    // The Plan page displays its real status/period from it; every
    // other consumer just keeps using isPro.
    return { user: u.user, profile, isPro, sub: sub ?? null };
  },
});

export const linksQuery = (uid: string) =>
  queryOptions({
    queryKey: ["links", uid],
    queryFn: async () => {
      // Position decides the order; created_at breaks ties (older
      // rows can share a position) so the list never jumps between
      // loads. The public shop page uses the same ordering.
      const { data, error } = await supabase.from("links").select("*").eq("user_id", uid).order("position").order("created_at");
      if (error) throw error;
      return data;
    },
  });
