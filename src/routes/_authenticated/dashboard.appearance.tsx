import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Lock, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accountQuery, linksQuery } from "@/lib/account";
import { SOCIALS, THEMES, type ThemeId } from "@/lib/themes";
import {
  isMissingBrandColorColumnError,
  parseBrandColors,
  parseHexColor,
  serializeBrandColors,
  themeSeedColors,
  withoutBrandColorField,
  type BrandColors,
} from "@/lib/brand-color";
import { TESTING_FREE, testingBanner, effectiveIsPro } from "@/lib/billing";
import { shopTypeOf, typeWords } from "@/lib/shop-type";
import { useRegion } from "@/lib/useRegion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { gatePublicItems } from "@/lib/plan-gating";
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
  const words = typeWords(shopTypeOf(p));
  const isMenu = shopTypeOf(p) === "menu";
  const pro = effectiveIsPro(acc.isPro);
  const [theme, setTheme] = useState<ThemeId>((p.theme as ThemeId) ?? "light");
  const [socials, setSocials] = useState<Record<string, string>>(
    (p.socials as Record<string, string>) ?? {},
  );
  const [upi, setUpi] = useState(p.upi_id ?? "");
  // Custom theme colours (Pro, migration 0014): custom holds
  // the seller's Background/Button/Text colours (null = preset
  // theme); hexTexts is what they typed in each box. Until
  // they change a picker, the boxes show the current preset
  // theme's colours as the starting point. A missing column
  // (pre-0014) reads as null.
  const storedColors = parseBrandColors(p.brand_color);
  const [custom, setCustom] = useState<BrandColors | null>(storedColors);
  const [hexTexts, setHexTexts] = useState<Record<keyof BrandColors, string>>(() => {
    const seed = storedColors ?? themeSeedColors((p.theme as ThemeId) ?? "light");
    return { bg: seed.bg, btn: seed.btn, text: seed.text };
  });
  const shown: BrandColors = custom ?? themeSeedColors(theme);
  const hexErrors: Record<keyof BrandColors, boolean> = {
    bg: !parseHexColor(hexTexts.bg),
    btn: !parseHexColor(hexTexts.btn),
    text: !parseHexColor(hexTexts.text),
  };
  const anyHexError = hexErrors.bg || hexErrors.btn || hexErrors.text;

  function pickColor(key: keyof BrandColors, value: string) {
    const parsed = parseHexColor(value);
    if (!parsed) return;
    setCustom({ ...shown, [key]: parsed });
    setHexTexts((h) => ({ ...h, [key]: parsed }));
  }

  function typeHex(key: keyof BrandColors, value: string) {
    setHexTexts((h) => ({ ...h, [key]: value }));
    const parsed = parseHexColor(value);
    if (parsed) setCustom({ ...shown, [key]: parsed });
  }

  function clearColors() {
    setCustom(null);
    const seed = themeSeedColors(theme);
    setHexTexts({ bg: seed.bg, btn: seed.btn, text: seed.text });
  }

  function pickTheme(id: ThemeId) {
    setTheme(id);
    if (!custom) {
      const seed = themeSeedColors(id);
      setHexTexts({ bg: seed.bg, btn: seed.btn, text: seed.text });
    }
  }

  async function save() {
    if (upi && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi.trim()))
      return void toast.error("Enter a valid UPI ID like name@okaxis");
    if (anyHexError) return void toast.error("Enter valid colours like #1E2330");
    const patch = {
      theme,
      socials,
      upi_id: upi.trim() || null,
      ...(pro ? { brand_color: custom ? serializeBrandColors(custom) : null } : {}),
    };
    const { error } = await supabase.from("profiles").update(patch).eq("id", acc.user.id);
    if (error && isMissingBrandColorColumnError(error)) {
      // Migration 0014 not applied yet: save everything else and
      // say so honestly instead of failing the whole save.
      const { error: retryError } = await supabase
        .from("profiles")
        .update(withoutBrandColorField(patch))
        .eq("id", acc.user.id);
      if (retryError) return void toast.error(retryError.message);
      toast.error(
        "Custom colours need a database update before they can save — ask for migration 0014 to be applied. Your other changes were saved.",
      );
      qc.invalidateQueries({ queryKey: ["account"] });
      return;
    }
    if (error) return void toast.error(error.message);
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["account"] });
  }

  const preview = {
    ...p,
    socials,
    whatsapp: p.whatsapp ?? null,
    upi_id: upi || null,
    brand_color: custom ? serializeBrandColors(custom) : null,
    links: gatePublicItems(links.filter((l) => l.enabled), pro).visible,
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <div>
          <Button variant="ghost" asChild className="min-h-[44px] px-2">
            <Link to="/dashboard/store">
              <ArrowLeft className="h-4 w-4" /> Back to {words.myPlace}
            </Link>
          </Button>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            {isMenu ? "Menu appearance" : "Shop appearance"}
          </h1>
          <p className="mt-1 text-base text-muted-foreground">
            {isMenu
              ? "Brand colours, theme style and design for your menu. Preview on the right before you save."
              : "Brand colours, theme style and design for your shop catalogue. Preview on the right before you save."}
          </p>
        </div>
        <section className="rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Theme</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {THEMES.map((t) => {
              const locked = !t.free && !pro;
              return (
                <button
                  key={t.id}
                  onClick={() =>
                    locked
                      ? toast("Pro theme", { description: "Upgrade to Pro to use all themes." })
                      : pickTheme(t.id)
                  }
                  className={`group relative flex flex-col items-center gap-1.5 ${locked ? "opacity-60" : ""}`}
                >
                  <span
                    className={`theme-${t.id} flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 bg-page-bg p-2 ${theme === t.id ? "border-primary" : "border-transparent"}`}
                  >
                    <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                    <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                    <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                  </span>
                  <span className="flex min-h-[44px] items-center gap-1 text-sm font-medium">
                    {locked && <Lock className="h-3 w-3" />}
                    {theme === t.id && <Check className="h-3 w-3 text-primary" />}
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>
          {TESTING_FREE ? (
            <p className="mt-3 text-sm text-muted-foreground">{testingBanner(region)}</p>
          ) : (
            !pro && (
              <p className="mt-3 text-sm text-muted-foreground">
                Light and Dark are free.{" "}
                <Link to="/dashboard/upgrade" className="inline-flex min-h-[44px] items-center font-semibold text-primary">
                  Unlock 6 more with Pro
                </Link>
                .
              </p>
            )
          )}
        </section>

        <section className="rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="flex items-center gap-1.5 text-xl font-bold">
            {!pro && <Lock className="h-4 w-4" />} Brand colours
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Set your own background, button and text colours. Everything else adjusts automatically
            to stay readable. The preview updates as you pick — nothing changes for customers until
            you save.
          </p>
          {pro ? (
            <>
              <div className="mt-4 space-y-3">
                {(
                  [
                    { key: "bg", label: "Background" },
                    { key: "btn", label: "Button" },
                    { key: "text", label: "Text" },
                  ] as { key: keyof BrandColors; label: string }[]
                ).map(({ key, label }) => (
                  <div key={key}>
                    <div className="flex items-center gap-3">
                      <span className="w-24 shrink-0 text-sm font-semibold">{label}</span>
                      <input
                        type="color"
                        aria-label={`Pick ${label.toLowerCase()} colour`}
                        value={shown[key].toLowerCase()}
                        onChange={(e) => pickColor(key, e.target.value)}
                        className="h-12 w-16 shrink-0 cursor-pointer rounded-xl border bg-card p-1"
                      />
                      <Input
                        aria-label={`${label} hex code`}
                        value={hexTexts[key]}
                        onChange={(e) => typeHex(key, e.target.value)}
                        placeholder="#1E2330"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        spellCheck={false}
                        autoComplete="off"
                        enterKeyHint="next"
                        className="max-w-[160px] font-mono uppercase"
                      />
                    </div>
                    {hexErrors[key] && (
                      <p className="mt-1.5 text-sm text-destructive">
                        Enter a valid colour like #1E2330.
                      </p>
                    )}
                  </div>
                ))}
              </div>
              {custom && (
                <>
                  <p className="mt-3 text-sm text-muted-foreground">Your page uses your custom colours instead of the theme colours.</p>
                  <Button type="button" variant="ghost" onClick={clearColors} className="mt-1 min-h-[44px] px-2">Reset to theme</Button>
                </>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() =>
                toast("Pro feature", {
                  description: "Upgrade to Pro to customize your theme colours.",
                })
              }
              className="mt-3 flex min-h-[52px] w-full items-center gap-3 rounded-xl border bg-muted/40 px-4 text-left opacity-70"
            >
              <span className="h-8 w-8 shrink-0 rounded-full border bg-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Lock className="h-3.5 w-3.5" /> Your own colours
                </span>
                <span className="block text-sm text-muted-foreground">
                  Custom colours are a Pro feature.
                </span>
              </span>
            </button>
          )}
          {!pro && !TESTING_FREE && (
            <p className="mt-3 text-sm text-muted-foreground">
              <Link to="/dashboard/upgrade" className="inline-flex min-h-[44px] items-center font-semibold text-primary">
                Unlock custom colours with Pro
              </Link>
              .
            </p>
          )}
        </section>

        <section className="space-y-4 rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">UPI</h2>
          <div className="space-y-1.5">
            <Label>UPI ID</Label>
            <Input
              value={upi}
              onChange={(e) => setUpi(e.target.value)}
              placeholder="yourname@okaxis"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              autoComplete="off"
              enterKeyHint="next"
            />
            <p className="text-xs text-muted-foreground">
              Buyers enter the amount themselves in their UPI app.
            </p>
          </div>
        </section>

        <section className="space-y-4 rounded-3xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Social links</h2>
          {SOCIALS.filter((s) => s.key !== "whatsapp").map((s, i, arr) => (
            <div key={s.key} className="space-y-1.5">
              <Label>{s.label}</Label>
              <Input
                value={socials[s.key] ?? ""}
                onChange={(e) => setSocials({ ...socials, [s.key]: e.target.value })}
                placeholder="username or full link"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="url"
                enterKeyHint={i === arr.length - 1 ? "done" : "next"}
              />
            </div>
          ))}
        </section>
        <Button onClick={save} className="min-h-[52px] w-full rounded-xl text-lg">
          Save changes
        </Button>
      </div>
      <aside className="lg:sticky lg:top-32 lg:self-start">
        <PhonePreview data={preview} theme={theme} showBranding={!pro} isPro={pro} />
      </aside>
    </div>
  );
}
