import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Check, ExternalLink, Globe, Loader2, ShieldCheck } from "lucide-react";

/**
 * Own domain — preview prototype (2026-12-26).
 *
 * Three owner steps: check a domain from the brand name, buy it
 * at a registrar in the owner's own name/account, then Izzy
 * connects menu.<domain>. This preview build does NOT buy
 * anything, change DNS, or save to the database. Availability is
 * an indicative DNS lookup (a name with no DNS records is
 * usually unregistered) and prices are indicative ranges —
 * the registrar confirms availability and final price.
 * Connection stays manual done-for-you until demand is proven.
 */

export function domainSlug(brand: string): string {
  return brand
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 40);
}

export const DOMAIN_OPTIONS = [
  { tld: ".in", indicativePrice: "about ₹999/year" },
  { tld: ".com", indicativePrice: "about ₹1,699/year" },
] as const;

type Availability = "idle" | "checking" | "likely-available" | "taken" | "unknown";

async function checkAvailability(domain: string): Promise<Availability> {
  try {
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=NS`,
      { signal: AbortSignal.timeout(6000) },
    );
    if (!res.ok) return "unknown";
    const data = (await res.json()) as { Status?: number; Answer?: unknown[] };
    // NXDOMAIN (3) = no such name, usually unregistered.
    if (data.Status === 3) return "likely-available";
    if (data.Answer && data.Answer.length > 0) return "taken";
    return "unknown";
  } catch {
    return "unknown";
  }
}

const availabilityLabel: Record<Availability, string> = {
  idle: "Tap Check to see availability",
  checking: "Checking…",
  "likely-available": "Looks available — registrar confirms",
  taken: "Looks taken — try another name",
  unknown: "Could not check — registrar confirms",
};

export function OwnDomainFlow({ initialBrand = "" }: { initialBrand?: string }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [brand, setBrand] = useState(initialBrand);
  const [selectedTld, setSelectedTld] = useState<string>(".in");
  const [availability, setAvailability] = useState<Record<string, Availability>>({});

  const slug = useMemo(() => domainSlug(brand), [brand]);
  const domain = slug ? `${slug}${selectedTld}` : "";
  const menuDomain = domain ? `menu.${domain}` : "";

  async function runCheck() {
    if (!slug) return;
    setAvailability(Object.fromEntries(DOMAIN_OPTIONS.map((o) => [o.tld, "checking"])));
    const results = await Promise.all(
      DOMAIN_OPTIONS.map(async (o) => [o.tld, await checkAvailability(`${slug}${o.tld}`)] as const),
    );
    setAvailability(Object.fromEntries(results));
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <div>
        <p className="text-sm font-semibold text-muted-foreground">Step {step} of 3</p>
        <h1 className="text-2xl font-bold sm:text-3xl">
          {step === 1 && "Your own domain"}
          {step === 2 && "Buy in your own name"}
          {step === 3 && "Connect your menu"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Izzy Pro stays ₹99/month. The domain is separate, bought by you, in your name.
          We connect it for you — no technical work for you.
        </p>
      </div>

      {step === 1 && (
        <section className="space-y-4 rounded-3xl border bg-card p-5">
          <label className="block">
            <span className="text-sm font-semibold">Restaurant name</span>
            <input
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setAvailability({});
              }}
              placeholder="Sagar Cafe"
              autoCapitalize="words"
              className="mt-2 min-h-[52px] w-full rounded-2xl bg-muted px-4 text-base font-semibold outline-none focus:ring-2 focus:ring-ring"
            />
          </label>

          <div className="space-y-3">
            {DOMAIN_OPTIONS.map((option) => {
              const state = availability[option.tld] ?? "idle";
              const selected = selectedTld === option.tld;
              return (
                <button
                  key={option.tld}
                  type="button"
                  onClick={() => setSelectedTld(option.tld)}
                  aria-pressed={selected}
                  className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                    selected ? "border-foreground bg-muted/60" : "hover:bg-muted/40"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      state === "likely-available"
                        ? "bg-green-500 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {state === "checking" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-all font-bold">
                      {slug || "yourrestaurant"}
                      {option.tld}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {option.indicativePrice} · {availabilityLabel[state]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            Preview check: availability and price are indicative. The registrar confirms
            both before you pay.
          </p>

          <button
            type="button"
            onClick={() => void runCheck()}
            disabled={!slug}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border px-5 font-bold transition hover:bg-muted/60 disabled:opacity-50"
          >
            <Globe className="h-5 w-5" /> Check availability
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={!slug}
            className="min-h-[52px] w-full rounded-full bg-[#D2E823] px-5 font-bold text-[#1E2330] transition hover:brightness-95 disabled:opacity-50"
          >
            Continue
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-4 rounded-3xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">
            You pay the registrar directly. The domain stays in your account and your
            name — Izzy never owns it.
          </p>
          <div className="rounded-2xl bg-muted px-4 py-3">
            <p className="break-all font-bold">{domain}</p>
            <p className="text-sm text-muted-foreground">Final price at registrar</p>
          </div>
          <a
            href={`https://www.hostinger.in/domain-name-search?domain=${encodeURIComponent(domain)}`}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#2665D6] px-5 font-bold text-white transition hover:brightness-110"
          >
            Buy on Hostinger <ExternalLink className="h-5 w-5" />
          </a>
          <button
            type="button"
            onClick={() => setStep(3)}
            className="min-h-[52px] w-full rounded-full border px-5 font-bold transition hover:bg-muted/60"
          >
            I bought it
          </button>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            No password or OTP for Izzy, ever.
          </p>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="flex min-h-[44px] items-center gap-2 font-semibold text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-4 rounded-3xl border bg-card p-5 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#D2E823] text-[#1E2330]">
            <Check className="h-7 w-7" />
          </span>
          <div>
            <h2 className="text-xl font-bold">We connect your menu</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Approve limited access for only this domain, and Izzy connects it
              done-for-you. In this preview, connection is manual — nothing is
              connected yet.
            </p>
          </div>
          <p className="break-all rounded-2xl bg-muted px-4 py-3 font-bold text-[#2665D6]">
            {menuDomain}
          </p>
          <div className="mx-auto w-fit rounded-2xl border p-3">
            <QRCodeSVG value={`https://${menuDomain}`} size={160} />
          </div>
          <p className="text-sm text-muted-foreground">
            Update your menu in Izzy. Your website updates automatically.
          </p>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="mx-auto flex min-h-[44px] items-center gap-2 font-semibold text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </section>
      )}
    </div>
  );
}
