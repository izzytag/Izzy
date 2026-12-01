import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Lock, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accountQuery, linksQuery } from "@/lib/account";
import { SOCIALS, THEMES, type ThemeId } from "@/lib/themes";
import { isMissingBrandColorColumnError, parseHexColor, withoutBrandColorField } from "@/lib/brand-color";
import { TESTING_FREE, testingBanner, effectiveIsPro } from "@/lib/billing";
import { useRegion } from "@/lib/useRegion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhonePreview } from "@/components/PhonePreview";

import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/appearance")({
  loader: async ({ context }) => {
    const acc = await context.queryClient.ensureQueryData(accountQuery);
    await context.queryClient.ensureQueryData(linksQuery(acc.user.id));
  },
  pendingComponent: DashboardLoading,
  component: AppearancePage,
});

export function AppearancePage() {
  const region = useRegion();
  const { data: acc } = useSuspenseQuery(accountQuery);
  const { data: links } = useSuspenseQuery(linksQuery(acc.user.id));
  const qc = useQueryClient();
  const p = acc.profile;
  const pro = effectiveIsPro(acc.isPro);
  const [theme, setTheme] = useState<ThemeId>((p.theme as ThemeId) ?? "light");
  const [socials, setSocials] = useState<Record<string, string>>((p.socials as Record<string, string>) ?? {});
  const [whatsapp, setWhatsapp] = useState(p.whatsapp ?? "");
  const [upi, setUpi] = useState(p.upi_id ?? "");
  // Custom brand colour (Pro, migration 0014): brandColor is the
  // normalised #RRGGBB (null = preset theme); hexText is what
  // the seller typed. A missing column (pre-0014) reads as null.
  const [brandColor, setBrandColor] = useState<string | null>(parseHexColor(p.brand_color));
  const [hexText, setHexText] = useState(parseHexColor(p.brand_color) ?? "");
  const hexError = hexText.trim() !== "" && !parseHexColor(hexText);

  function pickColor(value: string) {
    const parsed = parseHexColor(value);
    if (parsed) {
      setBrandColor(parsed);
      setHexText(parsed);
    }
  }

  function typeHex(value: string) {
    setHexText(value);
    const parsed = parseHexColor(value);
    if (parsed) setBrandColor(parsed);
  }

  function clearColor() {
    setBrandColor(null);
    setHexText("");
  }

  async function save() {
    if (upi && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi.trim())) return void toast.error("Enter a valid UPI ID like name@okaxis");
    if (hexError) return void toast.error("Enter a valid colour like #1E2330");
    const patch = {
      theme, socials, whatsapp: whatsapp.trim() || null, upi_id: upi.trim() || null,
      ...(pro ? { brand_color: brandColor } : {}),
    };
    const { error } = await supabase.from("profiles").update(patch).eq("id", acc.user.id);
    if (error && isMissingBrandColorColumnError(error)) {
      // Migration 0014 not applied yet: save everything else and
      // say so honestly instead of failing the whole save.
      const { error: retryError } = await supabase.from("profiles").update(withoutBrandColorField(patch)).eq("id", acc.user.id);
      if (retryError) return void toast.error(retryError.message);
      toast.error("Custom colour needs a database update before it can save — ask for migration 0014 to be applied. Your other changes were saved.");
      qc.invalidateQueries({ queryKey: ["account"] });
      return;
    }
    if (error) return void toast.error(error.message);
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["account"] });
  }

  const preview = { ...p, socials, whatsapp: whatsapp || null, upi_id: upi || null, brand_color: brandColor, links: links.filter((l) => l.enabled) };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <div>
          <Button variant="ghost" asChild className="min-h-[44px] px-2">
            <Link to="/dashboard/store"><ArrowLeft className="h-4 w-4" /> Back to My Shop</Link>
          </Button>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Shop look</h1>
        </div>
        <section className="rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Theme</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {THEMES.map((t) => {
              const locked = !t.free && !pro;
              return (
                <button key={t.id} onClick={() => locked ? toast("Pro theme", { description: "Upgrade to Pro to use all themes." }) : setTheme(t.id)}
                  className={`group relative flex flex-col items-center gap-1.5 ${locked ? "opacity-60" : ""}`}>
                  <span className={`theme-${t.id} flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 bg-page-bg p-2 ${theme === t.id ? "border-primary" : "border-transparent"}`}>
                    <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                    <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                    <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                  </span>
                  <span className="flex min-h-[44px] items-center gap-1 text-sm font-medium">
                    {locked && <Lock className="h-3 w-3" />}{theme === t.id && <Check className="h-3 w-3 text-primary" />}{t.name}
                  </span>
                </button>
              );
            })}
          </div>
          {TESTING_FREE
            ? <p className="mt-3 text-sm text-muted-foreground">{testingBanner(region)}</p>
            : !pro && <p className="mt-3 text-sm text-muted-foreground">Light and Dark are free. <Link to="/dashboard/upgrade" className="font-semibold text-primary">Unlock 6 more with Pro</Link>.</p>}
          <div className="mt-6 border-t pt-5">
            <h3 className="flex items-center gap-1.5 text-base font-bold">
              {!pro && <Lock className="h-4 w-4" />} Custom colour
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">Use your own brand colour for buttons and highlights. Text adjusts automatically to stay readable.</p>
            {pro ? (
              <>
                <div className="mt-3 flex items-center gap-3">
                  <input
                    type="color"
                    aria-label="Pick your brand colour"
                    value={(brandColor ?? "#1E2330").toLowerCase()}
                    onChange={(e) => pickColor(e.target.value)}
                    className="h-12 w-16 shrink-0 cursor-pointer rounded-xl border bg-card p-1"
                  />
                  <Input
                    aria-label="Brand colour hex code"
                    value={hexText}
                    onChange={(e) => typeHex(e.target.value)}
                    placeholder="#1E2330"
                    className="max-w-[160px] font-mono uppercase"
                  />
                  {brandColor && (
                    <Button type="button" variant="ghost" onClick={clearColor} className="min-h-[44px]">Clear</Button>
                  )}
                </div>
                {hexError && <p className="mt-2 text-sm text-destructive">Enter a valid colour like #1E2330.</p>}
                {brandColor && !hexError && <p className="mt-2 text-sm text-muted-foreground">Your shop uses {brandColor} instead of the theme colours. Clear it to go back to the theme.</p>}
              </>
            ) : (
              <button
                type="button"
                onClick={() => toast("Pro feature", { description: "Upgrade to Pro to use your own brand colour." })}
                className="mt-3 flex min-h-[52px] w-full items-center gap-3 rounded-xl border bg-muted/40 px-4 text-left opacity-70"
              >
                <span className="h-8 w-8 shrink-0 rounded-full border bg-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-semibold"><Lock className="h-3.5 w-3.5" /> Your brand colour</span>
                  <span className="block text-sm text-muted-foreground">Custom colour is a Pro feature.</span>
                </span>
              </button>
            )}
            {!pro && !TESTING_FREE && (
              <p className="mt-3 text-sm text-muted-foreground"><Link to="/dashboard/upgrade" className="font-semibold text-primary">Unlock custom colour with Pro</Link>.</p>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">WhatsApp & UPI</h2>
          <div className="space-y-1.5"><Label>WhatsApp number</Label><Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="98765 43210" inputMode="tel" /></div>
          <div className="space-y-1.5">
            <Label>UPI ID</Label>
            <Input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="yourname@okaxis" />
            <p className="text-xs text-muted-foreground">Buyers enter the amount themselves in their UPI app.</p>
          </div>
        </section>

        <section className="space-y-4 rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Social links</h2>
          {SOCIALS.filter((s) => s.key !== "whatsapp").map((s) => (
            <div key={s.key} className="space-y-1.5">
              <Label>{s.label}</Label>
              <Input value={socials[s.key] ?? ""} onChange={(e) => setSocials({ ...socials, [s.key]: e.target.value })}
                placeholder="username or full link" />
            </div>
          ))}
        </section>
        <Button onClick={save} className="min-h-[52px] w-full rounded-xl text-lg">Save changes</Button>
      </div>
      <aside className="lg:sticky lg:top-32 lg:self-start">
        <PhonePreview data={preview} theme={theme} showBranding={!pro} isPro={pro} />
      </aside>
    </div>
  );
}
