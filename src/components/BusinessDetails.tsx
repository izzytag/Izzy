import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingOrdersColumnError } from "@/lib/whatsapp-orders";
import { shopTypeOf } from "@/lib/shop-type";
import { normalizeShopWhatsapp, waCardLink } from "@/lib/themes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type Profile = {
  display_name: string | null;
  bio: string | null;
  category: string | null;
  whatsapp: string | null;
  /** WhatsApp orders switch (migration 0013). Missing/null = ON. */
  whatsapp_orders_enabled?: boolean | null;
  /** 'shop' | 'menu' (migration 0015). Missing/null = shop. */
  shop_type?: string | null;
  avatar_url: string | null;
  username: string | null;
};

/**
 * Business details — short description, WhatsApp number orders
 * go to, and orders on/off. Logo, business name and tag live
 * only in Profile (Batch A, 2026-12-15). Shown on Home and in
 * My Shop/My Menu Edit. Save only on tap; orders switch saves
 * at once (optimistic, reverted on error). WhatsApp number is
 * normalised (normalizeShopWhatsapp) before saving.
 */
export function BusinessDetails({ profile: p, userId }: { profile: Profile; userId: string }) {
  const qc = useQueryClient();
  const [bio, setBio] = useState(p.bio ?? "");
  const [whatsapp, setWhatsapp] = useState(p.whatsapp ?? "");
  // Missing column (migration 0013 not applied yet) reads as ON —
  // today's behaviour. The switch flips optimistically and saves
  // at once; on error it flips back with a toast.
  const [acceptOrders, setAcceptOrders] = useState(p.whatsapp_orders_enabled !== false);
  // Shop / Menu Card type (migration 0015), chosen at onboarding.
  // Read-only here — it only picks the business-category list and
  // hides the WhatsApp example for menu cards. Missing column
  // reads as 'shop'.
  const shopType = shopTypeOf(p);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [saveNote, setSaveNote] = useState("");
  const [whatsappError, setWhatsappError] = useState<string | null>(null);
  const [pageUrl, setPageUrl] = useState(`/${p.username}`);
  useEffect(() => setPageUrl(`${window.location.origin}/${p.username}`), [p.username]);

  async function saveProfile(): Promise<boolean> {
    const norm = normalizeShopWhatsapp(whatsapp);
    if ("error" in norm) {
      setWhatsappError(norm.error);
      return false;
    }
    setWhatsappError(null);
    if (norm.value && whatsapp !== norm.value) setWhatsapp(norm.value);
    setSaveStatus("saving");
    setSaveNote("");
    const { error } = await supabase.from("profiles").update({ bio: bio.slice(0, 160), whatsapp: norm.value }).eq("id", userId);
    if (error) {
      setSaveStatus("idle");
      toast.error(error.message);
      return false;
    }
    setSaveStatus("saved");
    if (norm.prefixed) setSaveNote(`Saved as +91 ${norm.prefixed}`);
    qc.invalidateQueries({ queryKey: ["account"] });
    return true;
  }

  async function toggleOrders(next: boolean) {
    setAcceptOrders(next);
    const { error } = await supabase.from("profiles").update({ whatsapp_orders_enabled: next }).eq("id", userId);
    if (!error) {
      qc.invalidateQueries({ queryKey: ["account"] });
      return;
    }
    // The optimistic flip was wrong — put the switch back and say
    // so plainly. Before migration 0013 is applied the column
    // does not exist yet, so the switch cannot save at all.
    setAcceptOrders(!next);
    if (isMissingOrdersColumnError(error)) {
      toast.error("The orders on/off switch needs a database update before it can save — ask for migration 0013 to be applied.");
    } else {
      toast.error(error.message);
    }
  }

  function editField(set: (v: string) => void) {
    return (v: string) => {
      set(v);
      setSaveStatus("idle");
      setSaveNote("");
    };
  }


  // Example customer enquiry: the exact message the storefront's
  // WhatsApp button prepares, built with the same waCardLink the
  // live shop uses — a sample product against the number in the
  // field above. Shown only when the number looks dialable; it is
  // an example, not a real message.
  let enquiryText: string | null = null;
  if (whatsapp.replace(/\D/g, "").length >= 6) {
    try {
      enquiryText = new URL(
        waCardLink(whatsapp, "product", "Sample product", pageUrl, { price: "₹499", shopName: p.display_name || "Your shop" }),
      ).searchParams.get("text");
    } catch {
      enquiryText = null;
    }
  }

  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <h2 className="text-xl font-bold">Business details</h2>
      <p className="mt-1 text-base text-muted-foreground">Description, WhatsApp number and orders. Logo, business name and tag are in Profile. Tap Save after changes.</p>

      <div className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="shop-bio">Short description</Label>
          <Textarea id="shop-bio" value={bio} onChange={(e) => editField(setBio)(e.target.value)} placeholder="Short business description (160 characters)" maxLength={160} rows={2} autoCapitalize="sentences" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="shop-wa">WhatsApp number for orders</Label>
          <Input id="shop-wa" enterKeyHint="done" type="tel" value={whatsapp} onChange={(e) => editField(setWhatsapp)(e.target.value)} placeholder="98765 43210" inputMode="tel" autoComplete="tel" />
          <p className="text-sm text-muted-foreground">Visitors use this number to order on WhatsApp. Include the country code — for India, start with 91.</p>
          {whatsappError && <p className="text-sm font-medium text-destructive">{whatsappError}</p>}
        </div>
        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <div className="min-w-0">
            <Label htmlFor="shop-wa-orders">Accept WhatsApp orders</Label>
            <p className="text-sm text-muted-foreground">When off, buyers can see your shop but cannot order.</p>
          </div>
          <Switch id="shop-wa-orders" checked={acceptOrders} onCheckedChange={(v) => void toggleOrders(v)} aria-label="Accept WhatsApp orders" />
        </div>
        {shopType !== "menu" && enquiryText && (
          <div className="rounded-xl bg-muted p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MessageCircle className="h-4 w-4 text-primary" /> Example — what a customer sends you
            </p>
            <p className="mt-2 rounded-lg rounded-tl-none bg-card p-3 text-sm leading-relaxed shadow-sm">{enquiryText}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This is the message WhatsApp opens with when a customer taps Order on a product (shown
              here for a “Sample product” at ₹499), addressed to the number above. The customer can
              edit it before sending. Changing the number changes where future enquiries go.
            </p>
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <Button className="min-h-[48px] w-full text-base font-semibold sm:w-auto" onClick={async () => { if (await saveProfile()) toast.success(shopType === "menu" ? "Menu card saved" : "Shop saved"); }}>Save</Button>
          {saveStatus === "saving" && <span className="text-sm text-muted-foreground">Saving…</span>}
          {saveStatus === "saved" && <span className="text-sm text-muted-foreground">{saveNote || "Saved"}</span>}
        </div>
      </div>
    </section>
  );
}
